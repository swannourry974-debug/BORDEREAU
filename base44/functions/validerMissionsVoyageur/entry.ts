import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { escapeHtml } from '../../shared/html.ts';
import { commissionForMission, MAX_MISSIONS_VALISE } from '../../shared/commission.ts';

const ADMIN_ROLES = new Set(['admin', 'admin_secondaire']);
const MAX_MISSIONS = MAX_MISSIONS_VALISE;
const MAX_ATTEMPTS = 6;

function rows(page) {
  return page?.items || page || [];
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizeIsbn(value) {
  return String(value || '').toUpperCase().replace(/[^0-9X]/g, '');
}

function isValidIsbn13(clean) {
  if (!/^97[89]\d{10}$/.test(clean)) return false;
  const sum = clean.split('').reduce((total, char, index) => total + Number(char) * (index % 2 === 0 ? 1 : 3), 0);
  return sum % 10 === 0;
}

function isValidIsbn10(clean) {
  if (!/^\d{9}[0-9X]$/.test(clean)) return false;
  const sum = clean.split('').reduce((total, char, index) => {
    const value = char === 'X' ? 10 : Number(char);
    return total + value * (10 - index);
  }, 0);
  return sum % 11 === 0;
}

function isValidIsbn(value) {
  const clean = normalizeIsbn(value);
  return clean.length === 10 ? isValidIsbn10(clean) : isValidIsbn13(clean);
}

// Compare deux ISBN en les ramenant au format 13 chiffres quand c'est possible.
function toIsbn13(value) {
  const clean = normalizeIsbn(value);
  if (isValidIsbn13(clean)) return clean;
  if (!isValidIsbn10(clean)) return clean;
  const base = `978${clean.slice(0, 9)}`;
  const sum = base.split('').reduce((total, char, index) => total + Number(char) * (index % 2 === 0 ? 1 : 3), 0);
  return `${base}${(10 - (sum % 10)) % 10}`;
}

function parseDeadline(value) {
  if (!value) return null;
  const raw = String(value);
  const date = raw.length <= 10 ? new Date(`${raw}T23:59:59`) : new Date(raw);
  return Number.isFinite(date.getTime()) ? date : null;
}

async function sendReaderConfirmation(base44, commande, mission, voyage) {
  if (!commande?.lecteur_email) return false;
  const titre = escapeHtml(commande.livre_titre || mission.livre || 'Votre livre');
  const auteur = commande.livre_auteur || mission.auteur ? ` — ${escapeHtml(commande.livre_auteur || mission.auteur)}` : '';
  const destination = escapeHtml(commande.zone_nom || mission.ville_destination || '—');
  const relais = escapeHtml(commande.point_relais_nom || mission.point_relais_nom || '—');
  const reference = escapeHtml(commande.facture_reference || commande.id || '—');
  const trajet = [voyage?.depart_ville, voyage?.arrivee_ville].filter(Boolean).map(escapeHtml).join(' → ');
  try {
    await base44.asServiceRole.integrations.Core.SendEmail({
      to: commande.lecteur_email,
      from_name: 'Bordero — Missions',
      subject: `Votre livre est pris en charge — ${commande.livre_titre || mission.livre || 'Votre livre'}`,
      body: `Bonjour,

Bonne nouvelle : un voyageur Bordero a pris en charge votre livre.

📖 Livre : ${titre}${auteur}
🌍 Destination : ${destination}
🏪 Point relais : ${relais}${trajet ? `\n✈️ Trajet : ${trajet}` : ''}
🧾 Référence : ${reference}

Votre commande est en préparation. Vous recevrez une notification à chaque étape : départ, arrivée au point relais et remise.

Aucune donnée personnelle du voyageur n’est partagée.

— L’équipe Bordero`.trim(),
      category: 'transactional',
    });
    return true;
  } catch {
    return false;
  }
}

async function creditTravelerWallet(base44, email, commission) {
  const wallets = rows(await base44.asServiceRole.entities.VoyageurWallet.filter({ user_email: email }, '-updated_date', 1).catch(() => []));
  const montant = Number(commission || 0);
  if (wallets[0]) {
    await base44.asServiceRole.entities.VoyageurWallet.update(wallets[0].id, {
      gains_previsionnels: Number(wallets[0].gains_previsionnels || 0) + montant,
      livres_actifs: Math.min(MAX_MISSIONS, Number(wallets[0].livres_actifs || 0) + 1),
    });
  } else {
    await base44.asServiceRole.entities.VoyageurWallet.create({
      user_email: email,
      solde_disponible: 0,
      gains_previsionnels: montant,
      livres_actifs: 1,
    });
  }
}

async function handleSoumettre(base44, user, body) {
  if (!['voyageur', 'admin', 'admin_secondaire'].includes(user.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  if (user.voyageur_bloque || user.voyageur_validation_status === 'bloque') {
    return Response.json({ error: 'Votre profil voyageur est bloqué. Contactez l’équipe Bordero depuis l’aide.' }, { status: 403 });
  }

  const missionIds = [...new Set((Array.isArray(body.mission_ids) ? body.mission_ids : []).map((id) => String(id || '').trim()).filter(Boolean))];
  const isbnMap = body.isbn_par_mission && typeof body.isbn_par_mission === 'object' ? body.isbn_par_mission : {};
  const vol = body.vol && typeof body.vol === 'object' ? body.vol : {};
  if (!missionIds.length) return Response.json({ error: 'Aucune mission à valider.' }, { status: 400 });

  const myAccepted = rows(await base44.asServiceRole.entities.MissionVoyageur.filter({ voyageur_email: user.email, statut: 'acceptee' }, '-updated_date', 100).catch(() => []));
  if (!myAccepted.length) return Response.json({ error: 'Aucune mission réservée à valider.' }, { status: 400 });
  if (myAccepted.some((mission) => mission.validation_soumise_at)) {
    return Response.json({ error: 'Validation déjà envoyée. Attendez la réponse de l’équipe Bordero.' }, { status: 409 });
  }
  if (myAccepted.length !== missionIds.length || myAccepted.some((mission) => !missionIds.includes(mission.id))) {
    return Response.json({ error: 'Toutes les missions réservées doivent être vérifiées.' }, { status: 400 });
  }
  if (myAccepted.length > MAX_MISSIONS) {
    return Response.json({ error: `Valise complète : ${MAX_MISSIONS} missions maximum.` }, { status: 400 });
  }

  const now = new Date();
  const seenIsbns = new Set();
  const verified = [];

  for (const mission of myAccepted) {
    const expire = mission.reservation_expire_at ? new Date(mission.reservation_expire_at) : null;
    if (expire && Number.isFinite(expire.getTime()) && expire.getTime() < now.getTime()) {
      return Response.json({ error: `La réservation de « ${mission.livre || 'ce livre'} » a expiré. Retirez-la puis acceptez une nouvelle mission.` }, { status: 409 });
    }
    const rawIsbn = isbnMap[mission.id];
    if (!rawIsbn || !isValidIsbn(rawIsbn)) {
      return Response.json({ error: `ISBN invalide pour « ${mission.livre || 'ce livre'} ».` }, { status: 400 });
    }
    const isbn = normalizeIsbn(rawIsbn);
    const isbn13 = toIsbn13(isbn);
    if (seenIsbns.has(isbn13)) {
      return Response.json({ error: 'Cet ISBN est déjà vérifié pour un autre livre de la valise.' }, { status: 409 });
    }
    seenIsbns.add(isbn13);

    if (mission.commande_id) {
      const commande = await base44.asServiceRole.entities.Commande.get(mission.commande_id).catch(() => null);
      const expected = commande?.code_barre_isbn ? normalizeIsbn(commande.code_barre_isbn) : '';
      if (expected && isValidIsbn(expected) && toIsbn13(expected) !== isbn13) {
        return Response.json({ error: `Ce code ne correspond pas à « ${mission.livre || 'ce livre'} ». Scannez la bonne édition ou retirez cette mission.` }, { status: 409 });
      }
    }
    verified.push({ mission, isbn });
  }

  const departVille = String(vol.depart_ville || '').trim();
  const arriveeVille = String(vol.arrivee_ville || '').trim();
  const dateVolRaw = String(vol.date_vol || '').trim();
  const confirmationUrl = String(vol.confirmation_vol_url || '').trim();
  if (!departVille || !arriveeVille) return Response.json({ error: 'Renseignez les villes de départ et d’arrivée du vol.' }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVolRaw)) return Response.json({ error: 'Date de vol invalide.' }, { status: 400 });
  const dateVol = new Date(`${dateVolRaw}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!Number.isFinite(dateVol.getTime()) || dateVol <= today) {
    return Response.json({ error: 'Choisissez une date de vol à venir.' }, { status: 400 });
  }
  // En local, l’upload renvoie une URL relative `/api/files/...`.
  const localFile = /^\/api\/files\/[A-Za-z0-9._\/-]+$/.test(confirmationUrl);
  if (!confirmationUrl || !(localFile || /^(https?:\/\/|r2:\/\/private\/)/.test(confirmationUrl))) {
    return Response.json({ error: 'Joignez un justificatif de réservation.' }, { status: 400 });
  }
  for (const { mission } of verified) {
    const limite = parseDeadline(mission.date_limite);
    if (limite && dateVol > limite) {
      return Response.json({ error: `Votre vol arrive après la date limite de « ${mission.livre || 'ce livre'} ». Retirez cette mission ou choisissez un autre vol.` }, { status: 400 });
    }
  }

  const anciensVoyages = rows(await base44.asServiceRole.entities.Voyage.filter({ voyageur_email: user.email }, '-updated_date', 50).catch(() => []));
  const tentatives = Math.max(Number(user.voyageur_tentatives_validation || 0), anciensVoyages.length);
  if (tentatives >= MAX_ATTEMPTS || anciensVoyages.some((voyage) => voyage.validation_admin === 'bloque')) {
    await base44.asServiceRole.entities.User.update(user.id, {
      voyageur_validation_status: 'bloque',
      voyageur_bloque: true,
      voyageur_tentatives_validation: tentatives,
    }).catch(() => null);
    return Response.json({ error: 'Votre profil voyageur est bloqué après 6 essais de validation.' }, { status: 403 });
  }

  const voyage = await base44.asServiceRole.entities.Voyage.create({
    voyageur_email: user.email,
    depart_ville: departVille,
    arrivee_ville: arriveeVille,
    date_vol: dateVolRaw,
    numero_vol: String(vol.numero_vol || '').trim(),
    passager: String(vol.passager || '').trim(),
    confirmation_vol_url: confirmationUrl,
    confirmation_vol_nom: String(vol.confirmation_vol_nom || '').trim(),
    validation_admin: 'en_attente',
    tentative_validation: tentatives + 1,
    actif: false,
  });

  await base44.asServiceRole.entities.User.update(user.id, {
    voyageur_validation_status: 'en_attente',
    voyageur_valide: false,
    voyageur_tentatives_validation: tentatives + 1,
    voyageur_bloque: false,
  }).catch(() => null);

  const submittedAt = now.toISOString();
  const updatedMissions = [];
  for (const { mission, isbn } of verified) {
    const updated = await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, {
      isbn_verifie: isbn,
      isbn_verifie_at: submittedAt,
      validation_soumise_at: submittedAt,
      voyage_id: voyage.id,
    });
    updatedMissions.push(updated);
  }

  return Response.json({ success: true, voyage, missions: updatedMissions });
}

async function handleDecision(base44, user, body) {
  if (!ADMIN_ROLES.has(user.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const voyageId = String(body.voyage_id || '').trim();
  const requested = String(body.decision || '').trim();
  if (!voyageId || !['valide', 'suspendu', 'bloque'].includes(requested)) {
    return Response.json({ error: 'Décision invalide.' }, { status: 400 });
  }
  const voyage = await base44.asServiceRole.entities.Voyage.get(voyageId).catch(() => null);
  if (!voyage) return Response.json({ error: 'Vol introuvable.' }, { status: 404 });

  const tentative = Number(voyage.tentative_validation || 1);
  const finalDecision = requested === 'suspendu' && tentative >= MAX_ATTEMPTS ? 'bloque' : requested;
  const note = String(body.note || '');
  const fraud = body.fraud === true;
  const nowIso = new Date().toISOString();

  const updatedVoyage = await base44.asServiceRole.entities.Voyage.update(voyage.id, {
    validation_admin: finalDecision,
    actif: finalDecision === 'valide',
    admin_notes: note,
    fraude_signalee: fraud,
    validation_date: nowIso,
  });

  const comptes = rows(await base44.asServiceRole.entities.User.filter({ email: voyage.voyageur_email }, '-updated_date', 1).catch(() => []));
  const account = comptes[0] || null;
  if (account) {
    await base44.asServiceRole.entities.User.update(account.id, {
      role: finalDecision === 'valide' && !ADMIN_ROLES.has(account.role) ? 'voyageur' : account.role,
      voyageur_valide: finalDecision === 'valide',
      voyageur_validation_status: finalDecision,
      voyageur_validation_notes: note,
      voyageur_valide_le: finalDecision === 'valide' ? nowIso : account.voyageur_valide_le,
      voyageur_tentatives_validation: Math.max(tentative, Number(account.voyageur_tentatives_validation || 0)),
      voyageur_bloque: finalDecision === 'bloque',
      voyageur_fraude_signalee: fraud || account.voyageur_fraude_signalee || false,
    }).catch(() => null);
  }

  const linked = rows(await base44.asServiceRole.entities.MissionVoyageur.filter({ voyage_id: voyage.id }, '-updated_date', 100).catch(() => []));
  const fallback = rows(await base44.asServiceRole.entities.MissionVoyageur.filter({ voyageur_email: voyage.voyageur_email, statut: 'acceptee' }, '-updated_date', 50).catch(() => []))
    .filter((mission) => mission.validation_soumise_at);
  const seen = new Set();
  const missions = [...linked, ...fallback].filter((mission) => {
    if (seen.has(mission.id)) return false;
    seen.add(mission.id);
    return true;
  });

  let engaged = 0;
  for (const mission of missions) {
    if (mission.statut !== 'acceptee') continue;
    if (finalDecision !== 'valide') {
      // Refus : la mission reste réservée, le voyageur peut corriger et renvoyer.
      await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, { validation_soumise_at: '' }).catch(() => null);
      continue;
    }

    const missionUpdates = {
      statut: 'engagee',
      depart_ville: voyage.depart_ville || mission.depart_ville || '',
      trajet_label: `${voyage.depart_ville || 'Départ'} → ${voyage.arrivee_ville || mission.ville_destination || 'Destination'}`,
    };

    let lecteurNotifie = Boolean(mission.lecteur_notifie_at);
    let commande = null;
    if (mission.commande_id) {
      commande = await base44.asServiceRole.entities.Commande.get(mission.commande_id).catch(() => null);
      if (commande) {
        if (['payee', 'en_attente_paiement', 'en_preparation'].includes(commande.statut)) {
          await base44.asServiceRole.entities.Commande.update(commande.id, {
            statut: 'en_preparation',
            voyageur_email: voyage.voyageur_email,
            mission_id: mission.id,
          }).catch(() => null);
        }
        if (!lecteurNotifie) {
          const sent = await sendReaderConfirmation(base44, { ...commande, voyageur_email: voyage.voyageur_email }, mission, voyage);
          if (sent) {
            lecteurNotifie = true;
            missionUpdates.lecteur_notifie_at = nowIso;
          }
        }
      }
    }

    // La commission est toujours recalculée côté serveur (commande payée ou barème zone).
    const commission = commissionForMission(mission, commande);
    missionUpdates.commission = commission;

    await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, missionUpdates).catch(() => null);
    await creditTravelerWallet(base44, voyage.voyageur_email, commission).catch(() => null);
    engaged += 1;
  }

  return Response.json({ success: true, voyage: updatedVoyage, engaged });
}

// Renvoie uniquement les ISBN attendus des missions du voyageur connecté,
// pour que l'étape 1/3 signale un mauvais code sans ouvrir la lecture des Commandes.
async function handleIsbnAttendus(base44, user, body) {
  if (!['voyageur', 'admin', 'admin_secondaire'].includes(user.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  const rawIds = Array.isArray(body.mission_ids) ? body.mission_ids : [body.mission_id];
  const missionIds = [...new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))].slice(0, 20);
  if (!missionIds.length) return Response.json({ isbns: {} });

  const isAdminUser = ADMIN_ROLES.has(user.role);
  const isbns: Record<string, string> = {};
  for (const missionId of missionIds) {
    const mission = await base44.asServiceRole.entities.MissionVoyageur.get(missionId).catch(() => null);
    if (!mission) continue;
    if (!isAdminUser && normalizeEmail(mission.voyageur_email) !== normalizeEmail(user.email)) continue;
    if (!['acceptee', 'engagee'].includes(mission.statut)) continue;
    if (!mission.commande_id) continue;
    const commande = await base44.asServiceRole.entities.Commande.get(mission.commande_id).catch(() => null);
    isbns[mission.id] = commande?.code_barre_isbn ? String(commande.code_barre_isbn) : '';
  }
  return Response.json({ isbns });
}

async function handleDepart(base44, user, body) {
  if (!['voyageur', 'admin', 'admin_secondaire'].includes(user.role)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  const rawIds = Array.isArray(body.mission_ids) ? body.mission_ids : [body.mission_id];
  const missionIds = [...new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))];
  if (!missionIds.length) return Response.json({ error: 'mission_id requis' }, { status: 400 });

  const isAdminUser = ADMIN_ROLES.has(user.role);
  const nowIso = new Date().toISOString();
  const updatedMissions = [];

  for (const missionId of missionIds) {
    const mission = await base44.asServiceRole.entities.MissionVoyageur.get(missionId).catch(() => null);
    if (!mission) return Response.json({ error: 'Mission introuvable.' }, { status: 404 });
    if (!isAdminUser && normalizeEmail(mission.voyageur_email) !== normalizeEmail(user.email)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (mission.statut === 'deposee_relais') {
      updatedMissions.push(mission);
      continue;
    }
    if (!['engagee', 'en_transit'].includes(mission.statut)) {
      return Response.json({ error: 'Seules les missions validées peuvent partir vers le relais.' }, { status: 409 });
    }

    // La commande doit être en transit pour que le scan du relais soit accepté.
    if (mission.commande_id) {
      const commande = await base44.asServiceRole.entities.Commande.get(mission.commande_id).catch(() => null);
      if (commande && ['payee', 'en_preparation', 'en_transit'].includes(commande.statut)) {
        await base44.asServiceRole.entities.Commande.update(commande.id, {
          statut: 'en_transit',
          voyageur_email: commande.voyageur_email || mission.voyageur_email,
          mission_id: commande.mission_id || mission.id,
        });
      }
    }

    const updated = mission.statut === 'en_transit'
      ? mission
      : await base44.asServiceRole.entities.MissionVoyageur.update(mission.id, {
          statut: 'en_transit',
          depart_at: nowIso,
        });
    updatedMissions.push(updated);
  }

  return Response.json({ success: true, missions: updatedMissions });
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '').trim();
    if (action === 'soumettre') return await handleSoumettre(base44, user, body);
    if (action === 'isbn_attendus') return await handleIsbnAttendus(base44, user, body);
    if (action === 'decision') return await handleDecision(base44, user, body);
    if (action === 'depart') return await handleDepart(base44, user, body);
    return Response.json({ error: 'Action invalide.' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
