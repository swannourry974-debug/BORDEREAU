import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Coins,
  Compass,
  Download,
  Feather,
  Library,
  Luggage,
  Mail,
  MapPin,
  Package,
  Plane,
  Plus,
  QrCode,
  ScanBarcode,
  Share2,
  ShieldCheck,
  Ship,
  Stamp,
  Ticket,
  User,
  X,
  Zap,
} from 'lucide-react';

const GOAL_BETA_USERS = 100;

const ROLE_OPTIONS = [
  {
    value: 'lecteur',
    emoji: '📚',
    title: 'Je suis Lecteur',
    hint: "Je veux recevoir des livres français à l'étranger",
    label: 'Mode ou genre de livres préféré',
    choices: [
      'Mode Collecte (14,99 € • Malle groupée)',
      'Mode Express (27,99 € • Par voyageur)',
      'Romans & Littérature française',
      'BD, Mangas & Jeunesse',
      'Essais, Développement & Sciences',
    ],
  },
  {
    value: 'voyageur',
    emoji: '✈️',
    title: 'Je suis Voyageur',
    hint: "Je voyage depuis la France et j'ai de la place",
    label: 'Fréquence de voyage ou prochain trajet',
    choices: [
      'Vol prévu dans les 30 prochains jours',
      '1 à 2 trajets par an depuis la France',
      'Voyageur fréquent (3+ vols par an)',
      'Capacité complète (8 à 10 livres / 5 kg)',
    ],
  },
  {
    value: 'les_deux',
    emoji: '🌍',
    title: 'Les deux !',
    hint: "Lecteur à l'étranger & voyageur occasionnel",
    label: 'Votre profil principal au démarrage',
    choices: [
      "Lecteur à l'étranger + Voyageur occasionnel",
      'Allers-retours réguliers France ⇄ Étranger',
      "Je veux tester les deux espaces sur l'app",
    ],
  },
];

const ROLE_LABELS = {
  lecteur: '📚 Lecteur Bêta',
  voyageur: '✈️ Voyageur Bêta',
  les_deux: '🌍 Lecteur & Voyageur Bêta',
};

const CITIES = [
  'New York (USA)',
  'Cape Town (Afrique du Sud)',
  'Conakry (Guinée)',
  'Guadeloupe (Outre-mer)',
  'Paris / France',
  'Montréal (Canada)',
  'Dakar (Sénégal)',
];

const CITY_SHORTCUTS = [
  ['🇺🇸 New York', 'New York (USA)'],
  ['🇿🇦 Cape Town', 'Cape Town (Afrique du Sud)'],
  ['🇬🇳 Conakry', 'Conakry (Guinée)'],
  ['🇬🇵 Guadeloupe', 'Guadeloupe (Outre-mer)'],
  ['🇫🇷 Paris / France', 'Paris / France'],
];

const SPINE_COLORS = [
  'bg-bordeaux border-[#D7BB78]',
  'bg-[#9E7916] border-[#FFFDF9]',
  'bg-encre border-[#C59B27]',
  'bg-[#8B3345] border-[#FFFDF9]',
  'bg-emerald-900 border-[#D7BB78]',
  'bg-bordeaux border-[#C59B27]',
  'bg-amber-800 border-[#FFFDF9]',
  'bg-encre border-[#D7BB78]',
  'bg-[#4B1220] border-[#C59B27]',
  'bg-[#C59B27] border-encre',
];

async function apiRequest(path, options = {}) {
  const response = await fetch(path, { credentials: 'include', ...options });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) throw new Error(payload?.error || `Erreur ${response.status}`);
  return payload;
}

function toTester(row) {
  return {
    id: row.passNumber,
    prenom: row.prenom,
    role: row.role,
    ville: row.ville,
    detailRole: row.detail || '',
    date: row.date,
  };
}

export default function LandingBeta({ onClose }) {
  const [testers, setTesters] = useState([]);
  const [stats, setStats] = useState({ total: 0, lecteurs: 0, voyageurs: 0, destinations: {} });
  const [registryError, setRegistryError] = useState('');
  const [sending, setSending] = useState(false);
  const [role, setRole] = useState('lecteur');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [ville, setVille] = useState('');
  const [detailRole, setDetailRole] = useState(ROLE_OPTIONS[0].choices[0]);
  const [error, setError] = useState('');
  const [pass, setPass] = useState(null);
  const [mobileRole, setMobileRole] = useState('lecteur');
  const [toast, setToast] = useState('');
  const [copyLabel, setCopyLabel] = useState("Partager l'invitation");

  const loadRegistry = async () => {
    try {
      const data = await apiRequest('/api/beta/signups');
      setStats({
        total: data.total ?? 0,
        lecteurs: data.lecteurs ?? 0,
        voyageurs: data.voyageurs ?? 0,
        destinations: data.destinations ?? {},
      });
      setTesters((data.signups ?? []).map(toTester));
      setRegistryError('');
    } catch {
      setRegistryError("Le registre n'a pas pu être chargé pour le moment.");
    }
  };

  useEffect(() => {
    // L'ancienne liste locale contenait six profils d'exemple : on la retire.
    try {
      localStorage.removeItem('bordero_beta_testers_v1');
    } catch {
      /* stockage indisponible : rien à nettoyer */
    }
    loadRegistry();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const lecteursCount = stats.lecteurs;
  const voyageursCount = stats.voyageurs;
  const totalPioneers = stats.total;
  const percentage = Math.min(Math.round((totalPioneers / GOAL_BETA_USERS) * 100), 100);
  const filledBooks = Math.max(1, Math.min(10, Math.ceil((totalPioneers / GOAL_BETA_USERS) * 10)));

  const cityCount = (key) => Number(stats.destinations?.[key] ?? 0);

  const roleOption = ROLE_OPTIONS.find((r) => r.value === role) || ROLE_OPTIONS[0];

  const selectFormRole = (value) => {
    setRole(value);
    const option = ROLE_OPTIONS.find((r) => r.value === value);
    if (option) setDetailRole(option.choices[0]);
    document.getElementById('inscription')?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => document.getElementById('prenom')?.focus(), 500);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (sending) return;
    setError('');

    const cleanPrenom = prenom.trim();
    const cleanEmail = email.trim();
    const cleanVille = ville.trim();

    if (!cleanPrenom || !cleanEmail || !cleanVille) {
      setError('Merci de renseigner votre prénom, votre adresse e-mail et votre ville.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Veuillez saisir une adresse e-mail valide.');
      return;
    }

    setSending(true);
    try {
      const data = await apiRequest('/api/beta/signups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prenom: cleanPrenom, email: cleanEmail, ville: cleanVille, role, detailRole }),
      });
      const created = toTester(data.signup);
      setTesters((list) => [created, ...list]);
      setStats((current) => ({ ...current, total: data.total ?? current.total + 1 }));
      setPass(created);
      setToast('Bienvenue à bord ! Votre pass bêta-testeur est validé.');
      setTimeout(() => document.getElementById('boarding-pass-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
      loadRegistry();
    } catch (err) {
      setError(err?.message || "L'inscription n'a pas pu être enregistrée.");
    } finally {
      setSending(false);
    }
  };

  const resetFormForAnother = () => {
    setPass(null);
    setPrenom('');
    setEmail('');
    setVille('');
    setRole('lecteur');
    setDetailRole(ROLE_OPTIONS[0].choices[0]);
    setError('');
  };

  const copyInviteLink = async () => {
    const shareText = `Je viens de rejoindre la bêta de Bordero, le réseau de livres français voyageurs (France ➔ New York, Cape Town, Conakry, Guadeloupe) ! Rejoins l'équipage ici : ${window.location.href}`;
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      const area = document.createElement('textarea');
      area.value = shareText;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopyLabel('Invitation copiée !');
    setToast("Texte d'invitation copié dans le presse-papiers.");
    setTimeout(() => setCopyLabel("Partager l'invitation"), 3000);
  };

  const exportToCSV = async () => {
    try {
      const response = await fetch('/api/beta/export', { credentials: 'include' });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || 'Export impossible.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bordero-beta-testeurs-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setToast(`${totalPioneers} inscrits exportés au format CSV.`);
    } catch (err) {
      setToast(err?.message || 'Export impossible.');
    }
  };

  const recent = testers.slice(0, 12);

  return (
    <div className="min-h-screen bg-creme font-ui text-encre selection:bg-bordeaux selection:text-creme">
      <style>{`
        @keyframes betaStampSlam {
          0% { opacity: 0; transform: scale(2.4) rotate(-15deg); }
          60% { opacity: 1; transform: scale(0.95) rotate(-3deg); }
          80% { transform: scale(1.03) rotate(-4deg); }
          100% { opacity: 1; transform: scale(1) rotate(-4deg); }
        }
        .beta-stamp {
          font-family: 'Playfair Display', Georgia, serif;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          background: rgba(250, 246, 238, 0.7);
          animation: betaStampSlam 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          transform: rotate(-4deg);
        }
        .beta-divider {
          position: relative;
          border-top: 2px dashed rgba(110, 30, 46, 0.25);
        }
        .beta-divider::before,
        .beta-divider::after {
          content: '';
          position: absolute;
          top: -12px;
          width: 24px;
          height: 24px;
          background-color: #FAF6EE;
          border-radius: 9999px;
          border: 1px solid rgba(197, 155, 39, 0.35);
        }
        .beta-divider::before { left: -28px; }
        .beta-divider::after { right: -28px; }
      `}</style>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#C59B27]/30 bg-creme/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <div className="rounded-md border-2 border-dashed border-bordeaux bg-bordeaux px-3 py-1.5 text-creme shadow-sm transition group-hover:bg-bordeaux-dark">
              <span className="flex items-center gap-1 font-heading text-lg font-extrabold tracking-widest sm:text-xl">
                BORDER
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-or text-xs font-bold text-or">O</span>
              </span>
            </div>
            <div className="hidden sm:block">
              <p className="font-body text-xs font-semibold italic text-bordeaux">Manifeste des livres voyageurs</p>
              <p className="text-[11px] text-encre/60">Édition Bêta • Au bord de l'eau</p>
            </div>
          </Link>

          <nav className="flex items-center gap-2 text-sm font-medium sm:gap-5">
            <a href="#fonctionnement" className="hidden text-encre transition hover:text-bordeaux md:inline-block">Comment ça marche</a>
            <a href="#registre" className="hidden text-encre transition hover:text-bordeaux md:inline-block">Registre des inscrits</a>
            <Link
              to="/login?from_url=%2F"
              className="whitespace-nowrap text-xs text-encre transition hover:text-bordeaux sm:text-sm"
            >
              Déjà membre ? <span className="font-semibold text-bordeaux underline decoration-or/60 underline-offset-4">Se connecter</span>
            </Link>
            <a href="#inscription" className="inline-flex items-center gap-2 rounded-lg bg-bordeaux px-4 py-2.5 font-semibold text-creme shadow-sm transition hover:bg-bordeaux-dark active:scale-95">
              <span>Rejoindre la Bêta</span>
              <Feather className="h-4 w-4 text-or" />
            </a>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Fermer et ouvrir le site Bordero"
                aria-label="Fermer la page bêta et ouvrir le site Bordero"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-bordeaux/30 bg-[#FFFDF9] text-bordeaux shadow-sm transition hover:bg-bordeaux hover:text-creme"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Bandeau d'annonce */}
      <div className="border-b border-[#C59B27]/40 bg-bordeaux px-4 py-2 text-center text-xs text-creme sm:text-sm">
        <span className="inline-flex items-center gap-2 font-body">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-or" />
          Recensement officiel avant le départ : <strong>France ➔ New York • Cape Town • Conakry • Guadeloupe</strong>
        </span>
      </div>

      <main>
        {/* HERO */}
        <section className="relative overflow-hidden pb-14 pt-10 sm:pb-20 sm:pt-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#C59B27]/40 bg-[#F9F3E1] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-bordeaux">
                  <Compass className="h-4 w-4 text-[#9E7916]" />
                  Programme Bêta-Testeurs • Places limitées
                </div>

                <h1 className="font-heading text-3xl font-extrabold leading-[1.12] text-bordeaux sm:text-5xl lg:text-[3.35rem]">
                  Vos livres français franchissent les frontières.
                </h1>

                <p className="font-body text-lg leading-relaxed text-encre/70 sm:text-xl">
                  Au bord de l'eau ou à l'autre bout du monde, accéder aux livres français neufs ne devrait plus coûter plus cher que l'ouvrage lui-même.
                  <strong className="font-semibold text-encre"> Bordero</strong> relie les <span className="font-semibold text-bordeaux">Lecteurs expatriés</span> et les <span className="font-semibold text-bordeaux">Voyageurs</span> entre la France,{' '}
                  <span className="underline decoration-[#C59B27] decoration-2 underline-offset-4">New York, Cape Town, Conakry et la Guadeloupe</span>.
                </p>

                <div className="flex flex-col items-stretch gap-4 pt-2 sm:flex-row sm:items-center">
                  <a href="#inscription" className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-bordeaux px-6 py-4 text-base font-semibold text-creme shadow-lg transition hover:-translate-y-0.5 hover:bg-bordeaux-dark">
                    <Stamp className="h-5 w-5 text-or" />
                    <span>Devenir Bêta-Testeur</span>
                  </a>
                  <a href="#fonctionnement" className="inline-flex items-center justify-center gap-2 rounded-xl border border-encre/20 bg-[#FFFDF9] px-6 py-4 text-base font-semibold text-encre transition hover:bg-[#F0E8D8]">
                    <span>Découvrir les 2 rôles</span>
                    <ArrowDown className="h-4 w-4 text-bordeaux" />
                  </a>
                </div>

                <div className="pt-3">
                  <div className="inline-flex max-w-md items-center gap-4 rounded-lg border-2 border-dashed border-[#C59B27] bg-[#FFFDF9] p-2.5 shadow-md">
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded border border-[#C59B27] bg-bordeaux text-creme">
                      <Ship className="h-6 w-6 text-or" />
                      <span className="mt-0.5 font-heading text-[9px] tracking-widest">POSTE</span>
                    </div>
                    <div className="pr-2">
                      <div className="flex items-center gap-2">
                        <span className="font-heading text-xs font-bold uppercase tracking-widest text-bordeaux">Timbre Officiel Bordero</span>
                        <span className="rounded bg-[#F9F3E1] px-1.5 py-0.5 text-[10px] font-semibold text-[#9E7916]">2026</span>
                      </div>
                      <p className="mt-0.5 font-body text-sm italic text-encre">« Pour vous, nous traversons les frontières. »</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tableau de bord */}
              <div className="lg:col-span-5">
                <div className="relative rounded-2xl border-2 border-[#C59B27]/50 bg-[#FFFDF9] p-6 shadow-xl sm:p-7">
                  <div className="absolute -top-3 right-5 rounded border-[3px] border-double border-[#9E7916] bg-creme px-2.5 py-1 text-[10px] font-bold text-[#9E7916] [transform:rotate(3deg)]">
                    <span className="font-heading uppercase tracking-[0.08em]">EN DIRECT • PRÉ-LANCEMENT</span>
                  </div>

                  <div className="mb-5 flex items-center justify-between border-b border-encre/10 pb-4">
                    <div>
                      <h2 className="font-heading text-xl font-bold text-bordeaux">Compteur de l'Équipage</h2>
                      <p className="text-xs text-encre/60">Recensement temps réel avant l'ouverture</p>
                    </div>
                    <span className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                      <span className="h-2 w-2 animate-ping rounded-full bg-emerald-600" />
                      Actif
                    </span>
                  </div>

                  <div className="mb-6 grid grid-cols-2 gap-3.5">
                    <div className="rounded-xl border border-bordeaux/20 bg-[#F3E8D2] p-4 text-center transition hover:border-bordeaux">
                      <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-bordeaux/10 text-bordeaux">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <div className="font-heading text-3xl font-extrabold tabular-nums text-bordeaux sm:text-4xl">{lecteursCount}</div>
                      <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-encre">Lecteurs inscrits</div>
                      <div className="mt-0.5 text-[11px] text-encre/60">En quête de livres neufs</div>
                    </div>

                    <div className="rounded-xl border border-[#C59B27]/40 bg-[#F3E8D2] p-4 text-center transition hover:border-[#9E7916]">
                      <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#F9F3E1] text-[#9E7916]">
                        <Plane className="h-5 w-5" />
                      </div>
                      <div className="font-heading text-3xl font-extrabold tabular-nums text-encre sm:text-4xl">{voyageursCount}</div>
                      <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-encre">Voyageurs inscrits</div>
                      <div className="mt-0.5 text-[11px] text-encre/60">Passeurs de culture</div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-encre/15 bg-[#F3E8D2] p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-bordeaux">
                        <Library className="h-4 w-4 text-[#9E7916]" />
                        Jauge Malle Bêta (Objectif 100)
                      </span>
                      <span className="rounded border border-[#C59B27]/30 bg-[#F9F3E1] px-2 py-0.5 text-xs font-bold text-encre">{percentage}%</span>
                    </div>

                    <div className="mt-3 flex items-end gap-4">
                      <div className="flex w-24 shrink-0 flex-col-reverse gap-1 rounded-lg border border-encre/15 bg-[#FFFDF9] p-2 shadow-inner" aria-label="Pile de livres interactive">
                        {Array.from({ length: 10 }).map((_, i) => {
                          const isFilled = i < filledBooks;
                          const widthClass = i % 3 === 0 ? 'w-full' : i % 2 === 0 ? 'w-11/12 mx-auto' : 'w-10/12 mx-auto';
                          return isFilled ? (
                            <div key={i} className={`flex h-2.5 items-center justify-center rounded-sm border-x-2 ${widthClass} ${SPINE_COLORS[i % SPINE_COLORS.length]}`}>
                              <span className="h-px w-4 bg-creme/50" />
                            </div>
                          ) : (
                            <div key={i} className={`h-2.5 rounded-sm border border-dashed border-encre/25 bg-encre/10 ${widthClass}`} />
                          );
                        })}
                      </div>
                      <div className="flex-1 space-y-2">
                        <p className="text-xs leading-relaxed text-encre">
                          Chaque inscription remplit notre première <strong className="text-bordeaux">malle communautaire de lancement</strong>.
                        </p>
                        <div className="font-body text-xs italic text-encre/60">
                          Total communauté : <strong className="font-ui font-semibold not-italic text-bordeaux">{totalPioneers}</strong> pionniers prêts au départ.
                        </div>
                        <a href="#inscription" className="inline-flex items-center gap-1 text-xs font-bold text-bordeaux underline underline-offset-2 hover:text-bordeaux-dark">
                          Ajouter mon livre à la pile ➔
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LES DEUX RÔLES */}
        <section id="fonctionnement" className="border-y border-[#C59B27]/30 bg-[#F0E8D8]/60 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <span className="text-xs font-bold uppercase tracking-widest text-[#9E7916]">Logistique Culturelle Collaborative</span>
              <h2 className="mt-2 font-heading text-3xl font-bold text-bordeaux sm:text-4xl">Deux rôles, une même traversée</h2>
              <p className="mt-3 font-body text-encre/70">
                Que vous viviez loin des librairies francophones ou que vous preniez l'avion depuis la France, Bordero transforme chaque trajet en pont culturel.
              </p>
            </div>

            <div className="mb-8 flex justify-center md:hidden">
              <div className="inline-flex rounded-xl border border-[#C59B27]/40 bg-creme p-1 shadow-sm">
                <button type="button" onClick={() => setMobileRole('lecteur')} className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${mobileRole === 'lecteur' ? 'bg-bordeaux text-creme' : 'text-encre'}`}>
                  📚 Je suis Lecteur
                </button>
                <button type="button" onClick={() => setMobileRole('voyageur')} className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${mobileRole === 'voyageur' ? 'bg-bordeaux text-creme' : 'text-encre'}`}>
                  ✈️ Je suis Voyageur
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              {/* Lecteur */}
              <div className={`${mobileRole === 'lecteur' ? 'flex' : 'hidden'} flex-col justify-between rounded-2xl border-2 border-bordeaux/25 bg-[#FFFDF9] p-6 shadow-xl sm:p-8 md:flex`}>
                <div>
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-bordeaux text-creme shadow-sm">
                        <BookMarked className="h-6 w-6 text-or" />
                      </div>
                      <div>
                        <h3 className="font-heading text-2xl font-bold text-bordeaux">Je suis Lecteur</h3>
                        <p className="text-xs text-encre/60">New York • Cape Town • Conakry • Guadeloupe</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-bordeaux/10 px-3 py-1 text-xs font-bold text-bordeaux">Livres neufs</span>
                  </div>

                  <p className="mb-6 font-body text-sm text-encre/70 sm:text-base">
                    Commandez vos romans, essais ou BD en français au prix éditeur en France, et choisissez votre mode d'acheminement à tarif fixe :
                  </p>

                  <div className="mb-6 space-y-3">
                    <div className="rounded-xl border border-[#C59B27]/40 bg-[#F3E8D2] p-4">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-bordeaux">
                          <Zap className="h-4 w-4 text-[#9E7916]" />
                          Mode Express (par Voyageur)
                        </span>
                        <span className="font-heading text-lg font-extrabold text-bordeaux">
                          27,99 € <span className="font-ui text-xs font-normal text-encre/60">/ livre</span>
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-encre/60">Livraison rapide et prioritaire directement dans les bagages d'un voyageur en partance pour votre ville.</p>
                    </div>

                    <div className="rounded-xl border border-bordeaux/20 bg-[#F3E8D2] p-4">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-encre">
                          <Package className="h-4 w-4 text-bordeaux" />
                          Mode Collecte (Malle de 40 livres)
                        </span>
                        <span className="font-heading text-lg font-extrabold text-encre">
                          14,99 € <span className="font-ui text-xs font-normal text-encre/60">/ livre</span>
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-encre/60">Mutualisez votre commande dans une malle communautaire. Expédiée dès que la pile de livres est complète.</p>
                    </div>
                  </div>

                  <ul className="mb-6 space-y-2.5 text-sm text-encre">
                    <li className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                      <span><strong>Paiement sécurisé sous séquestre :</strong> les fonds ne sont libérés qu'après réception de votre livre.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-bordeaux" />
                      <span><strong>Retrait en Point Relais partenaire :</strong> récupérez vos ouvrages en toute sécurité via votre QR Code personnel.</span>
                    </li>
                  </ul>
                </div>

                <button type="button" onClick={() => selectFormRole('lecteur')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-bordeaux px-5 py-3.5 text-sm font-semibold text-creme transition hover:bg-bordeaux-dark">
                  <span>M'inscrire comme Lecteur Bêta</span>
                  <ArrowRight className="h-4 w-4 text-or" />
                </button>
              </div>

              {/* Voyageur */}
              <div className={`${mobileRole === 'voyageur' ? 'flex' : 'hidden'} flex-col justify-between rounded-2xl border-2 border-[#C59B27]/50 bg-[#FFFDF9] p-6 shadow-xl sm:p-8 md:flex`}>
                <div>
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-or text-encre shadow-sm">
                        <Luggage className="h-6 w-6 text-bordeaux-dark" />
                      </div>
                      <div>
                        <h3 className="font-heading text-2xl font-bold text-encre">Je suis Voyageur</h3>
                        <p className="text-xs text-encre/60">Départs de France vers nos escales</p>
                      </div>
                    </div>
                    <span className="rounded-full border border-[#C59B27]/30 bg-[#F9F3E1] px-3 py-1 text-xs font-bold text-[#9E7916]">Jusqu'à 100 € / vol</span>
                  </div>

                  <p className="mb-6 font-body text-sm text-encre/70 sm:text-base">
                    Vous avez de la place libre dans votre valise ? Rentabilisez votre trajet en acheminant des livres neufs commandés pour nos lecteurs :
                  </p>

                  <div className="mb-6 rounded-xl border border-[#C59B27]/50 bg-[#F9F3E1]/70 p-4">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-encre">
                        <Coins className="h-4 w-4 text-[#9E7916]" />
                        Indemnisation fixe par livre
                      </span>
                      <span className="font-heading text-xl font-extrabold text-bordeaux">
                        10,00 € <span className="font-ui text-xs font-normal text-encre/60">/ livre</span>
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-encre">
                      Transportez jusqu'à <strong>10 livres neufs (5 kg max)</strong> par trajet conformément aux franchises douanières, et recevez <strong>100 € net</strong> dès le dépôt scanné au Point Relais.
                    </p>
                  </div>

                  <ul className="mb-6 space-y-2.5 text-sm text-encre">
                    <li className="flex items-start gap-2.5">
                      <ScanBarcode className="mt-0.5 h-5 w-5 shrink-0 text-bordeaux" />
                      <span><strong>Traçabilité simple :</strong> annoncez votre vol, scannez l'ISBN des livres neufs et déposez-les au Point Relais à l'arrivée.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Award className="mt-0.5 h-5 w-5 shrink-0 text-[#9E7916]" />
                      <span><strong>Statut Pionnier Bêta :</strong> accès prioritaire aux premières missions et badge Voyageur Fondateur.</span>
                    </li>
                  </ul>
                </div>

                <button type="button" onClick={() => selectFormRole('voyageur')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-encre px-5 py-3.5 text-sm font-semibold text-creme transition hover:bg-bordeaux">
                  <span>M'inscrire comme Voyageur Bêta</span>
                  <ArrowRight className="h-4 w-4 text-or" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* FORMULAIRE */}
        <section id="inscription" className="py-14 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="mb-10 text-center">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-bordeaux/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-bordeaux">
                <Ticket className="h-3.5 w-3.5" />
                Embarquement Immédiat
              </div>
              <h2 className="font-heading text-3xl font-bold text-bordeaux sm:text-4xl">Réservez votre place de Bêta-Testeur</h2>
              <p className="mx-auto mt-2 max-w-xl font-body text-encre/70">
                Inscrivez-vous en 30 secondes pour recevoir votre pass d'embarquement personnalisé et faire avancer le compteur avant le lancement.
              </p>
            </div>

            {!pass && (
              <div className="relative rounded-2xl border-2 border-[#C59B27]/60 bg-[#FFFDF9] p-6 shadow-xl sm:p-10">
                <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                  <div>
                    <label className="mb-3 block font-heading text-lg font-bold text-bordeaux">
                      1. Quel rôle souhaitez-vous tester sur Bordero ? <span className="text-red-700">*</span>
                    </label>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                      {ROLE_OPTIONS.map((option) => {
                        const active = role === option.value;
                        return (
                          <button
                            type="button"
                            key={option.value}
                            onClick={() => {
                              setRole(option.value);
                              setDetailRole(option.choices[0]);
                            }}
                            className={`flex h-full flex-col justify-between rounded-xl border-2 p-4 text-left transition ${
                              active ? 'border-bordeaux bg-gradient-to-br from-bordeaux/10 to-[#F9F3E1]' : 'border-encre/15 bg-[#F3E8D2]'
                            }`}
                          >
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-2xl">{option.emoji}</span>
                              <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${active ? 'border-bordeaux' : 'border-encre/30'}`}>
                                <span className={`h-2.5 w-2.5 rounded-full bg-bordeaux transition-opacity ${active ? 'opacity-100' : 'opacity-0'}`} />
                              </span>
                            </div>
                            <div>
                              <div className="font-bold text-encre">{option.title}</div>
                              <div className="mt-0.5 text-xs text-encre/60">{option.hint}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="prenom" className="mb-1.5 block text-sm font-semibold text-encre">
                        Prénom ou Pseudo <span className="text-bordeaux">*</span>
                      </label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-encre/50" />
                        <input
                          id="prenom"
                          value={prenom}
                          onChange={(e) => setPrenom(e.target.value)}
                          placeholder="Ex: Clara, Julien..."
                          className="w-full rounded-xl border border-encre/20 bg-[#F3E8D2] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-bordeaux focus:ring-2 focus:ring-bordeaux/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-encre">
                        Adresse e-mail <span className="text-bordeaux">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-encre/50" />
                        <input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="clara@exemple.com"
                          className="w-full rounded-xl border border-encre/20 bg-[#F3E8D2] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-bordeaux focus:ring-2 focus:ring-bordeaux/20"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ville" className="mb-1.5 block text-sm font-semibold text-encre">
                        Ville / Escale principale <span className="text-bordeaux">*</span>
                      </label>
                      <div className="relative">
                        <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-encre/50" />
                        <input
                          id="ville"
                          list="villes-suggestions"
                          value={ville}
                          onChange={(e) => setVille(e.target.value)}
                          placeholder="Choisir ou saisir une ville..."
                          className="w-full rounded-xl border border-encre/20 bg-[#F3E8D2] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-bordeaux focus:ring-2 focus:ring-bordeaux/20"
                        />
                        <datalist id="villes-suggestions">
                          {CITIES.map((city) => (
                            <option key={city} value={city} />
                          ))}
                        </datalist>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {CITY_SHORTCUTS.map(([label, value]) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setVille(value)}
                            className="rounded border border-encre/15 bg-[#F3E8D2] px-2 py-0.5 text-[11px] text-encre/60 transition hover:border-bordeaux hover:text-bordeaux"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="detail-role" className="mb-1.5 block text-sm font-semibold text-encre">
                        {roleOption.label}
                      </label>
                      <div className="relative">
                        <Bookmark className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-encre/50" />
                        <select
                          id="detail-role"
                          value={detailRole}
                          onChange={(e) => setDetailRole(e.target.value)}
                          className="w-full rounded-xl border border-encre/20 bg-[#F3E8D2] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-bordeaux focus:ring-2 focus:ring-bordeaux/20"
                        >
                          {roleOption.choices.map((choice) => (
                            <option key={choice} value={choice}>{choice}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900">
                      <AlertCircle className="h-5 w-5 shrink-0 text-red-700" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="pt-2">
                    <button type="submit" disabled={sending} className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-bordeaux px-6 py-4 text-base font-bold text-creme shadow-lg transition hover:bg-bordeaux-dark active:scale-[0.99] disabled:cursor-wait disabled:opacity-70">
                      <Stamp className="h-5 w-5 text-or" />
                      <span>{sending ? 'Enregistrement…' : 'Valider mon passeport Bêta-Testeur'}</span>
                    </button>
                    <p className="mt-3 text-center text-xs text-encre/60">
                      Aucun paiement requis • Vous recevrez votre accès prioritaire dès l'ouverture des lignes.
                    </p>
                  </div>
                </form>
              </div>
            )}

            {pass && (
              <div id="boarding-pass-section" className="mt-8">
                <div className="mx-auto max-w-2xl overflow-hidden rounded-2xl border-2 border-bordeaux bg-[#FFFDF9] shadow-xl">
                  <div className="flex items-center justify-between bg-bordeaux px-6 py-4 text-creme">
                    <div className="flex items-center gap-2.5">
                      <span className="font-heading text-lg font-extrabold tracking-widest">BORDERO</span>
                      <span className="rounded bg-or px-2 py-0.5 text-xs font-bold uppercase text-encre">Pass Bêta</span>
                    </div>
                    <span className="font-mono text-xs tracking-wider text-or">N° {pass.id}</span>
                  </div>

                  <div className="relative p-6 sm:p-8">
                    <div className="beta-stamp mb-5 inline-block rounded border-[3px] border-double border-bordeaux px-4 py-2 text-sm font-extrabold text-bordeaux sm:text-base">
                      ✓ BÊTA-TESTEUR VALIDÉ
                    </div>

                    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <span className="block text-[11px] uppercase tracking-wider text-encre/60">Passager / Pionnier</span>
                        <span className="font-heading text-xl font-bold text-encre">{pass.prenom}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] uppercase tracking-wider text-encre/60">Rôle Officiel</span>
                        <span className="text-sm font-semibold text-bordeaux">{ROLE_LABELS[pass.role] || pass.role}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] uppercase tracking-wider text-encre/60">Escale Principale</span>
                        <span className="text-sm font-semibold text-encre">{pass.ville}</span>
                      </div>
                    </div>

                    <div className="beta-divider my-6" />

                    <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
                      <div className="font-body text-xs italic text-encre/60">
                        « Merci d'avoir rejoint l'équipage. Votre participation a bien été ajoutée au compteur communautaire. »
                      </div>
                      <div className="flex w-full shrink-0 items-center gap-2.5 sm:w-auto">
                        <button type="button" onClick={copyInviteLink} className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C59B27]/50 bg-[#F9F3E1] px-4 py-2.5 text-xs font-bold text-encre transition hover:bg-[#C59B27]/30 sm:flex-initial">
                          <Share2 className="h-4 w-4 text-bordeaux" />
                          <span>{copyLabel}</span>
                        </button>
                        <button type="button" onClick={resetFormForAnother} className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-encre/15 bg-[#F3E8D2] px-4 py-2.5 text-xs font-semibold text-encre/60 transition hover:bg-[#F0E8D8]">
                          <Plus className="h-4 w-4" />
                          <span>Nouvel inscrit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* REGISTRE */}
        <section id="registre" className="border-t border-[#C59B27]/30 bg-[#F0E8D8]/50 py-14 sm:py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#9E7916]">Carnet de Bord Communautaire</span>
                <h2 className="mt-1 font-heading text-2xl font-bold text-bordeaux sm:text-3xl">Derniers Bêta-Testeurs embarqués</h2>
                <p className="mt-1 text-sm text-encre/60">Aperçu anonymisé des membres prêts à tester les lignes Bordero.</p>
              </div>

              <div className="flex items-center gap-2.5">
                <button type="button" onClick={exportToCSV} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-bordeaux/30 bg-[#FFFDF9] px-4 py-2.5 text-xs font-semibold text-bordeaux shadow-sm transition hover:bg-bordeaux hover:text-creme sm:text-sm">
                  <Download className="h-4 w-4" />
                  <span>Exporter les inscrits (CSV)</span>
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#C59B27]/40 bg-[#FFFDF9] shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#C59B27]/30 bg-bordeaux/5 text-xs uppercase tracking-wider text-encre/60">
                      <th className="px-4 py-3.5 font-bold sm:px-6">Pionnier</th>
                      <th className="px-4 py-3.5 font-bold">Rôle Bêta</th>
                      <th className="px-4 py-3.5 font-bold">Escale / Ville</th>
                      <th className="hidden px-4 py-3.5 font-bold sm:table-cell">Préférence / Trajet</th>
                      <th className="px-4 py-3.5 text-right font-bold sm:px-6">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-encre/10 text-sm">
                    {recent.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-sm text-encre/60 sm:px-6">
                          {registryError || 'Aucune inscription pour le moment. Soyez le premier pionnier.'}
                        </td>
                      </tr>
                    )}
                    {recent.map((person) => (
                      <tr key={person.id} className="transition hover:bg-[#F3E8D2]/80">
                        <td className="flex items-center gap-2.5 px-4 py-3.5 font-semibold text-encre sm:px-6">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bordeaux font-heading text-xs font-bold text-creme">
                            {String(person.prenom || '?').charAt(0).toUpperCase()}
                          </span>
                          <span>{person.prenom}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          {person.role === 'lecteur' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-bordeaux/10 px-2.5 py-1 text-xs font-semibold text-bordeaux">📚 Lecteur</span>
                          )}
                          {person.role === 'voyageur' && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#C59B27]/30 bg-[#F9F3E1] px-2.5 py-1 text-xs font-semibold text-[#9E7916]">✈️ Voyageur</span>
                          )}
                          {person.role === 'les_deux' && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900">🌍 Lecteur & Voyageur</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-encre/60">{person.ville}</td>
                        <td className="hidden px-4 py-3.5 text-xs text-encre/60 sm:table-cell">{person.detailRole || '—'}</td>
                        <td className="px-4 py-3.5 text-right sm:px-6">
                          <span className="inline-block rounded border border-bordeaux/50 bg-[#F3E8D2] px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-bordeaux">Validé</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              {[
                ['🇺🇸', 'New York', 'ny'],
                ['🇿🇦', 'Cape Town', 'ct'],
                ['🇬🇳', 'Conakry', 'ck'],
                ['🇬🇵', 'Guadeloupe', 'gp'],
              ].map(([flag, label, key]) => {
                const count = cityCount(key);
                return (
                  <div key={label} className="rounded-xl border border-encre/10 bg-[#FFFDF9] p-3">
                    <span className="text-lg">{flag}</span>
                    <div className="mt-0.5 text-xs font-bold text-encre">{label}</div>
                    <div className="text-xs font-semibold text-bordeaux">{count} inscrit{count > 1 ? 's' : ''}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-4 border-or bg-bordeaux-dark py-10 text-creme/90">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded border border-dashed border-or px-3 py-1 font-heading font-bold tracking-widest text-creme">BORDERO</div>
            <span className="font-body text-sm italic text-or">« Pour vous, nous traversons les frontières. »</span>
          </div>
          <div className="space-y-1 text-center text-xs text-creme/70 sm:text-right">
            <p>Plateforme de logistique culturelle collaborative • Édition Bêta-Testeurs</p>
            <p>France ➔ New York • Cape Town • Conakry • Guadeloupe</p>
          </div>
        </div>
      </footer>

      <div className={`pointer-events-none fixed bottom-5 right-5 z-50 transition-all duration-300 ${toast ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0'}`}>
        <div className="flex items-center gap-2.5 rounded-xl border border-[#C59B27]/50 bg-encre px-4 py-3 text-sm text-creme shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-or" />
          <span>{toast || 'Action effectuée'}</span>
        </div>
      </div>
    </div>
  );
}
