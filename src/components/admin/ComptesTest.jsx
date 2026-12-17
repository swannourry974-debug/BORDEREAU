import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

const PROFILS = [
  {
    id: 'admin',
    labelKey: 'adm_test_profile_admin',
    icon: '🔑',
    color: '#800020',
    role: 'admin',
    descKey: 'adm_test_profile_admin_desc',
    defaultEmail: 'test.admin@bordero.app',
  },
  {
    id: 'lecteur',
    labelKey: 'adm_test_profile_reader',
    icon: '📖',
    color: '#1a3a5c',
    role: 'lecteur',
    descKey: 'adm_test_profile_reader_desc',
    defaultEmail: 'test.lecteur@bordero.app',
  },
  {
    id: 'voyageur',
    labelKey: 'adm_test_profile_traveler',
    icon: '✈️',
    color: '#8B6914',
    role: 'voyageur',
    descKey: 'adm_test_profile_traveler_desc',
    defaultEmail: 'test.voyageur@bordero.app',
    extraKey: 'adm_test_profile_traveler_extra',
  },
  {
    id: 'relais',
    labelKey: 'adm_test_profile_relay',
    icon: '🏪',
    color: '#2d6a2d',
    role: 'relais',
    descKey: 'adm_test_profile_relay_desc',
    defaultEmail: 'test.relais@bordero.app',
    extraKey: 'adm_test_profile_relay_extra',
  },
];

export default function ComptesTest() {
  const { t } = useLang();
  const [emails, setEmails] = useState(
    Object.fromEntries(PROFILS.map(p => [p.id, p.defaultEmail]))
  );
  const [statuts, setStatuts] = useState({});
  const [loading, setLoading] = useState({});

  const inviter = async (profil) => {
    const email = emails[profil.id]?.trim();
    if (!email) return;
    setLoading(l => ({ ...l, [profil.id]: true }));
    setStatuts(s => ({ ...s, [profil.id]: null }));
    try {
      await base44.users.inviteUser(email, profil.role === 'admin' ? 'admin' : 'user');
      setStatuts(s => ({ ...s, [profil.id]: { ok: true, msg: t('adm_test_invite_sent', { email }) } }));
    } catch (e) {
      setStatuts(s => ({ ...s, [profil.id]: { ok: false, msg: e?.message || t('adm_test_invite_error') } }));
    }
    setLoading(l => ({ ...l, [profil.id]: false }));
  };

  const lierAuSysteme = async (profil) => {
    const email = emails[profil.id]?.trim();
    if (!email) return;
    const loadingKey = `link_${profil.id}`;
    setLoading(l => ({ ...l, [loadingKey]: true }));
    setStatuts(s => ({ ...s, [profil.id]: null }));
    try {
      const users = await base44.entities.User.filter({ email });
      const user = users[0];
      if (!user) {
        setStatuts(s => ({ ...s, [profil.id]: { ok: false, msg: t('adm_test_account_missing') } }));
        setLoading(l => ({ ...l, [loadingKey]: false }));
        return;
      }

      const updates = { role: profil.role };

      if (profil.id === 'voyageur') {
        const wallets = await base44.entities.VoyageurWallet.filter({ user_email: email });
        if (wallets.length === 0) {
          await base44.entities.VoyageurWallet.create({ user_email: email, solde_disponible: 35, gains_previsionnels: 18, livres_actifs: 2, trajet_actif: 'Paris → New York · Test' });
        }
        const voyages = await base44.entities.Voyage.filter({ voyageur_email: email });
        if (voyages.length === 0) {
          await base44.entities.Voyage.create({ voyageur_email: email, depart_ville: 'Paris', arrivee_ville: 'New York', date_vol: '2026-09-15', actif: true });
        }
      }

      if (profil.id === 'relais') {
        let relais = (await base44.entities.PointRelais.filter({ gerant_email: email }))[0];
        if (!relais) {
          relais = await base44.entities.PointRelais.create({ nom: 'Point Relais Test', adresse: 'Adresse test', ville: 'New York', pays_code: 'US', gerant_email: email, validation_admin: 'valide', actif: true, stock_actuel: 0, horaires: 'Lun-Sam 9h-19h' });
        }
        updates.relais_valide = true;
        updates.relais_validation_status = 'valide';
        updates.relais_valide_le = new Date().toISOString();
        updates.point_relais_id = relais.id;
        updates.relais_nom_boutique = relais.nom;
        updates.relais_adresse = relais.adresse;
        updates.relais_ville = relais.ville;
        updates.relais_horaires = relais.horaires;
      }

      await base44.entities.User.update(user.id, updates);
      setStatuts(s => ({ ...s, [profil.id]: { ok: true, msg: t('adm_test_linked', { email, role: t(profil.labelKey) }) } }));
    } catch (e) {
      setStatuts(s => ({ ...s, [profil.id]: { ok: false, msg: e?.message || t('adm_test_link_error') } }));
    }
    setLoading(l => ({ ...l, [loadingKey]: false }));
  };

  const inviterTous = async () => {
    for (const profil of PROFILS) {
      await inviter(profil);
    }
  };

  const lierTous = async () => {
    for (const profil of PROFILS) {
      await lierAuSysteme(profil);
    }
  };

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{
        background: 'rgba(128,0,32,0.06)', border: '1px dashed var(--bordeaux)',
        padding: '14px 18px', marginBottom: 24,
        display: 'flex', alignItems: 'flex-start', gap: 12,
      }}>
        <span style={{ fontSize: 20 }}>ℹ️</span>
        <div>
          <div className="font-special" style={{ fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--bordeaux)', marginBottom: 4 }}>
            {t('adm_test_how_title')}
          </div>
          <div className="font-fell" style={{ fontStyle: 'italic', fontSize: 12, color: 'hsl(var(--muted-foreground))', lineHeight: 1.7 }}>
            {t('adm_test_how_before')} <strong>{t('adm_test_how_strong')}</strong> {t('adm_test_how_after')}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16, marginBottom: 20 }}>
        {PROFILS.map(profil => {
          const statut = statuts[profil.id];
          const isLoading = loading[profil.id];
          const isLinking = loading[`link_${profil.id}`];
          return (
            <div key={profil.id} style={{
              background: 'hsl(var(--card))', border: '1.5px solid hsl(var(--border))',
              borderTop: `4px solid ${profil.color}`, padding: '18px 20px',
              boxShadow: '2px 2px 0 rgba(0,0,0,0.05)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 26 }}>{profil.icon}</span>
                <div>
                  <div className="font-playfair" style={{ fontWeight: 700, fontSize: 15, color: profil.color }}>{t(profil.labelKey)}</div>
                  <div className="font-special" style={{ fontSize: 8, letterSpacing: 1.5, textTransform: 'uppercase', color: 'hsl(var(--muted-foreground))' }}>
                    {t('adm_test_role_label', { role: profil.role })}
                  </div>
                </div>
              </div>

              <div className="font-fell" style={{ fontStyle: 'italic', fontSize: 12, color: 'hsl(var(--muted-foreground))', marginBottom: 12, lineHeight: 1.6 }}>
                {t(profil.descKey)}
              </div>

              {profil.extraKey && (
                <div style={{
                  fontSize: 10, padding: '6px 10px', marginBottom: 12,
                  background: `${profil.color}10`, border: `1px dashed ${profil.color}`,
                  color: profil.color, fontFamily: 'IM Fell English, serif', fontStyle: 'italic', lineHeight: 1.5,
                }}>
                  ⚙️ {t(profil.extraKey)}
                </div>
              )}

              <input
                type="email"
                value={emails[profil.id]}
                onChange={e => setEmails(em => ({ ...em, [profil.id]: e.target.value }))}
                placeholder={t('adm_test_email_placeholder')}
                style={{
                  width: '100%', padding: '8px 10px', marginBottom: 10,
                  border: '1.5px solid hsl(var(--border))',
                  background: 'hsl(var(--background))',
                  fontFamily: 'Special Elite, monospace', fontSize: 11,
                  color: 'hsl(var(--foreground))', outline: 'none', boxSizing: 'border-box',
                }}
              />

              <button
                onClick={() => inviter(profil)}
                disabled={isLoading}
                style={{
                  width: '100%', padding: '10px 0',
                  background: isLoading ? 'hsl(var(--muted))' : profil.color,
                  color: 'var(--creme)', border: 'none', cursor: isLoading ? 'not-allowed' : 'pointer',
                  fontFamily: 'Special Elite, monospace', fontSize: 10,
                  letterSpacing: 2, textTransform: 'uppercase',
                  transition: 'opacity 0.2s',
                  marginBottom: 8,
                }}
              >
                {isLoading ? t('adm_sending') : t('adm_test_invite_btn', { role: t(profil.labelKey) })}
              </button>

              <button
                onClick={() => lierAuSysteme(profil)}
                disabled={isLinking}
                style={{
                  width: '100%', padding: '10px 0',
                  background: isLinking ? 'hsl(var(--muted))' : 'var(--cta-orange)',
                  color: 'var(--cta-foreground)', border: 'none', cursor: isLinking ? 'not-allowed' : 'pointer',
                  fontFamily: 'Special Elite, monospace', fontSize: 10,
                  letterSpacing: 2, textTransform: 'uppercase',
                  transition: 'opacity 0.2s',
                }}
              >
                {isLinking ? t('adm_test_linking') : t('adm_test_link_btn')}
              </button>

              {statut && (
                <div style={{
                  marginTop: 10, padding: '7px 10px', fontSize: 11,
                  background: statut.ok ? 'rgba(45,106,45,0.08)' : 'rgba(128,0,32,0.08)',
                  border: `1px solid ${statut.ok ? '#2d6a2d' : 'var(--bordeaux)'}`,
                  color: statut.ok ? '#2d6a2d' : 'var(--bordeaux)',
                  fontFamily: 'IM Fell English, serif', fontStyle: 'italic',
                }}>
                  {statut.ok ? '✓' : '✗'} {statut.msg}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bouton tout inviter */}
      <div style={{ textAlign: 'center', marginTop: 8 }}>
        <button
          onClick={inviterTous}
          style={{
            padding: '12px 32px',
            background: 'var(--bordeaux)', color: 'var(--creme)',
            border: 'none', cursor: 'pointer',
            fontFamily: 'Special Elite, monospace', fontSize: 11,
            letterSpacing: 3, textTransform: 'uppercase',
            boxShadow: '3px 3px 0 var(--bordeaux-dark)',
            marginRight: 10,
          }}
        >
          {t('adm_test_invite_all')}
        </button>
        <button
          onClick={lierTous}
          style={{
            padding: '12px 32px',
            background: 'var(--cta-orange)', color: 'var(--cta-foreground)',
            border: 'none', cursor: 'pointer',
            fontFamily: 'Special Elite, monospace', fontSize: 11,
            letterSpacing: 3, textTransform: 'uppercase',
            boxShadow: '3px 3px 0 var(--cta-orange-dark)',
          }}
        >
          {t('adm_test_link_all')}
        </button>
      </div>
    </div>
  );
}
