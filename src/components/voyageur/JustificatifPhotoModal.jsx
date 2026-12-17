import React, { useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

export default function JustificatifPhotoModal({ mission, onClose, onSaved }) {
  const { t } = useLang();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(mission?.justificatif_photo_preview || '');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const pickFile = (e) => {
    const nextFile = e.target.files?.[0];
    if (!nextFile) return;
    setFile(nextFile);
    setDone(false);
    setError('');
    const reader = new FileReader();
    reader.onload = event => setPreview(event.target.result);
    reader.readAsDataURL(nextFile);
  };

  const savePhoto = async () => {
    if (!file || saving) return;
    setSaving(true);
    setError('');
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const updated = await base44.entities.MissionVoyageur.update(mission.id, {
        justificatif_photo_uri: file_uri,
        justificatif_photo_nom: file.name,
        justificatif_photo_date: new Date().toISOString(),
      });
      setDone(true);
      onSaved?.(updated);
    } catch (e) {
      setError(t('shr_justif_erreur'));
    }
    setSaving(false);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(26,16,8,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ width: '100%', maxWidth: 440, background: 'var(--creme)', border: '2px solid #6E1E2E', padding: 20, boxShadow: '6px 6px 0 rgba(110,30,46,0.25)' }}>
        <div className="font-special" style={{ fontSize: 12, letterSpacing: 3, textTransform: 'uppercase', color: '#6E1E2E', marginBottom: 6 }}>{t('shr_justif_titre')}</div>
        <div className="font-fell" style={{ fontStyle: 'italic', fontSize: 13, color: 'rgba(26,16,8,0.58)', marginBottom: 16 }}>{mission?.livre || t('shr_justif_mission_defaut')}</div>
        <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={pickFile} style={{ display: 'none' }} />
        <button type="button" onClick={() => inputRef.current?.click()} className="font-special" style={{ width: '100%', minHeight: 150, border: '2px dashed rgba(110,30,46,0.42)', background: 'var(--papier)', color: '#6E1E2E', padding: 14, cursor: 'pointer', letterSpacing: 2, textTransform: 'uppercase', fontSize: 11 }}>
          {preview ? <img src={preview} alt={t('shr_justif_alt')} style={{ maxHeight: 180, maxWidth: '100%', objectFit: 'contain' }} /> : t('shr_justif_prendre')}
        </button>
        {done && <div className="font-fell" style={{ marginTop: 12, fontSize: 13, fontStyle: 'italic', color: 'var(--statut-valide)' }}>{t('shr_justif_ajoutee')}</div>}
        {error && <div className="font-fell" style={{ marginTop: 12, fontSize: 13, fontStyle: 'italic', color: 'var(--statut-alerte)' }}>{error}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
          <button type="button" onClick={() => { setFile(null); setPreview(''); setDone(false); setError(''); inputRef.current?.click(); }} className="font-special" style={{ background: 'transparent', color: '#6E1E2E', border: '1.5px dashed #6E1E2E', padding: '12px 10px', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' }}>{t('shr_justif_recommencer')}</button>
          <button type="button" onClick={done ? onClose : savePhoto} disabled={!file && !done} className="font-special" style={{ background: file || done ? 'var(--cta-orange)' : 'rgba(26,16,8,0.14)', color: file || done ? 'var(--cta-foreground)' : 'rgba(26,16,8,0.38)', border: 'none', padding: '12px 10px', fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' }}>{saving ? t('shr_justif_envoi') : done ? t('shr_justif_fermer') : t('shr_justif_enregistrer')}</button>
        </div>
      </div>
    </div>
  );
}
