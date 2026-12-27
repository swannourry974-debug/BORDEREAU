import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';
import { qrLibreValue } from '../../../base44/shared/qr';

export default function BorderoSecurityPass({ commande }) {
  const { t } = useLang();
  const [secureCommande, setSecureCommande] = useState(commande);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!commande?.id || commande.statut !== 'au_relais') return;
    if (commande.qr_code_token && commande.visuel_bordero_url) return;
    setLoading(true);
    base44.functions.invoke('genererQrCommande', { commande_id: commande.id })
      .then(res => setSecureCommande(res.data.commande || commande))
      .catch(err => setError(err?.response?.data?.error || '__default__'))
      .finally(() => setLoading(false));
  }, [commande?.id]);

  if (commande?.statut !== 'au_relais') return null;
  const token = secureCommande?.qr_code_token;

  return (
    <div style={{ background: 'rgba(128,0,32,0.06)', border: '2px solid var(--bordeaux)', padding: 14, marginBottom: 14 }}>
      <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 8 }}>
        {t('rel_pass_eyebrow')}
      </div>
      {loading && <div className="font-fell italic text-[12px] text-foreground/50">{t('rel_pass_generating')}</div>}
      {error && <div className="font-fell italic text-[12px] text-bordeaux">{error === '__default__' ? t('rel_pass_error') : error}</div>}
      {!loading && secureCommande?.visuel_bordero_url && (
        <img src={secureCommande.visuel_bordero_url} alt={t('rel_pass_image_alt', { serie: secureCommande.visuel_bordero_serie || '' })} style={{ width: '100%', border: '1.5px solid var(--encre)', marginBottom: 12 }} />
      )}
      {!loading && token && (
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ background: '#fff', padding: 10, border: '1.5px solid var(--encre)' }}>
            <QRCodeSVG value={token} size={142} bgColor="#ffffff" fgColor="#1a1008" level="M" />
          </div>
          <div style={{ flex: 1, minWidth: 160 }}>
            <div className="font-playfair" style={{ fontWeight: 700, fontSize: 16 }}>{t('rel_pass_show_qr')}</div>
            <div className="font-fell" style={{ fontStyle: 'italic', fontSize: 12, color: 'rgba(26,16,8,0.6)', lineHeight: 1.6, marginTop: 4 }}>
              {t('rel_pass_badge_desc', { format: secureCommande.format_livre_bordero })} 
            </div>
            <div style={{ fontFamily: 'monospace', fontSize: 10, color: 'rgba(26,16,8,0.45)', marginTop: 8, wordBreak: 'break-all' }}>
              {secureCommande.visuel_bordero_code || secureCommande.visuel_bordero_serie || t('rel_pass_visual_fallback')} · {secureCommande.id}
            </div>
          </div>
        </div>
      )}
      {!loading && secureCommande?.qr_libre_texte && (
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginTop: 14 }}>
          <div style={{ background: '#fff', padding: 10, border: '1.5px solid var(--encre)' }}>
            <QRCodeSVG value={qrLibreValue(secureCommande.id, secureCommande.qr_libre_texte)} size={142} bgColor="#ffffff" fgColor="#1a1008" level="M" />
          </div>
          <div style={{ flex: 1, minWidth: 160 }}>
            <div className="font-playfair" style={{ fontWeight: 700, fontSize: 16 }}>{t('rel_pass_free_qr')}</div>
            <div className="font-fell" style={{ fontStyle: 'italic', fontSize: 12, color: 'rgba(26,16,8,0.6)', lineHeight: 1.6, marginTop: 4, overflowWrap: 'anywhere' }}>
              {secureCommande.qr_libre_texte}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}