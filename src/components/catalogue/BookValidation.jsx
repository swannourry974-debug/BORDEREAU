import React, { useState } from 'react';
import CouponButton from '@/components/shared/CouponButton';
import ZoneSelector from '@/components/catalogue/ZoneSelector';
import VentilationCard from '@/components/catalogue/VentilationCard';
import SuiviFacturationChoice from '@/components/catalogue/SuiviFacturationChoice';
import { base44 } from '@/api/base44Client';
import { ZONES, POIDS_FORMAT, genererCodeSecret } from '@/lib/tarifsConfig';
import { getComparativeSavings } from '@/lib/comparativeRates';
import { useLang } from '@/lib/LangContext';

const POIDS = POIDS_FORMAT;
const SEUIL_ALERTE_PAGES = 400;

function AlertePoids({ format, pages }) {
  const { t } = useLang();
  if (!pages) return null;
  const attendu = format === 'Poche' ? 200 : 550;
  const calcule = Math.round(pages * 1.2);
  if (Math.abs(calcule - attendu) < 150) return null;

  return (
    <div style={{
      background: 'rgba(128,0,32,0.08)', border: '1px dashed var(--bordeaux)',
      padding: '10px 14px', marginBottom: 14, fontFamily: 'IM Fell English, serif',
      fontStyle: 'italic', fontSize: 12, color: 'var(--bordeaux)', lineHeight: 1.6,
    }}>
      {t('cat_weight_warning', { pages, g: calcule, format })}
    </div>
  );
}

export default function BookValidation({ book, zone: zoneProp, onConfirm, onCancel }) {
  const { t } = useLang();
  const FORMAT_LABELS = { Poche: t('cat_format_poche'), Broché: t('cat_format_broche'), BD: t('cat_format_bd'), Relié: t('cat_format_relie') };
  const [format, setFormat] = useState(book?.type === 'Broché' ? 'Broché' : 'Poche');
  const [prix, setPrix] = useState(book?.priceVal || '');
  const [condition, setCondition] = useState('neuf');
  const [modeLivraison, setModeLivraison] = useState('express');
  const [suiviMode, setSuiviMode] = useState('application');
  const [loading, setLoading] = useState(false);

  // Zone : utiliser la prop si fournie, sinon demander à l'utilisateur
  const defaultZone = zoneProp
    ? Object.values(ZONES).find(z => z.id === zoneProp?.id || z.label === zoneProp?.zone_nom) || ZONES.INTERNATIONAL
    : null;
  const [selectedZone, setSelectedZone] = useState(defaultZone);
  const [showZoneSelector, setShowZoneSelector] = useState(!defaultZone);

  const zone = selectedZone;
  const fraisService = zone
    ? (modeLivraison === 'express' ? zone.express.prix_client : zone.collectif.cout_moyen_livre)
    : 0;

  const poids = POIDS[format] || 200;
  const prixNum = parseFloat(String(prix).replace(',', '.')) || 0;
  const total = (prixNum + fraisService).toFixed(2);
  const comparative = zone ? getComparativeSavings(zone.label, fraisService) : null;

  const handleConfirm = async () => {
    if (!zone) {
      alert(t('cat_alert_select_zone'));
      return;
    }
    if (!prixNum || prixNum < 1) {
      alert(t('cat_alert_give_price'));
      return;
    }
    setLoading(true);
    try {
      const codeSecret = genererCodeSecret();
      const user = await base44.auth.me().catch(() => null);
      const commande = await base44.entities.Commande.create({
        lecteur_email: user?.email || '',
        livre_titre: book.title,
        livre_auteur: book.author,
        livre_type: format,
        code_barre_isbn: book.isbn || '',
        mode_livraison: modeLivraison,
        montant_paye: parseFloat(total),
        statut: 'en_attente_paiement',
        suivi_facturation_mode: suiviMode,
        suivi_active: true,
        facture_reference: `BORD-${new Date().getFullYear()}-${codeSecret}`,
        facture_emise_le: new Date().toISOString(),
        zone_nom: zone.label,
        zone_id: zone.id,
        notes: `Prix achat: ${prixNum}€ · Format: ${format} · Poids: ~${poids}g · Condition: ${condition} · Code: ${codeSecret}`,
        prix_livre_neuf: prixNum,
        frais_port_ref: comparative?.bestAlternative || 0,
        frais_bordereau: fraisService,
        economie_realisee: comparative?.savings || 0,
        code_secret: codeSecret,
      });
      await base44.functions.invoke('genererQrCommande', { commande_id: commande.id }).catch(() => null);
      onConfirm({ book, format, prix: prixNum, total, poids, zone, modeLivraison, suiviMode, codeSecret, commandeId: commande.id });
    } catch (e) {
      alert(t('cat_alert_order_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: 'var(--papier)', border: '2px solid var(--encre)', padding: 20, marginBottom: 16, position: 'relative', boxShadow: '5px 5px 0 rgba(26,16,8,0.15)' }}>
      {/* Titre */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 3, textTransform: 'uppercase', color: 'hsl(var(--muted-foreground))', marginBottom: 4 }}>
            {t('cat_validate_order')}
          </div>
          <div style={{ fontFamily: 'Playfair Display, serif', fontWeight: 700, fontSize: 16, color: 'var(--encre)' }}>
            {book?.title}
          </div>
          <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 13, color: 'var(--sepia)' }}>
            {book?.author}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', padding: '3px 7px', border: '1px solid var(--encre)' }}>
              {t('cat_format_value', { format: FORMAT_LABELS[book?.type || format] || (book?.type || format) })}
            </span>
            <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', padding: '3px 7px', border: '1px solid var(--bordeaux)', color: 'var(--bordeaux)' }}>
              {t('cat_google_price_value', { price: book?.price || (prix ? `${String(prix).replace('.', ',')} €` : '—') })}
            </span>
          </div>
        </div>
        {(book?.coverUrl || book?.coverId) && (
          <img
            src={book.coverUrl || `https://covers.openlibrary.org/b/id/${book.coverId}-M.jpg`}
            alt={book.title}
            style={{ width: 52, height: 72, objectFit: 'cover', border: '1px solid hsl(var(--border))', flexShrink: 0 }}
          />
        )}
      </div>

      {/* Sélecteur de zone */}
      {showZoneSelector ? (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'hsl(var(--muted-foreground))', marginBottom: 8 }}>
            {t('cat_destination_zone')}
          </div>
          <ZoneSelector selected={selectedZone?.id} onSelect={z => { setSelectedZone(z); setShowZoneSelector(false); }} mode={modeLivraison} />
        </div>
      ) : zone && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, padding: '8px 12px', background: 'rgba(26,16,8,0.04)', border: '1px dashed hsl(var(--border))' }}>
          <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, letterSpacing: 1 }}>
            {zone.emoji} {zone.label} · {modeLivraison === 'express' ? `${zone.express.prix_client.toFixed(2)} €` : `~${zone.collectif.cout_moyen_livre.toFixed(2)} €`}
          </span>
          <button onClick={() => setShowZoneSelector(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Special Elite, monospace', fontSize: 9, color: 'var(--bordeaux)', letterSpacing: 1 }}>
            {t('cat_change')}
          </button>
        </div>
      )}

      {/* Mode livraison */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'hsl(var(--muted-foreground))', marginBottom: 8 }}>
          {t('cat_delivery_mode')}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[['express', t('cat_transit_express'), t('cat_traveler_individual')], ['collectif', t('cat_transit_collectif'), t('cat_grouped_trunk')]].map(([val, label, sub]) => (
            <button key={val} onClick={() => setModeLivraison(val)} style={{
              flex: 1, padding: '10px 8px', border: modeLivraison === val ? '2px solid var(--bordeaux)' : '1px dashed hsl(var(--border))',
              background: modeLivraison === val ? 'rgba(128,0,32,0.07)' : 'transparent',
              color: modeLivraison === val ? 'var(--bordeaux)' : 'hsl(var(--muted-foreground))',
              cursor: 'pointer', textAlign: 'center',
            }}>
              <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, letterSpacing: 1 }}>{label}</div>
              <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 10, marginTop: 2 }}>{sub}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Ventilation des frais */}
      {zone && <VentilationCard zone={zone} mode={modeLivraison} />}

      {/* ISBN */}
      {book?.isbn && (
        <div style={{ fontFamily: 'monospace', fontSize: 11, color: 'hsl(var(--muted-foreground))', marginBottom: 14, letterSpacing: 1 }}>
          ISBN : {book.isbn}
        </div>
      )}

      {/* Alerte poids hors norme */}
      <AlertePoids format={format} pages={book?.pages} />

      {/* Format */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'hsl(var(--muted-foreground))', marginBottom: 8 }}>
          {t('cat_book_format')}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['Poche', 'Broché', 'BD', 'Relié'].map(f => (
            <button key={f} onClick={() => setFormat(f)} style={{
              flex: 1, padding: '8px 4px', border: format === f ? '2px solid var(--bordeaux)' : '1px dashed hsl(var(--border))',
              background: format === f ? 'rgba(128,0,32,0.08)' : 'transparent',
              color: format === f ? 'var(--bordeaux)' : 'hsl(var(--muted-foreground))',
              fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1,
              cursor: 'pointer', textTransform: 'uppercase', transition: 'all 0.15s',
            }}>
              {FORMAT_LABELS[f] || f}
            </button>
          ))}
        </div>
        <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'hsl(var(--muted-foreground))', marginTop: 4 }}>
          {t('cat_estimated_weight', { n: POIDS[format] })}
        </div>
      </div>

      {/* Condition */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'hsl(var(--muted-foreground))', marginBottom: 6 }}>
          {t('cat_book_condition')}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setCondition('neuf')} style={{
            flex: 1, padding: '8px 4px', border: condition === 'neuf' ? '2px solid var(--bordeaux)' : '1px dashed hsl(var(--border))',
            background: condition === 'neuf' ? 'rgba(128,0,32,0.08)' : 'transparent',
            color: condition === 'neuf' ? 'var(--bordeaux)' : 'hsl(var(--muted-foreground))',
            fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1, cursor: 'pointer', textTransform: 'uppercase',
          }}>
            {t('cat_condition_new')}
          </button>
          <button onClick={() => setCondition('occasion')} disabled style={{
            flex: 1, padding: '8px 4px', border: '1px dashed hsl(var(--border))',
            background: 'transparent', color: 'hsl(var(--muted-foreground))', opacity: 0.4,
            fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1, cursor: 'not-allowed', textTransform: 'uppercase',
          }}>
            {t('cat_condition_used')}
          </button>
        </div>
        <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'hsl(var(--muted-foreground))', marginTop: 4 }}>
          {t('cat_condition_note')}
        </div>
      </div>

      {/* Prix TTC (Loi Lang) */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'hsl(var(--muted-foreground))', marginBottom: 6 }}>
          {t('cat_price_ttc')}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="number"
            min="1"
            step="0.01"
            value={prix}
            onChange={e => setPrix(e.target.value)}
            placeholder="9,90"
            style={{
              flex: 1, padding: '10px 12px', fontFamily: 'Playfair Display, serif',
              fontSize: 18, fontWeight: 700, color: 'var(--encre)',
              background: 'var(--creme)', border: '1.5px solid hsl(var(--border))',
              outline: 'none', textAlign: 'right',
            }}
          />
          <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 16, color: 'var(--encre)' }}>€</span>
        </div>
        <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 11, color: 'hsl(var(--muted-foreground))', marginTop: 4 }}>
          {t('cat_price_ttc_note')}
        </div>
      </div>

      {comparative && (
        <div style={{ background: 'rgba(45,106,45,0.08)', border: '1.5px solid rgba(45,106,45,0.35)', padding: '10px 12px', marginBottom: 16 }}>
          <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: '#2d6a2d', marginBottom: 4 }}>
            {t('cat_comparative_gain')}
          </div>
          <div style={{ fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 12, color: 'var(--encre)', lineHeight: 1.6 }}>
            {t('cat_comparative_estimated_before')} <strong>{comparative.savings.toFixed(0)} €</strong> {t('cat_comparative_vs_cheapest_after', { alt: comparative.bestAlternative.toFixed(2) })}
          </div>
        </div>
      )}

      <SuiviFacturationChoice value={suiviMode} onChange={setSuiviMode} />

      {/* Total dynamique */}
      <div style={{ borderTop: '1.5px dashed rgba(26,16,8,0.2)', paddingTop: 14, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, color: 'hsl(var(--muted-foreground))', letterSpacing: 1 }}>{t('cat_price_book')}</span>
          <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 13 }}>{prixNum ? `${prixNum.toFixed(2)} €` : '—'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, color: 'hsl(var(--muted-foreground))', letterSpacing: 1 }}>
            {t('cat_delivery_fees', { mode: modeLivraison === 'express' ? t('cat_express') : t('cat_collectif') })} {comparative ? t('cat_estimated_gain_inline', { n: comparative.savings.toFixed(0) }) : ''}
          </span>
          <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 13 }}>{fraisService.toFixed(2)} €</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid hsl(var(--border))', paddingTop: 8, marginTop: 4 }}>
          <span style={{ fontFamily: 'Special Elite, monospace', fontSize: 13, letterSpacing: 2, textTransform: 'uppercase' }}>{t('cat_total_escrow')}</span>
          <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 24, fontWeight: 700, color: 'var(--bordeaux)' }}>{prixNum ? `${total} €` : '—'}</span>
        </div>
      </div>

      {/* Boutons */}
      <div style={{ display: 'flex', gap: 10 }}>
        <CouponButton onClick={handleConfirm} disabled={loading} style={{ flex: 1 }}>
          {loading ? '⟳ ...' : t('cat_confirm_pay')}
        </CouponButton>
        <CouponButton secondary onClick={onCancel}>{t('cat_cancel')}</CouponButton>
      </div>
    </div>
  );
}