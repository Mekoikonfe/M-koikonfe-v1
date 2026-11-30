/* V9 — « Que voulez-vous faire ? » : la question en grand sur l'accueil, une réponse rangée par jour et par type,
   et un lien partageable (venivi.fr/#q=…). Version simple : la compréhension de phrase existante, sans IA. */
'use strict';
const V9SUGG=['Avec mes enfants ce week-end','En amoureux ce soir','Entre amis ce week-end','Un concert cette semaine','Une expo ce week-end'];
const V9GROUPS=[
  ['Spectacles enfants',(e,p)=>e.cat==='jeune'||(p.who==='famille'&&e.famHint)],
  ['Théâtre, humour et cirque',e=>['theatre','humour','musical','cirque','danse'].includes(e.cat)],
  ['Concerts et classique',e=>['concert','opera'].includes(e.cat)],
  ['Expos et salons',e=>['expo','salon'].includes(e.cat)],
  ['Festivals et ciné-événements',e=>e.cat==='festival'],
  ['Autres idées',()=>true]
];
let v9msg='';

// Accueil : la question d'abord, les occasions ensuite.
const v9home=pageHome;
pageHome=function(){
  const hr=new Date().getHours();
  const hero=`<section class="v9ask"><p class="v9hello">${hr<18?'Bonjour':'Bonsoir'} ${esc(S.name)}</p><h1 class="v9q">Que voulez-vous faire ?</h1>
    <form class="v6search" id="askform" role="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <label for="ask" class="v6sr">Votre envie</label><input type="search" id="ask" placeholder="Ex. avec mes enfants ce week-end" autocomplete="off"><button class="btn primary" type="submit">Go</button></form>
    <div class="chips v9sugg">${V9SUGG.map(x=>`<button type="button" class="chipbtn" data-ask="${esc(x)}">${esc(x)}</button>`).join('')}</div></section>`;
  return v9home()
    .replace(/<form class="v6search" id="askform"[\s\S]*?<\/form>/,hero)
    .replace(/<div class="greet"><p>[^<]*<\/p><h1>On sort avec qui \?<\/h1><\/div>/,'<h2 class="v9h2">On sort avec qui ?</h2>');
};

// Réponse : une phrase qui reformule, puis les idées rangées par jour et par type.
function v9headline(p,n){
  const who=p.who==='famille'?'Pour vos enfants'+(p.ages.length?' ('+p.ages[0]+')':''):p.who==='couple'?'En amoureux':p.who==='amis'?'Entre amis':p.who==='solo'?'Pour vous':'Nos idées';
  const when=p.dayLabel?p.dayLabel.charAt(0).toLowerCase()+p.dayLabel.slice(1):'dans les semaines à venir';
  return `${who}, ${when} : ${n} idée${n>1?'s':''}`;
}
const v9search=pageSearch;
pageSearch=function(){
  const p=parseAsk(askQ);
  if(p.strict)return v9search();
  const res=runAsk(p);
  if(res.length<3)return v9search();
  const days=[...new Set(res.map(e=>e.di))].sort((a,b)=>a-b);
  const byDay=days.length<=7;
  const section=list=>V9GROUPS.map(([name,test])=>{const g=list.filter(e=>!e._g&&test(e,p));g.forEach(e=>e._g=1);return g.length?`<h3 class="v9grp">${name}</h3><div class="cards">${g.map(e=>card(e,byDay?'':short(e.di))).join('')}</div>`:''}).join('');
  res.forEach(e=>delete e._g);
  const body=byDay
    ?days.map(d=>`<section class="section"><div class="sec-title"><span style="text-transform:capitalize">${esc((d<2?dayName(d)+' · ':'')+fmt(DAYS[d],{weekday:'long',day:'numeric',month:'long'}))}</span></div>${section(res.filter(e=>e.di===d))}</section>`).join('')
    :`<section class="section">${section(res)}</section>`;
  const needAge=p.who==='famille'&&!p.ages.length&&!S.ages.length;
  const ageChips=needAge?`<div class="v9ages"><small>Préciser l'âge :</small><div class="chips">${[['3-6 ans','5 ans'],['7-11 ans','9 ans'],['12-17 ans','14 ans']].map(([l,a])=>`<button type="button" class="chipbtn" data-ask="${esc(askQ+' '+a)}">${l}</button>`).join('')}</div></div>`:'';
  return `<div class="stack step"><div class="greet"><p>Votre question</p><h1>${esc(v9headline(p,res.length))}</h1></div>
    ${askBox(askQ)}${ageChips}
    <button class="btn outline v9share" data-v9share="1">${esc(v9msg||'Partager cette recherche')}</button>
    ${body}</div>`;
};


// Choix de la ville sur téléphone : boutons à toucher (la liste déroulante du navigateur s'affiche mal sur mobile),
// et code postal reconnu (75… = Paris, quelques villes de l'ouest).
const V9CITIES=['Paris','Boulogne-Billancourt','Saint-Cloud','Versailles','Rueil-Malmaison','Nanterre','Issy-les-Moulineaux','Neuilly-sur-Seine'];
const V9CP={'92100':'Boulogne-Billancourt','92210':'Saint-Cloud','92310':'Sèvres','92150':'Suresnes','92500':'Rueil-Malmaison','92000':'Nanterre','78000':'Versailles','92130':'Issy-les-Moulineaux','92200':'Neuilly-sur-Seine','92800':'Puteaux','92400':'Courbevoie','92190':'Meudon','92380':'Garches','92420':'Vaucresson','78150':'Le Chesnay'};
const v9city=c=>{const t=String(c||'').trim();if(/^75\d{3}$/.test(t)||/^paris\s*\d{1,2}(e|eme|ème)?$/i.test(t))return 'Paris';return V9CP[t]||t};
const v9onb=onboardingView;
onboardingView=function(){
  const h=v9onb();
  if(onboard!==0)return h;
  return h.replace('</datalist></div>',`</datalist><div class="chips v9cities">${V9CITIES.map(c=>`<button type="button" class="chipbtn" data-v9city="${esc(c)}" aria-pressed="${S.city===c}">${esc(c)}</button>`).join('')}</div></div>`);
};

// Lien partageable : venivi.fr/#q=avec%20mes%20enfants…
try{if(location.hash.indexOf('#q=')===0){askQ=decodeURIComponent(location.hash.slice(3)).slice(0,160);if(askQ&&onboard>=STEPS){page='recherche';detailId=null}}}catch(e){}
const v9bind=bind;
bind=function(){
  v9bind();
  view.querySelectorAll('[data-v9city]').forEach(el=>el.onclick=()=>{const ct=document.querySelector('#city');if(!ct)return;ct.value=el.dataset.v9city;ct.dispatchEvent(new Event('input'));view.querySelectorAll('[data-v9city]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)))});
  view.querySelectorAll('[data-v9share]').forEach(el=>el.onclick=async()=>{
    const url='https://venivi.fr/#q='+encodeURIComponent(askQ);
    try{if(navigator.share){await navigator.share({title:'Venivi',text:askQ,url});return}await navigator.clipboard.writeText(url);v9msg='Lien copié ✓'}catch(e){v9msg='Lien : '+url}
    render();setTimeout(()=>{v9msg='';},2500);
  });
};
const v9render=render;
render=function(){const c=v9city(S.city);if(c!==S.city){S.city=c;try{save()}catch(e){}}v9render();try{const want=page==='recherche'&&askQ?'#q='+encodeURIComponent(askQ):'';if(want&&location.hash!==want)history.replaceState(null,'',want)}catch(e){}};

document.head.insertAdjacentHTML('beforeend',`<style>
.v9ask{background:var(--ink);color:#fff;border-radius:22px;padding:22px 18px 18px;display:flex;flex-direction:column;gap:12px}
.v9hello{margin:0;color:rgba(255,255,255,.7);font-size:.95rem}
.v9q{margin:0;font-family:var(--display);font-weight:800;font-size:clamp(1.7rem,7vw,2.3rem);letter-spacing:-.02em;line-height:1.05;color:#fff}
.v9ask .v6search{margin:0}
.v9ask .chips.v9sugg{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -18px;padding:0 18px}.v9sugg::-webkit-scrollbar{display:none}.v9ask .v9sugg .chipbtn{flex:none;white-space:nowrap;background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.25)}
.v9h2{margin:6px 0 0;font-family:var(--display);font-size:1.25rem;letter-spacing:-.01em}
.v9grp{margin:14px 0 8px;font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.v9ages{display:flex;flex-direction:column;gap:6px}.v9ages small{color:var(--muted)}
.v9share{align-self:flex-start}
.chips.v9cities{margin-top:10px}.v9cities .chipbtn{font-size:.85rem;padding:6px 12px;-webkit-tap-highlight-color:transparent}
</style>`);
render();
