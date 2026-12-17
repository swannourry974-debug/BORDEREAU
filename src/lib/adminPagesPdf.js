import html2canvas from 'html2canvas';
import { localeFor } from './i18n/locale';
import { translations } from './i18n/index';

const PAGE_GROUPS = [
  {
    titleKey: 'adm_pdf_group_public',
    audienceKey: 'adm_pdf_audience_visitors',
    items: [
      ['adm_pdf_page_home_label', '/', 'adm_pdf_page_home_desc'],
      ['adm_pdf_page_reader_label', '/landing-lecteur', 'adm_pdf_page_reader_desc'],
      ['adm_pdf_page_traveler_label', '/landing-voyageur', 'adm_pdf_page_traveler_desc'],
      ['adm_pdf_page_relay_label', '/landing-relais', 'adm_pdf_page_relay_desc'],
      ['adm_pdf_page_relay_access_label', '/relais', 'adm_pdf_page_relay_access_desc'],
    ],
  },
  {
    titleKey: 'adm_pdf_group_reader',
    audienceKey: 'adm_pdf_audience_readers',
    items: [
      ['adm_pdf_page_catalogue_label', '/catalogue', 'adm_pdf_page_catalogue_desc'],
      ['adm_pdf_page_shelf_label', '/etagere', 'adm_pdf_page_shelf_desc'],
      ['adm_pdf_page_library_label', '/bibliotheque', 'adm_pdf_page_library_desc'],
      ['adm_pdf_page_wishlist_label', '/wishlist', 'adm_pdf_page_wishlist_desc'],
      ['adm_pdf_page_favorites_label', '/favoris', 'adm_pdf_page_favorites_desc'],
      ['adm_pdf_page_collecte_label', '/progression-collecte', 'adm_pdf_page_collecte_desc'],
      ['adm_pdf_page_profile_label', '/profil', 'adm_pdf_page_profile_desc'],
      ['adm_pdf_page_wallet_label', '/wallet', 'adm_pdf_page_wallet_desc'],
      ['adm_pdf_page_help_label', '/aide', 'adm_pdf_page_help_desc'],
    ],
  },
  {
    titleKey: 'adm_pdf_group_traveler_relay',
    audienceKey: 'adm_pdf_audience_travelers_relays',
    items: [
      ['adm_pdf_page_missions_label', '/missions', 'adm_pdf_page_missions_desc'],
      ['adm_pdf_page_traveler_home_label', '/accueil-voyageur', 'adm_pdf_page_traveler_home_desc'],
      ['adm_pdf_page_relay_stock_label', '/stock', 'adm_pdf_page_relay_stock_desc'],
      ['adm_pdf_page_scanner_label', '/scanner', 'adm_pdf_page_scanner_desc'],
      ['adm_pdf_page_relay_profiles_label', '/profils', 'adm_pdf_page_relay_profiles_desc'],
    ],
  },
  {
    titleKey: 'adm_pdf_group_admin',
    audienceKey: 'adm_pdf_audience_admin',
    items: [
      ['adm_pdf_page_admin_dashboard_label', '/admin', 'adm_pdf_page_admin_dashboard_desc'],
      ['adm_pdf_page_profile_panel_label', '/panel-profil', 'adm_pdf_page_profile_panel_desc'],
    ],
  },
];

const C = { burgundy: '0.431 0.118 0.180', ivory: '0.953 0.910 0.824', gold: '0.780 0.631 0.353', ink: '0.118 0.102 0.094', orange: '0.761 0.255 0.047' };
const euro = (v, locale = 'fr-FR') => `${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v || 0))} EUR`;
const clean = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
const htmlSafe = (v) => String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const esc = (v) => clean(v).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const txt = (text, x, y, size = 11, color = C.ink) => `${fill(color)} BT /F1 ${size} Tf ${x} ${y} Td (${esc(text)}) Tj ET`;
const fill = (rgb) => `${rgb} rg`;
const stroke = (rgb) => `${rgb} RG`;
const rect = (x, y, w, h, color) => `${fill(color)} ${x} ${y} ${w} ${h} re f`;
const border = (x, y, w, h, color) => `${stroke(color)} ${x} ${y} ${w} ${h} re S`;
const line = (x1, y1, x2, y2, color) => `${stroke(color)} ${x1} ${y1} m ${x2} ${y2} l S`;

function fallbackT(key, vars) {
  let value = translations.fr[key] ?? key;
  if (vars) Object.entries(vars).forEach(([k, v]) => { value = value.replaceAll(`{${k}}`, v); });
  return value;
}

function shell(title, page, total, t) {
  return [
    rect(0, 0, 595, 842, C.ivory),
    rect(0, 792, 595, 50, C.burgundy),
    txt('BORDERO', 42, 814, 18, C.ivory),
    txt(title, 342, 814, 10, C.ivory),
    line(42, 58, 553, 58, C.gold),
    txt(t('adm_pdf_page_footer', { page, total }), 500, 36, 9),
  ];
}

function buildPdf(pageStreams) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>'];
  objects.push(`<< /Type /Pages /Kids [${pageStreams.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pageStreams.length} >>`);
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pageStreams.forEach((stream, i) => {
    const pageId = 4 + i * 2;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageId + 1} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(o => { pdf += `${String(o).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

function cover(origin, today, t) {
  return [
    rect(0, 0, 595, 842, C.ivory), rect(0, 0, 190, 842, C.burgundy), border(32, 92, 531, 658, C.gold),
    txt('BORDERO', 66, 702, 28, C.ivory), txt(t('adm_pdf_cover_title'), 224, 686, 18),
    txt(t('adm_pdf_cover_subtitle'), 224, 656, 12), txt(t('adm_pdf_generated_on', { date: today }), 224, 632, 11),
    txt(t('adm_pdf_application', { origin }), 224, 608, 10),
    txt(t('adm_pdf_cover_content'), 224, 560, 11),
    txt(t('adm_pdf_cover_usage'), 224, 540, 11),
  ].join('\n');
}

function statsCards(stats, t, locale) {
  return [
    [t('adm_pdf_stat_ca_day'), euro(stats?.caJour, locale)],
    [t('adm_pdf_stat_ca_month'), euro(stats?.caMois, locale)],
    [t('adm_pdf_stat_orders_filtered'), stats?.filteredCommandes?.length || 0],
    [t('adm_pdf_stat_blocked_48h'), stats?.bloquees?.length || 0],
    [t('adm_pdf_stat_disputes'), stats?.litiges?.length || 0],
    [t('adm_pdf_stat_profiles_pending'), stats?.profilsAttente || 0],
    [t('adm_pdf_stat_visible_relays'), stats?.visibleRelays?.length || 0],
    [t('adm_pdf_stat_active_travelers'), stats?.voyageurs?.actifs || 0],
  ];
}

function statsPage(stats, page, total, t, locale) {
  const cards = statsCards(stats, t, locale);
  const ops = shell(t('adm_pdf_stats_title'), page, total, t);
  ops.push(txt(t('adm_pdf_stats_heading'), 54, 744, 22), txt(t('adm_pdf_stats_subtitle'), 54, 716, 11));
  cards.forEach(([label, value], i) => {
    const x = i % 2 === 0 ? 54 : 314;
    const y = 650 - Math.floor(i / 2) * 92;
    ops.push(rect(x, y, 228, 62, '0.980 0.945 0.870'), border(x, y, 228, 62, C.gold), txt(label, x + 18, y + 38, 10), txt(value, x + 18, y + 16, 18));
  });
  return ops.join('\n');
}

function groupPage(group, origin, page, total, t) {
  const title = t(group.titleKey);
  const ops = shell(title, page, total, t);
  ops.push(txt(title, 54, 744, 21), txt(t('adm_pdf_audience', { audience: t(group.audienceKey) }), 54, 718, 11), line(54, 696, 541, 696, C.gold));
  let y = 662;
  group.items.forEach(([labelKey, path, descKey], index) => {
    ops.push(rect(54, y - 34, 487, 50, index % 2 ? '0.965 0.920 0.835' : '0.990 0.960 0.900'));
    ops.push(border(54, y - 34, 487, 50, '0.780 0.631 0.353'));
    ops.push(txt(t(labelKey), 72, y, 13), txt(t(descKey), 72, y - 17, 9), txt(`${origin}${path}`, 336, y - 17, 8));
    y -= 62;
  });
  return ops.join('\n');
}

function openExportBlob(blob, filename, previewWindow) {
  const url = URL.createObjectURL(blob);
  const target = previewWindow && !previewWindow.closed ? previewWindow : window.open('', '_blank');

  if (target) {
    target.document.title = filename;
    target.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    return;
  }

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

function renderCard(parent, title, subtitle, rows = []) {
  const card = document.createElement('section');
  card.style.cssText = 'width:1080px;min-height:1520px;background:#F3E8D2;color:#1E1A18;padding:72px;box-sizing:border-box;font-family:Georgia,serif;border-bottom:18px solid #6E1E2E;position:relative;';
  card.innerHTML = `
    <div style="height:92px;background:#6E1E2E;color:#F3E8D2;margin:-72px -72px 62px;padding:28px 72px;box-sizing:border-box;font:700 34px Georgia,serif;letter-spacing:4px;">BORDERO</div>
    <h1 style="margin:0;color:#6E1E2E;font-size:48px;line-height:1.1;">${htmlSafe(title)}</h1>
    <p style="margin:18px 0 42px;color:#3B2A23;font-size:24px;">${htmlSafe(subtitle)}</p>
  `;
  rows.forEach((row, index) => {
    const item = document.createElement('div');
    item.style.cssText = `margin:0 0 22px;padding:26px 30px;background:${index % 2 ? '#F7EEDC' : '#FFF7E6'};border:2px solid #C7A15A;border-radius:22px;box-shadow:0 12px 28px rgba(59,42,35,.10);`;
    item.innerHTML = `<strong style="display:block;color:#6E1E2E;font-size:27px;margin-bottom:8px;">${htmlSafe(row[0])}</strong><span style="display:block;font-size:20px;color:#3B2A23;line-height:1.35;">${htmlSafe(row[1])}</span>${row[2] ? `<small style="display:block;margin-top:10px;color:#6E1E2E;font-size:16px;font-family:Arial,sans-serif;">${htmlSafe(row[2])}</small>` : ''}`;
    card.appendChild(item);
  });
  parent.appendChild(card);
}

function buildPngSource(stats, t, locale) {
  const origin = window.location.origin;
  const today = new Date().toLocaleDateString(locale);
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;left:-12000px;top:0;width:1080px;background:#F3E8D2;z-index:-1;';

  renderCard(root, t('adm_pdf_png_cover_title'), t('adm_pdf_generated_on', { date: today }), [
    [t('adm_pdf_application_label'), origin],
    [t('adm_pdf_content_label'), t('adm_pdf_cover_content')],
    [t('adm_pdf_usage_label'), t('adm_pdf_cover_usage')],
  ]);

  renderCard(root, t('adm_pdf_stats_heading'), t('adm_pdf_stats_subtitle'), statsCards(stats, t, locale));

  PAGE_GROUPS.forEach(group => renderCard(root, t(group.titleKey), t('adm_pdf_audience', { audience: t(group.audienceKey) }), group.items.map(([labelKey, path, descKey]) => [t(labelKey), t(descKey), `${origin}${path}`])));

  document.body.appendChild(root);
  return root;
}

export function downloadApplicationPagesPdf({ stats, lang = 'fr', t = fallbackT } = {}) {
  const origin = window.location.origin;
  const locale = localeFor(lang);
  const today = new Date().toLocaleDateString(locale);
  const total = PAGE_GROUPS.length + 2;
  const streams = [cover(origin, today, t), statsPage(stats, 2, total, t, locale), ...PAGE_GROUPS.map((group, i) => groupPage(group, origin, i + 3, total, t))];
  const blob = buildPdf(streams);
  openExportBlob(blob, `bordero-dossier-pages-capturees-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function downloadApplicationPagesPng({ stats, lang = 'fr', t = fallbackT } = {}) {
  const locale = localeFor(lang);
  const previewWindow = window.open('', '_blank');
  if (previewWindow) {
    previewWindow.document.write(`<p style="font-family:Arial;padding:24px;color:#6E1E2E;">${htmlSafe(t('adm_pdf_png_preparing'))}</p>`);
  }

  const source = buildPngSource(stats, t, locale);
  const canvas = await html2canvas(source, { backgroundColor: '#F3E8D2', scale: 1, useCORS: true });
  source.remove();

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 0.96));
  openExportBlob(blob, `bordero-dossier-pages-capturees-${new Date().toISOString().slice(0, 10)}.png`, previewWindow);
}
