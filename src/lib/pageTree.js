// Arborescence officielle BORDERO.
// 4 espaces → rubriques → sous-rubriques. Chaque entrée pointe vers une vue distincte.
export const PAGE_SPACES = [
  {
    id: 'lecteur',
    label: 'Lecteur',
    homePath: '/catalogue',
    rubriques: [
      {
        id: 'catalogue',
        label: 'Catalogue',
        path: '/catalogue',
        sousRubriques: [
          { label: 'Recherche', path: '/recherche' },
          { label: 'Mon panier', path: '/panier' },
        ],
      },
      {
        id: 'bibliotheque',
        label: 'Ma bibliothèque',
        path: '/etagere',
        sousRubriques: [
          { label: 'Mes livres', path: '/etagere' },
          { label: 'Mes envies', path: '/wishlist' },
          { label: 'Mes favoris', path: '/favoris' },
        ],
      },
      { id: 'commandes', label: 'Mes commandes', path: '/mes-commandes', sousRubriques: [] },
      { id: 'collecte', label: 'Collecte', path: '/progression-collecte', sousRubriques: [] },
      {
        id: 'compte',
        label: 'Mon compte',
        path: '/profil',
        sousRubriques: [
          { label: 'Mes adresses', path: '/mes-adresses' },
          { label: 'Mon portefeuille', path: '/wallet' },
          { label: 'Aide', path: '/aide' },
        ],
      },
    ],
  },
  {
    id: 'voyageur',
    label: 'Voyageur',
    homePath: '/accueil-voyageur',
    rubriques: [
      { id: 'accueil', label: 'Accueil', path: '/accueil-voyageur', sousRubriques: [] },
      { id: 'missions', label: 'Missions', path: '/missions', sousRubriques: [] },
      { id: 'scanner', label: 'Scanner', path: '/scanner', sousRubriques: [] },
      { id: 'gains', label: 'Mes gains', path: '/wallet', sousRubriques: [] },
      { id: 'compte', label: 'Mon compte', path: '/profil', sousRubriques: [] },
    ],
  },
  {
    id: 'relais',
    label: 'Relais',
    homePath: '/stock',
    rubriques: [
      { id: 'stock', label: 'Stock', path: '/stock', sousRubriques: [] },
      { id: 'scanner', label: 'Scanner', path: '/scanner', sousRubriques: [] },
      { id: 'profils', label: 'Profils', path: '/profils', sousRubriques: [] },
      { id: 'collecte', label: 'Collecte', path: '/progression-collecte', sousRubriques: [] },
      { id: 'compte', label: 'Mon compte', path: '/profil', sousRubriques: [] },
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    homePath: '/admin?onglet=dashboard',
    rubriques: [
      {
        id: 'pilotage',
        label: 'Pilotage',
        path: '/admin?onglet=dashboard',
        sousRubriques: [
          { label: 'Accueil', path: '/admin?onglet=dashboard' },
          { label: "Activité de l'appli", path: '/admin?onglet=activite' },
          { label: 'Analytics comportements', path: '/admin?onglet=analytics' },
        ],
      },
      {
        id: 'validation',
        label: 'Validation',
        path: '/admin?onglet=validation-relais',
        sousRubriques: [
          { label: 'Validation relais', path: '/admin?onglet=validation-relais' },
          { label: 'Validation voyageurs', path: '/admin?onglet=validation-voyageurs' },
        ],
      },
      {
        id: 'logistique',
        label: 'Logistique',
        path: '/admin?onglet=livraisons',
        sousRubriques: [
          { label: 'Livraisons & États', path: '/admin?onglet=livraisons' },
          { label: 'Malles Collecte', path: '/admin?onglet=collectif' },
          { label: 'Achats par villes', path: '/admin?onglet=villes' },
        ],
      },
      { id: 'litiges', label: 'Litiges', path: '/admin?onglet=litiges', sousRubriques: [] },
      { id: 'catalogue', label: 'Catalogue livres', path: '/admin?onglet=catalogue', sousRubriques: [] },
      { id: 'reseau', label: 'Réseau relais', path: '/admin?onglet=relais', sousRubriques: [] },
      { id: 'dossier', label: 'Dossier Canvas', path: '/admin?onglet=dossier-canvas', sousRubriques: [] },
    ],
  },
];

export const getSpace = (spaceId) => PAGE_SPACES.find((space) => space.id === spaceId);