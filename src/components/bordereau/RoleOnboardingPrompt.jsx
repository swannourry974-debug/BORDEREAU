import React, { useState } from 'react';
import RoleProfileForm from '@/components/bordereau/RoleProfileForm';
import { useLang } from '@/lib/LangContext';

const roles = [
  {
    id: 'lecteur',
    icon: '📖',
    titleKey: 'shr_onboarding_role_lecteur_titre',
    descriptionKey: 'shr_onboarding_role_lecteur_desc',
    benefitKey: 'shr_onboarding_role_lecteur_benefice',
  },
  {
    id: 'voyageur',
    icon: '✈️',
    titleKey: 'shr_onboarding_role_voyageur_titre',
    descriptionKey: 'shr_onboarding_role_voyageur_desc',
    benefitKey: 'shr_onboarding_role_voyageur_benefice',
  },
];

export default function RoleOnboardingPrompt({ open, currentRole, currentUser, onSelect, onClose }) {
  const { t } = useLang();
  const [selectedRole, setSelectedRole] = useState(null);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-[rgba(26,16,8,0.58)] px-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] sm:items-center sm:p-6">
      <div className="w-full max-w-[560px] bg-creme border-2 border-encre shadow-[8px_8px_0_rgba(26,16,8,0.25)] p-5 sm:p-6">
        <div className="text-[10px] tracking-[3px] uppercase text-bordeaux font-special mb-2">{t('shr_onboarding_bienvenue')}</div>
        {selectedRole ? (
          <RoleProfileForm role={selectedRole} currentUser={currentUser} onSave={onSelect} onBack={() => setSelectedRole(null)} onClose={onClose} />
        ) : (
          <>
            <h2 className="text-[22px] sm:text-[26px] font-bold text-encre leading-tight mb-2">{t('shr_onboarding_titre')}</h2>
            <p className="text-[13px] leading-relaxed text-encre/65 mb-5">
              {t('shr_onboarding_desc')}
            </p>
            <div className="space-y-3">
              {roles.map((role) => {
                const active = currentRole === role.id;
                return (
                  <button key={role.id} onClick={() => setSelectedRole(role.id)} className={`w-full text-left border p-3 transition-all ${active ? 'border-bordeaux bg-bordeaux/5' : 'border-encre/20 bg-papier hover:border-bordeaux/60'}`}>
                    <div className="flex gap-3">
                      <span className="text-[26px] leading-none mt-1">{role.icon}</span>
                      <span className="flex-1">
                        <span className="block text-[15px] font-bold text-encre">{t(role.titleKey)}</span>
                        <span className="block text-[12px] leading-relaxed text-encre/70 mt-1">{t(role.descriptionKey)}</span>
                        <span className="block text-[10px] tracking-[1.5px] uppercase text-bordeaux mt-2 font-special">{t(role.benefitKey)}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-5 text-[11px] text-encre/45 italic text-center">{t('shr_onboarding_note_relais')}</p>
          </>
        )}
      </div>
    </div>
  );
}
