/* Venivi — interface « billetterie ». */
import { animate, stagger, createTimeline } from './anime.esm.min.js';
import * as E from './engine.js';
import { startLive, status as live, remoteSearch } from './live.js';
const { S, esc } = E;

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const FORMSPREE_URL = 'https://formspree.io/f/xaeoyqzb';
const VERSION = 'V26';

/* ---------- Icônes (traits) ---------- */
const ICONS = {
  humour: '<circle cx="12" cy="12" r="9"/><path d="M8 14.5a4.5 4.5 0 0 0 8 0"/><path d="M9 9.5h.01M15 9.5h.01"/>',
  theatre: '<path d="M4 4h16v6a8 8 0 0 1-16 0z"/><path d="M8.5 9h.01M15.5 9h.01"/><path d="M9 13.5a3 3 0 0 0 6 0"/>',
  concert: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  musical: '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4M8 21h8"/>',
  danse: '<circle cx="13" cy="4" r="2"/><path d="M11 8 7 12l3 2-2 7"/><path d="m11 8 4 2 3-2"/><path d="m10 14 5 2 1 5"/>',
  cirque: '<path d="M3 20 12 5l9 15z"/><path d="M12 5v15"/><path d="m9 20 3-6 3 6"/><path d="M12 5V2l3 1-3 1"/>',
  opera: '<path d="M12 3 21 8H3z"/><path d="M4 10h16M3 21h18"/><path d="M6 10v11M10 10v11M14 10v11M18 10v11"/>',
  jeune: '<path d="M12 3a6 6 0 0 0-6 6c0 4 6 8 6 8s6-4 6-8a6 6 0 0 0-6-6z"/><path d="M12 17c0 2-2 3-1 5"/>',
  salon: '<path d="M3 9h18l-2-5H5z"/><path d="M5 9v11M19 9v11M3 20h18"/><path d="M9 20v-6h6v6"/>',
  festival: '<path d="m12 3 2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/>',
  expo: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="8.5" r="1.5"/>',
};
const icon = (id, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[id] || ICONS.festival}</svg>`;
const TAB_ICONS = {
  accueil: '<path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-7h6v7"/>',
  decouvrir: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 9h14"/><path d="M9 14h6"/>',
  favoris: '<path d="M12 21s-7.5-4.6-9.3-9.6C1.5 7.8 4 4.5 7.4 4.5c2 0 3.6 1.1 4.6 2.7 1-1.6 2.6-2.7 4.6-2.7 3.4 0 5.9 3.3 4.7 6.9C19.5 16.4 12 21 12 21z"/>',
  profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
};

/* ---------- Petits outils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view');
/* Indicateur « goutte » : une pilule qui glisse sous l'élément actif. */
function blob(container, active, instant) {
  if (!container) return;
  let b = container.querySelector(':scope > .blob-ind');
  if (!b) { b = document.createElement('span'); b.className = 'blob-ind'; container.prepend(b); instant = true; }
  if (!active) { b.style.opacity = 0; return; }
  b.style.opacity = 1;
  if (instant || REDUCED) b.style.transition = 'none';
  b.style.width = active.offsetWidth + 'px'; b.style.height = active.offsetHeight + 'px';
  b.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
  if (instant || REDUCED) { b.offsetWidth; b.style.transition = ''; }
}
function blobs(root = document, instant = true) {
  for (const c of $$('.doors, .occ', root)) blob(c, $(':scope > [aria-pressed="true"]', c), instant);
}
addEventListener('resize', () => { blobs(); for (const c of [$('#tabs .in'), $('#side-nav')]) blob(c, c && $('[aria-current="page"]', c), true); });
const whyTxt = why => why && why.length ? why.join(', ') : '';
let toastTimer;
function toast(msg) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; clearTimeout(toastTimer);
  if (!REDUCED) animate(t, { opacity: [0, 1], translateY: [12, 0], duration: 260, ease: 'outQuad' });
  toastTimer = setTimeout(() => t.remove(), 2600);
}
function setCuts() {
  // La ligne de découpe suit la hauteur réelle de la partie haute du billet.
  for (const t of $$('.tkt')) { const top = $(':scope > .top', t); if (top) t.style.setProperty('--cut', top.offsetHeight + 'px'); }
}
addEventListener('resize', setCuts);

/* ---------- Composants billets ---------- */
function rowTicket(x) {
  const e = x.e; const d = x.date || E.nextDate(e);
  const day = d ? E.dayLabel(d) : 'Date à vérifier';
  const fav = S.favs.includes(e.id);
  return `<a class="row-tkt reveal" data-cat="${e.cat}" href="#fiche-${e.id}">
    <div class="stub grad"><span class="d">${esc(day)}</span><span class="h">${esc(E.hhmm(x.hr || (d && e.times[d])) || '—')}</span></div>
    <div class="body">
      <span class="cat">${esc(E.catT(e.cat))}${e.cine ? ' · ciné' : ''}</span>
      <h3>${esc(e.t)}</h3>
      <span class="where">${esc(e.venue)}${e.city && e.city !== e.venue ? ' · ' + esc(e.city) : ''} · ${esc(E.priceTxt(e))}</span>
      ${x.why && x.why.length ? `<span class="why"><b>Pourquoi ?</b> ${esc(whyTxt(x.why))}</span>` : ''}
    </div>${fav ? '<i class="punch" title="Dans vos favoris"></i>' : ''}</a>`;
}
function vTicket(x) {
  const e = x.e; const d = new Date(x.date + 'T12:00:00');
  return `<a class="v-tkt reveal" data-cat="${e.cat}" href="#fiche-${e.id}"><div class="atropos"><div class="atropos-scale"><div class="atropos-rotate"><div class="atropos-inner">
    <div class="tkt-w" style="height:100%"><div class="tkt">
      <div class="head grad">${icon(e.cat, 'glyph')}
        <span class="pill">${esc(E.catT(e.cat))}</span>
        <div style="display:flex;align-items:end;gap:12px"><div class="bubble" data-atropos-offset="6"><b>${d.getDate()}</b><small>${esc(E.fmt(d, { month: 'short' }).replace('.', ''))}</small></div><span class="when">${esc(E.fmt(d, { weekday: 'long' }))}<br>${esc(E.hhmm(x.hr))}</span></div>
      </div><i class="perf"></i>
      <div class="foot"><h3>${esc(e.t)}</h3><span class="where">${esc(e.venue)} · ${esc(E.priceTxt(e))}</span>
        <span class="why">${esc(whyTxt(x.why) || 'Une idée pour vous')}</span></div>
    </div></div></div></div></div></div></a>`;
}

/* ---------- Newsletter (Brevo) : sans compte, seule l'adresse e-mail est envoyée, avec double confirmation ---------- */
const BREVO_FORM = 'https://449155e1.sibforms.com/serve/MUIFABnwAH1eGG8V-Oyhsfucs7x-tf7Qgc2R9lWhkkY4TOtjdHUdMpFifeWcje-_eOQEQNvlAY3zvAbi8Dzm-U0AXOda47JUyudm2F_-t09KD6vQ4MmlI77biUf0FVvEiq2meqaFyJ82rUA2cVMKlaavgkS3TyXUIb1Qe2DhmRdvI7f8_MgwhOvR0--DLMs-AnMRjBvORdFvLD07SA==';
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
async function subscribe(email) {
  try {
    // Réponse illisible depuis le site (no-cors) : l'envoi part, Brevo envoie le mail de confirmation.
    await fetch(BREVO_FORM, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ EMAIL: email.trim(), email_address_check: '', locale: 'fr', html_type: 'simple' }) });
    S.news = { at: E.iso(E.today) }; E.save(); // l'adresse elle-même n'est pas gardée sur l'appareil
    return true;
  } catch { return false; }
}
function newsBox(where) {
  if (S.news) return '';
  return `<section class="panel news" aria-labelledby="news-t-${where}"><h2 class="h2" id="news-t-${where}">Nos idées du week-end, <em>chaque jeudi</em></h2>
    <p class="muted">Une newsletter par semaine, sans pub. Pas de compte, juste votre e-mail. Désinscription en un clic.</p>
    <form class="news-form" data-news novalidate><label class="sr" for="news-${where}">Votre adresse e-mail</label>
      <div class="askrow"><input type="email" id="news-${where}" name="email" placeholder="votre@email.fr" autocomplete="email" inputmode="email" required><button class="btn go">Je m’inscris</button></div>
      <label class="check"><input type="checkbox" name="ok" required> J’accepte de recevoir la newsletter Venivi.</label>
      <p class="hint" role="status"></p></form></section>`;
}
document.addEventListener('submit', async ev => {
  const f = ev.target.closest && ev.target.closest('form[data-news]'); if (!f) return;
  ev.preventDefault();
  const email = f.email.value.trim(), msg = f.querySelector('[role=status]');
  if (!emailOk(email)) { msg.textContent = 'Adresse e-mail incomplète.'; f.email.focus(); return; }
  if (!f.ok.checked) { msg.textContent = 'Cochez la case pour accepter la newsletter.'; return; }
  msg.textContent = 'Envoi…';
  const ok = await subscribe(email);
  if (ok) f.closest('.news').innerHTML = '<h2 class="h2">Merci&nbsp;!</h2><p class="muted">Confirmez votre inscription en cliquant sur le lien du mail que nous venons de vous envoyer.</p>';
  else msg.textContent = 'Envoi impossible pour l’instant. Vérifiez votre connexion et réessayez.';
});

/* ---------- V25 : transfert de profil, agenda, installation, hors connexion ---------- */
// Transfert : le profil voyage dans le lien (partie après #, jamais envoyée au serveur).
const TKEYS = ['name', 'city', 'ageBand', 'types', 'styles', 'artists', 'venues', 'who', 'ages', 'moments', 'budget', 'envie', 'favs', 'went', 'news', 'agenda'];
const b64u = str => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = str => decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))));
function transferLink() {
  const o = { v: 1 };
  for (const k of TKEYS) { const v = S[k]; if (v == null || (Array.isArray(v) && !v.length) || v === '') continue; o[k] = Array.isArray(v) ? v.slice(-60) : v; }
  return 'https://venivi.fr/#transfert=' + b64u(JSON.stringify(o));
}
function transferMail() {
  return 'mailto:?subject=' + encodeURIComponent('Mon profil Venivi') + '&body=' + encodeURIComponent('Ouvrez ce lien sur votre autre appareil pour retrouver votre profil Venivi :\n\n' + transferLink());
}
function importTransfer() {
  const h = location.hash; if (!h.startsWith('#transfert=')) return;
  try {
    const o = JSON.parse(unb64u(h.slice(11)));
    if (!o || o.v !== 1) throw 0;
    const had = S.done;
    if (Array.isArray(o.agenda)) {
      const ok = o.agenda.filter(a => a && typeof a.t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date)).slice(0, 100)
        .map(a => ({ n: +a.n || Date.now() + Math.random(), id: +a.id || undefined, t: a.t.slice(0, 120), venue: String(a.venue || '').slice(0, 100), city: String(a.city || '').slice(0, 60), address: String(a.address || '').slice(0, 120), date: a.date, time: /^\d{2}:\d{2}$/.test(a.time) ? a.time : '', geo: a.geo && isFinite(a.geo.lat) ? { lat: +a.geo.lat, lon: +a.geo.lon } : null }));
      const seen = new Set((S.agenda || []).map(a => a.n));
      S.agenda = had ? [...(S.agenda || []), ...ok.filter(a => !seen.has(a.n))] : ok;
      delete o.agenda;
    }
    for (const k of TKEYS) {
      if (!(k in o)) continue;
      if (Array.isArray(o[k]) && Array.isArray(S[k]) && had) S[k] = [...new Set([...S[k], ...o[k].map(String)])];
      else if (Array.isArray(o[k])) S[k] = o[k].map(String).slice(0, 200);
      else if (typeof o[k] === 'string' || (k === 'news' && typeof o[k] === 'object')) S[k] = o[k];
    }
    S.done = true; E.save();
    history.replaceState(null, '', location.pathname + '#accueil');
    setTimeout(() => toast(had ? 'Profil reçu : favoris et artistes ajoutés à ceux de cet appareil' : 'Profil récupéré : bienvenue ' + (S.name || '') + ' !'), 900);
  } catch { history.replaceState(null, '', location.pathname + '#accueil'); setTimeout(() => toast('Lien de transfert illisible'), 900); }
}
let qrLoading = null;
function loadQr() { return qrLoading || (qrLoading = new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = 'qrcode.js?v=26'; sc.onload = () => ok(window.qrcode); sc.onerror = ko; document.head.append(sc); })); }
async function showQr() {
  const box = $('#qr-box'); if (!box) return;
  if (!box.hidden) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = '<p class="hint">Préparation du QR code…</p>';
  try {
    const qrcode = await loadQr(); const q = qrcode(0, 'L'); q.addData(transferLink()); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 4, scalable: true, alt: 'QR code de votre profil Venivi' }) + '<p class="hint">Ouvrez l’appareil photo de votre autre téléphone et visez ce code.</p>';
  } catch { box.innerHTML = '<p class="hint">QR code indisponible : utilisez « Copier le lien ».</p>'; }
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }

// Agenda : fichier .ics (iPhone, Outlook, Android) avec rappel la veille, ou Google Agenda.
const icsEsc = t => String(t || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
function slot(e, d) {
  const t = e.times[d] || ''; const day = d.replace(/-/g, '');
  if (!t) return { allDay: true, start: day, end: E.iso(new Date(new Date(d + 'T12:00:00').getTime() + 864e5)).replace(/-/g, '') };
  const [h, m] = t.split(':').map(Number); const end = new Date(2000, 0, 1, h + 2, m);
  return { allDay: false, start: day + 'T' + t.replace(':', '') + '00', end: day + 'T' + String(end.getHours()).padStart(2, '0') + String(end.getMinutes()).padStart(2, '0') + '00' };
}
function downloadIcs(e, d) {
  const s = slot(e, d), where = [e.venue, e.address, e.city].filter(Boolean).join(', ');
  const link = 'https://venivi.fr/#fiche-' + e.id;
  const dt = (k, v) => s.allDay ? `${k};VALUE=DATE:${v}` : `${k};TZID=Europe/Paris:${v}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Venivi//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:' + e.id + '-' + d + '@venivi.fr', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
    dt('DTSTART', s.start), dt('DTEND', s.end), 'SUMMARY:' + icsEsc(e.t), 'LOCATION:' + icsEsc(where),
    'DESCRIPTION:' + icsEsc((e.times[d] ? '' : 'Horaire à vérifier. ') + 'Fiche Venivi : ' + link), 'URL:' + link,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc('Demain : ' + e.t), 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'venivi-' + e.t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '.ics';
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function gcalUrl(e, d) {
  const s = slot(e, d);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: e.t, dates: s.start + '/' + s.end, ctz: 'Europe/Paris',
    location: [e.venue, e.address, e.city].filter(Boolean).join(', '), details: 'Fiche Venivi : https://venivi.fr/#fiche-' + e.id }).toString();
}

// Installation : bouton natif (Android, ordinateur) ou mode d'emploi (iPhone), à partir de la 2e visite ou d'un favori.
let installEvt = null;
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); installEvt = ev; const z = $('#install-zone'); if (z) z.innerHTML = installCard(); });
addEventListener('appinstalled', () => { installEvt = null; const z = $('#install-zone'); if (z) z.innerHTML = ''; toast('Venivi est installé sur votre écran d’accueil'); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function countVisit() { try { if (!sessionStorage.getItem('venivi-s')) { sessionStorage.setItem('venivi-s', '1'); localStorage.setItem('venivi-visits', String(+(localStorage.getItem('venivi-visits') || 0) + 1)); } } catch { } }
function installCard() {
  if (standalone()) return '';
  let visits = 0, later = 0; try { visits = +(localStorage.getItem('venivi-visits') || 0); later = +(localStorage.getItem('venivi-install-later') || 0); } catch { }
  if (Date.now() - later < 14 * 864e5) return '';
  if (visits < 2 && !S.favs.length) return '';
  const ios = isIOS() && !installEvt;
  if (!installEvt && !ios) return '';
  return `<section class="panel install"><h2 class="h2">Venivi sur votre <em>écran d’accueil</em></h2>
    ${ios ? `<p class="muted">Touchez <svg class="ios-share" viewBox="0 0 24 24" aria-label="Partager" role="img"><path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>. Venivi s’ouvrira comme une appli, même sans réseau.</p>`
      : `<p class="muted">Une icône, une ouverture instantanée, et vos idées même sans réseau.</p>`}
    <div class="chips">${ios ? '' : '<button type="button" class="btn go" data-install>Installer Venivi</button>'}<button type="button" class="btn ghost small" data-install-later>Plus tard</button></div></section>`;
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-install],[data-install-later]'); if (!b) return;
  const z = $('#install-zone');
  if (b.hasAttribute('data-install') && installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => ({})); installEvt = null; if (r.outcome !== 'accepted' && z) z.innerHTML = ''; }
  else { try { localStorage.setItem('venivi-install-later', String(Date.now())); } catch { } if (z) z.innerHTML = ''; }
});

// Hors connexion : l'appli et le dernier agenda restent disponibles (service worker), avec un bandeau.
function registerSW() { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => { }); }
function watchOnline() {
  const show = () => {
    let bar = $('#offline'); if (navigator.onLine) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'offline'; bar.setAttribute('role', 'status'); document.body.append(bar); }
    bar.textContent = 'Hors connexion : agenda du ' + E.catalogDate() + '. Les liens de réservation reviendront avec le réseau.';
  };
  addEventListener('online', show); addEventListener('offline', show); show();
}

/* ---------- Questionnaire ---------- */
const STEP_META = [
  ['Admission', 'Votre prochaine sortie <em>commence ici.</em>', 'Cinq questions rapides, puis des idées de sorties pour chaque jour : spectacles, concerts, expositions, à deux, entre amis ou avec les enfants.'],
  ['Vos goûts', '{name}qu’est-ce qui vous fait <em>vibrer&nbsp;?</em>', 'Choisissez-en autant que vous voulez.'],
  ['Votre musique', 'Qu’aimez-vous <em>écouter&nbsp;?</em>', 'Vos styles d’abord, puis quelques artistes si vous voulez : ils nous aident à comprendre vos goûts. Tout est facultatif.'],
  ['La troupe', 'Vous sortez <em>avec qui&nbsp;?</em>', 'Plusieurs réponses possibles : on vous fera des suggestions pour chaque occasion.'],
  ['Le pratique', 'Vos moments, <em>votre budget.</em>', 'On vous propose quand même quelque chose chaque jour.'],
];
let onbStep = 0, editing = false, draft = null;

function stepValid(i) {
  if (i === 0) return draft.city.trim().length > 1;
  if (i === 1) return draft.types.length > 0;
  if (i === 3) return draft.who.length > 0;
  if (i === 4) return !!draft.budget && (!draft.mail || (emailOk(draft.mail) && draft.mailOk));
  return true;
}
const pressed = (arr, v) => arr.includes(v) ? 'true' : 'false';
function stepBody(i) {
  if (i === 0) return `
    <label class="field"><span>Votre prénom</span><input class="input" id="f-name" placeholder="Ex. Laure" value="${esc(draft.name)}" autocomplete="given-name"></label>
    <div class="field"><label for="f-city" class="flabel">Où habitez-vous ?</label><input class="input" id="f-city" placeholder="Ville ou code postal" value="${esc(draft.city)}" autocomplete="address-level2">
      <div class="chips" style="margin-top:8px">${E.CITIES.map(c => `<button type="button" class="chip" data-city="${esc(c)}" aria-pressed="${draft.city === c}">${esc(c)}</button>`).join('')}</div></div>
    <label class="field"><span>Votre tranche d’âge (facultatif)</span><select class="input" id="f-age"><option value="">Choisir une tranche d’âge</option>${E.USER_AGE_BANDS.map(a => `<option ${draft.ageBand === a ? 'selected' : ''}>${a}</option>`).join('')}<option value="mystery" ${draft.ageBand === 'mystery' ? 'selected' : ''}>Je préfère ne pas répondre</option></select>
      <p class="hint">Elle sert uniquement à affiner les idées de sorties.</p></label>`;
  if (i === 1) return `<div class="picks">${E.TYPES.map(t => `<button type="button" class="pick" data-type="${t.id}" aria-pressed="${pressed(draft.types, t.id)}"><span class="ico">${icon(t.id)}</span><b>${esc(t.t)}</b><small>${esc(t.s)}</small></button>`).join('')}</div>
    <p class="hint" id="need">${draft.types.length ? draft.types.length + ' genre' + (draft.types.length > 1 ? 's' : '') + ' choisi' + (draft.types.length > 1 ? 's' : '') : 'Au moins un choix pour continuer'}</p>`;
  if (i === 2) return `
    <div class="agroup"><small>Styles de musique</small><div class="chips">${E.STYLES.map(s => `<button type="button" class="chip" data-style="${s[0]}" aria-pressed="${pressed(draft.styles, s[0])}">${esc(s[1])}</button>`).join('')}</div></div>
    <div class="agroup"><small>Des artistes que vous aimez</small>
      <div class="askrow" style="background:var(--paper-2)"><input id="f-art" placeholder="Ajouter un artiste…" autocomplete="off"><button type="button" class="btn ink small" id="add-art">Ajouter</button></div>
      ${draft.artists.filter(a => !E.ARTGROUPS.some(g => g[1].includes(a))).length ? `<div class="tags">${draft.artists.filter(a => !E.ARTGROUPS.some(g => g[1].includes(a))).map(a => `<span>${esc(a)}<button type="button" data-unart="${esc(a)}" aria-label="Retirer ${esc(a)}">✕</button></span>`).join('')}</div>` : ''}
    </div>
    ${E.ARTGROUPS.map(([g, list]) => `<div class="agroup"><small>${esc(g)}</small><div class="chips">${list.map(a => `<button type="button" class="chip" data-art="${esc(a)}" aria-pressed="${pressed(draft.artists, a)}">${esc(a)}</button>`).join('')}</div></div>`).join('')}`;
  if (i === 3) return `<div class="picks">${E.WHO.map(w => `<button type="button" class="pick" data-who="${w.id}" aria-pressed="${pressed(draft.who, w.id)}"><span class="ico"><span class="g">${esc(w.g)}</span></span><b>${esc(w.t)}</b><small>${esc(w.s)}</small></button>`).join('')}</div>
    ${draft.who.includes('famille') ? `<div class="agroup subtkt"><small>L’âge des enfants</small><div class="chips">${E.KID_AGES.map(a => `<button type="button" class="chip" data-kid="${esc(a)}" aria-pressed="${pressed(draft.ages, a)}">${esc(a)}</button>`).join('')}</div></div>` : ''}`;
  return `
    <div class="agroup"><small>Quand sortez-vous d’habitude ?</small><div class="chips">${E.MOMENTS.map(([k, t]) => `<button type="button" class="chip" data-mom="${k}" aria-pressed="${pressed(draft.moments, k)}">${esc(t)}</button>`).join('')}</div></div>
    <div class="agroup"><small>Budget spectacle par personne</small><div class="chips">${E.BUDGET.map(([k, t]) => `<button type="button" class="chip" data-bud="${k}" aria-pressed="${draft.budget === k}">${esc(t)}</button>`).join('')}</div>
    <p class="hint">Un plafond, pas un minimum : les petits prix restent proposés. « Pas de limite » : aucun plafond. Les prix inconnus restent à vérifier.</p></div>
    ${editing || S.news ? '' : `<div class="agroup news-onb"><small>Nos idées du week-end, chaque jeudi (facultatif)</small>
      <label class="sr" for="f-mail">Votre adresse e-mail</label><input class="input" id="f-mail" type="email" placeholder="votre@email.fr" value="${esc(draft.mail || '')}" autocomplete="email" inputmode="email">
      <label class="check"><input type="checkbox" id="f-ok" ${draft.mailOk ? 'checked' : ''}> J’accepte de recevoir la newsletter Venivi. Désinscription en un clic.</label>
      <p class="hint" id="mail-hint">Laissez vide si vous ne voulez pas de newsletter : Venivi marche aussi sans.</p></div>`}`;
}
function onboardingView() {
  const i = onbStep, m = STEP_META[i];
  const title = m[1].replace('{name}', draft.name ? esc(draft.name) + ', ' : '');
  const last = i === 4;
  const next = editing ? 'Enregistrer' : i === 0 ? 'C’est parti' : last ? 'Voir mon programme' : 'Suivant';
  const back = editing ? '<button type="button" class="btn ghost" id="cancel">Annuler</button>' : i > 0 ? '<button type="button" class="btn ghost" id="back">← Retour</button>' : '<span></span>';
  return `<div class="onb">
    ${editing ? '' : `<div class="onb-progress" role="progressbar" aria-valuemin="1" aria-valuemax="5" aria-valuenow="${i + 1}" aria-label="Billet ${i + 1} sur 5"><span class="fill" style="width:${Math.max(i, .15) * 25}%"></span>${[0, 1, 2, 3, 4].map(k => `<i class="dot ${k < i ? 'done' : k === i ? 'on' : ''}" style="left:${k * 25}%">${k + 1}</i>`).join('')}</div>`}
    <div class="tkt-w" id="onb-card"><form class="tkt" id="onb-form" novalidate>
      <div class="top">
        <div class="meta-row"><span class="tag">Billet ${i + 1} sur 5 · ${m[0]}</span></div>
        <div><h1 class="display">${title}</h1><p class="lead">${m[2]}</p></div>
      </div><i class="perf"></i>
      <div class="bot stack">${stepBody(i)}
        <div class="actions">${back}<button class="btn go" id="next" ${stepValid(i) ? '' : 'disabled'}>${next}</button></div>
      </div>
    </form></div></div>`;
}
function bindOnboarding() {
  const f = $('#onb-form');
  const refresh = () => { const b = $('#next'); if (b) b.disabled = !stepValid(onbStep); };
  const toggle = (arr, v) => { const k = arr.indexOf(v); k >= 0 ? arr.splice(k, 1) : arr.push(v); };
  const name = $('#f-name'); if (name) name.oninput = () => { draft.name = name.value.trim(); };
  const city = $('#f-city'); if (city) city.oninput = () => { draft.city = city.value; $$('[data-city]').forEach(b => b.setAttribute('aria-pressed', b.dataset.city === city.value)); refresh(); };
  const age = $('#f-age'); if (age) age.onchange = () => { draft.ageBand = age.value; };
  const mail = $('#f-mail'), ok = $('#f-ok'), mh = $('#mail-hint');
  const mailHint = () => { if (!mh) return; mh.textContent = !draft.mail ? 'Laissez vide si vous ne voulez pas de newsletter : Venivi marche aussi sans.' : !emailOk(draft.mail) ? 'Adresse incomplète.' : !draft.mailOk ? 'Cochez la case pour vous inscrire, ou videz le champ.' : 'Parfait : un mail de confirmation vous attend après.'; };
  if (mail) mail.oninput = () => { draft.mail = mail.value.trim(); mailHint(); refresh(); };
  if (ok) ok.onchange = () => { draft.mailOk = ok.checked; mailHint(); refresh(); };
  f.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const d = b.dataset; let rerender = false;
    if (d.city) { draft.city = d.city; city.value = d.city; $$('[data-city]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (d.type) { toggle(draft.types, d.type); b.setAttribute('aria-pressed', draft.types.includes(d.type)); const n = draft.types.length; $('#need').textContent = n ? n + ' genre' + (n > 1 ? 's choisis' : ' choisi') : 'Au moins un choix pour continuer'; }
    else if (d.style) { toggle(draft.styles, d.style); b.setAttribute('aria-pressed', draft.styles.includes(d.style)); }
    else if (d.art) { toggle(draft.artists, d.art); b.setAttribute('aria-pressed', draft.artists.includes(d.art)); }
    else if (d.unart) { toggle(draft.artists, d.unart); rerender = true; }
    else if (d.who) { toggle(draft.who, d.who); if (!draft.who.includes('famille')) draft.ages = []; rerender = d.who === 'famille'; b.setAttribute('aria-pressed', draft.who.includes(d.who)); }
    else if (d.kid) { toggle(draft.ages, d.kid); b.setAttribute('aria-pressed', draft.ages.includes(d.kid)); }
    else if (d.mom) { toggle(draft.moments, d.mom); b.setAttribute('aria-pressed', draft.moments.includes(d.mom)); }
    else if (d.bud) { draft.budget = d.bud; $$('[data-bud]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (b.id === 'add-art') { addArtist(); }
    else if (b.id === 'back') { goStep(onbStep - 1, -1); return; }
    else if (b.id === 'cancel') { editing = false; location.hash = '#profil'; return; }
    if (rerender) { const y = scrollY; paint(onboardingView(), bindOnboarding, false); scrollTo(0, y); }
    refresh();
  });
  const art = $('#f-art'); if (art) art.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); addArtist(); } };
  function addArtist() { const v = ($('#f-art').value || '').trim(); if (v.length < 2) return; if (!draft.artists.includes(v)) draft.artists.push(v); const y = scrollY; paint(onboardingView(), bindOnboarding, false); scrollTo(0, y); $('#f-art').focus(); }
  f.onsubmit = ev => {
    ev.preventDefault(); if (!stepValid(onbStep)) return;
    draft.city = E.cityOf(draft.city);
    if (editing) { Object.assign(S, draft); E.save(); editing = false; toast('Profil mis à jour'); location.hash = '#profil'; return; }
    if (onbStep < 4) goStep(onbStep + 1, 1);
    else {
      const { mail: m, mailOk: mo, ...rest } = draft;
      Object.assign(S, rest, { done: true }); E.save();
      if (m && mo) subscribe(m).then(ok => toast(ok ? 'Inscription envoyée : confirmez-la dans le mail que nous venons de vous envoyer' : 'Inscription à la newsletter impossible pour l’instant, réessayez depuis votre profil'));
      tearOut(() => { location.hash = '#accueil'; route(); });
    }
  };
}
/* Déchirer le billet, puis imprimer le suivant. */
function tearOut(done, dir = 1) {
  const card = $('#onb-card');
  if (REDUCED || !card) return done();
  animate(card, { translateY: [0, dir > 0 ? -50 : 50], rotate: [0, dir > 0 ? -4 : 4], scale: [1, .96], opacity: [1, 0], duration: 300, ease: 'inQuad', onComplete: done });
}
function goStep(n, dir) {
  tearOut(() => {
    onbStep = Math.max(0, Math.min(4, n));
    paint(onboardingView(), bindOnboarding, false); scrollTo({ top: 0 });
    const card = $('#onb-card');
    if (!REDUCED && card) {
      animate(card, { translateY: [dir > 0 ? 70 : -40, 0], rotate: [dir > 0 ? 3 : -3, 0], scale: [.96, 1], opacity: [0, 1], duration: 900, ease: 'outElastic(1, .75)' });
      const done = $('.onb-progress .dot.on');
      if (done && dir > 0) animate(done, { scale: [.6, 1.2], duration: 600, ease: 'outElastic(1, .6)' });
    }
    const first = $('#onb-form input, #onb-form button.pick, #onb-form button.chip'); if (first && FINE) first.focus({ preventScroll: true });
  }, dir);
}

/* ---------- Accueil ---------- */
const home = { door: 'idea', occ: null, when: 'we', shown: 8, ask: '' };
function homeView() {
  if (!home.occ) home.occ = S.who[0] || 'couple';
  const fy = E.forYou(8), bientot = E.soon(new Set(fy.map(x => x.e.id)));
  const far = E.outside(S.city) ? `<p class="farnote on-bg">Venivi arrive bientôt près de chez vous (${esc(S.city)}). En attendant, voici nos idées en Île-de-France.</p>` : '';
  const coeur = window.VENIVI_COUP_DE_COEUR;
  let coeurHtml = '';
  if (coeur && coeur.actif && (!coeur.jusquau || coeur.jusquau >= E.iso(E.today))) {
    const ev = E.EVENTS.find(e => E.norm(e.t) === E.norm(coeur.titre));
    const href = ev ? `#fiche-${ev.id}` : (/^https:\/\//.test(coeur.lien) ? coeur.lien : '');
    if (href) coeurHtml = `<a class="coeur grad reveal" data-cat="concert" href="${esc(href)}" ${ev ? '' : 'target="_blank" rel="noopener"'}><span class="stampmini">Coup de cœur</span><span><b>${esc(coeur.titre)}</b> · ${esc(coeur.salle)}<br><span class="muted">${esc(coeur.texte)}</span></span></a>`;
  }
  return `
    <div class="hello on-bg"><div><span class="tag">${esc(E.fmt(E.today, { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
      <h1 class="display">Bonjour${S.name ? ' <em>' + esc(S.name) + '</em>' : ''}</h1></div>
      <div class="seal" aria-hidden="true"><svg viewBox="0 0 100 100"><defs><path id="sealpath" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0"/></defs><text><textPath href="#sealpath">la culture, ça se vit · la culture, ça se vit ·</textPath></text></svg></div></div>
    <section class="guichet" aria-label="Chercher une sortie">
      <div id="guichet-body">${guichetBody()}</div>
    </section>
    <div id="ask-out"></div>
    ${far}<div id="install-zone">${installCard()}</div>${coeurHtml}
    ${fy.length ? `<div class="section-head on-bg"><h2 class="h2">Pour vous${S.name ? ', <em>' + esc(S.name) + '</em>' : ''}</h2><span class="count">${fy.length} billets</span></div>
    <div class="rail">${fy.map(vTicket).join('')}</div>` : ''}
    ${bientot.length ? `<div class="section-head on-bg"><h2 class="h2">À voir <em>bientôt</em></h2><span class="count">artistes et salles suivis</span></div>
    <div class="list two">${bientot.map(rowTicket).join('')}</div>` : ''}
    <div class="section-head on-bg"><h2 class="h2">On sort <em>avec qui&nbsp;?</em></h2></div>
    <div class="occ" role="group" aria-label="Avec qui">${E.WHO.map(w => `<button type="button" data-occ="${w.id}" aria-pressed="${home.occ === w.id}"><b>${esc(w.g)}</b><span>${esc(w.short)}</span></button>`).join('')}</div>
    <div class="chips when on-bg" role="group" aria-label="Quand">${Object.entries(E.WHEN).map(([k, w]) => `<button type="button" class="chip" data-when="${k}" aria-pressed="${home.when === k}">${w.t}</button>`).join('')}</div>
    <div id="ideas-zone">${ideasZone()}</div>
    ${newsBox('home')}
    <p class="on-bg" style="text-align:center;margin:26px 0 8px"><a href="#faq" style="color:var(--on-bg-2);font-weight:800">Questions fréquentes</a></p>`;
}
function ideasZone() {
  const id = E.ideas(home.occ, home.when, 40);
  const occW = E.WHO.find(w => w.id === home.occ);
  return `<p class="filters-note">${esc(occW.t.toLowerCase())}${S.budget && S.budget !== 'any' ? ' · ' + esc(E.BUDGET.find(b => b[0] === S.budget)[1].toLowerCase()) : ''}${S.city ? ' · près de ' + esc(S.city) : ''}</p>
    <div class="section-head on-bg"><h2 class="h2">Nos idées <em>${esc(E.WHEN[home.when].t.toLowerCase())}</em></h2><span class="count">${id.total} à l’affiche</span></div>
    ${id.list.length ? `<div class="list two" id="ideas">${id.list.slice(0, home.shown).map(rowTicket).join('')}</div>
      ${id.list.length > home.shown ? '<p style="text-align:center;margin-top:20px"><button class="btn ink" id="more">Plus d’idées</button></p>' : ''}`
      : `<div class="empty"><p class="h2">Rien de programmé</p><p class="muted">Aucune idée ${esc(occW.t.toLowerCase())} ${esc(E.WHEN[home.when].t.toLowerCase())} dans notre agenda. Essayez une autre période.</p></div>`}`;
}
function guichetBody() {
  return `<p class="q">Qu’est-ce qui vous <em>tente&nbsp;?</em></p>
    <form class="askrow" id="askform" role="search"><label class="sr" for="ask">Un artiste, une salle, un spectacle ou une envie</label>
      <input type="search" id="ask" placeholder="Artiste, salle, envie…" value="${esc(home.ask)}" autocomplete="off" enterkeyhint="search"><button class="btn go">Chercher</button></form>
    <div class="scroller">${E.ASK_SUGG.map(s => `<button type="button" class="chip" data-sugg="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
}
/* Une seule barre : elle trouve les noms (artistes, spectacles, salles) ET comprend les envies (qui, quand, quoi, combien). */
const searchState = { q: '', remote: '' }; // remote : '' | 'cours' | 'fait'
function searchHtml(raw) {
  const p = E.parseAsk(raw), intent = E.hasIntent(p);
  const names = E.lookup(raw);
  const ideas = intent ? E.runAsk(p).filter(x => !names.includes(x.e)) : [];
  const bits = E.askSummary(p);
  const share = location.origin + location.pathname + '#q=' + encodeURIComponent(raw);
  const pending = searchState.remote === 'cours' && searchState.q === raw;
  const note = pending ? '<p class="filters-note">On interroge aussi les agendas en ligne…</p>' : '';
  const artist = E.artistOf(raw, names);
  if (!names.length && !ideas.length) {
    const tour = !intent && toursFor(raw);
    if (tour === null) return `<div class="section-head on-bg"><h2 class="h2">« ${esc(raw)} »</h2></div><p class="filters-note">On cherche aussi ses dates partout en France…</p>`;
    if (tour && tour.length) return `<div class="section-head on-bg"><h2 class="h2">« ${esc(raw)} »</h2></div>${tour.map(tourCard).join('')}`;
    return `<div class="section-head on-bg"><h2 class="h2">« ${esc(raw)} »</h2></div>${note}
    ${pending ? '' : `<div class="empty"><p class="h2">Rien de programmé</p><p class="muted">Ni dans notre agenda ni dans les agendas en ligne pour l’instant. Vérifiez l’orthographe, ou essayez une envie : « un concert de jazz en mars ».</p></div>`}`;
  }
  // Nom d'artiste sans vraie correspondance ici (« Ninho » ≠ « Espace Nino Ferrer ») : ses dates ailleurs en France d'abord.
  const q = E.nameKey(raw), strong = names.some(e => (' ' + E.nameKey(e.t + ' ' + e.artists.join(' ')) + ' ').includes(' ' + q + ' '));
  const tours = !intent && !strong ? toursFor(raw) : [];
  const tourHtml = tours === null ? '' : tours.filter(t => E.nameKey(t[0]) === q).map(tourCard).join('');
  if (tourHtml) names.length = 0; // les résultats approchants (« Nino ») n'ont rien à voir avec l'artiste cherché
  return `${tourHtml}${names.length ? `<div class="section-head on-bg"><h2 class="h2">${tourHtml ? 'Aussi dans notre agenda' : `« ${esc(raw)} »`}</h2><span class="count">${names.length} date${names.length > 1 ? 's' : ''} à venir</span></div>${note}
      ${artist ? followBtn(artist) : ''}
      <div class="list two">${names.slice(0, 24).map(e => rowTicket({ e, date: E.nextDate(e) })).join('')}</div>` : ''}
    ${ideas.length ? `<div class="section-head on-bg"><h2 class="h2">${names.length ? 'Et aussi' : 'Nos idées'} <em>pour vous</em></h2><span class="count">${ideas.length} idée${ideas.length > 1 ? 's' : ''}</span></div>
      ${bits.length ? `<p class="filters-note" style="margin:-6px 0 12px">On a compris : ${esc(bits.join(' · '))}</p>` : ''}${names.length ? '' : note}
      <div class="list two">${ideas.slice(0, 16).map(rowTicket).join('')}</div>` : ''}
    <p style="margin-top:12px"><button class="btn ghost" id="share" data-url="${esc(share)}" style="color:var(--on-bg-2)">Partager cette recherche ↗</button></p>
    ${newsBox('search')}`;
}
/* ---------- Tournées : un artiste sans date en Île-de-France → ses prochaines dates ailleurs en France ---------- */
let toursState = ''; // '' | 'cours' | 'ok' | 'ko'
function loadTours() {
  if (toursState) return;
  toursState = 'cours';
  const sc = document.createElement('script'); sc.src = 'data/tours.js?v=' + encodeURIComponent(E.CATALOG.generatedAt || '');
  sc.onload = () => { toursState = window.VENIVI_TOURS ? 'ok' : 'ko'; if (home.ask) refreshSearch(); };
  sc.onerror = () => { toursState = 'ko'; if (home.ask) refreshSearch(); };
  document.head.append(sc);
}
// null : index en cours de chargement ; [] : rien ; sinon jusqu'à 3 artistes
function toursFor(raw) {
  const q = E.nameKey(raw); if (q.length < 3) return [];
  if (toursState !== 'ok') { loadTours(); return toursState === 'ko' ? [] : null; }
  const list = window.VENIVI_TOURS.artists || [];
  const exact = list.filter(t => E.nameKey(t[0]) === q);
  return (exact.length ? exact : q.length >= 4 ? list.filter(t => E.nameKey(t[0]).startsWith(q + ' ') || E.nameKey(t[0]).startsWith(q)) : []).slice(0, 3);
}
function tourCard([name, url, price, dates]) {
  const idf = dates.some(d => d[3]);
  const euros = typeof price === 'number' ? ' · dès ' + price.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €' : '';
  return `<section class="panel tour">
    <h3 class="h2">${esc(name)}</h3>
    <p class="muted">${idf ? 'Prochaines dates' : 'Pas encore de date en Île-de-France. Prochaines dates ailleurs en France'} :</p>
    <div class="dates">${dates.map(([d, city, venue]) => `<span>${esc(E.fmt(new Date(d + 'T12:00:00'), { weekday: 'short', day: 'numeric', month: 'short', year: d.slice(0, 4) === String(E.today.getFullYear()) ? undefined : 'numeric' }))} · ${esc(city)}${venue ? ' · ' + esc(venue) : ''}</span>`).join('')}</div>
    <div class="cta" style="margin-top:12px">${/^https:\/\//.test(url) ? `<a class="btn go" href="${esc(url)}" target="_blank" rel="sponsored noopener">Voir sur Fnac Spectacles${euros} ↗</a>` : ''}${followBtn(name)}</div>
    <p class="aff">Lien partenaire : Venivi peut percevoir une commission, sans surcoût pour vous. Suivez l’artiste : ses dates en Île-de-France remonteront dans « À voir bientôt ».</p>
  </section>`;
}
function followBtn(name) {
  const on = E.follows(name);
  return `<button type="button" class="btn ${on ? 'ink' : 'line'} small" data-follow="${esc(name)}" aria-pressed="${on}">${on ? '✓ Vous suivez ' + esc(name) : 'Suivre ' + esc(name)}</button>`;
}
function refreshSearch() {
  const o = $('#ask-out'); if (!o || !home.ask) return;
  o.innerHTML = searchHtml(home.ask); $$('.reveal', o).forEach(e => { e.style.opacity = 1; }); setCuts();
}

function bindHome() {
  view.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.sugg) { $('#ask').value = d.sugg; runSearch(d.sugg, true); }
    else if (d.follow) { const on = E.toggleArtist(d.follow); toast(on ? 'Vous suivez ' + d.follow + ' : ses dates remonteront dans « À voir bientôt »' : 'Vous ne suivez plus ' + d.follow); refreshSearch(); }
    else if (d.occ) { home.occ = d.occ; home.shown = 8; $$('[data-occ]').forEach(x => x.setAttribute('aria-pressed', x === b)); blob($('.occ'), b); repaintIdeas(); }
    else if (d.when) { home.when = d.when; home.shown = 8; $$('[data-when]').forEach(x => x.setAttribute('aria-pressed', x === b)); repaintIdeas(); }
    else if (b.id === 'more') { home.shown += 8; repaintIdeas(true); }
    else if (b.id === 'share') { const u = d.url; if (navigator.share) navigator.share({ title: 'Venivi', url: u }).catch(() => { }); else navigator.clipboard?.writeText(u).then(() => toast('Lien copié')); }
  };
  bindHomeForms();
  initRail();
}
let typeTimer;
function bindHomeForms() {
  const af = $('#askform'), input = $('#ask'); if (!af) return;
  af.onsubmit = ev => { ev.preventDefault(); const v = input.value.trim(); if (v) { input.blur(); runSearch(v, true); } };
  // résultats pendant la frappe (base locale), sans quitter le champ
  input.oninput = () => {
    clearTimeout(typeTimer);
    typeTimer = setTimeout(() => { const v = input.value.trim(); if (v.length >= 2) runSearch(v, false); else if (!v) { home.ask = ''; $('#ask-out').innerHTML = ''; } }, 220);
  };
}
function runSearch(v, submit) {
  home.ask = v; searchState.q = v;
  const o = $('#ask-out'); o.innerHTML = searchHtml(v); $$('.reveal', o).forEach(e => { e.style.opacity = 1; });
  if (!submit) return;
  o.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  reveal(o);
  // puis on interroge les bases en ligne : un nouvel événement apparaît dès qu'il est trouvé
  searchState.remote = 'cours'; o.innerHTML = searchHtml(v); $$('.reveal', o).forEach(e => { e.style.opacity = 1; });
  remoteSearch(v).catch(() => []).finally(() => {
    if (searchState.q !== v) return;
    searchState.remote = 'fait';
    if ($('#ask-out') && home.ask === v) { $('#ask-out').innerHTML = searchHtml(v); $$('.reveal', $('#ask-out')).forEach(e => { e.style.opacity = 1; }); setCuts(); }
  });
}
function runAskUI(v) { runSearch(v, true); }
function repaintIdeas(more) {
  const z = $('#ideas-zone'); const n = more ? $$('.row-tkt', z).length : 0;
  const put = () => {
    z.innerHTML = ideasZone(); setCuts();
    const items = $$('.row-tkt', z).slice(n);
    if (REDUCED) { items.forEach(e => e.style.opacity = 1); return; }
    animate(items, { opacity: [0, 1], translateY: [18, 0], scale: [.97, 1], duration: 700, delay: stagger(40), ease: 'outElastic(1, .8)' });
  };
  if (more || REDUCED) return put();
  animate(z, { opacity: [1, .25], duration: 140, ease: 'inQuad', onComplete: () => { z.style.opacity = 1; put(); } });
}
let atroposList = [];
async function initRail() {
  atroposList.forEach(a => { try { a.destroy(); } catch { /* élément déjà retiré */ } }); atroposList = [];
  if (!FINE || REDUCED) return;
  const { default: Atropos } = await import('./atropos.min.mjs');
  atroposList = $$('.rail .atropos').map(el => Atropos({ el, activeOffset: 24, rotateXMax: 10, rotateYMax: 10, shadow: false, highlight: false }));
}

/* ---------- Découvrir ---------- */
const disc = { cat: 'all', cards: [] };
function discoverView() {
  disc.cards = E.deck(disc.cat, 12);
  const cats = ['all', ...E.TYPES.map(t => t.id).filter(c => E.EVENTS.some(e => e.cat === c))];
  const top = disc.cards.slice(0, 3).reverse();
  return `<span class="tag on-bg">Découvrir</span><h1 class="display on-bg" style="margin-top:12px">Tamponnez <em>vos envies</em></h1>
    <p class="lead on-bg" style="color:var(--on-bg-2)">Glissez à droite ou ♥ : c’est gardé dans vos favoris, et ce genre remonte. À gauche ou ✕ : on passe, il remonte moins.</p>
    <div class="scroller on-bg" style="margin-top:16px">${cats.map(c => `<button type="button" class="chip" data-dcat="${c}" aria-pressed="${disc.cat === c}">${c === 'all' ? 'Tout' : esc(E.catT(c))}</button>`).join('')}</div>
    ${top.length ? `<div class="deck" id="deck">${top.map((x, k) => scard(x, k === top.length - 1, top.length - 1 - k)).join('')}</div>
      <div class="deck-actions"><button type="button" class="nope" data-sw="nope" aria-label="Pas pour moi">✕</button><button type="button" class="info" data-sw="info" aria-label="Voir la fiche">i</button><button type="button" class="like" data-sw="like" aria-label="Ajouter aux favoris">♥</button></div>`
      : `<div class="empty" style="margin-top:20px"><p class="h2">Pile épuisée</p><p class="muted">Vous avez tout vu dans cette catégorie. Essayez-en une autre.</p></div>`}`;
}
function scard(x, isTop, depth) {
  const e = x.e; const d = new Date(x.date + 'T12:00:00');
  return `<article class="scard ${isTop ? 'top' : ''}" data-sid="${e.id}" data-cat="${e.cat}" style="transform:translateY(${depth * 10}px) scale(${1 - depth * .04}) rotate(${depth ? (depth % 2 ? 2 : -2) : 0}deg)">
    <div class="tkt-w" style="height:100%"><div class="tkt">
      <div class="head grad">${icon(e.cat, 'glyph')}<span class="pill">${esc(E.catT(e.cat))}</span><h3>${esc(e.t)}</h3></div><i class="perf"></i>
      <div class="foot"><b>${esc(E.dayLabel(x.date))} · ${esc(E.hhmm(x.hr))}</b><span class="where">${esc(e.venue)} · ${esc(E.priceTxt(e))}</span>
        ${x.why.length ? `<span class="why">${esc(whyTxt(x.why))}</span>` : ''}</div>
    </div></div>
    <span class="stamp like">Gardé<br>!</span><span class="stamp nope">Pas<br>pour moi</span></article>`;
}
function bindDiscover() {
  view.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.dcat) { disc.cat = b.dataset.dcat; paint(discoverView(), bindDiscover, false); }
    else if (b.dataset.sw) swAct(b.dataset.sw);
  };
  bindDrag();
}
let swBusy = false;
function swAct(kind, fromDrag) {
  const el = $('.scard.top'); if (!el || swBusy) return;
  const id = +el.dataset.sid; const e = E.byId.get(id);
  if (kind === 'info') { location.hash = '#fiche-' + id; return; }
  swBusy = true;
  E.swipe(id, kind === 'like');
  if (kind === 'like') toast('Gardé dans vos favoris : ' + e.t);
  const next = () => { swBusy = false; paint(discoverView(), bindDiscover, false); const t = $('.scard.top'); if (t && !REDUCED) animate(t, { scale: [.94, 1], translateY: [10, 0], duration: 700, ease: 'outElastic(1, .7)' }); };
  if (REDUCED) return next();
  const stamp = $('.stamp.' + kind, el); const dir = kind === 'like' ? 1 : -1;
  const tl = createTimeline({ onComplete: next });
  if (!fromDrag) tl.add(stamp, { opacity: [0, .95], scale: [2.2, 1], duration: 420, ease: 'outElastic(1, .7)' });
  tl.add(el, { translateX: dir * (innerWidth * .9 + 200), translateY: [0, -30, 80], rotate: dir * 28, opacity: 0, duration: 520, ease: 'inOutQuad' }, fromDrag ? 0 : '+=60');
}
function bindDrag() {
  const el = $('.scard.top'); if (!el) return;
  const like = $('.stamp.like', el), nope = $('.stamp.nope', el);
  let x0 = 0, y0 = 0, dx = 0, dy = 0, drag = false;
  el.onpointerdown = ev => { drag = true; x0 = ev.clientX; y0 = ev.clientY; dx = dy = 0; el.setPointerCapture(ev.pointerId); el.style.transition = 'none'; };
  el.onpointermove = ev => {
    if (!drag) return; dx = ev.clientX - x0; dy = ev.clientY - y0;
    el.style.transform = `translate(${dx}px,${dy * .3}px) rotate(${dx / 14}deg)`;
    like.style.opacity = Math.max(0, Math.min(1, dx / 110)); nope.style.opacity = Math.max(0, Math.min(1, -dx / 110));
    
  };
  const end = () => {
    if (!drag) return; drag = false;
    if (dx > 100) return swAct('like', true);
    if (dx < -100) return swAct('nope', true);
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return swAct('info');
    el.style.transition = 'transform .6s var(--spring)'; el.style.transform = ''; like.style.opacity = nope.style.opacity = 0;
  };
  el.onpointerup = end; el.onpointercancel = end;
}
addEventListener('keydown', ev => {
  if (!$('#deck') || ev.target.closest('input,textarea,select')) return;
  if (ev.key === 'ArrowRight') swAct('like'); else if (ev.key === 'ArrowLeft') swAct('nope'); else if (ev.key === 'ArrowUp') swAct('info');
});

/* ---------- Mes sorties : agenda (places achetées, où que ce soit) + favoris ---------- */
function favsView() {
  const list = S.favs.map(id => E.byId.get(id)).filter(Boolean)
    .sort((a, b) => (E.nextDate(a) || '9').localeCompare(E.nextDate(b) || '9'));
  const missing = S.favs.length - list.length;
  const todayIso = E.iso(E.today);
  const ag = (S.agenda || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const next = ag.filter(a => a.date >= todayIso), past = ag.filter(a => a.date < todayIso).reverse().slice(0, 10);
  return `<span class="tag on-bg">Mes sorties</span><h1 class="display on-bg" style="margin-top:12px">Mon <em>agenda</em></h1>
    <p class="lead on-bg" style="color:var(--on-bg-2)">${next.length ? `${next.length} sortie${next.length > 1 ? 's' : ''} prévue${next.length > 1 ? 's' : ''}.` : 'Vos places, où que vous les ayez achetées.'}</p>
    <div class="list" style="margin-top:18px">${next.map(agendaRow).join('') || `<div class="empty"><p class="h2">Rien de prévu</p><p class="muted">Sur une fiche, touchez « J’ai mes places ». Ou ajoutez une sortie qui n’est pas dans Venivi.</p></div>`}</div>
    <details class="panel add-out" style="margin-top:16px"><summary class="h2">+ Ajouter une sortie</summary>
      <form id="add-out" class="add-form" autocomplete="off">
        <label>Spectacle<input class="input" name="t" required maxlength="120" placeholder="Ex. Le Roi Lion"></label>
        <label>Salle<input class="input" name="venue" required maxlength="100" placeholder="Ex. Théâtre Mogador"></label>
        <label>Ville<input class="input" name="city" maxlength="60" value="${esc(S.city || 'Paris')}"></label>
        <div class="row2"><label>Date<input class="input" type="date" name="date" required min="${todayIso}"></label><label>Heure<input class="input" type="time" name="time"></label></div>
        <button class="btn go">Ajouter à mon agenda</button></form></details>
    ${past.length ? `<details class="panel" style="margin-top:12px"><summary class="h2">Déjà passées</summary><div class="list" style="margin-top:10px">${past.map(a => agendaRow(a, true)).join('')}</div></details>` : ''}
    <h2 class="display on-bg" style="margin-top:34px;font-size:clamp(1.8rem,6vw,2.6rem)">Ma <em>pochette</em></h2>
    <p class="lead on-bg" style="color:var(--on-bg-2)">${list.length ? `${list.length} favori${list.length > 1 ? 's' : ''}, rangés par date.` : 'Aucun favori pour l’instant.'}</p>
    ${list.length ? `<div class="pochette list two" style="margin-top:18px">${list.map(e => rowTicket({ e, date: E.nextDate(e) })).join('')}</div>`
      : `<div class="empty" style="margin-top:18px"><p class="muted">Ouvrez une fiche et touchez « Poinçonner », ou tamponnez des idées dans Découvrir.</p><p><a class="btn go" href="#decouvrir">Découvrir</a></p></div>`}
    ${missing > 0 ? `<p class="hint on-bg" style="margin-top:14px;color:var(--on-bg-2)">${missing} favori${missing > 1 ? 's ne sont' : ' n’est'} plus dans l’agenda (spectacle terminé ou retiré de la source).</p>` : ''}`;
}
function agendaRow(a, past) {
  const d = new Date(a.date + 'T12:00:00');
  return `<div class="panel ag-row"><div class="ag-date"><b>${d.getDate()}</b><span>${esc(E.fmt(d, { month: 'short' }).replace('.', ''))}</span></div>
    <div class="ag-main"><p class="ag-t">${a.id && E.byId.get(a.id) ? `<a href="#fiche-${a.id}">${esc(a.t)}</a>` : esc(a.t)}</p>
      <p class="muted">${esc(E.fmt(d, { weekday: 'long' }))}${a.time ? ' · ' + esc(E.hhmm(a.time)) : ''} · ${esc(a.venue)}${a.city ? ', ' + esc(a.city) : ''}</p>
      ${past ? '' : `<div class="chips"><a class="btn go small" href="#soiree-${a.n}">Organiser ma soirée</a><button type="button" class="btn line small" data-ag-ics="${a.n}">Calendrier du téléphone</button><button type="button" class="btn ghost small" data-ag-del="${a.n}">Retirer</button></div>`}</div></div>`;
}
function bindFavs() {
  view.onclick = ev => {
    const b = ev.target.closest('[data-ag-ics],[data-ag-del]'); if (!b) return;
    const a = S.agenda.find(x => String(x.n) === (b.dataset.agIcs || b.dataset.agDel)); if (!a) return;
    if (b.dataset.agIcs) { downloadIcs(agEvent(a), a.date); toast('Ouvrez le fichier pour l’ajouter à votre agenda (rappel la veille)'); }
    else { S.agenda = S.agenda.filter(x => x !== a); E.save(); paint(favsView(), bindFavs, false); }
  };
  const f = $('#add-out');
  if (f) f.onsubmit = ev => {
    ev.preventDefault(); const v = k => f[k].value.trim();
    if (!v('t') || !v('venue') || !v('date')) return;
    S.agenda.push({ n: Date.now(), t: v('t').slice(0, 120), venue: v('venue').slice(0, 100), city: v('city').slice(0, 60), address: '', date: v('date'), time: v('time') });
    E.save(); toast('Sortie ajoutée à Mon agenda'); paint(favsView(), bindFavs, false);
  };
}
// Une entrée d'agenda vue comme un événement (pour le calendrier et la soirée)
const agEvent = a => ({ id: a.id || a.n, t: a.t, venue: a.venue, address: a.address || '', city: a.city || '', times: { [a.date]: a.time || '' } });
function addToAgenda(e, date) {
  if (!e || !date) return;
  S.agenda = (S.agenda || []).filter(a => a.id !== e.id);
  S.agenda.push({ n: Date.now(), id: e.id, t: e.t, venue: e.venue, address: e.address || '', city: e.city || '', date, time: e.times[date] || '', geo: e.geo && e.geo.lat ? { lat: +e.geo.lat, lon: +e.geo.lon } : null });
  E.save();
}
function agendaZone(e) {
  const a = (S.agenda || []).find(x => x.id === e.id);
  if (a) return `<div class="ag-in"><p><b>✓ Dans Mon agenda</b> · ${esc(E.dayLabel(a.date))}${a.time ? ' · ' + esc(E.hhmm(a.time)) : ''}</p>
    <div class="chips"><a class="btn go" href="#soiree-${a.n}">Organiser ma soirée →</a><button type="button" class="btn ghost small" id="unhave">Retirer</button></div></div>`;
  const up = e.dates.filter(d => d >= E.iso(E.today)).slice(0, 40);
  if (!up.length) return '';
  return `<div class="ag-in"><p class="muted">Vous avez vos billets, ici ou ailleurs ? Notez la sortie : on vous aide à organiser la soirée.</p>
    <div class="chips">${up.length > 1 ? `<label class="sr" for="have-date">Date de votre sortie</label><select id="have-date" class="input" style="width:auto">${up.map(d => `<option value="${d}">${esc(E.dayLabel(d))}${e.times[d] ? ' · ' + esc(E.hhmm(e.times[d])) : ''}</option>`).join('')}</select>` : ''}
    <button type="button" class="btn line" id="have">J’ai mes places</button></div></div>`;
}

/* ---------- Organiser ma soirée : restaurants et bars dans un rayon autour de la salle (OpenStreetMap) ---------- */
const soiree = { r: 600, kind: 'resto' };
const CUISINE = { french: 'française', italian: 'italienne', pizza: 'pizza', japanese: 'japonaise', sushi: 'sushis', chinese: 'chinoise', asian: 'asiatique', indian: 'indienne', thai: 'thaïe', vietnamese: 'vietnamienne', korean: 'coréenne', lebanese: 'libanaise', burger: 'burgers', mexican: 'mexicaine', crepe: 'crêperie', seafood: 'fruits de mer', vegetarian: 'végétarienne', vegan: 'vegan', regional: 'régionale', greek: 'grecque', spanish: 'espagnole', moroccan: 'marocaine', african: 'africaine', brasserie: 'brasserie', bistro: 'bistrot', steak_house: 'grillades', kebab: 'kebab', sandwich: 'sandwichs', coffee_shop: 'café' };
function soireeView(n) {
  const a = (S.agenda || []).find(x => x.n === n);
  if (!a) return `<button class="back" data-back>← Retour</button><div class="empty"><p class="h2">Sortie introuvable</p><p class="muted">Elle a peut-être été retirée de Mon agenda.</p><p><a class="btn go" href="#favoris">Mon agenda</a></p></div>`;
  const d = new Date(a.date + 'T12:00:00');
  let tip = 'Horaire à vérifier : choisissez une table pour avant ou après.';
  if (a.time) {
    const [h, m] = a.time.split(':').map(Number), before = new Date(2000, 0, 1, h, m - 105), after = new Date(2000, 0, 1, h + 2, m);
    const f = x => String(x.getHours()).padStart(2, '0') + 'h' + String(x.getMinutes()).padStart(2, '0');
    tip = h >= 17 ? `Pour dîner avant, réservez vers <b>${f(before)}</b>. Après le spectacle (fin vers ${f(after)}), place à un verre.` : `Le spectacle commence à ${E.hhmm(a.time)} : déjeunez ou goûtez à côté, ou prolongez avec un verre après.`;
  }
  const where = [a.venue, a.address, a.city].filter(Boolean).join(', ');
  return `<button class="back" data-back>← Retour</button>
    <span class="tag on-bg">Ma soirée</span><h1 class="display on-bg" style="margin-top:12px">${esc(a.t)}</h1>
    <p class="lead on-bg" style="color:var(--on-bg-2)">${esc(E.fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}${a.time ? ' · ' + esc(E.hhmm(a.time)) : ''} · ${esc(a.venue)}</p>
    <section class="panel" style="margin-top:18px"><p style="margin:0">${tip}</p>
      <div class="chips" style="margin-top:12px"><a class="btn line small" href="https://www.google.com/maps/dir/?api=1&amp;travelmode=transit&amp;destination=${encodeURIComponent(where)}" target="_blank" rel="noopener">Itinéraire ↗</a>
      <button type="button" class="btn line small" data-ag-ics="${a.n}">Calendrier du téléphone</button></div></section>
    <section class="panel" style="margin-top:14px">
      <div class="chips" role="group" aria-label="Type d’endroit">${[['resto', 'Dîner'], ['bar', 'Un verre']].map(([k, t]) => `<button type="button" class="chip" data-kind="${k}" aria-pressed="${soiree.kind === k}">${t}</button>`).join('')}</div>
      <div class="chips" role="group" aria-label="Distance à pied" style="margin-top:8px">${[[300, '4 min à pied'], [600, '8 min'], [1000, '12 min']].map(([r, t]) => `<button type="button" class="chip" data-r="${r}" aria-pressed="${soiree.r === r}">${t}</button>`).join('')}</div>
      <div id="resto-zone" style="margin-top:14px"><p class="hint">Recherche des adresses autour de la salle…</p></div>
      <p class="source">Adresses : © les contributeurs <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL). Horaires et réservations à vérifier auprès de l’établissement.</p>
    </section>`;
}
const metres = (a, b) => { const R = 6371e3, t = Math.PI / 180, dLa = (b.lat - a.lat) * t, dLo = (b.lon - a.lon) * t; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
async function geoOfAgenda(a) {
  if (a.geo && a.geo.lat) return a.geo;
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'json', limit: 1, countrycodes: 'fr', q: [a.venue, a.address, a.city].filter(Boolean).join(', ') }), { headers: { 'Accept-Language': 'fr' } });
  const j = await r.json(); if (!j[0]) throw new Error('lieu');
  a.geo = { lat: +j[0].lat, lon: +j[0].lon }; E.save(); return a.geo;
}
const osmCache = new Map();
async function placesAround(geo, r) {
  const k = geo.lat.toFixed(4) + ',' + geo.lon.toFixed(4) + ',' + r; if (osmCache.has(k)) return osmCache.get(k);
  const q = `[out:json][timeout:20];nwr["amenity"~"^(restaurant|bar|pub|cafe|biergarten)$"]["name"](around:${r},${geo.lat},${geo.lon});out center 120;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }) });
  if (!res.ok) throw new Error('osm');
  const j = await res.json();
  const out = (j.elements || []).map(x => ({ name: x.tags.name, kind: x.tags.amenity === 'restaurant' ? 'resto' : 'bar', amenity: x.tags.amenity, cuisine: (x.tags.cuisine || '').split(';')[0], street: [x.tags['addr:housenumber'], x.tags['addr:street']].filter(Boolean).join(' '), lat: x.lat ?? x.center?.lat, lon: x.lon ?? x.center?.lon }))
    .filter(x => x.lat && x.name).map(x => ({ ...x, m: Math.round(metres(geo, x)) })).sort((a, b) => a.m - b.m);
  osmCache.set(k, out); return out;
}
function circleSvg(geo, r, pts) {
  const S0 = 140, R0 = 118, k = Math.cos(geo.lat * Math.PI / 180) * 111320;
  const dots = pts.map((p, i) => { const x = S0 + (p.lon - geo.lon) * k / r * R0, y = S0 - (p.lat - geo.lat) * 110540 / r * R0;
    return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i < 9 ? 11 : 4}" fill="${p.kind === 'resto' ? '#FF4F1F' : '#0A7F78'}"></circle>${i < 9 ? `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">${i + 1}</text>` : ''}</g>`; }).join('');
  return `<svg class="circle-map" viewBox="0 0 280 280" role="img" aria-label="Les adresses autour de la salle, dans un rayon de ${r} mètres">
    <circle cx="140" cy="140" r="118" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="2" stroke-dasharray="4 6"></circle>
    <circle cx="140" cy="140" r="59" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="2"></circle>${dots}
    <path d="M140 126l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#16132C" stroke="#fff" stroke-width="1.5"></path>
    <text x="140" y="274" text-anchor="middle" font-size="11" fill="currentColor" opacity=".7">${r >= 1000 ? '1 km' : r + ' m'} autour de la salle</text></svg>`;
}
async function fillPlaces(n) {
  const a = (S.agenda || []).find(x => x.n === n), z = $('#resto-zone'); if (!a || !z) return;
  try {
    const geo = await geoOfAgenda(a), all = await placesAround(geo, soiree.r);
    const list = all.filter(p => p.kind === soiree.kind).slice(0, 30);
    if (!$('#resto-zone')) return;
    if (!list.length) { z.innerHTML = `<p class="hint">Aucune adresse trouvée dans ce rayon : élargissez la distance.</p>`; return; }
    z.innerHTML = circleSvg(geo, soiree.r, list) + `<ol class="places">${list.map((p, i) => `<li><span class="pn" data-kind="${p.kind}">${i + 1}</span><div><b>${esc(p.name)}</b>
      <span class="muted">${esc([p.kind === 'resto' ? (CUISINE[p.cuisine] ? 'cuisine ' + CUISINE[p.cuisine] : 'restaurant') : ({ bar: 'bar', pub: 'pub', cafe: 'café', biergarten: 'terrasse' })[p.amenity], Math.max(1, Math.round(p.m / 80)) + ' min à pied (' + p.m + ' m)'].filter(Boolean).join(' · '))}</span></div>
      <a class="btn line small" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(p.name + ' ' + (p.street || '') + ' ' + p.lat + ',' + p.lon)}" target="_blank" rel="noopener">Voir ↗</a></li>`).join('')}</ol>`;
  } catch (err) {
    z.innerHTML = `<p class="hint">${err.message === 'lieu' ? 'Adresse de la salle introuvable sur la carte.' : 'Recherche indisponible pour l’instant.'} <a href="${esc(E.restoUrl(agEvent(a)))}" target="_blank" rel="noopener">Voir les restaurants autour sur une carte ↗</a></p>`;
  }
}
function bindSoiree(n) {
  view.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.back !== undefined) { history.length > 1 ? history.back() : (location.hash = '#favoris'); return; }
    if (b.dataset.agIcs) { const a = S.agenda.find(x => x.n === n); if (a) { downloadIcs(agEvent(a), a.date); toast('Ouvrez le fichier pour l’ajouter à votre agenda (rappel la veille)'); } return; }
    if (b.dataset.kind) soiree.kind = b.dataset.kind; else if (b.dataset.r) soiree.r = +b.dataset.r; else return;
    $$('[data-kind]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.kind === soiree.kind)));
    $$('[data-r]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.r === soiree.r)));
    $('#resto-zone').innerHTML = '<p class="hint">Recherche…</p>'; fillPlaces(n);
  };
  fillPlaces(n);
}

/* ---------- Questions fréquentes ---------- */
const FAQ = [
  ['Venivi en bref', [
    ['C’est quoi, Venivi ?', 'Toutes les sorties culturelles d’Île-de-France au même endroit : concerts, théâtre, expos, spectacles pour enfants. Vous dites ce qui vous tente, Venivi vous propose des idées selon vos goûts et avec qui vous sortez.'],
    ['C’est gratuit ?', 'Oui, sans abonnement et sans publicité.'],
    ['Est-ce que Venivi vend des billets ?', 'Non. L’achat se fait chez la billetterie (Fnac Spectacles, BilletRéduc, Fever…), qui vous envoie vos places.']]],
  ['Sans compte : vos données', [
    ['Pourquoi pas de compte ?', 'Pour aller vite et ne rien vous demander de personnel. Vous ouvrez Venivi et c’est parti.'],
    ['Où sont mes préférences et mes favoris ?', 'Uniquement sur votre téléphone ou votre ordinateur, dans votre navigateur. Nous ne les voyons pas.'],
    ['Je change de téléphone, je perds tout ?', 'Non, si vous les transférez avant : Profil → « Sur un autre appareil » → « Afficher mon QR code », puis scannez-le avec le nouveau téléphone. Profil, favoris, agenda et artistes suivis arrivent d’un coup. Vous pouvez aussi vous envoyer le lien par e-mail.'],
    ['Et si je vide mon navigateur ?', 'Les données de Venivi sont effacées avec le reste. Envoyez-vous le lien de transfert de temps en temps : c’est votre sauvegarde.'],
    ['Comment tout effacer ?', 'Profil → « Effacer mes données de cet appareil ».']]],
  ['Mon agenda et mes sorties', [
    ['J’ai acheté mes places ailleurs, je peux les noter ?', 'Oui : sur la fiche, touchez « J’ai mes places ». La sortie rejoint « Mon agenda » (onglet Mes sorties), où que vous ayez acheté vos billets. Vous pouvez aussi ajouter une sortie qui n’est pas dans Venivi.'],
    ['Comment ne pas oublier ?', '« Calendrier du téléphone » met la sortie dans votre agenda habituel, avec un rappel la veille.'],
    ['Et pour dîner avant le spectacle ?', '« Organiser ma soirée » vous propose restaurants et bars à quelques minutes à pied de la salle, avec l’heure conseillée pour réserver.']]],
  ['Les sorties', [
    ['D’où viennent les sorties ?', 'De l’agenda de la Ville de Paris, d’OpenAgenda, de Ticketmaster et de nos billetteries partenaires, mis à jour chaque nuit.'],
    ['Les prix et horaires sont-ils sûrs ?', 'Ils sont indicatifs : vérifiez toujours sur le site de la billetterie avant d’acheter.'],
    ['Je ne trouve pas un spectacle.', 'Il n’est peut-être pas encore annoncé. Pour un artiste, Venivi vous montre ses dates ailleurs en France : touchez « Suivre » et ses dates en Île-de-France remonteront dans « À voir bientôt ».'],
    ['Seulement l’Île-de-France ?', 'Pour l’instant, oui. D’autres villes viendront.']]],
  ['L’appli et la newsletter', [
    ['Y a-t-il une appli ?', 'Venivi s’installe sur votre écran d’accueil comme une appli, sans passer par un store. Sur iPhone : Partager, puis « Sur l’écran d’accueil ». Elle marche même sans réseau, avec le dernier agenda chargé.'],
    ['La newsletter, c’est quoi ?', 'Nos idées du week-end, chaque jeudi. Seule votre adresse e-mail est transmise à notre outil d’envoi (Brevo). Désinscription en un clic, en bas de chaque mail.']]],
  ['Nous contacter', [
    ['Une question, une salle à faire connaître, un spectacle à proposer ?', 'Écrivez-nous à <a href="mailto:contact@venivi.fr">contact@venivi.fr</a>.']]]];
function faqView() {
  return `<button class="back" data-back>← Retour</button><span class="tag on-bg">Aide</span><h1 class="display on-bg" style="margin-top:12px">Questions <em>fréquentes</em></h1>
    ${FAQ.map(([h, qs]) => `<section class="panel faq" style="margin-top:16px"><h2 class="h2">${h}</h2>${qs.map(([q, r]) => `<details><summary>${q}</summary><p>${r}</p></details>`).join('')}</section>`).join('')}`;
}
function bindFaq() { view.onclick = ev => { const b = ev.target.closest('[data-back]'); if (b) history.length > 1 ? history.back() : (location.hash = '#profil'); }; }

/* ---------- Fiche ---------- */
function detailView(id) {
  const e = E.byId.get(id);
  if (!e) return `<button class="back" data-back>← Retour</button><div class="empty"><p class="h2">Fiche introuvable</p><p class="muted">Ce spectacle n’est plus dans notre agenda.</p></div>`;
  const nd = E.nextDate(e); const di = nd ? E.dayIdx(nd) : -1;
  const r = di >= 0 ? E.score(e, null, E.DAYS[di]) : null;
  const fav = S.favs.includes(e.id); const follows = S.venues.includes(e.venue); const went = S.went.includes(e.id);
  const upcoming = e.dates.filter(x => x >= E.iso(E.today));
  const occ = E.WHO.filter(w => e.aud.includes(w.id) && w.id !== 'solo');
  const [best, ...rest] = e.offers;
  const euros = p => typeof p === 'number' ? ' · dès ' + p.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €' : '';
  return `<button class="back" data-back>← Retour</button>
  <article class="detail tkt-w" data-cat="${e.cat}"><div class="tkt">
    <header class="detail-hero grad">${icon(e.cat, 'glyph')}
      <span class="pill">${esc(E.catT(e.cat))}${e.cine ? ' · ciné-événement' : ''}</span>
      ${fav ? '<i class="punched" id="punch"></i>' : ''}<h1>${esc(e.t)}</h1><p class="venue">${esc(e.venue)}${e.city ? ' · ' + esc(e.city) : ''}</p>
    </header>
    <div class="fields">
      <div><small>Prochaine date</small><b>${nd ? esc(E.dayLabel(nd)) : 'À vérifier'}</b></div>
      <div><small>Heure</small><b>${nd ? esc(E.hhmm(e.times[nd]) || 'À vérifier') : '—'}</b></div>
      <div><small>Prix</small><b>${esc(E.priceTxt(e).replace('Prix à vérifier', 'À vérifier'))}</b></div>
    </div>
    <div class="content">
      ${occ.length || e.fam ? `<div class="chips">${occ.map(w => `<span class="chip" style="cursor:default">${esc(w.t)}</span>`).join('')}${e.ages ? `<span class="chip" style="cursor:default">Enfants : ${esc(e.ages[0])}${e.ages.length > 1 ? ' et +' : ''}</span>` : ''}</div>` : ''}
      ${e.d ? `<p class="desc">${esc(e.d)}</p>` : ''}
      ${r && r.why.length ? `<p class="whybox"><b>Pourquoi pour vous ?</b> ${esc(whyTxt(r.why))}.</p>` : ''}
      ${upcoming.length ? `<div class="agroup"><small class="flabel">Prochaines dates</small><div class="dates">${upcoming.slice(0, 12).map(x => `<span>${esc(E.dayLabel(x))}${e.times[x] ? ' · ' + esc(E.hhmm(e.times[x])) : ''}</span>`).join('')}${upcoming.length > 12 ? `<span>+${upcoming.length - 12}</span>` : ''}</div></div>` : ''}
      <div class="cta">
        ${best ? `<a class="btn go" href="${esc(best.url)}" target="_blank" rel="sponsored noopener">Réserver sur ${esc(best.label)}${euros(best.price)} ↗</a>${rest.map(o => `<a class="btn line" href="${esc(o.url)}" target="_blank" rel="sponsored noopener">Aussi sur ${esc(o.label)}${euros(o.price)} ↗</a>`).join('')}`
          : e.src ? `<a class="btn go" href="${esc(e.src)}" target="_blank" rel="noopener">Billets et infos ↗</a>` : ''}
        <button type="button" class="btn ${fav ? 'ink' : 'line'}" id="fav">${fav ? '✓ Poinçonné' : 'Poinçonner · favori'}</button>
        ${nd ? `<button type="button" class="btn line" id="ics">Ajouter à mon agenda</button><a class="btn ghost small" href="${esc(gcalUrl(e, nd))}" target="_blank" rel="noopener">Google Agenda ↗</a>` : ''}
        <button type="button" class="btn line" id="follow">${follows ? '✓ Salle suivie' : 'Suivre ' + esc(e.venue)}</button>
        <button type="button" class="btn ghost" id="went">${went ? '✓ J’y suis allé·e' : 'J’y suis allé·e'}</button>
      </div>
      <div id="agenda-zone" class="agenda-zone">${agendaZone(e)}</div>
      ${best ? '<p class="aff">Lien partenaire : Venivi peut percevoir une commission, sans surcoût pour vous. Prix indicatif, à confirmer sur le site.</p>' : ''}
      <p class="source">Source : ${e.src ? `<a href="${esc(e.src)}" target="_blank" rel="noopener">${esc(e.srcName || 'fiche source')}</a>` : esc(e.srcName)}${e.licence ? ` · <a href="${esc(e.licence.url)}" target="_blank" rel="noopener">${esc(e.licence.name)}</a>` : ''}${e.srcUpdated ? ', mise à jour le ' + esc(new Date(e.srcUpdated).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })) : ''}. Horaires, tarifs et disponibilité à confirmer auprès de la salle.</p>
    </div>
  </div></article>`;
}
function bindDetail(id) {
  view.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.back !== undefined) { history.length > 1 ? history.back() : (location.hash = '#accueil'); return; }
    if (b.id === 'fav') {
      const i = S.favs.indexOf(id); const add = i < 0;
      add ? S.favs.push(id) : S.favs.splice(i, 1); E.save();
      paint(detailView(id), () => bindDetail(id), false);
      if (add) { toast('Poinçonné : ajouté à votre pochette'); const p = $('#punch'); if (p && !REDUCED) animate(p, { scale: [0, 1], rotate: [-40, 0], duration: 900, ease: 'outElastic(1, .5)' }); }
    }
    if (b.id === 'follow') { const e = E.byId.get(id); const i = S.venues.indexOf(e.venue); i < 0 ? S.venues.push(e.venue) : S.venues.splice(i, 1); E.save(); paint(detailView(id), () => bindDetail(id), false); if (i < 0) toast('Vous suivez ' + e.venue); }
    if (b.id === 'have') { const e = E.byId.get(id), sel = $('#have-date'); addToAgenda(e, sel ? sel.value : E.nextDate(e)); $('#agenda-zone').innerHTML = agendaZone(e); toast('Ajouté à Mon agenda'); return; }
    if (b.id === 'unhave') { const e = E.byId.get(id); S.agenda = S.agenda.filter(a => a.id !== id); E.save(); $('#agenda-zone').innerHTML = agendaZone(e); return; }
    if (b.id === 'ics') { const e = E.byId.get(id); downloadIcs(e, E.nextDate(e)); toast('Ouvrez le fichier pour l’ajouter à votre agenda (rappel la veille)'); return; }
    if (b.id === 'went') { const i = S.went.indexOf(id); i < 0 ? S.went.push(id) : S.went.splice(i, 1); E.save(); paint(detailView(id), () => bindDetail(id), false); }
  };
}

/* ---------- Profil ---------- */
function profileView() {
  const lbl = (arr, list) => arr.map(v => (list.find(x => (x.id ?? x[0]) === v) || {}).t || (list.find(x => x[0] === v) || [])[1] || v).join(', ');
  const since = S.favs.length + ' fav. · ' + S.went.length + ' sortie' + (S.went.length > 1 ? 's' : '');
  const lines = [
    ['Identité', [S.name || 'Sans prénom', S.city, S.ageBand === 'mystery' ? '' : S.ageBand].filter(Boolean).join(' · '), 0],
    ['Goûts', lbl(S.types, E.TYPES) || '—', 1],
    ['Musique', [lbl(S.styles, E.STYLES), S.artists.join(', ')].filter(Boolean).join(' · ') || '—', 2],
    ['Avec qui', lbl(S.who, E.WHO) + (S.ages.length ? ' (' + S.ages.join(', ') + ')' : '') || '—', 3],
    ['Pratique', [lbl(S.moments, E.MOMENTS), (E.BUDGET.find(b => b[0] === S.budget) || [])[1]].filter(Boolean).join(' · ') || '—', 4],
  ];
  const went = S.went.map(id => E.byId.get(id)).filter(Boolean);
  return `<span class="tag on-bg">Profil</span>
  <div class="grid-2" style="margin-top:6px">
    <div class="stack">
      <section class="card-abo"><span class="mono">Carte d’abonné Venivi</span>
        <p class="name">${esc(S.name || 'Spectateur')}</p><p class="sub">la culture, ça se vit${S.city ? ' — ' + esc(S.city) : ''}</p>
        <div class="nums"><div><b>${S.favs.length}</b><small>Favoris</small></div><div><b>${S.went.length}</b><small>Sorties</small></div><div><b>${S.venues.length}</b><small>Salles suivies</small></div></div></section>
      <section class="panel"><h2 class="h2">Envie du moment</h2>
        <div class="chips">${E.ENVIES.map(([k, t]) => `<button type="button" class="chip" data-envie="${k}" aria-pressed="${S.envie === k}">${t}</button>`).join('')}</div>
        <p class="hint">Change seulement l’ordre des idées, sans rien exclure.</p></section>
      ${S.venues.length ? `<section class="panel"><h2 class="h2">Salles suivies</h2><div class="tags">${S.venues.map(v => `<span>${esc(v)}<button type="button" data-unvenue="${esc(v)}" aria-label="Ne plus suivre ${esc(v)}">✕</button></span>`).join('')}</div>
        <p class="hint">Leurs prochaines dates remontent dans vos idées.</p></section>` : ''}
      ${went.length ? `<section class="panel"><h2 class="h2">Mes sorties</h2><div class="list">${went.slice(-6).reverse().map(e => rowTicket({ e, date: E.nextDate(e) })).join('')}</div></section>` : ''}
    </div>
    <div class="stack">
      <section><h2 class="h2 on-bg" style="margin-bottom:12px">Ce qui guide <em>vos idées</em></h2>
        <div class="prefs">${lines.map(([k, v, s]) => `<div class="line"><small>${k}</small><span>${esc(v)}</span><button type="button" data-edit="${s}">Modifier</button></div>`).join('')}</div></section>
      ${S.news ? `<section class="panel"><h2 class="h2">Newsletter</h2><p class="hint">Inscription envoyée le ${esc(E.fmt(new Date(S.news.at + 'T12:00:00'), { day: 'numeric', month: 'long' }))}. Pensez à confirmer dans le mail reçu. Pour vous désinscrire : le lien en bas de chaque newsletter.</p></section>` : newsBox('profil')}
      <section class="panel"><h2 class="h2">Votre avis</h2>
        <form id="avis" class="stack" style="gap:12px"><label class="field"><span>Ce que vous aimez</span><textarea class="input" name="aime" rows="2"></textarea></label>
          <label class="field"><span>Ce qui manque</span><textarea class="input" name="manque" rows="2"></textarea></label>
          <input type="hidden" name="prenom" value="${esc(S.name)}"><input type="hidden" name="page" value="profil">
          <button class="btn ink">Envoyer</button><p class="hint" id="avis-msg" role="status"></p></form></section>
      <section class="panel"><h2 class="h2">Aide</h2><p class="hint">Sans compte, vos données, Mon agenda, l’appli…</p><div class="chips"><a class="btn line small" href="#faq">Questions fréquentes</a><a class="btn ghost small" href="mailto:contact@venivi.fr">Nous écrire</a></div></section>
      <section class="panel"><h2 class="h2">Sur un autre appareil</h2>
        <p class="hint">Retrouvez votre profil, vos favoris et vos artistes sur un autre téléphone ou ordinateur, sans compte. Le lien contient votre profil : Venivi ne le garde nulle part.</p>
        <div class="chips"><button type="button" class="btn line small" id="qr-show">Afficher mon QR code</button>
          <button type="button" class="btn ghost small" id="qr-copy">Copier le lien</button>
          <a class="btn ghost small" id="qr-mail" href="${esc(transferMail())}">M’envoyer le lien par e-mail</a></div>
        <div id="qr-box" class="qr-box" hidden></div></section>
      <section class="panel"><h2 class="h2">Vos données</h2>
        <p class="hint">Préférences, favoris et sorties restent sur cet appareil, sans compte. Seule votre adresse e-mail, si vous vous inscrivez à la newsletter, est transmise à notre outil d’envoi (Brevo).</p>
        <div class="chips"><button type="button" class="btn line small" id="theme">Thème : ${({ '': 'auto', light: 'clair', dark: 'nuit' })[document.documentElement.dataset.theme || '']}</button>
          <button type="button" class="btn ghost small" id="erase">Effacer mes données de cet appareil</button></div>
        <button type="button" class="btn ghost small" id="redo" style="justify-self:start">Refaire le questionnaire</button></section>
    </div>
  </div>`;
}
function bindProfile() {
  view.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.envie) { S.envie = d.envie; E.save(); $$('[data-envie]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (d.edit) { location.hash = '#modifier-' + d.edit; }
    else if (b.id === 'qr-show') { showQr(); }
    else if (b.id === 'qr-copy') { copyText(transferLink()).then(ok => toast(ok ? 'Lien copié : ouvrez-le sur votre autre appareil' : 'Copie impossible, utilisez le QR code')); }
    else if (d.unvenue) { S.venues = S.venues.filter(v => v !== d.unvenue); E.save(); paint(profileView(), bindProfile, false); }
    else if (b.id === 'theme') { const cur = document.documentElement.dataset.theme || ''; const nx = { '': 'dark', dark: 'light', light: '' }[cur]; if (nx) document.documentElement.dataset.theme = nx; else delete document.documentElement.dataset.theme; try { localStorage.setItem('venivi-theme', nx); } catch { } paint(profileView(), bindProfile, false); }
    else if (b.id === 'erase') {
      if (b.dataset.armed) { E.reset(); location.hash = ''; route(); return; }
      b.dataset.armed = '1'; b.className = 'btn go small'; b.textContent = 'Confirmer : tout effacer';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.className = 'btn ghost small'; b.textContent = 'Effacer mes données de cet appareil'; } }, 5000);
    }
    else if (b.id === 'redo') { onbStep = 0; S.done = false; E.save(); location.hash = ''; route(); }
  };
  $('#avis').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target; const msg = $('#avis-msg');
    if (!f.aime.value.trim() && !f.manque.value.trim()) { msg.textContent = 'Écrivez au moins une ligne.'; return; }
    msg.textContent = 'Envoi…';
    try { const r = await fetch(FORMSPREE_URL, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(f) }); if (!r.ok) throw 0; f.reset(); msg.textContent = 'Merci, c’est envoyé.'; }
    catch { msg.textContent = 'Envoi impossible pour le moment. Réessayez plus tard.'; }
  };
}

/* ---------- Rendu & routes ---------- */
function reveal(root = view) {
  const els = $$('.reveal', root);
  if (REDUCED || !els.length) { els.forEach(e => e.style.opacity = 1); return; }
  animate(els, { opacity: [0, 1], translateY: [22, 0], scale: [.97, 1], duration: 900, delay: stagger(50, { start: 60 }), ease: 'outElastic(1, .85)' });
}
function paint(html, binder, enter = true) {
  view.onclick = null; view.innerHTML = html; binder && binder(); setCuts(); blobs(view); reveal();
  if (enter && !REDUCED) animate(view, { opacity: [0, 1], translateY: [8, 0], duration: 420, ease: 'outQuad' });
}
function setNav(page) {
  $$('[data-nav]').forEach(a => { if (a.dataset.nav === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  for (const c of [$('#tabs .in'), $('#side-nav')]) blob(c, $('[aria-current="page"]', c));
}
function chrome(onb) {
  document.body.classList.toggle('in-onb', onb);
  $('#tabs').hidden = onb; $('#side').hidden = onb;
  $('.shell').classList.toggle('solo', onb);
}
function route() {
  const h = location.hash;
  if (h === '#view') { $('#view').focus(); return; }
  if (h.startsWith('#q=')) { home.door = 'idea'; const q = decodeURIComponent(h.slice(3)); history.replaceState(null, '', '#accueil'); if (S.done) { home.ask = q; route(); runAskUI(q); return; } }
  const [, page = 'accueil', arg] = h.match(/^#\/?([a-z]+)(?:[-\/](\d+))?/) || [];
  cur = { page: S.done ? page : 'onb', arg: +arg };
  if (!S.done || (page === 'modifier' && arg != null)) {
    editing = S.done && page === 'modifier';
    if (editing) onbStep = +arg;
    else if (!draft || onbStep === 0) onbStep = 0;
    draft = structuredClone({ ...S });
    chrome(true); setNav('');
    paint(onboardingView(), bindOnboarding); scrollTo({ top: 0 });
    document.title = 'Venivi · La culture, ça se vit';
    return;
  }
  chrome(false);
  const pages = {
    accueil: () => paint(homeView(), bindHome),
    decouvrir: () => paint(discoverView(), bindDiscover),
    favoris: () => paint(favsView(), bindFavs),
    soiree: () => paint(soireeView(+arg), () => bindSoiree(+arg)),
    faq: () => paint(faqView(), bindFaq),
    profil: () => paint(profileView(), bindProfile),
    fiche: () => paint(detailView(+arg), () => bindDetail(+arg)),
  };
  (pages[page] || pages.accueil)();
  setNav(page === 'fiche' || page === 'faq' ? '' : page === 'soiree' ? 'favoris' : page);
  if (page !== 'accueil' || !h.startsWith('#q=')) scrollTo({ top: 0 });
  const e = page === 'fiche' && E.byId.get(+arg);
  document.title = e ? e.t + ' · Venivi' : 'Venivi · La culture, ça se vit';
}

/* ---------- Démarrage ---------- */
function boot() {
  E.load();
  importTransfer();
  countVisit();
  try { const t = localStorage.getItem('venivi-theme'); if (t) document.documentElement.dataset.theme = t; } catch { }
  const d = E.today;
  $('#daypill').innerHTML = `<b>${d.getDate()}</b>${esc(E.fmt(d, { weekday: 'short' }).replace('.', ''))} · ${esc(E.fmt(d, { month: 'short' }).replace('.', ''))}`;
  setCredit();
  const tabs = [['accueil', 'Accueil'], ['decouvrir', 'Découvrir'], ['favoris', 'Mes sorties'], ['profil', 'Profil']];
  $('#tabs .in').innerHTML = tabs.map(([k, t]) => `<a href="#${k}" data-nav="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[k]}</svg>${t}</a>`).join('');
  $('#side-nav').innerHTML = tabs.map(([k, t]) => `<a href="#${k}" data-nav="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[k]}</svg>${t}</a>`).join('');
  addEventListener('hashchange', route);
  route();
  registerSW(); watchOnline();
  if (FINE && !REDUCED) import('./lenis.mjs').then(({ default: Lenis }) => { window.__lenis = new Lenis({ autoRaf: true, lerp: .12 }); }).catch(() => { });
}
/* ---------- Agenda en direct : mise à jour silencieuse ---------- */
let cur = { page: '', arg: 0 };
let lastPointer = 0, pendingSoft = null;
addEventListener('pointerdown', () => { lastPointer = Date.now(); }, { capture: true });
addEventListener('keydown', () => { lastPointer = Date.now(); }, { capture: true });
function setCredit() {
  const t = live.lastCheck ? `, vérifié à ${live.lastCheck.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : '';
  const names = { paris: 'Ville de Paris (ODbL)', openagenda: 'OpenAgenda (Licence Ouverte)', ticketmaster: 'Ticketmaster', fnac: 'Fnac Spectacles', fever: 'Fever' };
  const used = new Set(E.EVENTS.map(e => e.src2));
  const src = Object.keys(names).filter(k => used.has(k)).map(k => names[k]).join(', ') || names.paris;
  const n = E.EVENTS.filter(e => E.nextDate(e)).length;
  const credit = `Agenda : ${n.toLocaleString('fr-FR')} sorties de ${src}, mis à jour le ${E.catalogDate()}${t}. Horaires, tarifs et disponibilité à vérifier sur la fiche source. ${VERSION}`;
  $('#credit').textContent = credit; $('#credit-side').textContent = credit;
}
// On ne touche jamais à ce que la personne est en train de faire : saisie, clic, swipe, questionnaire.
function userBusy() {
  const a = document.activeElement;
  return (a && a.matches('input, textarea, select')) || Date.now() - lastPointer < 2500 || swBusy || cur.page === 'onb' || cur.page === 'modifier';
}
function softRefresh(detail) {
  clearTimeout(pendingSoft);
  if (userBusy()) { pendingSoft = setTimeout(() => softRefresh(detail), 4000); return; }
  const y = scrollY;
  if (cur.page === 'accueil') {
    const rail = $('.rail');
    if (rail) { const x = rail.scrollLeft; rail.innerHTML = E.forYou(8).map(vTicket).join(''); rail.scrollLeft = x; initRail(); }
    const z = $('#ideas-zone'); if (z) z.innerHTML = ideasZone();
    const o = $('#ask-out'); if (o && home.ask && o.innerHTML) o.innerHTML = searchHtml(home.ask);
  } else if (cur.page === 'favoris') {
    if (view.querySelector('details[open], #add-out input:focus')) return setCredit(); // ne pas fermer un formulaire en cours
    view.innerHTML = favsView();
  } else if (cur.page === 'fiche' && (detail.full || detail.rolled || detail.ids.includes(cur.arg))) {
    view.innerHTML = detailView(cur.arg);
  } else return setCredit();
  $$('.reveal', view).forEach(e => { e.style.opacity = 1; });
  setCuts(); blobs(view);
  if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
  setCredit();
}
addEventListener('venivi:data', ev => softRefresh(ev.detail));
addEventListener('venivi:checked', setCredit);

boot();
startLive();
