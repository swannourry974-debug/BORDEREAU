import React from 'react';
import { X } from 'lucide-react';
import PageTreeNav from '@/components/navigation/PageTreeNav';

export default function PageTreeSheet({ open, onClose, activeSpaceId, canSeeAdmin }) {
  if (!open) return null;

  return (
    <div
      className="md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Arborescence des pages"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 300,
        background: 'rgba(30,26,24,0.55)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        style={{
          background: 'var(--creme)',
          borderTop: '1px solid var(--bordero-line-strong)',
          borderRadius: '16px 16px 0 0',
          maxHeight: '86vh',
          overflowY: 'auto',
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px',
            borderBottom: '1px dashed rgba(26,16,8,0.15)',
            position: 'sticky',
            top: 0,
            background: 'var(--creme)',
          }}
        >
          <span className="bordero-heading-section">Arborescence</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l’arborescence"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--encre)', display: 'flex' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ paddingTop: 14 }}>
          <PageTreeNav activeSpaceId={activeSpaceId} canSeeAdmin={canSeeAdmin} onNavigate={onClose} />
        </div>
      </div>
    </div>
  );
}