import {
  LayoutDashboard, Activity, Truck, MapPin, BarChart3,
  ScanLine, QrCode, Receipt, AlertTriangle,
  Store, Plane, Building2, Package,
  BookOpen, LayoutGrid,
} from 'lucide-react';

// Groupes de la console admin : un titre simple et une phrase qui dit à quoi sert le groupe.
export const ADMIN_GROUPS = [
  { id: 'pilotage', labelKey: 'adm_group_pilotage', descKey: 'adm_group_pilotage_desc' },
  { id: 'colis', labelKey: 'adm_group_colis', descKey: 'adm_group_colis_desc' },
  { id: 'relais', labelKey: 'adm_group_relais', descKey: 'adm_group_relais_desc' },
  { id: 'catalogue', labelKey: 'adm_group_catalogue', descKey: 'adm_group_catalogue_desc' },
];

// Toutes les fonctions de la console, rangées par groupe.
// `icon` est le composant lucide affiché dans le menu.
export const ADMIN_TABS = [
  { id: 'dashboard', group: 'pilotage', labelKey: 'adm_tab_dashboard', descKey: 'adm_tab_dashboard_desc', icon: LayoutDashboard },
  { id: 'activite', group: 'pilotage', labelKey: 'adm_tab_activite', descKey: 'adm_tab_activite_desc', icon: Activity },
  { id: 'livraisons', group: 'pilotage', labelKey: 'adm_tab_livraisons', descKey: 'adm_tab_livraisons_desc', icon: Truck },
  { id: 'villes', group: 'pilotage', labelKey: 'adm_tab_villes', descKey: 'adm_tab_villes_desc', icon: MapPin },
  { id: 'analytics', group: 'pilotage', labelKey: 'adm_tab_analytics', descKey: 'adm_tab_analytics_desc', icon: BarChart3 },

  { id: 'scanner', group: 'colis', labelKey: 'adm_tab_scanner', descKey: 'adm_tab_scanner_desc', icon: ScanLine },
  { id: 'qr-livraisons', group: 'colis', labelKey: 'adm_tab_qr_livraisons', descKey: 'adm_tab_qr_livraisons_desc', icon: QrCode },
  { id: 'factures', group: 'colis', labelKey: 'adm_tab_factures', descKey: 'adm_tab_factures_desc', icon: Receipt },
  { id: 'litiges', group: 'colis', labelKey: 'adm_tab_litiges', descKey: 'adm_tab_litiges_desc', icon: AlertTriangle },

  { id: 'validation-relais', group: 'relais', labelKey: 'adm_tab_validation_relais', descKey: 'adm_tab_validation_relais_desc', icon: Store },
  { id: 'validation-voyageurs', group: 'relais', labelKey: 'adm_tab_validation_voyageurs', descKey: 'adm_tab_validation_voyageurs_desc', icon: Plane },
  { id: 'relais', group: 'relais', labelKey: 'adm_tab_relais', descKey: 'adm_tab_relais_desc', icon: Building2 },
  { id: 'collectif', group: 'relais', labelKey: 'adm_tab_collectif', descKey: 'adm_tab_collectif_desc', icon: Package },

  { id: 'catalogue', group: 'catalogue', labelKey: 'adm_tab_catalogue', descKey: 'adm_tab_catalogue_desc', icon: BookOpen },
  { id: 'dossier-canvas', group: 'catalogue', labelKey: 'adm_tab_dossier_canvas', descKey: 'adm_tab_dossier_canvas_desc', icon: LayoutGrid },
];

// Fonctions réservées à l'administrateur principal (un agent bordeur ne les voit pas).
const AGENT_HIDDEN_TABS = ['validation-relais', 'validation-voyageurs', 'analytics', 'factures'];

export function visibleAdminTabs(role) {
  if (role === 'admin_secondaire') {
    return ADMIN_TABS.filter((tab) => !AGENT_HIDDEN_TABS.includes(tab.id));
  }
  return ADMIN_TABS;
}

export function adminGroupsWithTabs(tabs) {
  return ADMIN_GROUPS
    .map((group) => ({ ...group, tabs: tabs.filter((tab) => tab.group === group.id) }))
    .filter((group) => group.tabs.length > 0);
}
