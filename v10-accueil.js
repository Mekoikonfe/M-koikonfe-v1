/* V10 — Accueil personnalisé et deux portes de recherche.
   « Je sais ce que je veux » (artiste, spectacle, salle) · « Je n'ai pas d'idée » (avec qui, quand, envie).
   « Pour vous » (goûts, artistes suivis, swipes) et « À voir bientôt » (artistes suivis, nouveautés).
   Plus aucun pourcentage affiché ; bas de fiche allégé ; recherche par lieu et par personne ;
   message « bientôt dans votre ville » ; bandeau « Coup de cœur » piloté par coup-de-coeur.js. */
'use strict';
const V10KEY='venivi-v10';
let v10door='idea';
try{const x=JSON.parse(localStorage.getItem(V10KEY)||'{}');if(x.door==='know'||x.door==='idea')v10door=x.door}catch(e){}
const v10save=()=>{try{localStorage.setItem(V10KEY,JSON.stringify({door:v10door}))}catch(e){}};

// Les artistes connus du catalogue (Ticketmaster) deviennent cherchables et « suivables ».
for(const e of EVENTS){if(e.live&&Array.isArray(e.live.artists)&&e.live.artists.length&&!e.artists)e.artists=e.live.artists.slice()}

const v10today=iso(today);
const v10next=e=>{const i=nextIdx(e);if(i>=0)return {di:i,date:DAYS[i]};const f=(e.dates||[]).filter(x=>x>=v10today).sort()[0];return f?{di:null,date:new Date(f+'T12:00:00')}:null};
const v10when=n=>n.di!=null?short(n.di):fmt(n.date,{weekday:'short',day:'numeric',month:'short'});
const v10mentions=e=>{const t=norm(e.t+' '+(e.artists||[]).join(' '));return (S.artists||[]).find(a=>{const w=norm(a).trim();return w.length>2&&t.includes(w)})};

// « Pour vous » : les meilleures idées des trois prochaines semaines, avec leur raison.
function v10forYou(){
  const occs=S.who.length?S.who:[null];const out=[];
  for(const e of EVENTS){
    const i=nextIdx(e);if(i<0||i>20)continue;
    let best=null;for(const o of occs){const r=score(e,o,DAYS[i]);if(r&&(!best||r.pct>best.pct))best=r}
    if(!best)continue;
    const fan=v10mentions(e);let rank=best.pct+(fan?30:0)+(favs.includes(e.id)?15:0);
    const why=fan?'vous suivez '+fan:(best.why[0]||'selon vos goûts');
    out.push({e,i,rank,why});
  }
  // Varier : au plus deux idées pour une même raison (sinon un artiste suivi remplit toute la rangée).
  const per={},pick=[];for(const x of out.sort((a,b)=>b.rank-a.rank||a.i-b.i)){per[x.why]=(per[x.why]||0)+1;if(per[x.why]<=2)pick.push(x);if(pick.length>=8)break}
  return pick;
}
// « À voir bientôt » : vos artistes (même dans plusieurs mois), puis les nouveautés.
function v10soon(skip=new Set()){
  const fans=EVENTS.filter(e=>!skip.has(e.id)).map(e=>{const a=v10mentions(e),n=a&&v10next(e);return n?{e,n,tag:'Vous suivez '+a}:null}).filter(Boolean).sort((a,b)=>a.n.date-b.n.date);
  const seen=new Set(fans.map(x=>x.e.id));
  const fresh=EVENTS.filter(e=>NEW.has(e.id)&&!seen.has(e.id)&&!skip.has(e.id)).map(e=>{const n=v10next(e);return n?{e,n,tag:'Nouveau'}:null}).filter(Boolean).sort((a,b)=>a.n.date-b.n.date);
  return [...fans.slice(0,3),...fresh].slice(0,4);
}
const v10price=e=>e.price==null?'':e.price===0?' · gratuit':' · dès '+e.price.toLocaleString('fr-FR',{maximumFractionDigits:2})+' €';

// Ville hors Île-de-France : on le dit, plutôt que de laisser croire que l'appli est vide.
const V10FAR=['lyon','marseille','bordeaux','lille','toulouse','nantes','nice','strasbourg','montpellier','rennes','grenoble','aix-en-provence','aix en provence','toulon','reims','le havre','saint-etienne','dijon','angers','nimes','clermont-ferrand','brest','tours','limoges','amiens','annecy','perpignan','metz','besancon','orleans','rouen','caen','nancy','avignon','la rochelle','biarritz','bayonne','pau','poitiers'];
function v10outside(c){const t=norm(String(c||'')).trim();if(/^\d{5}$/.test(t))return !/^(75|77|78|91|92|93|94|95)/.test(t);return V10FAR.includes(t)}

function v10coup(){
  const c=window.VENIVI_COUP_DE_COEUR;if(!c||!c.actif||!c.titre)return '';
  if(c.jusquau&&String(c.jusquau)<v10today)return '';
  const ev=EVENTS.find(e=>norm(e.t).includes(norm(c.titre).trim())&&v10next(e));
  const go=ev?`<button class="btn primary" data-open="${ev.id}">Découvrir</button>`:(/^https:\/\//.test(c.lien||'')?`<a class="btn primary" href="${esc(c.lien)}" target="_blank" rel="noopener">Découvrir ↗</a>`:'');
  return `<section class="v10coup"><span class="v10kicker">Coup de cœur Venivi</span><strong>${esc(c.titre)}</strong>${c.salle?`<span class="v10sub">${esc(c.salle)}</span>`:''}${c.texte?`<p>${esc(c.texte)}</p>`:''}${go}</section>`;
}

function v10hero(){
  const hr=new Date().getHours(),know=v10door==='know';
  const tabs=`<div class="v10tabs" role="tablist" aria-label="Comment voulez-vous chercher ?">
    <button role="tab" data-v10door="know" aria-selected="${know}">Je sais ce que je veux</button>
    <button role="tab" data-v10door="idea" aria-selected="${!know}">Je n'ai pas d'idée</button></div>`;
  const form=(ph,btn)=>`<form class="v6search" id="askform" role="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <label for="ask" class="v6sr">${know?'Artiste, spectacle ou salle':'Votre envie'}</label><input type="search" id="ask" placeholder="${esc(ph)}" autocomplete="off"><button class="btn primary" type="submit">${btn}</button></form>`;
  const fans=(S.artists||[]).slice(0,6);
  const body=know
    ?`<h1 class="v9q">Qui ou quoi cherchez-vous ?</h1>${form('Ex. Angèle, Vivaldi, La Cigale','Chercher')}
      ${fans.length?`<div class="chips v9sugg">${fans.map(a=>`<button type="button" class="chipbtn" data-ask="${esc(a)}">${esc(a)}</button>`).join('')}</div>`:'<p class="v10hint">Un artiste, un humoriste, un titre ou une salle : on vous donne la prochaine date, même lointaine.</p>'}`
    :`<h1 class="v9q">Que voulez-vous faire ?</h1>
      <div class="chips v9sugg">${V9SUGG.map(x=>`<button type="button" class="chipbtn" data-ask="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      ${form('Ou dites-le avec vos mots…','Go')}`;
  return `<section class="v9ask v10ask"><p class="v9hello">${hr<18?'Bonjour':'Bonsoir'} ${esc(S.name)}</p>${tabs}${body}</section>`;
}

const v10home=pageHome;
pageHome=function(){
  const fy=v10forYou(),shown=new Set(fy.map(x=>x.e.id)),soon=v10soon(shown),far=v10outside(S.city);
  const forYou=fy.length?`<section class="section v10sec"><div class="sec-title"><span>Pour vous, ${esc(S.name)}</span></div>
    <div class="v10row">${fy.map(({e,i,why})=>`<button class="v10card" data-open="${e.id}"><span class="v10badge">Pour vous · ${esc(why)}</span><span class="v10meta">${esc(catT(e.cat))} · ${esc(short(i))}</span><strong>${esc(e.t)}</strong><span class="v10sub">${esc(e.venue)}${esc(v10price(e))}</span></button>`).join('')}</div></section>`:'';
  const soonHtml=soon.length?`<section class="section v10sec"><div class="sec-title"><span>À voir bientôt</span></div><div class="v10list">${soon.map(({e,n,tag})=>`<button class="v10soon" data-open="${e.id}">
      <span class="v10date${tag==='Nouveau'?'':' hot'}"><small>${esc(fmt(n.date,{month:'short'}).replace('.',''))}</small><b>${n.date.getDate()}</b></span>
      <span class="v10txt"><span class="v10meta">${esc(tag)}</span><strong>${esc(e.t)}</strong><span class="v10sub">${esc(e.venue)}${esc(v10price(e))}</span></span></button>`).join('')}</div></section>`:'';
  const farHtml=far?`<p class="v10far">Venivi arrive bientôt près de chez vous (${esc(S.city)}). En attendant, voici nos idées en Île-de-France.</p>`:'';
  return v10home().replace(/<section class="v9ask">[\s\S]*?<\/section>/,()=>farHtml+v10hero()+v10coup()+forYou+soonHtml);
};

// Plus de pourcentage : ni sur les cartes, ni dans Découvrir, ni sur la fiche.
const v10card=card;card=function(e,d){return v10card(e,d).replace(/<span class="pct">[^<]*<\/span><small>[^<]*<\/small>/,'')};
const v10scard=scard;scard=function(e,i){return v10scard(e,i).replace(/<span class="spct">[^<]*<\/span>/,'<span></span>')};
const v10detail=pageDetail;
pageDetail=function(){
  const e=EVENTS.find(x=>x.id===detailId);let h=v10detail();if(!e)return h;
  const n=v10next(e);
  h=h.replace(/<div class="fact"><small>Match<\/small><b>[^<]*<\/b><\/div>/,`<div class="fact"><small>Prochaine date</small><b>${n?esc(v10when(n)):'À vérifier'}</b></div>`);
  if(e.famHint)h=h.replace(/(<small>Âge<\/small><b>[^<]*<\/b>)/,'$1<span class="v10mini">indicatif, à confirmer</span>');
  // Bas de fiche : plus de liste d'attente tant qu'elle n'est pas branchée.
  h=h.replace(/<button class="btn outline" data-wait="[^"]*" aria-pressed="[^"]*">[^<]*<\/button>/,'').replace(/<p class="hint" style="margin:0">Liste d'attente[^<]*<\/p>/,'');
  return h;
};
// Provenance : une ligne discrète au lieu du cadre technique (la licence reste citée).
provenance=function(e){
  if(!e||!e.live)return '';
  const x=e.live,src=x.source||{},lic=src.licence||{};
  const names={paris:'Que faire à Paris (Ville de Paris)',openagenda:'OpenAgenda',ticketmaster:'Ticketmaster'};
  const upd=src.updatedAt||x.lastCheckedAt;const d=upd&&!isNaN(Date.parse(upd))?new Date(upd).toLocaleDateString('fr-FR',{day:'numeric',month:'long'}):'';
  return `<p class="v10prov">Source : ${esc(names[src.name]||src.name||'agenda public')}${d?', mis à jour le '+esc(d):''}${lic.url?` · <a href="${esc(lic.url)}" target="_blank" rel="noopener">${esc(lic.name||'licence')}</a>`:''}. Horaires et tarifs à confirmer auprès de la salle.</p>`;
};

// Recherche : un mot qui désigne à la fois des titres et un lieu montre les deux (« Madeleine », « La Cigale »).
const v10parse=parseAsk;
parseAsk=function(raw){
  const p=v10parse(raw);
  if(!p.ids||p.strict)return p;
  const terms=norm(raw).split(/[^a-z0-9]+/).filter(w=>w.length>4&&!V7STOP.has(w));
  if(!terms.length)return p;
  const extra=EVENTS.filter(e=>{const v=norm(e.venue+' '+e.city).split(/[^a-z0-9]+/);return terms.some(w=>v.includes(w))}).map(e=>e.id);
  if(extra.length&&extra.length<EVENTS.length/3)p.ids=[...new Set([...p.ids,...extra])];
  return p;
};
// Recherche d'une personne : bouton « Suivre » au-dessus des résultats.
const v10search=pageSearch;
pageSearch=function(){
  let h=v10search();const p=parseAsk(askQ);
  if(p.strict&&p.name&&!h.includes('data-v7follow')){
    const f=follows(p.name);
    h=h.replace('</form>',`</form><button class="btn outline v10follow" data-v7follow="${esc(p.name)}" ${f?'disabled':''}>${f?'✓ Vous suivez '+esc(p.name):'Suivre '+esc(p.name)+' : ses dates en tête de votre accueil'}</button>`);
  }
  return h;
};

// En-tête des résultats quand on a cherché un titre ou un lieu : on reprend les mots de la personne.
const v10head=v9headline;
v9headline=function(p,n){return p.ids&&!p.who&&!p.dayLabel&&!p.cat?`« ${askQ.trim()} » : ${n} résultat${n>1?'s':''}`:v10head(p,n)};

const v10bind=bind;
bind=function(){
  v10bind();
  view.querySelectorAll('[data-v10door]').forEach(el=>el.onclick=()=>{v10door=el.dataset.v10door;v10save();render();const i=document.querySelector('#ask');if(i&&v10door==='know')i.focus()});
};

document.head.insertAdjacentHTML('beforeend',`<style>
.v10ask .v10tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:rgba(255,255,255,.1);padding:4px;border-radius:999px}
.v10ask .v10tabs button{font:inherit;font-weight:600;font-size:.8rem;white-space:nowrap;min-height:44px;border:0;border-radius:999px;background:transparent;color:#fff;cursor:pointer;padding:0 6px}
.v10ask .v10tabs button[aria-selected=true]{background:#fff;color:var(--ink)}
.v10ask .v10hint{margin:0;color:rgba(255,255,255,.75);font-size:.88rem;line-height:1.4}
.v10sec .v10row{display:flex;align-items:flex-start;gap:12px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:2px 16px 6px}
.v10sec .v10row::-webkit-scrollbar{display:none}
.v10sec .v10card{flex:0 0 232px;text-align:left;font:inherit;color:var(--ink);background:var(--surface);border:0;border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:7px;cursor:pointer;box-shadow:0 8px 20px -16px rgba(22,19,44,.5)}
.v10sec .v10badge{align-self:flex-start;background:#FFE7DE;color:#A8360F;border-radius:999px;padding:4px 10px;font-size:.75rem;font-weight:600;line-height:1.3}
.v10sec .v10meta{font-family:var(--mono,'DM Mono',monospace);font-size:.7rem;letter-spacing:.06em;text-transform:uppercase;color:var(--teal)}
.v10sec .v10card strong,.v10sec .v10soon strong{font-family:var(--display);font-size:1.05rem;line-height:1.15}
.v10sec .v10sub{font-size:.82rem;color:var(--muted)}
.v10sec .v10list{display:flex;flex-direction:column;gap:10px}
.v10sec .v10soon{display:grid;grid-template-columns:60px minmax(0,1fr);gap:12px;align-items:center;text-align:left;font:inherit;color:var(--ink);background:var(--surface);border:0;border-radius:16px;padding:10px;cursor:pointer}
.v10sec .v10date{background:var(--ink);color:#fff;border-radius:12px;height:60px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.v10sec .v10date.hot{background:var(--accent)}
.v10sec .v10date small{font-size:.68rem;text-transform:uppercase;letter-spacing:.05em}.v10sec .v10date b{font-family:var(--display);font-size:1.35rem;line-height:1}
.v10sec .v10txt{display:flex;flex-direction:column;gap:3px;min-width:0}
.v10coup{background:var(--ticket);color:var(--ink);border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:6px}
.v10coup .v10kicker{font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.v10coup strong{font-family:var(--display);font-size:1.3rem;line-height:1.1}.v10coup .v10sub{font-size:.85rem}
.v10coup p{margin:2px 0 6px;font-size:.92rem;line-height:1.4}.v10coup .btn{align-self:flex-start}
.v10far{margin:0;background:var(--surface);border-radius:14px;padding:12px 14px;font-size:.9rem;color:var(--ink)}
#view .v10prov{margin:4px 0 0;font-size:.78rem;color:var(--muted);line-height:1.45}#view .v10prov a{color:var(--muted)}
.detail .v10mini{display:block;font-size:.7rem;font-weight:500;color:var(--muted);margin-top:2px}
.v10follow{align-self:flex-start}
</style>`);
render();
