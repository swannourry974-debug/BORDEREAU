import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { isValidIsbn, normalizeIsbn, toIsbn13 } from '@/lib/isbn';
import ISBNScanner from '@/components/catalogue/ISBNScanner';
import { useLang } from '@/lib/LangContext';

const FONT_DISPLAY = "'Playfair Display', serif";
const FONT_BODY = "'Cormorant Garamond', serif";
const FONT_UI = "'Inter', sans-serif";

const STEPS = [
  { n: 1, key: 'voy_val_etape_livres' },
  { n: 2, key: 'voy_val_etape_vol' },
  { n: 3, key: 'voy_val_etape_recap' },
];

export default function ValidationMissions({ missions = [], user, initialVoyage = null, onClose, onSubmitted }) {
  const { t } = useLang();
  const [step, setStep] = useState(1);
  const [isbnValues, setIsbnValues] = useState(() => Object.fromEntries(missions.map((mission) => [mission.id, mission.isbn_verifie || ''])));
  const [expectedIsbns, setExpectedIsbns] = useState({});
  const [scanningMission, setScanningMission] = useState(null);
  const [volForm, setVolForm] = useState({
    depart_ville: initialVoyage?.depart_ville || '',
    arrivee_ville: initialVoyage?.arrivee_ville || '',
    date_vol: initialVoyage?.date_vol ? String(initialVoyage.date_vol).slice(0, 10) : '',
    numero_vol: initialVoyage?.numero_vol || '',
    passager: initialVoyage?.passager || user?.full_name || '',
  });
  const [documentVol, setDocumentVol] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const ids = missions.map((mission) => mission.id).filter(Boolean);
    if (!ids.length) return undefined;
    // Les Commandes ne sont pas lisibles par le voyageur : le serveur renvoie
    // seulement les ISBN attendus de ses propres missions, en lecture seule.
    base44.functions.invoke('validerMissionsVoyageur', { action: 'isbn_attendus', mission_ids: ids })
      .then((response) => {
        if (cancelled) return;
        const isbns = response?.data?.isbns;
        if (isbns && typeof isbns === 'object') setExpectedIsbns(isbns);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [missions]);

  const statuses = useMemo(() => {
    return Object.fromEntries(missions.map((mission) => {
      const clean = normalizeIsbn(isbnValues[mission.id] || '');
      if (!clean) return [mission.id, { ok: false, state: 'todo' }];
      if (!isValidIsbn(clean)) return [mission.id, { ok: false, state: 'invalid', message: t('voy_val_isbn_invalide') }];
      const expected = expectedIsbns[mission.id] ? normalizeIsbn(expectedIsbns[mission.id]) : '';
      if (expected && isValidIsbn(expected) && toIsbn13(expected) !== toIsbn13(clean)) {
        return [mission.id, { ok: false, state: 'mismatch', message: t('voy_val_isbn_mauvais', { titre: mission.livre || t('mission_livre_defaut') }) }];
      }
      const duplicate = missions.some((other) => {
        if (other.id === mission.id) return false;
        const otherClean = normalizeIsbn(isbnValues[other.id] || '');
        return otherClean && isValidIsbn(otherClean) && toIsbn13(otherClean) === toIsbn13(clean);
      });
      if (duplicate) return [mission.id, { ok: false, state: 'duplicate', message: t('voy_val_isbn_doublon') }];
      return [mission.id, { ok: true, state: 'ok' }];
    }));
  }, [missions, isbnValues, expectedIsbns, t]);

  const doneCount = missions.filter((mission) => statuses[mission.id]?.ok).length;
  const allVerified = missions.length > 0 && doneCount === missions.length;

  const goToFlight = () => {
    if (!allVerified) {
      setError(t('voy_val_livres_restants'));
      return;
    }
    setError('');
    setStep(2);
  };

  const validateFlight = () => {
    setError('');
    const depart = volForm.depart_ville.trim();
    const arrivee = volForm.arrivee_ville.trim();
    if (!depart || !arrivee) {
      setError(t('voy_val_vol_villes_requises'));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(volForm.date_vol)) {
      setError(t('voy_val_vol_date_passee'));
      return;
    }
    const dateVol = new Date(`${volForm.date_vol}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!Number.isFinite(dateVol.getTime()) || dateVol <= today) {
      setError(t('voy_val_vol_date_passee'));
      return;
    }
    for (const mission of missions) {
      if (!mission.date_limite) continue;
      const raw = String(mission.date_limite);
      const limite = raw.length <= 10 ? new Date(`${raw}T23:59:59`) : new Date(raw);
      if (Number.isFinite(limite.getTime()) && dateVol > limite) {
        setError(t('voy_val_vol_date_apres', { titre: mission.livre || t('mission_livre_defaut') }));
        return;
      }
    }
    if (!documentVol) {
      setError(t('voy_val_vol_manquant'));
      return;
    }
    setStep(3);
  };

  const submit = async () => {
    if (!confirmed || loading) return;
    setLoading(true);
    setError('');
    try {
      const upload = await base44.integrations.Core.UploadFile({ file: documentVol });
      const confirmationUrl = upload?.file_url || upload?.url || '';
      if (!confirmationUrl) throw new Error(t('voy_val_vol_manquant'));
      const isbn_par_mission = Object.fromEntries(missions.map((mission) => [mission.id, normalizeIsbn(isbnValues[mission.id] || '')]));
      const response = await base44.functions.invoke('validerMissionsVoyageur', {
        action: 'soumettre',
        mission_ids: missions.map((mission) => mission.id),
        isbn_par_mission,
        vol: {
          depart_ville: volForm.depart_ville.trim(),
          arrivee_ville: volForm.arrivee_ville.trim(),
          date_vol: volForm.date_vol,
          numero_vol: volForm.numero_vol.trim(),
          passager: volForm.passager.trim(),
          confirmation_vol_url: confirmationUrl,
          confirmation_vol_nom: documentVol.name,
        },
      });
      if (response?.data?.error) throw new Error(response.data.error);
      setSent(true);
    } catch (err) {
      const message = err?.response?.data?.error || err?.data?.error || err?.message;
      setError(message || t('voy_val_erreur'));
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%', boxSizing: 'border-box', padding: '10px 12px',
    background: '#FFFAF0', border: '1.5px solid var(--bordero-line-strong)',
    borderRadius: 10, fontFamily: FONT_UI, fontSize: 13, color: 'var(--encre)',
  };
  const labelStyle = {
    display: 'block', fontFamily: FONT_UI, fontSize: 9, fontWeight: 700,
    letterSpacing: 1.6, textTransform: 'uppercase', color: 'var(--encre-douce)', marginBottom: 5,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('voy_val_titre')}
      onClick={(e) => e.target === e.currentTarget && !loading && onClose?.()}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(26,16,8,0.78)', zIndex: 1100,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
    >
      <div style={{
        background: 'var(--creme)', width: '100%', maxWidth: 560, maxHeight: '92vh', overflowY: 'auto',
        borderRadius: 18, borderTop: '3px solid var(--bordeaux)', padding: 22, position: 'relative',
        paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))',
      }}>
        {sent ? (
          <div style={{ textAlign: 'center', padding: '14px 0' }}>
            <div style={{ fontSize: 48, marginBottom: 10 }}>⏳</div>
            <div style={{ fontFamily: FONT_UI, fontSize: 10, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 6 }}>
              {t('voy_val_en_attente_eyebrow')}
            </div>
            <h2 style={{ margin: '0 0 8px', fontFamily: FONT_DISPLAY, fontSize: 24, color: 'var(--bordeaux-dark)' }}>{t('voy_val_en_attente_titre')}</h2>
            <p style={{ fontFamily: FONT_BODY, fontSize: 16, lineHeight: 1.5, color: 'var(--encre-douce)', margin: '0 0 18px' }}>
              {t('voy_val_en_attente_desc')}
            </p>
            <button type="button" onClick={() => onSubmitted?.()} className="bordero-action-primary" style={{ width: '100%', minHeight: 46, padding: '12px 16px', fontSize: 11 }}>
              {t('voy_val_fermer')}
            </button>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
              <div>
                <div style={{ fontFamily: FONT_UI, fontSize: 9, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)' }}>
                  {t('voy_val_etape_n', { n: step })}
                </div>
                <h2 style={{ margin: '4px 0 0', fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 700, color: 'var(--bordeaux-dark)', lineHeight: 1.1 }}>
                  {t('voy_val_titre')}
                </h2>
                <p style={{ margin: '4px 0 0', fontFamily: FONT_BODY, fontSize: 14, color: 'var(--encre-douce)' }}>
                  {t('voy_val_sous_titre')}
                </p>
              </div>
              <button type="button" onClick={onClose} disabled={loading} aria-label={t('voy_val_fermer')} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--bordeaux)', padding: 4 }}>✕</button>
            </div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 18 }}>
              {STEPS.map((item) => (
                <div key={item.n} style={{ flex: 1 }}>
                  <div style={{ height: 4, borderRadius: 4, background: item.n <= step ? 'var(--bordeaux)' : 'rgba(26,16,8,0.14)' }} />
                  <div style={{ fontFamily: FONT_UI, fontSize: 8, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', marginTop: 5, color: item.n === step ? 'var(--bordeaux)' : 'var(--encre-douce)' }}>
                    {item.n}/3 {t(item.key)}
                  </div>
                </div>
              ))}
            </div>

            {step === 1 && (
              <div>
                <div style={{ fontFamily: FONT_UI, fontSize: 10, fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', color: 'var(--encre-douce)', marginBottom: 10 }}>
                  {t('voy_val_livres_progression', { done: doneCount, total: missions.length })}
                </div>
                {missions.map((mission) => {
                  const status = statuses[mission.id] || { ok: false, state: 'todo' };
                  const borderColor = status.ok ? 'var(--statut-valide)' : status.state === 'todo' ? 'var(--bordero-line)' : '#b41414';
                  return (
                    <div key={mission.id} style={{ background: 'var(--bordero-surface-strong)', border: `1.5px solid ${borderColor}`, borderRadius: 12, padding: 12, marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 700, color: 'var(--encre)', lineHeight: 1.2 }}>{mission.livre || t('mission_livre_defaut')}</div>
                          <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: 'var(--encre-douce)' }}>
                            {[mission.auteur, mission.ville || mission.ville_destination].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <span style={{
                          flexShrink: 0, fontFamily: FONT_UI, fontSize: 8, fontWeight: 800, letterSpacing: 1, textTransform: 'uppercase',
                          padding: '4px 8px', borderRadius: 999, border: `1px solid ${borderColor}`,
                          color: status.ok ? 'var(--statut-valide)' : status.state === 'todo' ? 'var(--encre-douce)' : '#b41414',
                        }}>
                          {status.ok ? t('voy_val_isbn_verifie') : status.state === 'todo' ? t('voy_val_isbn_a_scanner') : t('voy_val_isbn_non_conforme')}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 10 }}>
                        <button
                          type="button"
                          onClick={() => setScanningMission(mission)}
                          className="bordero-action-primary"
                          style={{ minHeight: 40, padding: '9px 14px', fontSize: 10 }}
                        >
                          📷 {t('voy_val_scanner_isbn')}
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`${t('voy_val_saisir_isbn')} — ${mission.livre || ''}`}
                          placeholder={t('voy_val_saisir_isbn')}
                          value={isbnValues[mission.id] || ''}
                          onChange={(e) => { setIsbnValues((prev) => ({ ...prev, [mission.id]: e.target.value })); setError(''); }}
                          style={{ ...inputStyle, flex: 1, minWidth: 170, padding: '9px 11px', fontFamily: "'Inter', monospace" }}
                        />
                      </div>
                      {status.message && (
                        <div role="alert" style={{ fontFamily: FONT_BODY, fontSize: 13, color: '#b41414', marginTop: 8, lineHeight: 1.4 }}>{status.message}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {step === 2 && (
              <div style={{ display: 'grid', gap: 12 }}>
                <p style={{ margin: 0, fontFamily: FONT_BODY, fontSize: 15, color: 'var(--encre-douce)' }}>{t('voy_val_vol_intro')}</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={labelStyle} htmlFor="val-vol-depart">{t('voy_val_vol_depart')}</label>
                    <input id="val-vol-depart" style={inputStyle} placeholder={t('vol_placeholder_depart')} value={volForm.depart_ville} onChange={(e) => setVolForm((f) => ({ ...f, depart_ville: e.target.value }))} />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="val-vol-arrivee">{t('voy_val_vol_arrivee')}</label>
                    <input id="val-vol-arrivee" style={inputStyle} placeholder={t('vol_placeholder_arrivee')} value={volForm.arrivee_ville} onChange={(e) => setVolForm((f) => ({ ...f, arrivee_ville: e.target.value }))} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={labelStyle} htmlFor="val-vol-date">{t('voy_val_vol_date')}</label>
                    <input id="val-vol-date" type="date" style={inputStyle} value={volForm.date_vol} onChange={(e) => setVolForm((f) => ({ ...f, date_vol: e.target.value }))} />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="val-vol-numero">{t('voy_val_vol_numero')}</label>
                    <input id="val-vol-numero" style={inputStyle} placeholder="AF038" value={volForm.numero_vol} onChange={(e) => setVolForm((f) => ({ ...f, numero_vol: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label style={labelStyle} htmlFor="val-vol-passager">{t('voy_val_vol_passager')}</label>
                  <input id="val-vol-passager" style={inputStyle} value={volForm.passager} onChange={(e) => setVolForm((f) => ({ ...f, passager: e.target.value }))} />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="val-vol-fichier">{t('voy_val_vol_fichier')}</label>
                  <input
                    id="val-vol-fichier"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    onChange={(e) => { setDocumentVol(e.target.files?.[0] || null); setError(''); }}
                    style={{ ...inputStyle, padding: 8 }}
                  />
                  {documentVol && (
                    <div style={{ fontFamily: FONT_UI, fontSize: 11, color: 'var(--statut-valide)', marginTop: 6 }}>
                      {t('voy_val_vol_fichier_choisi', { name: documentVol.name })}
                    </div>
                  )}
                </div>
                <div style={{ background: 'rgba(110,30,46,0.05)', borderLeft: '3px solid var(--bordeaux)', padding: '9px 12px', fontFamily: FONT_BODY, fontStyle: 'italic', fontSize: 13, color: 'var(--encre-douce)', lineHeight: 1.45 }}>
                  {t('voy_val_vol_confidentialite')}
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <div style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 12, padding: 14, marginBottom: 12 }}>
                  <div style={{ fontFamily: FONT_UI, fontSize: 9, fontWeight: 800, letterSpacing: 1.6, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 8 }}>
                    {t('voy_val_recap_livres')}
                  </div>
                  {missions.map((mission) => (
                    <div key={mission.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderBottom: '1px dashed rgba(26,16,8,0.12)' }}>
                      <div>
                        <div style={{ fontFamily: FONT_BODY, fontWeight: 700, fontSize: 15, color: 'var(--encre)' }}>« {mission.livre || t('mission_livre_defaut')} »</div>
                        <div style={{ fontFamily: FONT_UI, fontSize: 10, color: 'var(--encre-douce)' }}>ISBN vérifié · {normalizeIsbn(isbnValues[mission.id] || '')}</div>
                      </div>
                      <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: 'var(--encre-douce)', textAlign: 'right' }}>{mission.ville || mission.ville_destination}</div>
                    </div>
                  ))}
                </div>
                <div style={{ background: 'var(--bordero-surface-strong)', border: '1px solid var(--bordero-line)', borderRadius: 12, padding: 14, marginBottom: 12 }}>
                  <div style={{ fontFamily: FONT_UI, fontSize: 9, fontWeight: 800, letterSpacing: 1.6, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 8 }}>
                    ✈️ {t('voy_val_recap_vol')}
                  </div>
                  <div style={{ fontFamily: FONT_DISPLAY, fontSize: 17, fontWeight: 700, color: 'var(--encre)' }}>
                    {volForm.depart_ville} → {volForm.arrivee_ville}
                  </div>
                  <div style={{ fontFamily: FONT_BODY, fontSize: 14, color: 'var(--encre-douce)', marginTop: 2 }}>
                    {new Date(`${volForm.date_vol}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
                    {volForm.numero_vol ? ` · ${volForm.numero_vol}` : ''}
                  </div>
                  {documentVol && (
                    <div style={{ fontFamily: FONT_UI, fontSize: 11, color: 'var(--statut-valide)', marginTop: 6 }}>📎 {documentVol.name}</div>
                  )}
                </div>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontFamily: FONT_BODY, fontSize: 15, color: 'var(--encre)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} style={{ marginTop: 4, width: 18, height: 18, accentColor: 'var(--bordeaux)' }} />
                  <span>{t('voy_val_recap_confirm')}</span>
                </label>
              </div>
            )}

            {error && (
              <div role="alert" className="bordero-note" data-tone="alerte" style={{ marginTop: 12 }}>{error}</div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              {step > 1 && (
                <button type="button" onClick={() => { setError(''); setStep(step - 1); }} disabled={loading} className="bordero-action-secondary" style={{ flex: 1, minHeight: 46, padding: '12px 14px', fontSize: 11 }}>
                  {t('voy_val_retour')}
                </button>
              )}
              {step === 1 && (
                <button type="button" onClick={goToFlight} className="bordero-action-primary" style={{ flex: 1, minHeight: 46, padding: '12px 14px', fontSize: 11 }}>
                  {t('voy_val_continuer')}
                </button>
              )}
              {step === 2 && (
                <button type="button" onClick={validateFlight} className="bordero-action-primary" style={{ flex: 1, minHeight: 46, padding: '12px 14px', fontSize: 11 }}>
                  {t('voy_val_continuer')}
                </button>
              )}
              {step === 3 && (
                <button type="button" onClick={submit} disabled={!confirmed || loading} className="bordero-action-primary" style={{ flex: 1, minHeight: 46, padding: '12px 14px', fontSize: 11, opacity: !confirmed || loading ? 0.5 : 1 }}>
                  {loading ? t('voy_val_envoi') : t('voy_val_envoyer')}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {scanningMission && (
        <ISBNScanner
          onResult={(value) => {
            setIsbnValues((prev) => ({ ...prev, [scanningMission.id]: value }));
            setScanningMission(null);
            setError('');
          }}
          onClose={() => setScanningMission(null)}
        />
      )}
    </div>
  );
}
