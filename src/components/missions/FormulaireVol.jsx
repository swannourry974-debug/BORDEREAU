import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

export default function FormulaireVol({ user, onVolDeclare }) {
  const { t } = useLang();
  const [form, setForm] = useState({ depart_ville: '', arrivee_ville: '', date_vol: '' });
  const [documentVol, setDocumentVol] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async () => {
    setMessage('');
    if (!form.depart_ville || !form.arrivee_ville || !form.date_vol || !documentVol) return;
    if (new Date(`${form.date_vol}T00:00:00`) <= new Date(new Date().setHours(0, 0, 0, 0))) {
      setMessage(t('vol_erreur_futur'));
      return;
    }
    if (user?.voyageur_bloque || user?.voyageur_validation_status === 'bloque') {
      setMessage(t('vol_erreur_bloque'));
      return;
    }
    setLoading(true);
    try {
      const anciensVoyages = await base44.entities.Voyage.filter({ voyageur_email: user?.email || '' });
      const tentatives = Math.max(user?.voyageur_tentatives_validation || 0, anciensVoyages?.length || 0);
      if (tentatives >= 6 || anciensVoyages.some(v => v.validation_admin === 'bloque')) {
        await base44.auth.updateMe({ voyageur_validation_status: 'bloque', voyageur_bloque: true, voyageur_tentatives_validation: tentatives });
        setMessage(t('vol_erreur_bloque_6'));
        setLoading(false);
        return;
      }
      const upload = await base44.integrations.Core.UploadFile({ file: documentVol });
      const voyage = await base44.entities.Voyage.create({
        ...form,
        voyageur_email: user?.email || '',
        confirmation_vol_url: upload.file_url,
        confirmation_vol_nom: documentVol.name,
        validation_admin: 'en_attente',
        tentative_validation: tentatives + 1,
        actif: false,
      });
      await base44.auth.updateMe({ voyageur_validation_status: 'en_attente', voyageur_valide: false, voyageur_tentatives_validation: tentatives + 1, voyageur_bloque: false });
      setSuccess(true);
      onVolDeclare && onVolDeclare(voyage);
    } catch (e) {
      alert(t('vol_erreur_envoi'));
    } finally {
      setLoading(false);
    }
  };

  /** @type {import('react').CSSProperties} */
  const inputStyle = { width: '100%', padding: '10px 12px', background: 'var(--bordero-surface-strong)', border: '1.5px solid var(--bordero-line-strong)', fontFamily: "'Inter', sans-serif", fontSize: 13, color: 'var(--encre)', outline: 'none', boxSizing: 'border-box', marginBottom: 12 };
  /** @type {import('react').CSSProperties} */
  const labelStyle = { fontFamily: "'Inter', sans-serif", fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--encre-douce)', marginBottom: 5, display: 'block' };

  if (success) {
    return (
      <div className="bordero-note" data-tone="valide" style={{ padding: 20, textAlign: 'center' }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
        <div className="bordero-title" style={{ fontSize: 16, marginBottom: 4 }}>{t('vol_envoye_titre')}</div>
        <div className="bordero-copy" style={{ fontSize: 13, marginBottom: 14, color: 'inherit' }}>
          {t('vol_envoye_desc')}
        </div>
        <button
          type="button"
          onClick={() => { setSuccess(false); setForm({ depart_ville: '', arrivee_ville: '', date_vol: '' }); setDocumentVol(null); }}
          className="bordero-action-secondary bordero-ui"
          style={{ padding: '8px 16px', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' }}
        >
          {t('vol_envoyer_autre')}
        </button>
      </div>
    );
  }

  return (
    <div className="bordero-card p-5">
      <div style={{ fontSize: 32, marginBottom: 12, textAlign: 'center' }}>✈️</div>
      <label style={labelStyle}>{t('vol_ville_depart')}</label>
      <input style={inputStyle} placeholder={t('vol_placeholder_depart')} value={form.depart_ville} onChange={e => setForm(f => ({ ...f, depart_ville: e.target.value }))} />
      <label style={labelStyle}>{t('vol_ville_arrivee')}</label>
      <input style={inputStyle} placeholder={t('vol_placeholder_arrivee')} value={form.arrivee_ville} onChange={e => setForm(f => ({ ...f, arrivee_ville: e.target.value }))} />
      <label style={labelStyle}>{t('vol_date')}</label>
      <input type="date" style={inputStyle} value={form.date_vol} onChange={e => setForm(f => ({ ...f, date_vol: e.target.value }))} />
      <label style={labelStyle}>{t('vol_confirmation')}</label>
      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.eml,.txt" style={inputStyle} onChange={e => setDocumentVol(e.target.files?.[0] || null)} />
      <div className="bordero-copy" style={{ fontSize: 13, marginBottom: 12 }}>
        {t('vol_aide')}
      </div>
      {message && (
        <div className="bordero-note" data-tone="alerte" style={{ marginBottom: 12, fontSize: 13 }}>{message}</div>
      )}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={loading || !form.depart_ville || !form.arrivee_ville || !form.date_vol || !documentVol}
        className="bordero-action-primary w-full text-[11px]"
        style={{ opacity: (!form.depart_ville || !form.arrivee_ville || !form.date_vol || !documentVol) ? 0.5 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
      >
        {loading ? t('vol_envoi') : t('vol_envoyer')}
      </button>
    </div>
  );
}
