import React, { useState } from 'react';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

const MOTIFS = [
  { id: 'horaires', labelKey: 'rel_report_reason_late' },
  { id: 'agressif', labelKey: 'rel_report_reason_aggressive' },
  { id: 'livre_abime', labelKey: 'rel_report_reason_damaged' },
  { id: 'no_show', labelKey: 'rel_report_reason_noshow' },
  { id: 'autre', labelKey: 'rel_report_reason_other' },
];

export default function SignalementPanel({ data, onBack, onClose }) {
  const { t } = useLang();
  const [selected, setSelected] = useState(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSend = () => {
    if (!selected) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSent(true);
    }, 1000);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 101,
      background: 'var(--creme)',
      display: 'flex', flexDirection: 'column',
      padding: '30px 20px',
      maxWidth: 480, margin: '0 auto'
    }}>
      <button onClick={onBack} style={{
        display: 'flex', alignItems: 'center', gap: 8,
        background: 'none', border: 'none', cursor: 'pointer',
        fontFamily: 'Special Elite, monospace', fontSize: 11,
        letterSpacing: 2, textTransform: 'uppercase',
        color: 'rgba(26,16,8,0.5)', marginBottom: 24, padding: 0
      }}>
        <ArrowLeft size={14} /> {t('rel_report_back')}
      </button>

      <div style={{
        background: 'rgba(128,0,32,0.08)', border: '1px dashed #800020',
        padding: '12px 16px', marginBottom: 24, display: 'flex', gap: 10, alignItems: 'flex-start'
      }}>
        <AlertTriangle size={16} color="#800020" style={{ marginTop: 2, flexShrink: 0 }} />
        <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, lineHeight: 1.7, color: 'var(--encre)' }}>
          {t('rel_report_warning_before')}<strong>{t('rel_report_warning_strong')}</strong>{t('rel_report_warning_after')}
        </div>
      </div>

      <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
        {t('rel_report_title')}
      </div>
      <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, color: 'rgba(26,16,8,0.5)', marginBottom: 24, letterSpacing: 1 }}>
        {data.utilisateur} · {t('rel_report_ref', { ref: data.ref })}
      </div>

      {!sent ? (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
            {MOTIFS.map(m => (
              <button
                key={m.id}
                onClick={() => setSelected(m.id)}
                style={{
                  background: selected === m.id ? 'rgba(128,0,32,0.08)' : 'transparent',
                  border: selected === m.id ? '1.5px solid #800020' : '1px dashed rgba(26,16,8,0.25)',
                  padding: '12px 16px', textAlign: 'left', cursor: 'pointer',
                  fontFamily: 'Special Elite, monospace', fontSize: 13,
                  color: selected === m.id ? '#800020' : 'var(--encre)',
                  transition: 'all 0.15s', display: 'flex', alignItems: 'center', gap: 10
                }}
              >
                <span style={{
                  width: 14, height: 14, borderRadius: '50%', flexShrink: 0,
                  border: selected === m.id ? '4px solid #800020' : '1.5px solid rgba(26,16,8,0.3)',
                  transition: 'all 0.15s'
                }} />
                {t(m.labelKey)}
              </button>
            ))}
          </div>

          <button
            onClick={handleSend}
            disabled={!selected || loading}
            style={{
              background: selected ? '#800020' : 'rgba(26,16,8,0.1)',
              color: selected ? '#FDFCF0' : 'rgba(26,16,8,0.4)',
              border: 'none', padding: '14px 24px', width: '100%',
              fontFamily: 'Special Elite, monospace', fontSize: 11,
              letterSpacing: 3, textTransform: 'uppercase', cursor: selected ? 'pointer' : 'not-allowed',
              transition: 'all 0.2s'
            }}
          >
            {loading ? t('rel_report_sending') : t('rel_report_send')}
          </button>
        </>
      ) : (
        <div style={{ textAlign: 'center', paddingTop: 40 }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>✓</div>
          <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, fontWeight: 700, marginBottom: 8, color: '#800020' }}>
            {t('rel_report_sent_title')}
          </div>
          <div style={{ fontFamily: 'Special Elite, monospace', fontSize: 11, color: 'rgba(26,16,8,0.5)', lineHeight: 1.8, marginBottom: 28 }}>
            {t('rel_report_sent_alerted')}<br />{t('rel_report_sent_thanks')}
          </div>
          <button onClick={onClose} style={{
            background: 'transparent', border: '1px dashed rgba(26,16,8,0.3)',
            padding: '10px 20px', fontFamily: 'Special Elite, monospace',
            fontSize: 11, letterSpacing: 2, textTransform: 'uppercase',
            cursor: 'pointer', color: 'var(--encre)'
          }}>
            {t('rel_report_close')}
          </button>
        </div>
      )}
    </div>
  );
}
