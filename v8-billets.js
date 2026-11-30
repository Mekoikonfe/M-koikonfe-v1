/* V8 — Billetteries partenaires : prix et bouton d'achat rémunéré quand le flux catalogue a trouvé l'événement.
   Les offres sont rattachées chaque nuit par ingestion/sync.py (champ offers de l'événement).
   Règle : le bouton principal va vers le prix le plus bas ; à prix égal ou inconnu, ordre ci-dessous (Fnac : 30 jours de suivi).
   Les autres billetteries restent proposées en bouton secondaire, pour que chacun puisse comparer. */
'use strict';
const OFFER_ORDER=['fnac','billetreduc','cdiscount','ticketac'];
const offersOf=e=>{
  const o=e&&e.live&&e.live.offers;if(!o)return [];
  return OFFER_ORDER.filter(k=>o[k]&&/^https:\/\//.test(o[k].url)).map((k,i)=>({key:k,rank:i,...o[k]}))
    .sort((a,b)=>{const pa=typeof a.price==='number'?a.price:Infinity,pb=typeof b.price==='number'?b.price:Infinity;return pa-pb||a.rank-b.rank});
};
const bestOffer=e=>offersOf(e)[0]||null;
for(const e of EVENTS){const o=bestOffer(e);if(o&&typeof o.price==='number'&&e.price==null)e.price=o.price}
const euros=p=>typeof p==='number'?' · dès '+p.toLocaleString('fr-FR',{minimumFractionDigits:p%1?2:0,maximumFractionDigits:2})+' €':'';
const v8detail=pageDetail;
pageDetail=function(){
  const e=EVENTS.find(x=>x.id===detailId);let h=v8detail();const all=offersOf(e);if(!all.length)return h;
  const [o,...rest]=all;
  const btn=`<a class="btn primary srclink" href="${esc(o.url)}" target="_blank" rel="sponsored noopener">Réserver sur ${esc(o.label)}${euros(o.price)} ↗</a>`
    +rest.map(x=>`<a class="btn outline srclink" href="${esc(x.url)}" target="_blank" rel="sponsored noopener">Aussi sur ${esc(x.label)}${euros(x.price)} ↗</a>`).join('');
  const note='<p class="hint v8aff">Lien partenaire : Venivi peut percevoir une commission, sans surcoût pour vous. Prix indicatif, à confirmer sur le site.</p>';
  if(h.includes('>Billets et infos ↗</a>'))h=h.replace(/<a class="btn primary srclink" href="[^"]*" target="_blank" rel="noopener">Billets et infos ↗<\/a>/,btn); // quand une billetterie partenaire existe, plus de détour par l'agenda source (attribution en pied de page)
  else h=h.replace('<p class="note" id="soon"',btn+'<p class="note" id="soon"');
  return h.replace('<p class="note" id="soon"',note+'<p class="note" id="soon"');
};
render();
