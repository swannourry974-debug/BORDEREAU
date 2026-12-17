import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

export default function ValidationPointsRelais() {
  const { t } = useLang();
  const [demandes, setDemandes] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const relais = await base44.entities.PointRelais.filter({ validation_admin: 'en_attente' }, '-updated_date', 200);
    setDemandes(relais);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const updateUserRelayStatus = async (relais, data) => {
    const user = (await base44.entities.User.filter({ email: relais.gerant_email }, '-updated_date', 1))[0];
    if (!user) return;
    await base44.entities.User.update(user.id, data);
  };

  const approve = async (relais) => {
    await base44.entities.PointRelais.update(relais.id, {
      actif: true,
      validation_admin: 'valide',
    });
    await updateUserRelayStatus(relais, {
      role: 'relais',
      relais_valide: true,
      relais_validation_status: 'valide',
      relais_valide_le: new Date().toISOString(),
      point_relais_id: relais.id,
      relais_nom_boutique: relais.nom,
      relais_identifiant_connexion: relais.identifiant_connexion || '',
      relais_adresse: relais.adresse,
      relais_ville: relais.ville,
      relais_pays: relais.pays_nom,
      relais_type_commerce: relais.type_commerce,
      relais_telephone: relais.telephone,
      relais_horaires: relais.horaires,
    });
    await load();
  };

  const reject = async (relais) => {
    await base44.entities.PointRelais.update(relais.id, {
      actif: false,
      validation_admin: 'rejete',
    });
    await updateUserRelayStatus(relais, {
      relais_valide: false,
      relais_validation_status: 'rejete',
      point_relais_id: '',
    });
    await load();
  };

  if (loading) return <div className="text-center py-8 text-muted-foreground italic">{t('adm_relay_requests_loading')}</div>;

  return (
    <div>
      <div className="bg-papier border border-encre/20 p-5 mb-5">
        <div className="text-[10px] tracking-[3px] uppercase text-bordeaux font-special mb-2">{t('adm_relay_validation_eyebrow')}</div>
        <h2 className="text-[22px] font-bold text-encre">{t('adm_relay_requests_title')}</h2>
        <p className="text-[13px] text-encre/60 mt-1">{t('adm_relay_requests_desc')}</p>
      </div>

      {demandes.length === 0 ? (
        <div className="bg-papier border border-encre/20 p-6 text-center text-encre/50 italic">{t('adm_relay_requests_empty')}</div>
      ) : demandes.map(relais => (
        <div key={relais.id} className="bg-papier border border-encre/20 p-4 mb-3 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
          <div>
            <div className="font-bold text-encre">{relais.nom || t('adm_relay_business_missing')}</div>
            <div className="text-[12px] text-encre/55">{relais.gerant_email}</div>
            <div className="text-[12px] text-encre/70 mt-2">{relais.ville || t('adm_relay_city_missing')} · {relais.pays_nom || relais.pays_code || t('adm_relay_country_missing')}</div>
            <div className="text-[11px] text-encre/55">{relais.adresse || t('adm_relay_address_missing')}</div>
            <div className="text-[11px] text-encre/55">{t('adm_relay_id_label', { value: relais.identifiant_connexion || t('adm_relay_id_missing') })}</div>
            <div className="text-[11px] text-encre/55">{t('adm_relay_type_label', { value: relais.type_commerce || t('adm_relay_id_missing') })} · {t('adm_relay_phone_label', { value: relais.telephone || t('adm_relay_id_missing') })}</div>
            <div className="text-[11px] text-encre/55">{t('adm_relay_hours_label', { value: relais.horaires || t('adm_relay_hours_missing') })}</div>
            <div className="text-[10px] tracking-[1.5px] uppercase text-bordeaux mt-2">{t('adm_relay_status_label', { value: relais.validation_admin || 'en_attente' })}</div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => approve(relais)} className="bg-cta text-cta-foreground px-4 py-2 text-[11px] tracking-[2px] uppercase font-special">{t('adm_validate')}</button>
            <button onClick={() => reject(relais)} className="bg-transparent border border-bordeaux text-bordeaux px-4 py-2 text-[11px] tracking-[2px] uppercase font-special">{t('adm_reject')}</button>
          </div>
        </div>
      ))}
    </div>
  );
}
