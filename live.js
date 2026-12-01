/* Venivi — compléments en direct aux données de la nuit.
   Le catalogue est préparé chaque nuit par la synchronisation (Ville de Paris, OpenAgenda, Ticketmaster, Fnac Spectacles) :
   aucune clé d'API dans le site. À l'ouverture, on demande seulement aux bases publiques (sans clé) ce qui a changé depuis,
   puis de nouveau quand on revient sur l'onglet après une demi-heure. Une recherche interroge aussi ces bases.
   Rien n'est rechargé à l'écran : l'interface reçoit « venivi:data » et se met à jour en douceur. */
import * as E from './engine.js';

const AGAIN = 30 * 60 * 1000; // nouvelle vérification au retour sur l'onglet, au plus toutes les 30 minutes
const PARIS = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/que-faire-a-paris-';
const OA = 'https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda';
const LIC_PARIS = { name: 'ODbL 1.0', url: 'https://opendatacommons.org/licenses/odbl/1-0/', publisher: 'Ville de Paris — Que Faire à Paris' };
const LIC_OA = { name: 'Licence Ouverte 1.0', url: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence', publisher: 'OpenAgenda' };

/* ---------- Outils ---------- */
const text = html => { const d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, ' '); return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
const lastDay = () => E.iso(E.DAYS[E.DAYS.length - 1]);
const inWindow = d => d >= E.iso(E.today) && d <= lastDay();
const PARIS_TZ = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function parisParts(isoUtc) { // instant exact → date et heure de Paris
  const p = Object.fromEntries(PARIS_TZ.formatToParts(new Date(isoUtc)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
const sess = (date, time) => ({ start: `${date}T${time || '00:00'}:00`, localDate: date, localTime: time || '' });
const priceOf = t => { t = String(t || ''); if (/gratuit|entr[ée]e libre|free/i.test(t)) return { free: true, priceText: 'Gratuit' }; const m = t.match(/(\d+(?:[.,]\d+)?)\s?€|€\s?(\d+(?:[.,]\d+)?)/); return m ? { priceText: text(t).slice(0, 120), price: +(m[1] || m[2]).replace(',', '.') } : { priceText: text(t).slice(0, 120) }; };
async function getJSON(url, tries = 2) {
  for (let k = 0; ; k++) {
    try { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    catch (err) { if (k >= tries) throw err; await new Promise(res => setTimeout(res, 1500 * (k + 1))); }
  }
}
const qs = o => new URLSearchParams(o).toString();
const utc = t => new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');
/* Doublons entre sources : même titre, même premier jour → on garde la fiche déjà connue. */
function dedupe(list) {
  const seen = new Map();
  for (const e of E.EVENTS) if (e.dates[0]) seen.set(E.dupKey(e.t, e.dates[0]), e.key);
  return list.filter(r => {
    const d = r.sessions[0]?.localDate; if (!d || !r.category) return true;
    const k = E.dupKey(r.title, d), owner = seen.get(k);
    if (owner && owner.split(':')[0] !== r.key.split(':')[0]) return false;
    seen.set(k, r.key); return true;
  });
}

/* ---------- 1. Ville de Paris ---------- */
const P_FIELDS = 'id,url,title,lead_text,occurrences,date_start,date_end,address_name,address_street,address_city,lat_lon,price_type,price_detail,access_link,qfap_tags,updated_at';
// Même règle que la synchronisation de la nuit (ingestion/sync.py, category) : une fiche mise à jour garde son genre.
const P_WORDS = [['cinema', 'cinema'], ['theatre', 'theatre'], ['concert', 'concert'], ['musique', 'concert'], ['expo', 'expo'], ['musee', 'expo'], ['danse', 'danse'], ['cirque', 'cirque'], ['festival', 'festival'], ['humour', 'humour'], ['spectacle musical', 'musical']];
function pCat(tags, title, lead) {
  const t = E.norm(tags);
  let c = (P_WORDS.find(([w]) => t.includes(w)) || [])[1] || null;
  if (String(tags || '').includes('Ecrans') && /cine|projection|film|documentaire|courts? metrage/.test(E.norm(title + ' ' + lead))) c = 'cinema';
  return c;
}
function fromParis(r) {
  // heure murale telle qu'écrite par la Ville (son décalage horaire est faux en hiver)
  const sessions = String(r.occurrences || '').split(';').filter(Boolean).map(o => { const s = o.split('_')[0]; return sess(s.slice(0, 10), s.slice(11, 16) === '00:00' ? '' : s.slice(11, 16)); })
    .filter(s => inWindow(s.localDate)).slice(0, 400);
  return {
    key: 'paris:' + r.id, title: text(r.title), artists: [], category: pCat(r.qfap_tags, r.title, r.lead_text),
    description: text(r.lead_text).slice(0, 600), venue: r.address_name || '', city: r.address_city || '', address: r.address_street || '', geo: r.lat_lon || null,
    sessions, ...(r.price_type === 'gratuit' ? { free: true, priceText: 'Gratuit' } : { priceText: text(r.price_detail).slice(0, 160) }),
    source: { name: 'paris', id: String(r.id), url: r.url || r.access_link || '', updatedAt: r.updated_at, licence: LIC_PARIS },
  };
}
let pCursor = E.CATALOG.generatedAt || ''; // changements depuis la synchronisation de la nuit
async function parisDelta() {
  if (!pCursor) return [];
  const got = [];
  for (let page = 0; page < 10; page++) {
    const { results = [] } = await getJSON(`${PARIS}/records?${qs({ select: P_FIELDS, where: `updated_at > date'${utc(pCursor)}'`, order_by: 'updated_at', limit: 100, offset: page * 100 })}`);
    got.push(...results); if (results.length < 100) break;
  }
  for (const r of got) if (r.updated_at > pCursor) pCursor = r.updated_at;
  return E.upsert(dedupe(got.map(fromParis)));
}

/* ---------- 2. OpenAgenda Île-de-France ---------- */
const OA_WHERE = `location_region='Île-de-France' and lastdate_end >= now() and not attendancemode like 'En ligne' and not status like 'Annul'`;
const OA_FIELDS = 'uid,title_fr,description_fr,keywords_fr,originagenda_title,location_name,location_city,location_address,location_coordinates,firstdate_begin,lastdate_begin,conditions_fr,updatedat,canonicalurl';
// Ce qui n'est pas une sortie culturelle (randonnées, emploi, industrie, ateliers…)
const OA_SKIP = /randonn|france travail|emploi|industrie|c[ée]libataires|ap[ée]ro|recrut|formation|m[ée]tier|atelier|conf[ée]rence|webinaire|forum|orientation|r[ée]union|permanence/;
const OA_RULES = [['cinema', /\bcin[ée]|projection|\bfilm\b/], ['theatre', /th[ée][aâ]tre|pi[èe]ce de|com[ée]dien|marionnette/], ['humour', /humour|stand.?up|comedy|one.man/], ['danse', /\bdanse|ballet|chor[ée]graph/], ['cirque', /cirque|magie|jongl|acrobat/],
  ['concert', /concert|jazz|\bpop\b|\brap\b|rock|electro|techno|house|chanson|musique|r&b|hip.?hop|\bdj\b|\blive\b|r[ée]cital|orchestre|chorale|soul|funk|reggae|metal|clubbing|soir[ée]e/], ['expo', /\bexpo|exposition|photograph|vernissage/], ['festival', /festival/]];
function oaCat(r) {
  const head = [r.title_fr, (r.keywords_fr || []).join(' '), r.originagenda_title].join(' ').toLowerCase();
  if (OA_SKIP.test(head)) return null;
  const all = head + ' ' + String(r.description_fr || '').toLowerCase();
  return (OA_RULES.find(([, re]) => re.test(all)) || [])[0] || (r.originagenda_title === 'Shotgun' ? 'concert' : null);
}
function fromOA(r, timings) {
  let sessions = [];
  if (timings) sessions = timings.map(t => { const p = parisParts(t.begin); return sess(p.date, p.time); });
  else if (r.firstdate_begin) {
    const a = parisParts(r.firstdate_begin), b = parisParts(r.lastdate_begin || r.firstdate_begin);
    if (a.date === b.date) sessions = [sess(a.date, a.time)];
    else { // longue période (expositions) : ouvert chaque jour, horaires à vérifier
      const d = new Date(Math.max(new Date(a.date + 'T12:00'), E.today)), end = b.date < lastDay() ? b.date : lastDay();
      for (let k = 0; k < 400 && E.iso(d) <= end; k++, d.setDate(d.getDate() + 1)) sessions.push(sess(E.iso(d), ''));
    }
  }
  sessions = sessions.filter(s => inWindow(s.localDate)).sort((x, y) => x.start.localeCompare(y.start)).slice(0, 400);
  return {
    key: 'oa:' + r.uid, title: text(r.title_fr), artists: [], category: oaCat(r),
    description: text(r.description_fr).slice(0, 600), venue: r.location_name || '', city: r.location_city || '', address: r.location_address || '', geo: r.location_coordinates || null,
    sessions, ...priceOf(r.conditions_fr),
    source: { name: 'openagenda', id: String(r.uid), url: r.canonicalurl || '', updatedAt: r.updatedat, licence: LIC_OA },
  };
}
// Les horaires détaillés ne sont demandés que pour les événements retenus à plusieurs dates.
async function oaTimings(uids) {
  const map = new Map();
  for (let i = 0; i < uids.length; i += 100) {
    const batch = uids.slice(i, i + 100);
    const { results = [] } = await getJSON(`${OA}/records?${qs({ select: 'uid,timings', where: `uid in (${batch.map(u => `'${u}'`).join(',')})`, limit: 100 })}`);
    for (const r of results) { try { map.set(String(r.uid), JSON.parse(r.timings || '[]')); } catch { } }
  }
  return map;
}
const needsTimings = r => { const c = oaCat(r); if (!c || !r.firstdate_begin || !r.lastdate_begin) return false; const span = (new Date(r.lastdate_begin) - new Date(r.firstdate_begin)) / 864e5; return span >= .5 && (c !== 'expo' || span <= 120); };
let oaCursor = E.CATALOG.generatedAt || '';
async function oaLoad(rows) {
  for (const r of rows) if (r.updatedat > oaCursor) oaCursor = r.updatedat;
  const kept = rows.filter(r => oaCat(r));
  const tm = await oaTimings(kept.filter(needsTimings).map(r => String(r.uid))).catch(() => new Map());
  return kept.map(r => fromOA(r, tm.get(String(r.uid))));
}
async function oaDelta() {
  if (!oaCursor) return [];
  const { results = [] } = await getJSON(`${OA}/records?${qs({ select: OA_FIELDS, where: `${OA_WHERE} and updatedat > date'${utc(oaCursor)}'`, order_by: 'updatedat', limit: 100 })}`);
  return E.upsert(dedupe(await oaLoad(results)));
}

/* ---------- Recherche en direct dans les bases ---------- */
// Quand la personne cherche un nom, on interroge aussi les sources en ligne : rien ne doit manquer.
export async function remoteSearch(q) {
  q = String(q || '').trim(); if (q.length < 3) return [];
  const tasks = [
    getJSON(`${PARIS}/records?${qs({ select: P_FIELDS, where: `search(${JSON.stringify(q)}) and date_end >= now()`, limit: 50 })}`).then(d => (d.results || []).map(fromParis)),
    getJSON(`${OA}/records?${qs({ select: OA_FIELDS, where: `search(${JSON.stringify(q)}) and ${OA_WHERE}`, limit: 50 })}`).then(d => oaLoad(d.results || [])),
  ];
  const got = (await Promise.allSettled(tasks)).flatMap(x => x.status === 'fulfilled' ? x.value : []);
  const ids = E.upsert(dedupe(got));
  if (ids.length) dispatchEvent(new CustomEvent('venivi:data', { detail: { ids, full: false, rolled: false, search: true } }));
  return ids;
}

/* ---------- Le catalogue de la synchronisation a-t-il été republié ? ---------- */
let catalogTag = '';
async function pullCatalog() {
  if (!/^https?:$/.test(location.protocol)) return false;
  const url = new URL('data/catalog.js', document.baseURI).href;
  const head = await fetch(url, { method: 'HEAD', cache: 'no-store' });
  if (!head.ok) return false;
  const tag = head.headers.get('etag') || head.headers.get('last-modified') || '';
  if (!catalogTag) { catalogTag = tag; return false; }
  if (!tag || tag === catalogTag) return false;
  const src = await (await fetch(url, { cache: 'no-store' })).text();
  const json = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
  catalogTag = tag;
  if (!Array.isArray(json.events) || !json.events.length || (json.generatedAt || '') <= (E.CATALOG.generatedAt || '')) return false;
  E.loadCatalog(json);
  return true;
}

/* ---------- Vérifications : à l'ouverture, puis au retour sur l'onglet ---------- */
export const status = { lastCheck: null, ok: true, sources: { paris: 'nuit', openagenda: 'nuit' } };
const emit = (ids, extra = {}) => { if (ids.length || extra.full || extra.rolled) dispatchEvent(new CustomEvent('venivi:data', { detail: { ids, full: false, rolled: false, ...extra } })); };
async function guarded(name, fn) {
  try { const ids = await fn(); status.sources[name] = 'à jour'; return ids; }
  catch { status.sources[name] = 'indisponible'; status.ok = false; return []; }
}
let running = false;
async function tick() {
  if (running || document.hidden || navigator.onLine === false) return;
  running = true; status.ok = true;
  try {
    const rolled = E.rollDays();
    const full = await pullCatalog().catch(() => false);
    if (full) { pCursor = oaCursor = E.CATALOG.generatedAt || pCursor; }
    const ids = [...await guarded('paris', parisDelta), ...await guarded('openagenda', oaDelta)];
    status.lastCheck = new Date();
    if (rolled || full || ids.length) emit(ids, { full, rolled });
    else dispatchEvent(new CustomEvent('venivi:checked'));
  } finally { running = false; }
}
export function startLive() {
  tick();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (!status.lastCheck || Date.now() - status.lastCheck > AGAIN)) tick(); });
  addEventListener('online', () => { if (!status.lastCheck || Date.now() - status.lastCheck > AGAIN) tick(); });
}
