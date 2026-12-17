export const money = (value, locale = 'fr-FR') => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(value || 0);

const toDate = (value) => value ? new Date(value) : null;
const now = new Date();
const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
const todayKey = now.toDateString();

const isToday = (value) => toDate(value)?.toDateString() === todayKey;
const isThisMonth = (value) => (toDate(value)?.getTime() || 0) >= monthStart.getTime();
const hoursSince = (value) => value ? (Date.now() - new Date(value).getTime()) / 36e5 : 0;

export function buildAdminStats({ commandes = [], relais = [], missions = [], users = [], selectedCountry = 'all', selectedRelay = 'all', t = undefined }) {
  const tr = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  const relayById = Object.fromEntries(relais.map(r => [r.id, r]));
  const countries = [...new Map(relais.map(r => [r.pays_code || r.pays_nom || 'NA', { code: r.pays_code || r.pays_nom || 'NA', label: r.pays_nom || r.pays_code || tr('adm_data_unknown_country', 'Non renseigné') }])).values()];
  const visibleRelays = relais.filter(r => selectedCountry === 'all' || [r.pays_code, r.pays_nom].includes(selectedCountry));
  const filteredCommandes = commandes.filter(c => {
    const relay = relayById[c.point_relais_id] || {};
    const countryOk = selectedCountry === 'all' || [relay.pays_code, relay.pays_nom, c.zone_nom].includes(selectedCountry);
    const relayOk = selectedRelay === 'all' || c.point_relais_id === selectedRelay;
    return countryOk && relayOk;
  });

  const caJour = filteredCommandes.filter(c => isToday(c.created_date)).reduce((s, c) => s + (c.montant_paye || 0), 0);
  const caMois = filteredCommandes.filter(c => isThisMonth(c.created_date)).reduce((s, c) => s + (c.montant_paye || 0), 0);
  const bloquees = filteredCommandes.filter(c => c.statut !== 'livree' && c.statut !== 'litige' && hoursSince(c.updated_date || c.created_date) > 48);
  const litiges = filteredCommandes.filter(c => c.statut === 'litige');
  const commandesTransit = filteredCommandes.filter(c => ['en_transit', 'en_preparation', 'payee'].includes(c.statut)).length;
  const livresRelais = filteredCommandes.filter(c => c.statut === 'au_relais').length;
  const relaisAttente = relais.filter(r => r.validation_admin === 'en_attente').length;
  const retardsPenalites = filteredCommandes.filter(c => (c.jours_retard || 0) > 0 || (c.penalite_retard || 0) > 0).length || bloquees.length;
  const recentCommandes = filteredCommandes.slice(0, 8);
  const recentRelais = visibleRelays.slice(0, 8);
  const profilsAttente = relaisAttente + users.filter(u => u.voyageur_validation_status === 'en_attente' || u.identite_validation_status === 'en_attente').length;

  const delivered = filteredCommandes.filter(c => c.statut === 'livree');
  const avgDelay = delivered.length ? delivered.reduce((s, c) => s + Math.max(0, ((toDate(c.date_retrait || c.updated_date) || now).getTime() - (toDate(c.created_date) || now).getTime()) / 864e5), 0) / delivered.length : 0;
  const monthOrders = filteredCommandes.filter(c => isThisMonth(c.created_date));
  const topRelais = Object.entries(monthOrders.reduce((acc, c) => ({ ...acc, [c.point_relais_id || 'none']: (acc[c.point_relais_id || 'none'] || 0) + 1 }), {}))
    .map(([id, count]) => ({ id, count, name: relayById[id]?.nom || tr('adm_data_unassigned_relay', 'Relais non assigné') })).sort((a, b) => b.count - a.count).slice(0, 3);

  return { countries, visibleRelays, filteredCommandes, caJour, caMois, bloquees, litiges, profilsAttente, commandesTransit, livresRelais, relaisAttente, retardsPenalites, recentCommandes, recentRelais, avgDelay, topRelais,
    logistics: {
      attente: filteredCommandes.filter(c => c.statut === 'en_attente_paiement').length,
      preparation: filteredCommandes.filter(c => ['payee', 'en_preparation', 'en_transit', 'au_relais'].includes(c.statut)).length,
      livrees: delivered.length,
    },
    voyageurs: {
      actifs: new Set(missions.filter(m => ['acceptee', 'engagee'].includes(m.statut)).map(m => m.voyageur_email).filter(Boolean)).size,
      disponibles: missions.filter(m => m.statut === 'disponible').length,
      livrees: missions.filter(m => m.statut === 'livree').length,
    }
  };
}

export function searchAdminData(query, { commandes = [], relais = [], users = [] }, t = undefined) {
  const tr = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const orderResults = commandes.filter(c => [c.id, c.livre_titre, c.lecteur_email, c.voyageur_email].some(v => String(v || '').toLowerCase().includes(q))).slice(0, 4).map(c => ({ type: tr('adm_data_search_order', 'Commande'), title: c.livre_titre || c.id, meta: `${c.statut || tr('adm_data_unknown_status', 'statut inconnu')} · ${c.lecteur_email || tr('adm_data_unknown_client', 'client inconnu')}` }));
  const relayResults = relais.filter(r => [r.nom, r.gerant_email, r.ville, r.identifiant_connexion].some(v => String(v || '').toLowerCase().includes(q))).slice(0, 4).map(r => ({ type: tr('adm_data_search_relay', 'Relais'), title: r.nom || r.gerant_email, meta: `${r.ville || tr('adm_data_unknown_city', 'ville inconnue')} · ${r.validation_admin || tr('adm_data_unknown_status', 'statut inconnu')}` }));
  const userResults = users.filter(u => [u.full_name, u.email, u.role].some(v => String(v || '').toLowerCase().includes(q))).slice(0, 4).map(u => ({ type: tr('adm_data_search_user', 'Utilisateur'), title: u.full_name || u.email, meta: `${u.email || ''} · ${u.role || 'user'}` }));
  return [...orderResults, ...relayResults, ...userResults].slice(0, 8);
}