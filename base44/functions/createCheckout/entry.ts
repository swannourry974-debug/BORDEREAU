import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import Stripe from 'npm:stripe@14.21.0';
import { validateCollectePromo } from '../../shared/collecteBatching.ts';

function genererCodeSecret() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint32Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, value => alphabet[value % alphabet.length]).join('');
}

async function getTrustedBookPrice(book = {}) {
  const isbn = book?.isbn || book?.industryIdentifiers?.find?.(i => i.type?.includes('ISBN'))?.identifier || '';
  const title = String(book?.title || '').trim();
  const author = String(book?.author || book?.authors?.[0] || '').trim();
  const query = isbn ? `isbn:${isbn}` : [title, author].filter(Boolean).join(' ');
  if (!query) return 0;

  const response = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=1&printType=books`);
  if (!response.ok) return 0;
  const data = await response.json();
  const saleInfo = data?.items?.[0]?.saleInfo || {};
  const price = saleInfo.retailPrice || saleInfo.listPrice;
  if (!price || price.currencyCode !== 'EUR') return 0;
  const amount = Number(price.amount);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

const STATIC_PROMO_CODES = { BIENVENUE: 2, AMI10: 1, BORDERO: 3 };

const COMPARATIVE_RATES = {
  conakry: { destination: 'Conakry', colissimo: 256.89, dhlMin: 380, fretMin: 250 },
  new_york: { destination: 'New York', colissimo: 256.89, dhlMin: 220, fretMin: 300 },
  quebec: { destination: 'Québec', colissimo: 256.89, dhlMin: 240, fretMin: 320 },
  miami: { destination: 'Miami', colissimo: 256.89, dhlMin: 220, fretMin: 300 },
  cape_town: { destination: 'Cape Town', colissimo: 256.89, dhlMin: 390, fretMin: 350 },
};

function normalizeDestination(value = '') {
  return value.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function getComparativeRate(destination = '') {
  const value = normalizeDestination(destination);
  if (value.includes('conakry') || value.includes('guinee') || value.includes('guinea')) return COMPARATIVE_RATES.conakry;
  if (value.includes('new york') || value.includes('nyc')) return COMPARATIVE_RATES.new_york;
  if (value.includes('quebec') || value.includes('canada')) return COMPARATIVE_RATES.quebec;
  if (value.includes('cape town') || value.includes('capetown') || value.includes('afrique du sud') || value.includes('south africa')) return COMPARATIVE_RATES.cape_town;
  if (value.includes('miami') || value.includes('usa') || value.includes('fl')) return COMPARATIVE_RATES.miami;
  return COMPARATIVE_RATES.miami;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    // Le catalogue et le panier sont publics : un visiteur non connecté peut payer.
    const user = await base44.auth.me().catch(() => null);

    // Les URLs de retour viennent de l'en-tête posé par la plateforme.
    const appUrl = String(req.headers.get('x-base44-app-url') || '').replace(/\/+$/, '');
    if (!appUrl) {
      console.error('[createCheckout] En-tête X-Base44-App-Url absent — session non créée');
      return Response.json({ error: "URL de l'application indisponible" }, { status: 500 });
    }

    const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY');
    if (!stripeSecret) return Response.json({ error: 'Stripe non configuré' }, { status: 500 });
    const stripe = new Stripe(stripeSecret);

    const { book, zone_id, zone_nom, mode_livraison, transit, adresse, suivi_facturation_mode, point_relais_id, point_relais_nom, code_promo, forfait } = await req.json();

    const modeInput = String(mode_livraison || transit || 'express').toLowerCase();
    if (!['express', 'collectif', 'collecte'].includes(modeInput)) {
      return Response.json({ error: 'Mode de livraison invalide' }, { status: 400 });
    }

    const zones = await base44.asServiceRole.entities.ZonesTarifs.filter({ actif: true }, '-updated_date', 200);
    const normalize = (value = '') => normalizeDestination(value).replace(/[^a-z0-9]+/g, ' ').trim();
    const matchZoneByText = (text = '') => {
      const norm = normalize(text);
      if (!norm) return null;
      return (
        zones.find(z => normalize(z.zone_nom) && norm.includes(normalize(z.zone_nom)))
        || zones.find(z => normalize(z.pays_nom) && norm.includes(normalize(z.pays_nom)))
        || zones.find(z => {
          const code = normalize(z.pays_code);
          return code && new RegExp(`(^|\\s)${code}(\\s|$)`).test(norm);
        })
        || null
      );
    };

    const isExpress = modeInput === 'express';
    const pointRelaisId = String(point_relais_id || '').trim();
    let pointRelaisNom = String(point_relais_nom || '').trim();

    // 1. Priorité au point relais vérifié en base (source de vérité serveur)
    let zone = null;
    if (pointRelaisId) {
      const relay = await base44.asServiceRole.entities.PointRelais.get(pointRelaisId).catch(() => null);
      if (relay && relay.actif && relay.validation_admin === 'valide') {
        pointRelaisNom = relay.nom || pointRelaisNom;
        zone =
          (relay.zone_id && zones.find(z => z.id === relay.zone_id))
          || matchZoneByText(`${relay.ville || ''} ${relay.pays_nom || ''} ${relay.pays_code || ''}`);
      }
    }

    // 2. Sinon dérivation depuis la destination effective (adresse puis libellé), jamais sur le seul zone_id client
    if (!zone) {
      zone = matchZoneByText(adresse) || matchZoneByText(zone_nom);
    }

    // 3. Fallback serveur si la destination ne correspond à aucune zone spécifique
    if (!zone) {
      zone = zones.find(z => z.id === 'international') || zones[0];
    }

    if (!zone) return Response.json({ error: 'Zone tarifaire introuvable. Veuillez sélectionner une destination valide.' }, { status: 400 });

    if (zone_id && zone_id !== zone.id) {
      console.warn(`[createCheckout] Écart zone_id client (${zone_id}) ignoré au profit de la zone serveur (${zone.id} / ${zone.zone_nom}) pour destination="${adresse || zone_nom || ''}" relais="${pointRelaisId}"`);
    }
    const prixLivraison = isExpress ? Number(zone.frais_lecteur_express) : Number(zone.frais_lecteur_collectif);
    const prixLivre = await getTrustedBookPrice(book);
    const prixLivreARembourser = prixLivre <= 0;
    let promoCampaign = null;
    let promoDiscount = 0;

    if (code_promo) {
      const normalizedPromoCode = String(code_promo || '').trim().toUpperCase();
      promoCampaign = !isExpress ? await validateCollectePromo(base44, { code: normalizedPromoCode, pointRelaisId }) : null;
      const staticDiscount = STATIC_PROMO_CODES[normalizedPromoCode] || 0;
      if (!promoCampaign && !staticDiscount) return Response.json({ error: 'Code promotionnel invalide ou expiré' }, { status: 400 });
      promoDiscount = Math.min(Number(promoCampaign?.montant_reduction || staticDiscount || 0), Math.max(0, prixLivraison));
    }

    const totalEuros = Math.max(0, prixLivre + prixLivraison - promoDiscount);

    if (!Number.isFinite(totalEuros) || totalEuros <= 0) {
      return Response.json({ error: 'Tarif indisponible pour cette zone' }, { status: 400 });
    }
    const totalCents = Math.round(totalEuros * 100);

    const codeSecret = genererCodeSecret();
    const comparative = getComparativeRate(`${zone.zone_nom || ''} ${zone.pays_nom || ''} ${adresse || ''}`);
    const fraisPortRef = Math.min(comparative.colissimo, comparative.dhlMin, comparative.fretMin);
    const economieRealisee = Math.max(0, fraisPortRef - prixLivraison);

    const modeLabel = isExpress ? 'Express (Voyageur)' : 'Collectif (Malle)';
    const zoneKey = zone.id;
    const zoneLabel = zone.zone_nom || zone_nom || 'International';
    const partVoyageur = isExpress ? Number(zone.part_voyageur_express || 0) : 0;
    const partRelais = isExpress ? Number(zone.part_relais || 0) : Number(zone.part_relais || 0);
    const partAdmin = Math.max(0, prixLivraison - partVoyageur - partRelais);

    const session = await stripe.checkout.sessions.create({
      line_items: [{
        price_data: {
          currency: 'eur',
          product_data: {
            name: `📚 ${book?.title || 'Livre'}`,
            description: `${modeLabel} · Livre ${prixLivre.toFixed(2)}€ + livraison ${prixLivraison.toFixed(2)}€${promoDiscount ? ` − code ${promoDiscount.toFixed(2)}€` : ''} · Zone ${zoneLabel}${adresse ? ` · ${adresse}` : ''}`,
          },
          unit_amount: totalCents,
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: `${appUrl}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/?payment=cancel`,
      metadata: {
        base44_app_id: Deno.env.get('BASE44_APP_ID'),
        user_email: user?.email || '',
        book_title: book?.title || '',
        book_author: book?.author || '',
        zone_id: zoneKey,
        zone_nom: zoneLabel,
        point_relais_id: pointRelaisId,
        point_relais_nom: pointRelaisNom,
        livre_type: forfait === 'L' ? 'Relié' : forfait === 'M' ? 'Broché' : 'Poche',
        mode_livraison: isExpress ? 'express' : 'collectif',
        code_promo_collecte: promoCampaign?.code || String(code_promo || '').trim().toUpperCase(),
        campagne_promo_id: promoCampaign?.id || '',
        montant_reduction_collecte: String(promoDiscount),
        suivi_facturation_mode: suivi_facturation_mode === 'email' ? 'email' : 'application',
        suivi_active: 'true',
        facture_reference: `BORD-${new Date().getFullYear()}-${codeSecret}`,
        adresse: adresse || '',
        prix_livre: String(prixLivre),
        frais_livraison: String(prixLivraison),
        prix_livre_a_rembourser: prixLivreARembourser ? 'true' : 'false',
        montant_total: String(totalEuros),
        code_secret: codeSecret,
        part_voyageur: String(partVoyageur),
        part_relais: String(partRelais),
        part_admin: String(partAdmin),
        frais_port_ref: String(prixLivraison),
        economie_realisee: String(economieRealisee),
        destination_comparative: comparative.destination,
        ref_colissimo: String(comparative.colissimo),
        ref_dhl_express: String(comparative.dhlMin),
        ref_fret_maritime: String(comparative.fretMin),
      },
    });

    console.log(`[createCheckout] Session créée: ${session.id} | Livre: ${prixLivre}€ | Livraison: ${prixLivraison}€ | Réduction: ${promoDiscount}€ | Total: ${totalEuros}€`);

    return Response.json({
      url: session.url,
      total_euros: totalEuros,
      prix_livre: prixLivre,
      frais_livraison: prixLivraison,
      reduction_collecte: promoDiscount,
      code_promo_collecte: promoCampaign?.code || '',
      zone_id: zoneKey,
    });
  } catch (error) {
    console.error('[createCheckout] Erreur:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}