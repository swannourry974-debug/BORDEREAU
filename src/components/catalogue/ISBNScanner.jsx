import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { X } from 'lucide-react';
import { extractValidIsbn, isValidIsbn, normalizeIsbn } from '@/lib/isbn';
import { useLang } from '@/lib/LangContext';

export default function ISBNScanner({ onResult, onClose }) {
  const { t } = useLang();
  const scannerRef = useRef(null);
  const fileScannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const startedRef = useRef(false);
  const [error, setError] = useState(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualValue, setManualValue] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);

  useEffect(() => {
    const scannerId = 'isbn-reader';
    let html5Qrcode;
    try {
      html5Qrcode = new Html5Qrcode(scannerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
        ],
        verbose: false,
      });
    } catch {
      setError(t('cat_scanner_camera_unavailable'));
      return;
    }
    scannerRef.current = html5Qrcode;

    html5Qrcode.start(
      { facingMode: 'environment' },
      { fps: 12, qrbox: (width, height) => ({ width: Math.min(300, Math.floor(width * 0.9)), height: Math.min(150, Math.floor(height * 0.45)) }) },
      (decodedText) => {
        const isbn = extractValidIsbn(decodedText);
        if (isbn) {
          if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
          html5Qrcode.stop().catch(() => {}).finally(() => {
            startedRef.current = false;
            onResult(isbn);
          });
        }
      },
      () => {}
    ).then(() => { startedRef.current = true; })
     .catch(() => setError(t('cat_scanner_camera_denied')));

    return () => {
      if (scannerRef.current && startedRef.current) {
        scannerRef.current.stop().catch(() => {});
        startedRef.current = false;
      }
      if (fileScannerRef.current) {
        fileScannerRef.current.clear?.();
      }
    };
  }, []);

  const handleClose = () => {
    if (scannerRef.current && startedRef.current) {
      scannerRef.current.stop().catch(() => {}).finally(onClose);
      startedRef.current = false;
    } else {
      onClose();
    }
  };

  const handleManualSubmit = () => {
    const clean = normalizeIsbn(manualValue);
    if (isValidIsbn(clean)) {
      onResult(clean);
    } else if (manualValue.trim()) {
      onResult(manualValue.trim());
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoLoading(true);
    setError(null);
    if (scannerRef.current && startedRef.current) {
      await scannerRef.current.stop().catch(() => {});
      startedRef.current = false;
    }
    if (!fileScannerRef.current) {
      fileScannerRef.current = new Html5Qrcode('isbn-file-reader', {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
        ],
        verbose: false,
      });
    }
    try {
      const decodedText = await fileScannerRef.current.scanFile(file, true);
      const isbn = extractValidIsbn(decodedText);
      if (isbn) {
        if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
        onResult(isbn);
      } else {
        setError(t('cat_scanner_no_isbn_photo'));
        setManualMode(true);
      }
    } catch {
      setError(t('cat_scanner_no_barcode_photo'));
      setManualMode(true);
    } finally {
      setPhotoLoading(false);
      if (event.target) event.target.value = '';
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(26,16,8,0.95)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
    }}>
      <div id="isbn-file-reader" style={{ position: 'absolute', left: -9999, top: -9999, width: 320, height: 220, overflow: 'hidden', opacity: 0 }} />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        style={{ display: 'none' }}
      />
      <div style={{ width: '100%', maxWidth: 420, padding: '0 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <div style={{ color: '#FDFCF0', fontFamily: 'Special Elite, monospace', fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', opacity: 0.6 }}>
              {t('cat_scanner_eyebrow')}
            </div>
            <div style={{ color: '#FDFCF0', fontFamily: 'Playfair Display, serif', fontSize: 22, fontWeight: 700, marginTop: 2 }}>
              {t('cat_scanner_title')}
            </div>
          </div>
          <button onClick={handleClose} aria-label={t('cat_close')} style={{ color: '#FDFCF0', opacity: 0.7, background: 'none', border: 'none', cursor: 'pointer', padding: 8 }}>
            <X size={24} />
          </button>
        </div>

        {error || manualMode ? (
          <div>
            {error && (
              <div style={{
                background: 'rgba(128,0,32,0.3)', border: '1px dashed #800020',
                padding: '12px 16px', color: '#FDFCF0', fontFamily: 'Special Elite, monospace',
                fontSize: 12, textAlign: 'center', lineHeight: 1.6, marginBottom: 16,
              }}>
                {error}
              </div>
            )}
            <div style={{ color: 'rgba(253,252,240,0.6)', fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 13, marginBottom: 12, textAlign: 'center', lineHeight: 1.6 }}>
              {t('cat_scanner_manual_hint')}<br />{t('cat_scanner_manual_hint_or')}
            </div>
            <input
              autoFocus
              type="text"
              value={manualValue}
              onChange={e => setManualValue(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleManualSubmit()}
              placeholder={t('cat_scanner_placeholder')}
              style={{
                width: '100%', padding: '12px 14px', fontSize: 14,
                background: 'rgba(253,252,240,0.08)', border: '1px solid rgba(253,252,240,0.25)',
                color: '#FDFCF0', fontFamily: 'Georgia, serif', outline: 'none',
                boxSizing: 'border-box', marginBottom: 12,
              }}
            />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button onClick={handleManualSubmit} disabled={!manualValue.trim()} style={{
                flex: '1 1 130px', background: '#800020', color: '#FDFCF0', border: 'none',
                fontFamily: 'Special Elite, monospace', fontSize: 11, letterSpacing: 2,
                padding: '11px 0', cursor: manualValue.trim() ? 'pointer' : 'not-allowed',
                textTransform: 'uppercase', opacity: manualValue.trim() ? 1 : 0.5,
              }}>
                {t('cat_scanner_search')}
              </button>
              <button onClick={() => fileInputRef.current?.click()} disabled={photoLoading} style={{
                flex: '1 1 150px', background: 'transparent', color: 'rgba(253,252,240,0.75)',
                border: '1px dashed rgba(253,252,240,0.3)', fontFamily: 'Special Elite, monospace',
                fontSize: 10, letterSpacing: 1, padding: '11px 14px', cursor: photoLoading ? 'wait' : 'pointer',
                textTransform: 'uppercase', opacity: photoLoading ? 0.6 : 1,
              }}>
                {photoLoading ? t('cat_scanner_analyzing') : t('cat_scanner_photo')}
              </button>
              {!error && (
                <button onClick={() => setManualMode(false)} style={{
                  background: 'transparent', color: 'rgba(253,252,240,0.6)',
                  border: '1px dashed rgba(253,252,240,0.3)',
                  fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 1,
                  padding: '11px 14px', cursor: 'pointer', textTransform: 'uppercase',
                }}>
                  {t('cat_scanner_camera')}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            <div
              id="isbn-reader"
              style={{
                width: '100%', borderRadius: 0,
                overflow: 'hidden', border: '2px dashed rgba(253,252,240,0.3)'
              }}
            />
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              pointerEvents: 'none', border: '3px solid #800020',
              boxShadow: 'inset 0 0 0 2000px rgba(26,16,8,0.2)'
            }} />
          </div>
        )}

        {!error && !manualMode && (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div style={{ color: 'rgba(253,252,240,0.5)', fontFamily: 'IM Fell English, serif', fontStyle: 'italic', fontSize: 12, textAlign: 'center', letterSpacing: 1 }}>
              {t('cat_scanner_frame_hint')}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button onClick={() => fileInputRef.current?.click()} disabled={photoLoading} style={{
                background: '#800020', border: '1px solid #800020', color: '#FDFCF0',
                fontFamily: 'Special Elite, monospace', fontSize: 10, letterSpacing: 2,
                padding: '7px 16px', cursor: photoLoading ? 'wait' : 'pointer', textTransform: 'uppercase',
                opacity: photoLoading ? 0.65 : 1,
              }}>
                {photoLoading ? t('cat_scanner_analyzing') : t('cat_scanner_import_photo')}
              </button>
              <button onClick={() => setManualMode(true)} style={{
                background: 'transparent', border: '1px dashed rgba(253,252,240,0.3)',
                color: 'rgba(253,252,240,0.6)', fontFamily: 'Special Elite, monospace',
                fontSize: 10, letterSpacing: 2, padding: '7px 16px', cursor: 'pointer', textTransform: 'uppercase',
              }}>
                {t('cat_scanner_manual')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}