import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useLang } from '@/lib/LangContext';

const STATUTS = [
  ['all', 'adm_status_all'],
  ['en_attente', 'adm_status_pending'],
  ['suspendu', 'adm_voyageurs_suspended'],
  ['valide', 'adm_voyageurs_validated'],
  ['bloque', 'adm_voyageurs_blocked'],
];

function Stat({ label, value }) {
  return <div className="bg-papier border border-bordeaux/15 p-4"><div className="font-ui text-[11px] uppercase tracking-[2px] text-bordeaux/55">{label}</div><strong className="font-heading text-3xl text-bordeaux">{value}</strong></div>;
}

export default function AdminValidationVoyageurs() {
  const { t } = useLang();
  const [voyages, setVoyages] = useState([]);
  const [users, setUsers] = useState([]);
  const [missions, setMissions] = useState([]);
  const [filter, setFilter] = useState('en_attente');
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    const [allVoyages, allUsers, allMissions] = await Promise.all([
      base44.entities.Voyage.list('-updated_date', 500),
      base44.entities.User.list('-updated_date', 500),
      base44.entities.MissionVoyageur.list('-updated_date', 1000).catch(() => []),
    ]);
    setVoyages(allVoyages || []);
    setUsers(allUsers || []);
    setMissions(allMissions || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const userByEmail = useMemo(() => Object.fromEntries(users.map(u => [u.email, u])), [users]);
  const missionsByVoyage = useMemo(() => {
    const map = {};
    for (const mission of missions) {
      if (!mission?.voyage_id) continue;
      if (!map[mission.voyage_id]) map[mission.voyage_id] = [];
      map[mission.voyage_id].push(mission);
    }
    return map;
  }, [missions]);
  const visible = voyages.filter(v => filter === 'all' || (v.validation_admin || 'en_attente') === filter);

  const decide = async (voyage, decision, fraud = false) => {
    if (busyId) return;
    const account = userByEmail[voyage.voyageur_email];
    const tentative = voyage.tentative_validation || account?.voyageur_tentatives_validation || 1;
    const finalDecision = decision === 'suspendu' && tentative >= 6 ? 'bloque' : decision;
    const note = notes[voyage.id] || (finalDecision === 'suspendu' ? t('adm_validate_note_insufficient') : fraud ? t('adm_validate_note_fraud') : '');
    setBusyId(voyage.id);
    try {
      const response = await base44.functions.invoke('validerMissionsVoyageur', {
        action: 'decision',
        voyage_id: voyage.id,
        decision: finalDecision,
        note,
        fraud,
      });
      if (response?.data?.error) throw new Error(response.data.error);
      const updated = response?.data?.voyage || { ...voyage, validation_admin: finalDecision, actif: finalDecision === 'valide', admin_notes: note, fraude_signalee: fraud };
      setVoyages(prev => prev.map(v => v.id === updated.id ? updated : v));
    } catch (err) {
      alert(err?.response?.data?.error || err?.data?.error || err?.message || t('adm_validate_error'));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <div className="text-center py-8 text-bordeaux/55 italic">{t('adm_voyageurs_loading')}</div>;

  return (
    <div className="grid gap-5">
      <div><p className="font-ui text-[11px] tracking-[3px] uppercase text-bordeaux/60">{t('adm_voyageurs_eyebrow')}</p><h2 className="font-heading text-3xl text-bordeaux">{t('adm_voyageurs_title')}</h2></div>
      <div className="grid sm:grid-cols-5 gap-3"><Stat label={t('adm_status_pending')} value={voyages.filter(v => (v.validation_admin || 'en_attente') === 'en_attente').length} /><Stat label={t('adm_voyageurs_suspended')} value={voyages.filter(v => v.validation_admin === 'suspendu').length} /><Stat label={t('adm_voyageurs_validated')} value={voyages.filter(v => v.validation_admin === 'valide').length} /><Stat label={t('adm_voyageurs_blocked')} value={voyages.filter(v => v.validation_admin === 'bloque').length} /><Stat label={t('adm_voyageurs_frauds')} value={voyages.filter(v => v.fraude_signalee).length} /></div>
      <div className="flex gap-2 overflow-x-auto">{STATUTS.map(([id, labelKey]) => <button key={id} onClick={() => setFilter(id)} className={`min-h-[44px] px-4 font-ui text-[11px] tracking-[1.5px] uppercase border ${filter === id ? 'bg-bordeaux text-creme border-bordeaux' : 'bg-papier text-bordeaux border-bordeaux/20'}`}>{t(labelKey)}</button>)}</div>
      <div className="bg-papier border border-bordeaux/20 overflow-x-auto"><table className="w-full text-sm"><thead className="font-ui text-[11px] uppercase tracking-[1.5px] text-bordeaux/55"><tr><th className="text-left p-3">{t('adm_col_traveler')}</th><th className="text-left p-3">{t('adm_col_future_flight')}</th><th className="text-left p-3">{t('adm_col_proof')}</th><th className="text-left p-3">{t('adm_col_isbns')}</th><th className="text-left p-3">{t('adm_col_status')}</th><th className="text-left p-3">{t('adm_col_admin_note')}</th><th className="text-right p-3">{t('adm_col_actions')}</th></tr></thead><tbody>{visible.map(v => <tr key={v.id} className="border-t border-bordeaux/10 align-top"><td className="p-3 text-bordeaux font-medium">{userByEmail[v.voyageur_email]?.full_name || t('adm_traveler')}<div className="text-xs text-bordeaux/50">{v.voyageur_email}</div></td><td className="p-3 text-bordeaux/65">{v.depart_ville} → {v.arrivee_ville}<div className="text-xs">{v.date_vol} · {t('adm_try_count', { n: v.tentative_validation || 1 })}</div></td><td className="p-3">{v.confirmation_vol_url ? <a href={v.confirmation_vol_url} target="_blank" rel="noreferrer" className="underline text-bordeaux">{t('adm_open_document')}</a> : <span className="text-bordeaux/40">{t('adm_no_file')}</span>}</td><td className="p-3">{(missionsByVoyage[v.id] || []).length === 0 ? <span className="text-bordeaux/40">{t('adm_isbn_none')}</span> : <ul className="space-y-1">{(missionsByVoyage[v.id] || []).map(m => <li key={m.id} className="text-xs leading-snug"><span className="text-bordeaux/65">« {m.livre} »</span><div className="font-mono text-bordeaux">{m.isbn_verifie || '—'}</div></li>)}</ul>}</td><td className="p-3"><span className={`px-3 py-1 rounded-full text-xs ${v.validation_admin === 'valide' ? 'bg-green-100 text-green-800' : v.validation_admin === 'bloque' ? 'bg-red-100 text-red-800' : v.validation_admin === 'suspendu' ? 'bg-orange-100 text-orange-800' : 'bg-amber-100 text-amber-800'}`}>{v.validation_admin || 'en_attente'}</span></td><td className="p-3"><textarea value={notes[v.id] ?? v.admin_notes ?? ''} onChange={e => setNotes({ ...notes, [v.id]: e.target.value })} className="min-w-[190px] w-full bg-creme border border-bordeaux/20 p-2 text-bordeaux" placeholder={t('adm_note_placeholder')} /></td><td className="p-3"><div className="flex justify-end gap-2 min-w-[250px]"><button onClick={() => decide(v, 'valide')} className="bg-cta text-cta-foreground px-3 py-2 text-xs">{t('adm_validate')}</button><button onClick={() => decide(v, 'suspendu')} className="border border-bordeaux text-bordeaux px-3 py-2 text-xs">{t('adm_suspend')}</button><button onClick={() => decide(v, 'bloque', true)} className="bg-red-800 text-white px-3 py-2 text-xs">{t('adm_fraud')}</button></div></td></tr>)}{visible.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-bordeaux/50 italic">{t('adm_voyageurs_empty')}</td></tr>}</tbody></table></div>
    </div>
  );
}
