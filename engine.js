/* Venivi — moteur : catalogue, profil, recommandations, compréhension des demandes.
   Logique reprise de la V18 (score, budget, proximité, styles, swipes), sans couches de rustines. */

/* ---------- Référentiels ---------- */
export const TYPES = [
  { id: 'humour', t: 'Humour', s: 'Stand-up, one-man show' },
  { id: 'theatre', t: 'Théâtre', s: 'Classique ou contemporain' },
  { id: 'concert', t: 'Concert', s: 'Pop, rock, jazz, électro' },
  { id: 'musical', t: 'Comédie musicale', s: 'Ça chante, ça danse' },
  { id: 'danse', t: 'Danse', s: 'Ballet, hip-hop, contemporain' },
  { id: 'cirque', t: 'Cirque & magie', s: 'Acrobates, illusionnistes' },
  { id: 'opera', t: 'Opéra & classique', s: 'Orchestres, récitals' },
  { id: 'jeune', t: 'Jeune public', s: 'Pensé pour les enfants' },
  { id: 'salon', t: 'Salons & expos', s: 'Vin, BD, maison, jeux…' },
  { id: 'festival', t: 'Festivals & ciné', s: 'Plein air, ciné-concerts, avant-premières' },
  { id: 'expo', t: 'Expositions', s: 'Musées, photo, immersif' },
];
export const CAT_LABEL = { humour: 'Humour', theatre: 'Théâtre', concert: 'Concert', musical: 'Comédie musicale', danse: 'Danse', cirque: 'Cirque & magie', opera: 'Opéra & classique', jeune: 'Jeune public', salon: 'Salon', festival: 'Festival & ciné', expo: 'Exposition' };
export const catT = c => CAT_LABEL[c] || c;

export const WHO = [
  { id: 'solo', g: '1', t: 'En solo', s: 'Je me fais plaisir', short: 'Solo' },
  { id: 'couple', g: '2', t: 'En amoureux', s: 'Une sortie à deux', short: 'À deux' },
  { id: 'amis', g: '4+', t: 'Entre amis', s: 'La bande au complet', short: 'Amis' },
  { id: 'famille', g: '+kids', t: 'En famille', s: 'Avec les enfants', short: 'Famille' },
];
export const KID_AGES = ['0-3 ans', '4-6 ans', '7-11 ans', '12-17 ans', '18 ans et + (jeune adulte)'];
export const YA = '18 ans et + (jeune adulte)';
export const USER_AGE_BANDS = ['Moins de 18 ans', '18–24 ans', '25–34 ans', '35–44 ans', '45–54 ans', '55–64 ans', '65 ans et plus'];
export const MOMENTS = [['semaine', 'Soirs de semaine'], ['we_jour', 'Week-end en journée'], ['we_soir', 'Week-end en soirée']];
export const BUDGET = [['eco', 'Jusqu’à 25 €'], ['mid', 'Jusqu’à 60 €'], ['plus', 'Plus de 60 €'], ['any', 'Pas de limite']];
export const ENVIES = [['any', 'Peu importe'], ['decouverte', 'Découvrir des talents'], ['classique', 'Valeurs sûres']];
export const CITIES = ['Paris', 'Boulogne-Billancourt', 'Saint-Cloud', 'Versailles', 'Rueil-Malmaison', 'Nanterre', 'Issy-les-Moulineaux', 'Neuilly-sur-Seine'];

export const STYLES = [
  ['pop', 'Pop', /\bpop\b/], ['rock', 'Rock', /\brock\b/], ['rap', 'Rap & hip-hop', /\brap\b|hip.?hop|urbain/],
  ['chanson', 'Chanson française', /chanson/], ['electro', 'Électro', /electro|techno|\bhouse\b|\bdj\b/],
  ['jazz', 'Jazz', /jazz|swing/], ['blues', 'Blues', /blues/], ['funk', 'Funk & soul', /funk|\bsoul\b|disco|groove/],
  ['rnb', 'R&B', /r ?& ?b\b|\brnb\b/], ['classique', 'Classique', /classique|orchestre|symphon|quatuor|piano|recital|baroque|lyrique/],
  ['metal', 'Métal', /metal/], ['reggae', 'Reggae', /reggae|\bdub\b|ska\b/],
  ['monde', 'Musiques du monde', /musiques? du monde|afro|latin|flamenco|salsa|tango|fado|bossa|world/],
  ['folk', 'Folk & country', /\bfolk\b|country|bluegrass/], ['gospel', 'Gospel', /gospel/],
  ['films', 'Musiques de films', /musiques? de films?|cine.?concert|bande originale/],
];
const MUSIC_CATS = ['concert', 'opera', 'festival', 'musical', 'danse'];

export const ARTGROUPS = [
  ['Chanson française', ['Angèle', 'Indochine', 'Christophe Maé', 'Vanessa Paradis', 'Zazie', 'Vianney', 'Gaël Faye', 'Superbus', 'Céline Dion', 'Jean-Jacques Goldman', 'Johnny Hallyday', 'Charles Aznavour']],
  ['Pop & rock', ['Harry Styles', 'Oasis', 'Coldplay', 'Queen', 'Placebo', 'Duran Duran', 'Niall Horan', 'Jack Johnson', 'Damien Rice', 'Michael Jackson', 'ABBA', 'Pink Floyd', 'Toto', 'Ariana Grande']],
  ['Rap & urbain', ['Bigflo & Oli', 'SDM', 'Kaaris', 'Gims', 'Tayc', 'Meryl']],
  ['Électro & indé', ['Jungle', 'Fontaines D.C.', 'Hot Chip', 'Orbital', 'Shygirl', 'Django Django', 'Kenshi Yonezu']],
  ['Classique & films', ['Opéra de Paris', 'Hans Zimmer', 'Ludovico Einaudi', 'Mozart']],
  ['En famille', ['Aldebert', 'Holiday on Ice']],
];

const WEST = ['saint-cloud', 'boulogne-billancourt', 'sèvres', 'suresnes', 'rueil-malmaison', 'garches', 'versailles', 'nanterre', 'meudon', 'issy-les-moulineaux', 'neuilly-sur-seine', 'puteaux', 'courbevoie', 'marnes-la-coquette', 'vaucresson', 'le chesnay'];
const OFFER_ORDER = ['fnac', 'billetreduc', 'fever', 'cdiscount', 'ticketac']; // billetteries partenaires (liens rémunérés) uniquement

/* ---------- Dates ---------- */
export const today = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
export const HORIZON = 550; // ~18 mois : les concerts annoncés pour 2027 sont dedans
export const DAYS = Array.from({ length: HORIZON }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() + i); return d; });
export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const fmt = (d, o) => d.toLocaleDateString('fr-FR', o);
const WE = [6, 0];
export const dayIdx = s => { const i = Math.round((new Date(s + 'T12:00:00') - today) / 864e5 - .5); return i >= 0 && i < DAYS.length ? i : -1; };
export function dayLabel(s) {
  const i = dayIdx(s);
  if (i === 0) return 'Aujourd’hui';
  if (i === 1) return 'Demain';
  const d = new Date(s + 'T12:00:00');
  return fmt(d, d.getFullYear() === today.getFullYear() || i < 60 ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}
export function weekends() {
  const g = []; let cur = null;
  DAYS.forEach((d, i) => { const w = d.getDay(); if (w === 6 || (w === 0 && !cur)) { cur = [i]; g.push(cur); } else if (w === 0 && cur) { cur.push(i); cur = null; } else if (w !== 0 && w !== 6) cur = null; });
  return g;
}
export const WHEN = {
  soir: { t: 'Ce soir', days: () => [0] },
  we: { t: 'Ce week-end', days: () => weekends()[0] || [] },
  semaine: { t: 'Cette semaine', days: () => DAYS.map((d, i) => i).filter(i => i < 7 - ((DAYS[0].getDay() + 6) % 7)) },
  mois: { t: 'Ce mois-ci', days: () => DAYS.map((d, i) => i).filter(i => i < 30) },
  tard: { t: 'Plus tard', days: () => DAYS.map((d, i) => i).filter(i => i >= 30) },
};

/* ---------- Texte ---------- */
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
const nA = s => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Public familial (indicatif) ---------- */
function famInfo(text) {
  const t = String(text || '').toLowerCase();
  const strong = /jeune public|en famille|pour les enfants|aux enfants|parents?[- ]enfants?|les enfants|des enfants|enfants (?:dès|de \d)|jeunesse|marionnette|\bcontes?\b|tout[- ]petits?|b[ée]b[ée]s?|éveil musical|palais des enfants|dès \d{1,2} ?ans|à partir de \d{1,2} ?ans|\b\d{1,2} ?(?:-|à) ?\d{1,2} ans\b/;
  if (!strong.test(t) && !/tout public/.test(t)) return null;
  let min = null; const m = t.match(/(?:dès|à partir de|a partir de)\s*(\d{1,2})\s*ans/) || t.match(/\b(\d{1,2})\s?(?:-|à)\s?\d{1,2}\s?ans\b/);
  if (m) min = +m[1];
  if (min == null) { if (/tout[- ]petits?|b[ée]b[ée]s?|éveil musical/.test(t)) min = 0; else if (strong.test(t)) min = 4; else min = 7; }
  const bands = [[3, '0-3 ans'], [6, '4-6 ans'], [11, '7-11 ans'], [17, '12-17 ans']].filter(([max]) => max >= min).map(([, b]) => b);
  return bands.length ? bands : null;
}

/* ---------- Catalogue ---------- */
// Même identifiant numérique que la V18 : favoris et profils existants restent valides.
const idOf = key => 100000000 + parseInt(Array.from(key).reduce((a, c) => ((a * 31 + c.charCodeAt(0)) >>> 0), 0).toString(16), 16);

export let CATALOG = window.MEKO_CATALOG || { events: [], sources: [], generatedAt: null };
export const EVENTS = [];
export const byId = new Map();

// Heure murale d'une séance. Les séances de la Ville portent une heure juste mais un décalage faux
// (« 20:45+02:00 » en hiver pour un concert à 20h45) : on lit l'heure telle qu'écrite, sans conversion.
const wallTime = s => { const t = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s.start || '') ? s.start.slice(11, 16) : s.localTime; return t === '00:00' ? '' : t; }; // minuit = journée entière, horaire non précisé
const wallDate = s => (/^\d{4}-\d{2}-\d{2}/.test(s.start || '') ? s.start.slice(0, 10) : s.localDate);

/* Un événement au format du catalogue → l'objet utilisé par l'interface. */
function mapEvent(e) {
  const times = {};
  for (const s of e.sessions || []) { const d = wallDate(s); if (d && !times[d]) times[d] = wallTime(s); }
  const ag = famInfo(e.title + ' ' + (e.description || ''));
  const offers = OFFER_ORDER.filter(k => e.offers && e.offers[k] && /^https:\/\//.test(e.offers[k].url))
    .map((k, i) => ({ key: k, rank: i, ...e.offers[k] }))
    .sort((a, b) => ((typeof a.price === 'number' ? a.price : Infinity) - (typeof b.price === 'number' ? b.price : Infinity)) || a.rank - b.rank);
  const best = offers[0];
  const free = !best && (e.free === true || (/gratuit/i.test(e.priceText || '') && !/\d\s?€/.test(e.priceText || '')));
  return {
    id: idOf(e.key), key: e.key, t: e.title, artists: e.artists || [],
    cat: e.category === 'cinema' ? 'festival' : e.category, cine: e.category === 'cinema',
    d: e.description || '', venue: e.venue || '', city: e.city || '', address: e.address || '', geo: e.geo,
    src: e.source?.url || '', srcName: e.source?.licence?.publisher || e.source?.name || '', srcUpdated: e.source?.updatedAt || '',
    licence: e.source?.licence || (CATALOG.L || [])[e.source?.l], priceText: e.priceText || '',
    price: best && typeof best.price === 'number' ? best.price : free ? 0 : typeof e.price === 'number' ? e.price : null,
    offers, rawOffers: e.offers || null, dates: Object.keys(times).sort(), times,
    aud: ag ? ['solo', 'couple', 'amis', 'famille'] : ['solo', 'couple', 'amis'], ages: ag, fam: !!ag,
    src2: e.source?.name || '', _hay: null,
  };
}
function put(ev) {
  const old = byId.get(ev.id);
  if (old) Object.assign(old, ev); else { EVENTS.push(ev); byId.set(ev.id, ev); }
}
/* Catalogue compact de la synchronisation (v2) → format complet.
   s : séances « AAAA-MM-JJ » ou « AAAA-MM-JJTHH:MM » ; r : [du, au, heure?] jours consécutifs. */
function expand(x) {
  const sessions = [];
  const add = (d, t) => sessions.push({ start: d + 'T' + (t || '00:00') + ':00', localDate: d, localTime: t || '' });
  for (const v of x.s || []) add(v.slice(0, 10), v.slice(11, 16));
  for (const [a, b, t] of x.r || []) {
    const d = new Date(a + 'T12:00:00'), last = b < iso(DAYS[DAYS.length - 1]) ? b : iso(DAYS[DAYS.length - 1]);
    if (iso(d) < iso(today)) d.setTime(Math.max(d.getTime(), today.getTime() + 432e5));
    for (let k = 0; k < 600 && iso(d) <= last; k++, d.setDate(d.getDate() + 1)) add(iso(d), t);
  }
  return { key: x.k, title: x.t, artists: x.a || [], category: x.c, description: x.d || '', venue: x.v || '', city: x.ci || '', address: x.ad || '',
    sessions, offers: x.o || null, priceText: x.p || '', geo: x.g ? { lat: x.g[0], lon: x.g[1] } : null, source: { name: x.src?.n, url: x.src?.u || '', updatedAt: x.src?.up || '', l: x.src?.l } };
}
/* Remplace tout le catalogue (nouvelle synchronisation complète). */
export function loadCatalog(cat) {
  CATALOG = cat;
  const keep = new Set();
  for (const raw of cat.events || []) { const ev = mapEvent(cat.v === 2 ? expand(raw) : raw); keep.add(ev.id); put(ev); }
  // les événements reçus en direct depuis (plus récents que le catalogue) sont conservés
  for (let i = EVENTS.length - 1; i >= 0; i--) if (!keep.has(EVENTS[i].id) && !EVENTS[i].live) { byId.delete(EVENTS[i].id); EVENTS.splice(i, 1); }
}
/* Ajoute ou met à jour des événements reçus en direct. Renvoie les identifiants touchés.
   complete : la liste est l'état complet d'une source → ses fiches absentes (annulées, dépubliées, passées) sont retirées. */
export function upsert(rawList, { source = '', complete = false } = {}) {
  const ids = [], seen = new Set();
  for (const raw of rawList) {
    const old = byId.get(idOf(raw.key));
    if (!raw.category) { // n'est plus une sortie culturelle, ou a été dépubliée : on retire
      if (old) { EVENTS.splice(EVENTS.indexOf(old), 1); byId.delete(old.id); ids.push(old.id); }
      continue;
    }
    if (old && !raw.offers && old.rawOffers) raw.offers = old.rawOffers; // les billetteries partenaires restent rattachées
    const ev = mapEvent(raw); ev.live = true; put(ev); ids.push(ev.id); seen.add(ev.id);
  }
  if (complete && source && rawList.length) {
    for (let k = EVENTS.length - 1; k >= 0; k--) {
      const e = EVENTS[k];
      if (e.src2 === source && !seen.has(e.id)) { EVENTS.splice(k, 1); byId.delete(e.id); ids.push(e.id); }
    }
  }
  return ids;
}
export const dupKey = (title, date) => nA(title).replace(/\b(concert|spectacle|piece|exposition|expo)\b/g, '').replace(/\s+/g, ' ').trim() + '|' + date;
loadCatalog(CATALOG);

/* Passage à minuit : les jours glissent sans recharger la page. */
export function rollDays() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (d.getTime() === today.getTime()) return false;
  today.setTime(d.getTime());
  DAYS.forEach((x, i) => { x.setTime(d.getTime()); x.setDate(d.getDate() + i); });
  return true;
}

export const playsOn = (e, d) => !!e.times[iso(d)];
export const timeOn = (e, d) => e.times[iso(d)] || e.dates.map(x => e.times[x])[0] || '';
export const nextDate = e => e.dates.find(x => x >= iso(today));
export const priceTxt = e => e.price === 0 ? 'Gratuit' : e.price == null ? 'Prix à vérifier' : 'dès ' + e.price.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
export const hhmm = t => (t || '').replace(':', 'h');

/* ---------- Profil ---------- */
export const KEY = 'venivi-v19'; // inchangée : les profils existants restent valides
export const DEFAULT = { name: '', city: '', ageBand: '', types: [], styles: [], artists: [], who: [], ages: [], moments: [], budget: '', envie: 'any', boost: {}, venues: [], went: [], favs: [], seen: [], news: null, agenda: [], done: false };
export const S = structuredClone(DEFAULT);

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { Object.assign(S, DEFAULT, JSON.parse(raw)); return; }
    // Reprise d'un profil de la V18 (clé entracte2), pour ne rien perdre.
    const old = JSON.parse(localStorage.getItem('entracte2') || 'null');
    if (old && old.S) {
      const o = old.S;
      Object.assign(S, {
        name: o.name || '', city: o.city || '', ageBand: o.ageBand || '', types: (o.types || []).map(v => v === 'cinema' ? 'festival' : v),
        styles: o.styles || [], artists: o.artists || [], who: o.who || [], ages: o.ages || [], moments: o.moments || [],
        budget: o.budget || '', boost: o.boost || {}, favs: (old.favs || []).filter(Number.isFinite), done: !!old.done,
      });
      const v4 = JSON.parse(localStorage.getItem('mekoikonfe-v4') || 'null');
      if (v4) { S.venues = (v4.venues || []).filter(x => typeof x === 'string'); S.went = (v4.history || []).map(h => h.id ?? h).filter(Number.isFinite); }
      save();
    }
  } catch (err) { /* stockage indisponible : on repart d'un profil vierge */ }
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
export function reset() { try { localStorage.removeItem(KEY); localStorage.removeItem('entracte2'); } catch { } Object.assign(S, structuredClone(DEFAULT)); }

/* ---------- Correspondances ---------- */
const textOf = e => norm(e.t + ' ' + e.d + ' ' + e.artists.join(' '));
// Certains goûts n'existent pas comme catégorie dans le flux : on les reconnaît au texte.
export function matchesType(e, type) {
  if (type === e.cat) return true;
  if (type === 'jeune') return e.fam;
  if (type === 'opera') return e.cat === 'concert' && /opera|lyrique|orchestre|symphon|recital|classique|quatuor|baroque|requiem/.test(textOf(e));
  if (type === 'salon') return /\bsalon\b|\bfoire\b|degustation/.test(textOf(e));
  return false;
}
const likedType = e => S.types.find(t => matchesType(e, t));
export const near = (a, b) => { a = (a || '').trim().toLowerCase(); b = (b || '').toLowerCase(); if (!a) return 0; if (a === b) return 2; if (WEST.includes(a) && (WEST.includes(b) || b === 'paris')) return 1; if (a === 'paris' && WEST.includes(b)) return 1; return 0; };
const followedOf = list => (list || []).find(a => S.artists.some(x => { const p = nA(x), q = nA(a); return p === q || (p.length > 3 && q.includes(p)); }))
  || null;
const followedInTitle = e => S.artists.find(x => { const p = nA(x); return p.length > 3 && (' ' + nA(e.t) + ' ').includes(' ' + p + ' '); });
function styleMatch(e) {
  if (!MUSIC_CATS.includes(e.cat) || !S.styles.length) return null;
  const t = textOf(e);
  return STYLES.find(s => S.styles.includes(s[0]) && s[2].test(t)) || null;
}
const ageOk = e => S.ages.some(a => a === YA ? (!e.ages || e.ages.includes('12-17 ans')) : (e.ages && e.ages.includes(a)));
function budgetScore(price, budget) {
  const caps = { eco: 25, mid: 60, plus: 1000 };
  if (price == null || !Object.hasOwn(caps, budget)) return 0;
  return price <= caps[budget] ? 8 : -12;
}

/* Score d'un événement pour une occasion (ou toutes) et un jour donné. */
export function score(e, occ, d) {
  let s = 0; const why = [];
  const lt = likedType(e);
  if (lt) { s += 38; why.push('vous aimez ' + catT(lt).toLowerCase()); }
  const fa = followedOf(e.artists) || followedInTitle(e);
  if (fa) { s += 26; why.unshift('vous suivez ' + fa); }
  else if (S.venues.includes(e.venue)) { s += 16; why.unshift('vous suivez ' + e.venue); }
  if (occ) {
    if (e.aud.includes(occ)) s += 18;
    else if (occ === 'famille' && S.ages.includes(YA)) s += 12;
    else return null;
    // un spectacle pour tout-petits n'est pas une sortie à deux
    if (occ !== 'famille' && e.fam && e.ages && !e.ages.includes('12-17 ans')) s -= 14;
  } else if (S.who.some(w => e.aud.includes(w))) s += 14;
  const fam = occ ? occ === 'famille' : (S.who.length === 1 && S.who[0] === 'famille');
  if (fam && S.ages.length) { if (ageOk(e)) { s += 14; why.push(e.ages ? 'adapté à l’âge des enfants' : 'idéal avec de grands enfants'); } else return null; }
  const bst = (S.boost && S.boost[e.cat]) || 0; s += bst;
  if (bst >= 6 && why.length < 2) why.push('vous aimez ce genre en ce moment');
  // Envie du moment : ne fait que réordonner, n'exclut rien.
  if (S.envie === 'decouverte' && !e.offers.length) s += 5;
  if (S.envie === 'classique' && e.offers.length) s += 5;
  s += budgetScore(e.price, S.budget);
  const nr = near(S.city, e.city);
  if (nr === 2) { s += 10; why.unshift('dans votre ville'); } else if (nr === 1) s += 5;
  if (d) {
    const we = WE.includes(d.getDay()), soir = parseInt(timeOn(e, d)) >= 18;
    if ((!we && soir && S.moments.includes('semaine')) || (we && !soir && S.moments.includes('we_jour')) || (we && soir && S.moments.includes('we_soir'))) s += 6;
  }
  const st = styleMatch(e);
  if (st) { s += 10; const w = 'vous écoutez : ' + st[1].toLowerCase(); const i = why.findIndex(x => x.startsWith('vous aimez ')); if (i >= 0) why[i] = w; else why.push(w); }
  return { pct: Math.max(15, Math.min(99, Math.round(s))), why: [...new Set(why)].slice(0, 2) };
}

/* Diversifie : pas plus de n idées dans la même salle. */
function diversify(list, n = 2, max = 99) {
  const seen = {}; const out = [];
  for (const x of list) { seen[x.venue] = (seen[x.venue] || 0) + 1; if (seen[x.venue] <= n) out.push(x); if (out.length >= max) break; }
  return out;
}

/* Mélange : on alterne les catégories (par ordre de pertinence) pour éviter dix expos d'affilée. */
function mixCats(list) {
  const buckets = new Map();
  for (const x of list) { const c = x.e.cat; if (!buckets.has(c)) buckets.set(c, []); buckets.get(c).push(x); }
  const out = []; const qs = [...buckets.values()];
  while (qs.some(q => q.length)) {
    const round = qs.filter(q => q.length).map(q => q.shift()).sort((a, b) => b.pct - a.pct);
    out.push(...round);
  }
  return out;
}

/* « Pour vous » : le meilleur des trois prochaines semaines, toutes occasions confondues. */
export function forYou(n = 8) {
  const out = [];
  for (const e of EVENTS) {
    const nd = nextDate(e); if (!nd) continue;
    const di = dayIdx(nd); if (di < 0 || di > 21) continue;
    const r = score(e, null, DAYS[di]); if (!r) continue;
    out.push({ e, ...r, date: nd, hr: e.times[nd] });
  }
  out.sort((a, b) => b.pct - a.pct || a.date.localeCompare(b.date));
  return diversify(mixCats(out.map(x => ({ ...x, venue: x.e.venue }))), 1, n);
}

/* Premier jour (index) où l'événement joue parmi `days`, avec un filtre optionnel sur la date. */
function firstDay(e, days, ok) {
  const set = days.__set || (days.__set = new Set(days));
  for (const x of e.dates) { const i = dayIdx(x); if (i >= 0 && set.has(i) && (!ok || ok(i))) return i; }
  return null;
}

/* Idées pour une occasion et une période, classées par pertinence puis rangées dans le temps. */
export function ideas(occ, whenKey, max = 40) {
  const days = WHEN[whenKey].days();
  const soon = WHEN.mois.days();
  const out = [];
  for (const e of EVENTS) {
    // « Plus tard » : uniquement ce qui commence dans plus d'un mois (pas les expos déjà en cours)
    if (whenKey === 'tard' && firstDay(e, soon) != null) continue;
    const i = firstDay(e, days); if (i == null) continue;
    const r = score(e, occ, DAYS[i]); if (!r) continue;
    out.push({ e, ...r, date: iso(DAYS[i]), hr: timeOn(e, DAYS[i]), venue: e.venue });
  }
  out.sort((a, b) => b.pct - a.pct);
  const top = diversify(mixCats(out), 2, max);
  return { total: out.length, list: top.sort((a, b) => a.date.localeCompare(b.date) || a.hr.localeCompare(b.hr)) };
}

/* Deck « Découvrir » : ce qui n'a pas encore été vu, du plus pertinent au moins pertinent. */
export function deck(cat = 'all', n = 30) {
  const seen = new Set(S.seen);
  const out = [];
  for (const e of EVENTS) {
    if (seen.has(e.id) || S.favs.includes(e.id)) continue;
    if (cat !== 'all' && e.cat !== cat) continue;
    const nd = nextDate(e); if (!nd) continue;
    const di = dayIdx(nd); if (di < 0) continue;
    const r = score(e, null, DAYS[di]) || { pct: 20, why: [] };
    out.push({ e, ...r, date: nd, hr: e.times[nd], venue: e.venue });
  }
  out.sort((a, b) => b.pct - a.pct);
  return diversify(out, 1, n);
}
export function swipe(id, like) {
  const e = byId.get(id); if (!e) return;
  S.boost = S.boost || {};
  if (like) { if (!S.favs.includes(id)) S.favs.push(id); S.boost[e.cat] = Math.min(12, (S.boost[e.cat] || 0) + 3); }
  else S.boost[e.cat] = Math.max(-6, (S.boost[e.cat] || 0) - 1);
  if (!S.seen.includes(id)) S.seen.push(id);
  if (S.seen.length > 600) S.seen = S.seen.slice(-600);
  save();
}

/* ---------- Recherche : titres, artistes, salles, villes ---------- */
// Tolère accents, majuscules, fautes de frappe (une lettre) et mots tapés à moitié.
const STOPW = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'd', 'l', 'et', 'a', 'au', 'aux', 'en', 'pour', 'avec', 'sur', 'the', 'concert', 'concerts', 'spectacle', 'spectacles', 'piece', 'expo', 'exposition', 'paris', 'ce', 'cette', 'ces', 'soir', 'week', 'end', 'weekend', 'we', 'semaine', 'demain', 'aujourd', 'hui', 'prochain', 'prochaine', 'mois', 'annee', 'an', 'mon', 'ma', 'mes', 'fils', 'fille', 'enfant', 'enfants', 'amis', 'amoureux', 'famille', 'gratuit', 'gratuite', 'gratuits', 'gratuites', 'libre', 'pas', 'cher', 'moins', 'truc', 'drole', 'sortie', 'sortir', 'faire', 'quoi', 'que', 'ou', 'je', 'veux', 'voir', 'janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche', 'ans', 'concert', 'theatre', 'danse', 'humour', 'cirque', 'opera', 'classique', 'stand', 'up']);
function near1(a, b) { // distance d'édition ≤ 1
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return d + (a.length - i) + (b.length - j) <= 1;
}
function hayOf(e) {
  if (!e._hay) {
    const title = nA(e.t), artists = nA(e.artists.join(' ')), venue = nA(e.venue + ' ' + e.city);
    e._hay = { title, artists, venue, words: new Set((title + ' ' + artists + ' ' + venue).split(' ').filter(Boolean)) };
  }
  return e._hay;
}
function wordHit(w, h) {
  if (h.words.has(w)) return 3;
  for (const x of h.words) { if (x.startsWith(w) && w.length >= 3) return 2; }
  if (w.length >= 5) for (const x of h.words) if (near1(w, x)) return 1;
  return 0;
}
export function lookup(raw, { all = false } = {}) {
  const q = nA(raw); if (q.length < 2) return [];
  const words = q.split(' ').filter(w => w.length > 1 && !STOPW.has(w));
  if (!words.length) return [];
  const todayIso = iso(today), out = [];
  for (const e of EVENTS) {
    const nd = e.dates.find(x => x >= todayIso);
    if (!nd && !all) continue;
    const h = hayOf(e);
    let sc = 0, miss = false;
    for (const w of words) { const hit = wordHit(w, h); if (!hit) { miss = true; break; } sc += hit; }
    if (miss) continue;
    if (h.title.startsWith(q) || h.artists.startsWith(q)) sc += 12;
    else if ((' ' + h.title + ' ').includes(' ' + q + ' ') || (' ' + h.artists + ' ').includes(' ' + q + ' ')) sc += 8;
    else if ((' ' + h.venue + ' ').includes(' ' + q)) sc += 3;
    out.push({ e, sc, date: nd || '' });
  }
  // les plus pertinents d'abord, puis le plus proche dans le temps
  out.sort((a, b) => b.sc - a.sc || (a.date || '9').localeCompare(b.date || '9'));
  const best = out.length ? out[0].sc : 0;
  return out.filter(x => x.sc >= best - 6).slice(0, 60).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map(x => x.e);
}
/* La phrase exprime-t-elle une envie (qui, quand, quoi, combien) plutôt qu'un nom ? */
export function hasIntent(p) { return !!(p.who || p.days || p.cat || p.max != null || p.mom || p.ages.length); }

/* ---------- « Je n'ai pas d'idée » : compréhension simple des phrases, sans IA ---------- */
const CATKW = [['musical', /comedie musicale|\bmusical\b/], ['humour', /humour|humoriste|drole|rigoler|stand ?up|one man|marrer/], ['concert', /concert|musique|chanteu|groupe|rock|pop|rap|jazz/], ['theatre', /theatre|piece/], ['danse', /danse|ballet|hip ?hop/], ['cirque', /cirque|magie|magicien/], ['opera', /opera|classique|orchestre/], ['expo', /\bexpos?\b|exposition|musee|peinture|photo|tableau/], ['salon', /salon|foire|degustation/], ['festival', /festival|cinema|film|projection|avant.premiere|cine.concert/]];
const WDN = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
export const ASK_SUGG = ['Un concert ce week-end', 'En amoureux ce soir', 'Du théâtre la semaine prochaine', 'Avec mes enfants ce week-end', 'Un concert de jazz en 2027', 'Un truc drôle et pas cher demain', 'Une expo gratuite'];

export function parseAsk(raw) {
  const t = norm(raw), p = { who: null, ages: [], days: null, dayLabel: '', cat: null, max: null, mom: null };
  if (/\b(fils|fille|enfant|enfants|gamin|gamins|petit|petite|petits|bebe|famille|neveu|niece|ado|ados|kids|gosses)\b/.test(t)) p.who = 'famille';
  else if (/\b(amoureux|amoureuse|femme|mari|copine|copain|cheri|cherie|couple|deux|romantique|date)\b/.test(t)) p.who = 'couple';
  else if (/\b(amis|amies|potes|copains|copines|bande|collegues)\b/.test(t)) p.who = 'amis';
  else if (/\b(seul|seule|solo)\b/.test(t)) p.who = 'solo';
  const m = t.match(/\b(\d{1,2}) ?ans\b/);
  if (m) { const a = +m[1]; p.ages = [a <= 3 ? '0-3 ans' : a <= 6 ? '4-6 ans' : a <= 11 ? '7-11 ans' : a <= 17 ? '12-17 ans' : YA]; p.who = p.who || 'famille'; }
  else if (/\b(bebe|tout petit|tout-petit)/.test(t)) p.ages = ['0-3 ans'];
  else if (/\bado/.test(t)) p.ages = ['12-17 ans'];
  const W = weekends(), idx = f => DAYS.map((d, i) => i).filter(f);
  const lbl = a => a.length === 1 ? dayLabel(iso(DAYS[a[0]])) : fmt(DAYS[a[0]], { day: 'numeric', month: 'short' }) + ' – ' + fmt(DAYS[a[a.length - 1]], { day: 'numeric', month: 'short' });
  if (/ce soir|aujourd hui|maintenant/.test(t)) p.days = [0];
  else if (/apres.demain/.test(t)) p.days = [2];
  else if (/demain/.test(t)) p.days = [1];
  else if (/(week.?end|we) (prochain|suivant)/.test(t)) p.days = W[1];
  else if (/week.?end|\bwe\b/.test(t)) p.days = W[0];
  else if (/semaine prochaine/.test(t)) p.days = idx(i => i >= 7 - ((DAYS[0].getDay() + 6) % 7) && i < 14 - ((DAYS[0].getDay() + 6) % 7));
  else if (/cette semaine/.test(t)) p.days = WHEN.semaine.days();
  else if (/vacances|noel/.test(t)) { const v = idx(i => iso(DAYS[i]) >= `${today.getFullYear()}-12-19` && iso(DAYS[i]) <= `${today.getFullYear() + 1}-01-03`); p.days = v.length ? v : null; }
  else {
    const mi = MONTHS.findIndex(n => new RegExp('\\b' + n + '\\b').test(t));
    const yr = (t.match(/\b(20\d\d)\b/) || [])[1] ? +t.match(/\b(20\d\d)\b/)[1] : /annee prochaine|l an prochain/.test(t) ? today.getFullYear() + 1 : null;
    if (mi >= 0) {
      // le prochain mois de ce nom (ou celui de l'année demandée)
      const v = idx(i => DAYS[i].getMonth() === mi && (!yr || DAYS[i].getFullYear() === yr));
      const y0 = v.length ? DAYS[v[0]].getFullYear() : null;
      if (v.length) p.days = v.filter(i => DAYS[i].getFullYear() === y0);
    } else if (yr) { const v = idx(i => DAYS[i].getFullYear() === yr); if (v.length) p.days = v; }
    else { const w = WDN.findIndex(n => new RegExp('\\b' + n + '\\b').test(t)); if (w >= 0) p.days = [DAYS.findIndex(d => d.getDay() === w)]; }
  }
  if (p.days) p.dayLabel = lbl(p.days);
  if (/soir|soiree|nuit/.test(t)) p.mom = 'soir'; else if (/matin|apres.midi|journee|gouter/.test(t)) p.mom = 'jour';
  for (const [c, re] of CATKW) if (re.test(t)) { p.cat = c; break; }
  if (/gratuit/.test(t)) p.max = 0; else if (/pas cher|petit budget|petit prix|economique/.test(t)) p.max = 25;
  const mm = t.match(/moins de (\d+)/); if (mm) p.max = +mm[1];
  return p;
}
export function runAsk(p) {
  const days = p.days || DAYS.map((d, i) => i).slice(0, 45);
  const keepAges = S.ages;
  if (p.ages.length) S.ages = p.ages; else if (p.who === 'famille' && !S.ages.length) S.ages = KID_AGES.slice(0, 4);
  const out = [];
  for (const e of EVENTS) {
    if (p.cat && !matchesType(e, p.cat)) continue;
    if (p.max != null && (e.price == null || e.price > p.max)) continue;
    if (p.who === 'famille' && !e.fam) continue;
    const i = firstDay(e, days, i => !p.mom || (p.mom === 'soir' ? parseInt(timeOn(e, DAYS[i])) >= 18 : parseInt(timeOn(e, DAYS[i])) < 18));
    if (i == null) continue;
    const r = score(e, p.who, DAYS[i]) || score(e, null, DAYS[i]) || { pct: 40, why: [] };
    out.push({ e, ...r, date: iso(DAYS[i]), hr: timeOn(e, DAYS[i]), venue: e.venue });
  }
  S.ages = keepAges;
  out.sort((a, b) => b.pct - a.pct);
  return diversify(out, 2, 40).sort((a, b) => a.date.localeCompare(b.date) || a.hr.localeCompare(b.hr));
}
export function askSummary(p) {
  const bits = [];
  if (p.cat) bits.push(catT(p.cat).toLowerCase());
  if (p.who) bits.push({ solo: 'en solo', couple: 'en amoureux', amis: 'entre amis', famille: 'en famille' }[p.who]);
  if (p.ages.length) bits.push(p.ages[0]);
  if (p.dayLabel) bits.push(p.dayLabel.toLowerCase());
  if (p.mom) bits.push(p.mom === 'soir' ? 'en soirée' : 'en journée');
  if (p.max === 0) bits.push('gratuit'); else if (p.max != null) bits.push('moins de ' + p.max + ' €');
  return bits;
}

/* « À voir bientôt » : les prochaines dates des artistes et salles suivis, sur six mois. */
export function soon(skip = new Set(), n = 6) {
  const out = [];
  for (const e of EVENTS) {
    if (skip.has(e.id)) continue;
    const fa = followedOf(e.artists) || followedInTitle(e), fv = !fa && S.venues.includes(e.venue);
    if (!fa && !fv) continue;
    const nd = nextDate(e); if (!nd) continue;
    const di = dayIdx(nd); if (di < 0 || di > 183) continue;
    out.push({ e, pct: 0, why: [fa ? 'vous suivez ' + fa : 'vous suivez ' + e.venue], date: nd, hr: e.times[nd] });
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  return diversify(out.map(x => ({ ...x, venue: x.e.venue })), 2, n);
}
/* Artiste suivi ? (bouton « Suivre » de la recherche) */
export const follows = name => S.artists.some(x => nA(x) === nA(name));
export function toggleArtist(name) { const i = S.artists.findIndex(x => nA(x) === nA(name)); i < 0 ? S.artists.push(name) : S.artists.splice(i, 1); save(); return i < 0; }
/* Le nom tapé correspond-il exactement à un artiste du catalogue ? */
export function artistOf(raw, list) {
  const q = nA(raw); if (q.length < 3) return '';
  for (const e of list) for (const a of e.artists) if (nA(a) === q) return a;
  return '';
}
export const nameKey = nA;

/* Ville : code postal reconnu (75… = Paris, quelques communes de l'ouest), et Île-de-France ou pas. */
const CP = { '92100': 'Boulogne-Billancourt', '92210': 'Saint-Cloud', '92310': 'Sèvres', '92150': 'Suresnes', '92500': 'Rueil-Malmaison', '92000': 'Nanterre', '78000': 'Versailles', '92130': 'Issy-les-Moulineaux', '92200': 'Neuilly-sur-Seine', '92800': 'Puteaux', '92400': 'Courbevoie', '92190': 'Meudon', '92380': 'Garches', '92420': 'Vaucresson', '78150': 'Le Chesnay' };
export function cityOf(c) { const t = String(c || '').trim(); if (/^75\d{3}$/.test(t) || /^paris\s*\d{1,2}(e|eme|ème)?$/i.test(t)) return 'Paris'; return CP[t] || t; }
const FAR = ['lyon', 'marseille', 'bordeaux', 'lille', 'toulouse', 'nantes', 'nice', 'strasbourg', 'montpellier', 'rennes', 'grenoble', 'aix-en-provence', 'aix en provence', 'toulon', 'reims', 'le havre', 'saint-etienne', 'dijon', 'angers', 'nimes', 'clermont-ferrand', 'brest', 'tours', 'limoges', 'amiens', 'annecy', 'perpignan', 'metz', 'besancon', 'orleans', 'rouen', 'caen', 'nancy', 'avignon', 'la rochelle', 'biarritz', 'bayonne', 'pau', 'poitiers'];
export function outside(c) { const t = norm(String(c || '')).trim(); if (/^\d{5}$/.test(t)) return !/^(75|77|78|91|92|93|94|95)/.test(t); return FAR.includes(t); }

/* ---------- Liens ---------- */
export const restoUrl = e => 'https://www.google.com/maps/search/' + encodeURIComponent('restaurants près de ' + [e.venue, e.address, e.city].filter(Boolean).join(', '));
export const catalogDate = () => CATALOG.generatedAt ? new Date(CATALOG.generatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'date inconnue';
