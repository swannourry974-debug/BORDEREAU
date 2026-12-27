import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { base44 } from '@/api/base44Client';
import { statutCommande } from '@/components/scan/ScanKit';
import { codeColisBordero, getFormatLivre } from '../../../base44/shared/borderoSecurity';
import { qrLibreValue } from '../../../base44/shared/qr';
import { useLang } from '@/lib/LangContext';

const MAX_TEXT = 180;
const PAGE_COLS = 3;
const PAGE_ROWS = 8;
const LABELS_PER_PAGE = PAGE_COLS * PAGE_ROWS;
const STATUS_FILTERS = ['toutes', 'au_relais', 'en_transit', 'en_preparation', 'payee', 'livree'];

// Grille A4 standard : 3 colonnes × 8 rangées = 24 étiquettes par page (34 mm de haut).
const LABEL_PRINT_CSS = `
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  .ql-page { display: grid; grid-template-columns: repeat(${PAGE_COLS}, 1fr); grid-template-rows: repeat(${PAGE_ROWS}, 34mm); break-after: page; page-break-after: always; }
  .ql-page:last-child { break-after: auto; page-break-after: auto; }
  .ql-label { display: flex; align-items: center; gap: 2.4mm; padding: 2.2mm; height: 34mm; overflow: hidden; border: 0.2mm dashed #b9a98f; font-family: Helvetica, Arial, sans-serif; color: #1a1008; }
  .ql-qr { width: 23mm; height: 23mm; flex: 0 0 23mm; display: flex; align-items: center; justify-content: center; }
  .ql-qr svg { width: 23mm; height: 23mm; display: block; }
  .ql-qr-empty { width: 23mm; height: 23mm; flex: 0 0 23mm; border: 0.3mm dashed #b9a98f; display: flex; align-items: center; justify-content: center; font-size: 6pt; color: #8a7a66; text-align: center; }
  .ql-info { min-width: 0; display: flex; flex-direction: column; gap: 0.6mm; }
  .ql-reader { font-size: 9pt; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; }
  .ql-book { font-size: 7pt; line-height: 1.2; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .ql-meta { font-size: 6pt; color: #5f5347; line-height: 1.2; overflow-wrap: anywhere; }
  .ql-code { font-size: 6.2pt; font-family: monospace; letter-spacing: 0.2mm; color: #6E1E2E; }
`;

function imprimerHtml(html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  const lancer = () => {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } finally {
      window.setTimeout(() => frame.remove(), 60000);
    }
  };
  if (doc.readyState === 'complete') window.setTimeout(lancer, 400);
  else frame.onload = () => window.setTimeout(lancer, 400);
}

const inputStyle = { background: 'var(--creme)', border: '1px solid rgba(26,16,8,0.25)', padding: '8px 10px', fontSize: 12 };
const smallBtn = { background: 'transparent', color: 'var(--bordeaux)', border: '1px solid var(--bordeaux)', padding: '7px 11px', fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', cursor: 'pointer' };
const primaryBtn = { background: 'var(--bordeaux)', color: 'var(--creme)', border: 'none', padding: '10px 14px', fontFamily: 'Inter, sans-serif', fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', cursor: 'pointer' };

export default function AdminQrLivraisons() {
  const { t, locale } = useLang();
  const [commandes, setCommandes] = useState([]);
  const [relais, setRelais] = useState([]);
  const [visuels, setVisuels] = useState([]);
  const [texts, setTexts] = useState({});
  const [visuelDrafts, setVisuelDrafts] = useState({});
  const [selected, setSelected] = useState({});
  const [statusFilter, setStatusFilter] = useState('toutes');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const printRef = useRef(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [orders, relays, visuals] = await Promise.all([
        base44.entities.Commande.list('-created_date', 500),
        base44.entities.PointRelais.list('-updated_date', 250).catch(() => []),
        base44.entities.VisuelBordero.list('serie', 500).catch(() => []),
      ]);
      const list = orders || [];
      setCommandes(list);
      setRelais(relays || []);
      setVisuels(visuals || []);
      setTexts(Object.fromEntries(list.map((c) => [c.id, c.qr_libre_texte || ''])));
      setVisuelDrafts(Object.fromEntries(list.map((c) => [c.id, c.visuel_bordero_id || ''])));
    } catch (err) {
      setError(err?.message || t('adm_ql_error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const relayById = Object.fromEntries((relais || []).map((r) => [r.id, r]));
  const formatFor = (c) => c.format_livre_bordero || getFormatLivre(c.livre_type || 'Poche');
  const cityOf = (c) => {
    const relayCity = String(relayById[c.point_relais_id]?.ville || '').trim();
    if (relayCity) return relayCity;
    const zoneCity = String(c.zone_nom || '').split(',')[0].trim();
    return zoneCity || t('adm_ql_city_unknown');
  };
  const readerOf = (c) => c.lecteur_nom || c.lecteur_email || t('adm_ql_reader_unknown');

  const filtered = commandes.filter((c) => {
    if (!['payee', 'en_preparation', 'en_transit', 'au_relais', 'livree'].includes(c.statut)) return false;
    return statusFilter === 'toutes' || c.statut === statusFilter;
  });

  const cityMap = new Map();
  for (const c of filtered) {
    const city = cityOf(c);
    const readerKey = String(c.lecteur_email || '').trim().toLowerCase() || 'inconnu';
    if (!cityMap.has(city)) cityMap.set(city, new Map());
    const readers = cityMap.get(city);
    if (!readers.has(readerKey)) readers.set(readerKey, []);
    readers.get(readerKey).push(c);
  }
  const groups = [...cityMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([city, readers]) => ({
      city,
      readers: [...readers.entries()]
        .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
        .map(([key, orders]) => ({ key, orders })),
    }));

  const orderedSelected = groups
    .flatMap((group) => group.readers.flatMap((reader) => reader.orders))
    .filter((c) => selected[c.id]);
  const pages = [];
  for (let i = 0; i < orderedSelected.length; i += LABELS_PER_PAGE) {
    pages.push(orderedSelected.slice(i, i + LABELS_PER_PAGE));
  }

  const toggleOne = (id) => setSelected((prev) => {
    const next = { ...prev };
    if (next[id]) delete next[id];
    else next[id] = true;
    return next;
  });

  const toggleMany = (ids, value) => setSelected((prev) => {
    const next = { ...prev };
    ids.forEach((id) => {
      if (value) next[id] = true;
      else delete next[id];
    });
    return next;
  });

  const saveText = async (commande) => {
    const texte = String(texts[commande.id] ?? '').trim();
    setSavingId(commande.id);
    setError('');
    setMessage('');
    try {
      const patch = { qr_libre_texte: texte };
      const updated = await base44.entities.Commande.update(commande.id, patch);
      setCommandes((prev) => prev.map((c) => (c.id === commande.id ? { ...c, ...(updated || patch) } : c)));
      setTexts((prev) => ({ ...prev, [commande.id]: texte }));
      setMessage(t('adm_ql_saved'));
    } catch (err) {
      setError(err?.message || t('adm_ql_save_error'));
    } finally {
      setSavingId(null);
    }
  };

  const assignVisuel = async (commande, visuelId) => {
    const visuel = (visuels || []).find((v) => v.id === visuelId && v.actif !== false);
    if (!visuel) return;
    setSavingId(commande.id);
    setError('');
    setMessage('');
    try {
      const patch = {
        visuel_bordero_id: visuel.id,
        visuel_bordero_url: visuel.image_url,
        visuel_bordero_serie: visuel.serie,
        visuel_bordero_code: codeColisBordero(visuel.serie, commande.id),
        format_livre_bordero: visuel.taille || formatFor(commande),
      };
      const updated = await base44.entities.Commande.update(commande.id, patch);
      setCommandes((prev) => prev.map((c) => (c.id === commande.id ? { ...c, ...(updated || patch) } : c)));
      setVisuelDrafts((prev) => ({ ...prev, [commande.id]: visuel.id }));
      setMessage(t('adm_ql_image_assigned'));
    } catch (err) {
      setError(err?.message || t('adm_ql_save_error'));
    } finally {
      setSavingId(null);
    }
  };

  const printLabels = () => {
    if (!printRef.current || orderedSelected.length === 0) return;
    const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><title>Bordero — QR</title><style>${LABEL_PRINT_CSS}</style></head><body>${printRef.current.innerHTML}</body></html>`;
    imprimerHtml(html);
  };

  const badgeStyle = (tone) => ({
    display: 'inline-block', padding: '2px 7px', border: `1px solid ${tone || 'var(--bordero-line-strong)'}`,
    color: tone || 'var(--encre-douce)', fontFamily: 'Inter, sans-serif', fontSize: 9, letterSpacing: 0.8, textTransform: 'uppercase',
  });

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div>
        <h2 className="font-special" style={{ fontSize: 20, letterSpacing: 3, color: 'var(--bordeaux)', textTransform: 'uppercase' }}>{t('adm_ql_title')}</h2>
        <p className="font-fell" style={{ fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.55)', marginTop: 4 }}>{t('adm_ql_desc')}</p>
      </div>

      {message && <div style={{ background: 'rgba(45,106,45,0.08)', border: '1px solid #2d6a2d', color: '#2d6a2d', padding: 12, fontSize: 12 }}>{message}</div>}
      {error && <div style={{ background: 'rgba(128,0,32,0.08)', border: '1px solid var(--bordeaux)', color: 'var(--bordeaux)', padding: 12, fontSize: 12 }}>{error}</div>}

      {loading ? (
        <div style={{ ...inputStyle, textAlign: 'center' }}>{t('adm_loading')}</div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontFamily: 'Inter, sans-serif', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: 'var(--encre-douce)' }}>{t('adm_ql_filter_label')}</span>
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                style={{
                  ...smallBtn,
                  background: statusFilter === status ? 'var(--bordeaux)' : 'transparent',
                  color: statusFilter === status ? 'var(--creme)' : 'var(--bordeaux)',
                }}
              >
                {status === 'toutes' ? t('adm_ql_filter_all') : statutCommande(status, t).label}
              </button>
            ))}
            <button type="button" onClick={load} style={{ ...smallBtn, marginLeft: 'auto' }}>{t('adm_ql_refresh')}</button>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', background: 'var(--papier)', border: '1px solid hsl(var(--border))', padding: 14 }}>
            <span style={{ fontSize: 12, color: 'var(--encre-douce)' }}>
              {t('adm_ql_selected', { n: orderedSelected.length })}
            </span>
            <span style={{ fontSize: 11, color: 'var(--encre-douce)', fontStyle: 'italic' }}>{t('adm_ql_print_hint')}</span>
            <button
              type="button"
              onClick={printLabels}
              disabled={orderedSelected.length === 0}
              style={{ ...primaryBtn, marginLeft: 'auto', opacity: orderedSelected.length === 0 ? 0.45 : 1, cursor: orderedSelected.length === 0 ? 'not-allowed' : 'pointer' }}
            >
              {t('adm_ql_print', { n: orderedSelected.length })}
            </button>
          </div>

          {groups.length === 0 && (
            <div style={{ background: 'var(--papier)', border: '1px dashed hsl(var(--border))', padding: 24, textAlign: 'center', color: 'rgba(26,16,8,0.5)' }}>{t('adm_ql_empty')}</div>
          )}

          {groups.map((group) => {
            const cityIds = group.readers.flatMap((reader) => reader.orders.map((c) => c.id));
            const allCitySelected = cityIds.length > 0 && cityIds.every((id) => selected[id]);
            return (
              <div key={group.city} style={{ background: 'var(--papier)', border: '1.5px solid hsl(var(--border))', padding: 16, boxShadow: '4px 4px 0 rgba(128,0,32,0.10)' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={allCitySelected} onChange={(e) => toggleMany(cityIds, e.target.checked)} />
                  <span className="font-special" style={{ fontSize: 14, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)' }}>
                    {group.city} · {t('adm_ql_books_count', { n: cityIds.length })}
                  </span>
                </label>

                {group.readers.map((reader) => {
                  const readerIds = reader.orders.map((c) => c.id);
                  const allReaderSelected = readerIds.length > 0 && readerIds.every((id) => selected[id]);
                  const readerName = readerOf(reader.orders[0]);
                  return (
                    <div key={reader.key} style={{ borderTop: '1px dashed rgba(26,16,8,0.16)', padding: '10px 0 4px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, cursor: 'pointer' }}>
                        <input type="checkbox" checked={allReaderSelected} onChange={(e) => toggleMany(readerIds, e.target.checked)} />
                        <strong style={{ fontFamily: "Georgia, serif", fontSize: 14 }}>{readerName}</strong>
                        <span style={{ fontSize: 11, color: 'var(--encre-douce)' }}>{t('adm_ql_books_count', { n: reader.orders.length })}</span>
                      </label>

                      {reader.orders.map((c) => {
                        const st = statutCommande(c.statut, t);
                        const draft = texts[c.id] ?? '';
                        const saved = String(c.qr_libre_texte || '');
                        const changed = draft.trim() !== saved.trim();
                        const isCollecte = c.mode_livraison === 'collectif';
                        const format = formatFor(c);
                        const choices = (visuels || []).filter((v) => v.actif !== false && v.taille === format);
                        const currentVisuel = visuelDrafts[c.id] ?? c.visuel_bordero_id ?? '';
                        return (
                          <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0 8px 22px', borderTop: '1px dotted rgba(26,16,8,0.08)' }}>
                            <input type="checkbox" checked={Boolean(selected[c.id])} onChange={() => toggleOne(c.id)} style={{ marginTop: 3 }} aria-label={c.livre_titre || c.id} />
                            <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 7 }}>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12 }}>
                                <strong>{c.livre_titre || t('adm_ql_book_fallback')}</strong>
                                <span style={badgeStyle(st.tone)}>{st.label}</span>
                                <span style={badgeStyle()}>{isCollecte ? t('adm_ql_mode_collecte') : t('adm_ql_mode_express')}</span>
                                <span style={{ color: 'var(--encre-douce)' }}>{c.point_relais_nom || c.zone_nom || '—'}</span>
                                {c.visuel_bordero_code && <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--bordeaux)' }}>{c.visuel_bordero_code}</span>}
                              </div>

                              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                                <div style={{ width: 66, height: 66, border: '1px solid var(--bordero-line-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', flexShrink: 0 }} title={saved || t('adm_ql_qr_empty')}>
                                  {saved ? <QRCodeSVG value={qrLibreValue(c.id, saved)} size={56} level="M" /> : <span style={{ fontSize: 8, textAlign: 'center', color: 'var(--encre-douce)', padding: 4 }}>{t('adm_ql_qr_empty')}</span>}
                                </div>
                                <input
                                  value={draft}
                                  maxLength={MAX_TEXT}
                                  onChange={(e) => setTexts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                  placeholder={t('adm_ql_text_placeholder')}
                                  style={{ ...inputStyle, flex: 1, minWidth: 190 }}
                                />
                                <button type="button" onClick={() => saveText(c)} disabled={!changed || savingId === c.id} style={{ ...smallBtn, opacity: !changed || savingId === c.id ? 0.45 : 1, cursor: !changed || savingId === c.id ? 'not-allowed' : 'pointer' }}>
                                  {savingId === c.id ? '…' : t('adm_ql_save')}
                                </button>
                              </div>

                              {isCollecte && (
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 11 }}>
                                  {c.visuel_bordero_url && (
                                    <img src={c.visuel_bordero_url} alt={c.visuel_bordero_serie || ''} style={{ width: 46, height: 46, objectFit: 'cover', border: '1px solid var(--bordero-line-strong)', background: '#fff' }} />
                                  )}
                                  <span style={{ color: 'var(--encre-douce)' }}>
                                    {t('adm_ql_collecte_image')} · {c.visuel_bordero_serie ? t('adm_ql_serie', { serie: c.visuel_bordero_serie }) : t('adm_ql_image_none')} · {t('adm_ql_format', { format })}
                                  </span>
                                  <select value={currentVisuel} onChange={(e) => setVisuelDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))} style={{ ...inputStyle, padding: '6px 8px' }}>
                                    <option value="">{t('adm_ql_choose_image')}</option>
                                    {choices.map((v) => (
                                      <option key={v.id} value={v.id}>{v.serie} · {v.taille}{v.animal ? ` · ${v.animal}` : ''}</option>
                                    ))}
                                  </select>
                                  <button type="button" onClick={() => assignVisuel(c, currentVisuel)} disabled={!currentVisuel || currentVisuel === c.visuel_bordero_id || savingId === c.id} style={{ ...smallBtn, opacity: !currentVisuel || currentVisuel === c.visuel_bordero_id || savingId === c.id ? 0.45 : 1, cursor: !currentVisuel || currentVisuel === c.visuel_bordero_id || savingId === c.id ? 'not-allowed' : 'pointer' }}>
                                    {t('adm_ql_assign')}
                                  </button>
                                  {choices.length === 0 && <span style={{ color: 'var(--bordeaux)' }}>{t('adm_ql_no_visual')}</span>}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </>
      )}

      {/* Feuille cachée servant à l'impression : grille A4 de 24 étiquettes par page. */}
      <div ref={printRef} style={{ display: 'none' }} aria-hidden="true">
        {pages.map((page, index) => (
          <div key={index} className="ql-page">
            {page.map((c) => {
              const texte = String(c.qr_libre_texte || '').trim();
              return (
                <div key={c.id} className="ql-label">
                  {texte ? (
                    <div className="ql-qr"><QRCodeSVG value={qrLibreValue(c.id, texte)} size={92} level="M" /></div>
                  ) : (
                    <div className="ql-qr-empty">{t('adm_ql_qr_empty')}</div>
                  )}
                  <div className="ql-info">
                    <div className="ql-reader">{readerOf(c)}</div>
                    <div className="ql-book">{c.livre_titre || t('adm_ql_book_fallback')}</div>
                    <div className="ql-meta">{cityOf(c)} · {c.point_relais_nom || '—'}</div>
                    <div className="ql-code">{c.visuel_bordero_code || c.facture_reference || c.id}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
