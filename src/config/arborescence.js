// Arborescence des pages de Bordero.
// Chaque rubrique correspond à une vue distincte, avec sa propre URL.
// Pour changer la navigation : modifier PAGES (la page) et ARBORESCENCE (sa place par rôle).
// Les routes (App.jsx), la barre latérale et la barre mobile lisent ce fichier.
// Les libellés sont liés à des clés de traduction (src/lib/i18n/*.js).

export const PAGES = {
  catalogue: {
    path: '/catalogue',
    view: 'catalogue',
    label: 'Catalogue',
    labelKey: 'page_catalogue',
    icon: '🏠',
  },
  // Page de résultats : route distincte de la page de saisie, sans entrée
  // dans la navigation. Le contexte de recherche passe par `?q=`.
  accueilRelais: {
    path: '/accueil-relais',
    view: 'accueil-relais',
    label: 'Accueil',
    labelKey: 'page_accueil_relais',
    mobileLabelKey: 'page_accueil_relais_mobile',
    icon: '🏪',
  },
  rechercheResultats: {
    path: '/catalogue/resultats',
    view: 'recherche-resultats',
    label: 'Résultats de recherche',
    labelKey: 'catalogue_results',
    icon: '🔎',
  },
  etagere: {
    path: '/etagere',
    aliases: ['/bibliotheque'],
    view: 'etagere',
    label: 'Bibliothèque',
    labelKey: 'page_etagere',
    mobileLabelKey: 'page_etagere_mobile',
    icon: '▥',
  },
  wishlist: {
    path: '/wishlist',
    view: 'wishlist',
    label: 'Carnet d’envies',
    labelKey: 'page_wishlist',
    mobileLabelKey: 'page_wishlist_mobile',
    icon: '♡',
  },
  favoris: {
    path: '/favoris',
    view: 'favoris',
    label: 'Favoris',
    labelKey: 'page_favoris',
    icon: '★',
  },
  scanner: {
    path: '/scanner',
    view: 'scanner',
    label: 'Scanner',
    labelKey: 'page_scanner',
    icon: '📷',
  },
  progressionCollecte: {
    path: '/progression-collecte',
    view: 'progression-collecte',
    label: 'Collecte',
    labelKey: 'page_collecte',
    icon: '⚖️',
  },
  wallet: {
    path: '/wallet',
    view: 'wallet',
    label: 'Wallet',
    labelKey: 'page_wallet',
    mobileLabelKey: 'page_wallet_mobile',
    icon: '👛',
  },
  profil: {
    path: '/profil',
    aliases: ['/panel-profil', '/PanelProfil', '/PanelProfil/', '/panelprofil'],
    view: 'profil',
    label: 'Profil',
    labelKey: 'page_profil',
    icon: '👤',
  },
  accueilVoyageur: {
    path: '/accueil-voyageur',
    view: 'accueil-voyageur',
    label: 'Accueil voyageur',
    labelKey: 'page_accueil_voyageur',
    mobileLabelKey: 'page_accueil_voyageur_mobile',
    icon: '✈️',
  },
  missions: {
    path: '/missions',
    view: 'missions',
    label: 'Missions',
    labelKey: 'page_missions',
    icon: '🗺️',
  },
  stock: {
    path: '/stock',
    aliases: ['/Stock'],
    view: 'stock',
    label: 'Inventaire',
    labelKey: 'page_stock',
    mobileLabelKey: 'page_stock_mobile',
    icon: '📦',
  },
  profils: {
    path: '/profils',
    view: 'profils',
    label: 'Profils relais',
    labelKey: 'page_profils',
    mobileLabelKey: 'page_profils_mobile',
    icon: '📊',
  },
  aide: {
    path: '/aide',
    view: 'aide',
    label: 'Aide',
    labelKey: 'page_aide',
    icon: '❔',
  },
  admin: {
    path: '/admin',
    aliases: ['/Admin'],
    view: 'admin',
    label: 'Console admin',
    labelKey: 'page_admin',
    mobileLabelKey: 'page_admin_mobile',
    icon: '⌘',
  },
};

// `children` = sous-rubriques affichées sous la rubrique parente dans la barre latérale.
// `mobile: false` = rubrique masquée dans la barre du bas sur téléphone.
// `labelKey` = clé de traduction spécifique au rôle (remplace celle de PAGES).
export const ARBORESCENCE = {
  lecteur: [
    { page: 'catalogue' },
    {
      page: 'etagere',
      children: [
        { page: 'wishlist' },
        { page: 'favoris', mobile: false },
      ],
    },
    { page: 'scanner', mobile: false },
    { page: 'progressionCollecte' },
    { page: 'wallet', mobile: false },
    { page: 'profil' },
  ],
  voyageur: [
    {
      page: 'accueilVoyageur',
      children: [{ page: 'missions' }],
    },
    { page: 'scanner' },
    { page: 'catalogue', mobile: false },
    { page: 'wallet', labelKey: 'page_wallet_voyageur' },
    { page: 'profil' },
  ],
  relais: [
    { page: 'accueilRelais' },
    { page: 'scanner' },
    { page: 'stock' },
    { page: 'profils' },
    { page: 'profil' },
    { page: 'aide', mobile: false },
  ],
  admin: [
    { page: 'catalogue' },
    { page: 'scanner', mobile: false },
    { page: 'profil' },
    { page: 'admin' },
  ],
};

const flatten = (items, depth = 0) =>
  items.flatMap((item) => {
    const page = PAGES[item.page];
    if (!page) return [];
    const entry = {
      id: item.page,
      path: page.path,
      view: page.view,
      icon: page.icon,
      label: item.label || page.label,
      mobileLabel: item.label || page.mobileLabel || page.label,
      labelKey: item.labelKey || page.labelKey,
      mobileLabelKey: item.mobileLabelKey || item.labelKey || page.mobileLabelKey || page.labelKey,
      mobile: item.mobile !== false,
      depth,
    };
    return [entry, ...flatten(item.children || [], depth + 1)];
  });

export function getArborescence(role) {
  const key = role === 'admin_secondaire' ? 'admin' : role;
  return ARBORESCENCE[key] || ARBORESCENCE.lecteur;
}

export function getNavigation(role) {
  return flatten(getArborescence(role));
}

export function getMobileNavigation(role) {
  return getNavigation(role).filter((item) => item.mobile);
}

const PATH_TO_PAGE = Object.entries(PAGES).reduce((map, [id, page]) => {
  map[page.path] = id;
  (page.aliases || []).forEach((alias) => {
    map[alias] = id;
  });
  return map;
}, {});

export function resolvePage(pathname) {
  const id = PATH_TO_PAGE[pathname];
  return id ? { id, ...PAGES[id] } : null;
}

export function getPage(idOrView) {
  if (PAGES[idOrView]) return { id: idOrView, ...PAGES[idOrView] };
  const found = Object.entries(PAGES).find(([, page]) => page.view === idOrView);
  return found ? { id: found[0], ...found[1] } : null;
}

export function getPages() {
  return Object.entries(PAGES).map(([id, page]) => ({ id, ...page }));
}

export function isPageInRole(role, pathname) {
  const page = resolvePage(pathname);
  if (!page) return false;
  return getNavigation(role).some((item) => item.id === page.id);
}
