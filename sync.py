"""Connecteurs autorisés, normalisation et publication atomique. Python 3.9+."""
import argparse, csv, urllib.error, datetime as dt, gzip, hashlib, io, json, os, pathlib, re, time, unicodedata, urllib.request, urllib.parse
from zoneinfo import ZoneInfo
_HERE = pathlib.Path(__file__).resolve().parent
ROOT = _HERE if (_HERE/'index.html').exists() else _HERE.parent  # ingestion/sync.py (rangé) ou sync.py à la racine
PARIS = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/que-faire-a-paris-/records'
UTC = dt.timezone.utc
PARIS_TZ = ZoneInfo('Europe/Paris')
DAYS_AHEAD = 550  # ~18 mois, comme l'écran de recherche
REJECTS = {}  # motifs d'exclusion par source, publiés dans l'état de synchronisation
def reject(source, why):
    REJECTS.setdefault(source, {}); REJECTS[source][why] = REJECTS[source].get(why, 0) + 1
    return None

def get(url, headers=None):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'Mekoikonfe-MVP/1.0', **(headers or {})}), timeout=30) as r:
                return json.load(r)
        except Exception:
            if attempt == 2: raise
            time.sleep(2 ** attempt)

def paris_records():
    metadata=get(PARIS.rsplit('/records',1)[0])
    if 'odbl' not in metadata.get('metas',{}).get('default',{}).get('license','').lower():
        raise ValueError('Licence Paris modifiée : revue nécessaire')
    rows=[]
    for offset in range(0,10000,100):
        page=get(PARIS+'?'+urllib.parse.urlencode({'where':'date_end >= now()', 'order_by':'id', 'limit':100,'offset':offset}))
        rows.extend(page['results'])
        if len(rows)>=page['total_count']: return rows
        time.sleep(.15)
    raise ValueError('Pagination incomplète : publication refusée')

def openagenda_uids():
    raw=os.environ.get('OPENAGENDA_UIDS') or os.environ.get('OPENAGENDA_UID') or ''
    return [int(x) for x in re.split(r'[\s,;]+',raw) if x.strip().isdigit()]

def openagenda_records():
    # Clé côté serveur uniquement ; les agendas sont choisis explicitement (OPENAGENDA_UIDS=uid1,uid2…).
    key=os.environ.get('OPENAGENDA_KEY'); uids=openagenda_uids()
    if not uids or not key: return []
    rows=[]
    for agenda in uids:
        after=None
        for _ in range(100):
            query={'size':100,'relative[]':['current','upcoming']}
            if after: query['after']=json.dumps(after)
            page=get('https://api.openagenda.com/v2/agendas/'+str(agenda)+'/events?'+urllib.parse.urlencode(query,doseq=True), {'key':key})
            rows.extend(page.get('events',[]))
            after=page.get('after')
            if not after: break
            time.sleep(.2)
        else:
            raise ValueError('OpenAgenda : pagination incomplète')
    return rows

# ---------- OpenAgenda Île-de-France, jeu de données public (sans clé) ----------
OA_PUBLIC='https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda'
OA_LICENCE={'name':'Licence Ouverte 1.0','url':'https://www.etalab.gouv.fr/licence-ouverte-open-licence','publisher':'OpenAgenda'}
OA_WHERE="location_region='Île-de-France' and lastdate_end >= now() and not attendancemode like 'En ligne' and not status like 'Annul'"
OA_FIELDS='uid,title_fr,description_fr,keywords_fr,originagenda_title,location_name,location_city,location_address,location_coordinates,firstdate_begin,firstdate_end,lastdate_begin,lastdate_end,conditions_fr,updatedat,canonicalurl'
# Ce qui n'est pas une sortie culturelle (randonnées, emploi, ateliers…), puis le genre reconnu au texte.
OA_SKIP=re.compile(r'randonn|france travail|emploi|industrie|c[ée]libataires|ap[ée]ro|recrut|formation|m[ée]tier|atelier|conf[ée]rence|webinaire|forum|orientation|r[ée]union|permanence')
OA_RULES=[('cinema',r'\bcin[ée]|projection|\bfilm\b'),('theatre',r'th[ée][aâ]tre|pi[èe]ce de|com[ée]dien|marionnette'),('humour',r'humour|stand.?up|comedy|one.man'),
          ('danse',r'\bdanse|ballet|chor[ée]graph'),('cirque',r'cirque|magie|jongl|acrobat'),
          ('concert',r'concert|jazz|\bpop\b|\brap\b|rock|electro|techno|house|chanson|musique|r&b|hip.?hop|\bdj\b|\blive\b|r[ée]cital|orchestre|chorale|soul|funk|reggae|metal|clubbing|soir[ée]e'),
          ('expo',r'\bexpo|exposition|photograph|vernissage'),('festival',r'festival')]

def oa_category(r):
    kw=r.get('keywords_fr') or []
    head=' '.join([str(r.get('title_fr') or ''),' '.join(kw) if isinstance(kw,list) else str(kw),str(r.get('originagenda_title') or '')]).lower()
    if OA_SKIP.search(head): return None
    text=head+' '+str(r.get('description_fr') or '').lower()
    for cat,rx in OA_RULES:
        if re.search(rx,text): return cat
    return 'concert' if r.get('originagenda_title')=='Shotgun' else None

def oa_pairs(r,now=None):
    today=(now or dt.datetime.now(UTC)).astimezone(PARIS_TZ).date()
    if r.get('_timings'): return [(t.get('begin'),t.get('end') or t.get('begin')) for t in r['_timings']]
    if not r.get('firstdate_begin'): return []
    a=stamp(r['firstdate_begin']).astimezone(PARIS_TZ); b=stamp(r.get('lastdate_begin') or r['firstdate_begin']).astimezone(PARIS_TZ)
    if a.date()==b.date(): return [(r['firstdate_begin'],r.get('firstdate_end') or r['firstdate_begin'])]
    # Longue période (expositions) : ouvert chaque jour, horaires à vérifier.
    out=[]; d=max(a.date(),today); last=min(b.date(),today+dt.timedelta(days=DAYS_AHEAD))
    while d<=last and len(out)<DAYS_AHEAD:
        t=dt.datetime(d.year,d.month,d.day,tzinfo=PARIS_TZ); out.append((t,t)); d+=dt.timedelta(days=1)
    return out

def ods_all(base,where,select,order):
    rows=[]
    for offset in range(0,9900,100):
        page=get(base+'/records?'+urllib.parse.urlencode({'where':where,'select':select,'order_by':order,'limit':100,'offset':offset}))
        rows.extend(page.get('results') or [])
        if len(rows)>=min(page.get('total_count') or 0,9900): return rows
        time.sleep(.15)
    return rows

def oa_public_records():
    rows=[r for r in ods_all(OA_PUBLIC,OA_WHERE,OA_FIELDS,'uid') if oa_category(r)]
    # Horaires détaillés seulement pour les événements à plusieurs dates (pas les longues expositions).
    def multi(r):
        try: span=(stamp(r['lastdate_begin'])-stamp(r['firstdate_begin'])).total_seconds()/86400
        except Exception: return False
        return span>=.5 and (oa_category(r)!='expo' or span<=120)
    need=[str(r['uid']) for r in rows if multi(r)]; timings={}
    for i in range(0,len(need),100):
        batch=need[i:i+100]
        page=get(OA_PUBLIC+'/records?'+urllib.parse.urlencode({'select':'uid,timings','where':'uid in (%s)'%','.join("'%s'"%u.replace("'","") for u in batch),'limit':100}))
        for x in page.get('results') or []:
            try: timings[str(x['uid'])]=json.loads(x.get('timings') or '[]')
            except (ValueError,TypeError): pass
        time.sleep(.15)
    for r in rows:
        if str(r['uid']) in timings: r['_timings']=timings[str(r['uid'])]
    return rows

TM='https://app.ticketmaster.com/discovery/v2/events.json'
HORIZON={}  # jours par source ; DAYS_AHEAD par défaut
TM_LICENCE={'name':'Ticketmaster Discovery API — conditions d’utilisation','url':'https://developer.ticketmaster.com/support/terms-of-use/','publisher':'Ticketmaster'}

def ticketmaster_records(now=None):
    # Clé côté serveur uniquement (TICKETMASTER_KEY), jamais dans le site. Paris et 40 km autour, sur 18 mois,
    # par fenêtres courtes pour rester sous la limite de pagination profonde de l'API (1 000 résultats par requête).
    key=os.environ.get('TICKETMASTER_KEY')
    if not key: return []
    now=now or dt.datetime.now(UTC); rows=[]
    # 6 premières semaines par fenêtres de 7 jours, puis jusqu'à 18 mois par fenêtres de 14 jours (tournées annoncées).
    windows=[(7*w,7) for w in range(6)]+[(42+14*w,14) for w in range((DAYS_AHEAD-42+13)//14)]
    for start,length in windows:
        a=now+dt.timedelta(days=start); b=a+dt.timedelta(days=length)
        for page in range(5 if start<42 else 3):
            q={'apikey':key,'latlong':'48.8566,2.3522','radius':40,'unit':'km','countryCode':'FR','locale':'*','size':200,'page':page,'sort':'date,asc',
               'startDateTime':a.strftime('%Y-%m-%dT%H:%M:%SZ'),'endDateTime':b.strftime('%Y-%m-%dT%H:%M:%SZ')}
            data=get(TM+'?'+urllib.parse.urlencode(q))
            rows.extend((data.get('_embedded') or {}).get('events',[]))
            info=data.get('page') or {}
            if page+1>=int(info.get('totalPages') or 0): break
            time.sleep(.25)
        time.sleep(.25)
    return group_ticketmaster(rows)

def tm_category(e):
    c=(e.get('classifications') or [{}])[0]; seg=fold((c.get('segment') or {}).get('name','')); gen=fold((c.get('genre') or {}).get('name','')); sub=fold((c.get('subGenre') or {}).get('name',''))
    txt=gen+' '+sub
    if 'sport' in seg: return None
    if 'family' in txt or 'children' in txt or 'jeune' in txt: return 'jeune'
    if 'comedy' in txt or 'humour' in txt: return 'humour'
    if 'musical' in txt: return 'musical'
    if 'opera' in txt or 'classical' in txt or 'classique' in txt: return 'opera'
    if 'dance' in txt or 'ballet' in txt or 'danse' in txt: return 'danse'
    if 'circus' in txt or 'magic' in txt or 'cirque' in txt: return 'cirque'
    if 'theatre' in txt or 'theater' in txt or 'spectacle' in txt: return 'theatre'
    if 'music' in seg or 'musique' in seg: return 'concert'
    if 'arts' in seg: return 'theatre'
    if 'film' in seg: return 'cinema'
    # Classification absente ou « Divers » : on tente le titre (« Concert… », « Festival… »).
    if not seg or 'undefined' in seg or 'divers' in seg or 'miscellaneous' in seg:
        return category(e.get('name') or '')
    return None

def group_ticketmaster(rows):
    # Une ligne par date chez Ticketmaster : regroupement par titre + salle pour obtenir un spectacle à plusieurs séances.
    groups={}
    for e in rows:
        v=((e.get('_embedded') or {}).get('venues') or [{}])[0]
        k=(fold(e.get('name','')),v.get('id') or fold(v.get('name','')))
        g=groups.setdefault(k,{'tm':e,'venue':v,'dates':[]})
        d=(e.get('dates') or {}).get('start') or {}
        g['dates'].append({'dateTime':d.get('dateTime'),'localDate':d.get('localDate'),'localTime':d.get('localTime'),'url':e.get('url')})
    return list(groups.values())

def tm_start(d):
    if d.get('dateTime'): return stamp(d['dateTime'])
    if d.get('localDate') and d.get('localTime'):
        return dt.datetime.fromisoformat(d['localDate']+'T'+d['localTime']).replace(tzinfo=ZoneInfo('Europe/Paris'))
    raise ValueError('Horaire absent')

def wall(s):
    # « 2026-12-05T20:45:00+02:00 » → 20h45 heure de Paris, quel que soit le décalage écrit.
    s=str(s or '').strip()
    if not re.match(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}',s): raise ValueError('Horaire illisible')
    return dt.datetime.fromisoformat(s[:19] if len(s)>=19 else s[:16]).replace(tzinfo=PARIS_TZ)

def wall_or_raw(s):
    try: return wall(s)
    except (ValueError,TypeError): return s  # rejeté plus loin comme occurrence invalide

def stamp(s):
    d=dt.datetime.fromisoformat(s.replace('Z','+00:00'))
    if d.tzinfo is None: raise ValueError('Fuseau manquant')
    return d

def clean(s): return re.sub('<[^>]*>', ' ', str(s or '')).strip()
def url(s):
    return s if isinstance(s,str) and urllib.parse.urlparse(s).scheme in ('https','http') else ''
def fold(s): return ''.join(c for c in unicodedata.normalize('NFKD',s.lower()) if not unicodedata.combining(c))
def category(tags):
    t=fold(tags)
    for word,cat in [('cinema','cinema'),('theatre','theatre'),('concert','concert'),('musique','concert'),('expo','expo'),('musee','expo'),('danse','danse'),('cirque','cirque'),('festival','festival'),('humour','humour'),('spectacle musical','musical')]:
        if word in t: return cat
    return None

def normalize(r, source, now):
    artists=[]
    if source=='ticketmaster':
        e=r['tm']; v=r['venue']; cat=tm_category(e)
        artists=[clean(a.get('name'))[:80] for a in ((e.get('_embedded') or {}).get('attractions') or []) if a.get('name')][:6]
        title=e.get('name'); venue=v.get('name'); city=(v.get('city') or {}).get('name'); address=(v.get('address') or {}).get('line1')
        loc=v.get('location') or {}; geo={'lon':float(loc['longitude']),'lat':float(loc['latitude'])} if loc.get('latitude') and loc.get('longitude') else None
        link=e.get('url') or next((d.get('url') for d in r['dates'] if d.get('url')),None) or v.get('url'); rid=e.get('id'); updated=None; licence=TM_LICENCE
        pr=e.get('priceRanges') or []
        price=('À partir de %s %s'%(min(p.get('min',0) for p in pr), pr[0].get('currency','EUR'))) if pr and all('min' in p for p in pr) else 'Voir la page Ticketmaster'
        description=e.get('info') or e.get('pleaseNote') or ''
        pairs=[]
        for d in r['dates']:
            try:
                st=tm_start(d); pairs.append((st.isoformat(),(st+dt.timedelta(hours=2)).isoformat()))
            except (ValueError,TypeError): pass
    elif source=='paris':
        tags=r.get('qfap_tags') or ''
        cat=category(tags)
        if 'Ecrans' in tags and re.search(r'cine|projection|film|documentaire|court[s]? metrage',fold((r.get('title') or '')+' '+(r.get('lead_text') or ''))): cat='cinema'
        # La Ville écrit l'heure juste mais un décalage faux en hiver (« 20:45+02:00 » pour 20h45) : on lit l'heure telle qu'écrite.
        pairs=[tuple(wall_or_raw(p) for p in x.split('_')) for x in (r.get('occurrences') or '').split(';') if '_' in x]
        title=r.get('title'); venue=r.get('address_name'); city=r.get('address_city')
        link=r.get('url'); updated=r.get('updated_at'); rid=r.get('id')
        licence={'name':'ODbL 1.0','url':'https://opendatacommons.org/licenses/odbl/1-0/','publisher':'Ville de Paris — Que Faire à Paris'}
        price=r.get('price_detail') or r.get('price_type') or 'Non renseigné'
        description=r.get('lead_text'); address=r.get('address_street'); geo=r.get('lat_lon')
    elif source=='oa':
        cat=oa_category(r); title=r.get('title_fr'); venue=r.get('location_name'); city=r.get('location_city'); address=r.get('location_address')
        geo=r.get('location_coordinates'); link=r.get('canonicalurl'); rid=r.get('uid'); updated=r.get('updatedat'); licence=OA_LICENCE
        description=r.get('description_fr'); price=r.get('conditions_fr') or 'Non renseigné'; pairs=oa_pairs(r,now)
    elif source in ('fnac','fever'):
        cat=r['category']; title=r['title']; venue=r['venue']; city=r['city']; address=''; geo=r.get('geo'); link=r['url']; rid=r['id']
        updated=None; licence=FNAC_LICENCE if source=='fnac' else FEVER_LICENCE; description=r.get('description',''); price=r.get('priceText') or ('Voir Fnac Spectacles' if source=='fnac' else 'Voir Fever')
        pairs=r['pairs']; artists=r.get('artists',[])
    else:
        rights=r.get('rights') or {}; lic=rights.get('license') or {}
        if lic.get('id') not in ('etalab-2.0','cc-by-4.0'): return reject(source,'licence')
        cat=category(' '.join((r.get('keywords') or {}).get('fr',[])))
        title=(r.get('title') or {}).get('fr'); loc=r.get('location') or {}
        venue=loc.get('name'); city=loc.get('city'); address=loc.get('address');geo=None
        pairs=[(t['begin'],t['end']) for t in r.get('timings',[])];link=r.get('canonicalUrl');rid=r.get('uid');updated=r.get('updatedAt')
        licence={'name':lic.get('name'),'url':url(lic.get('url')),'publisher':(rights.get('licensor') or {}).get('name')}
        if not licence['publisher']: return reject(source,'editeur')
        description=(r.get('description') or {}).get('fr'); price=(r.get('conditions') or {}).get('fr') or 'Non renseigné'
    if not cat: return reject(source,'categorie')
    if not title or not rid: return reject(source,'titre')
    if not url(link): return reject(source,'lien')
    sessions=[]; warnings=[]; allday=source in ('fnac','fever','oa')
    for pair in pairs:
        try:
            start,end=[x if isinstance(x,dt.datetime) else stamp(x) for x in pair]
            if end<start: raise ValueError()
            day_end=end if not allday else end.astimezone(PARIS_TZ).replace(hour=23,minute=59)
            if day_end<now or start>now+dt.timedelta(days=HORIZON.get(source,DAYS_AHEAD)): continue
            # Une période de plusieurs jours n'est jamais une séance inventée (sauf journées « horaires à vérifier » des sources qui le disent).
            if end-start>dt.timedelta(hours=18): warnings.append('Période continue : horaires à consulter sur la source');continue
            # Heure de Paris écrite dans la séance : le site lit l'heure telle quelle.
            st=start.astimezone(PARIS_TZ); en=end.astimezone(PARIS_TZ)
            sessions.append({'start':st.isoformat(),'end':en.isoformat(),'localDate':st.date().isoformat(),'localTime':st.strftime('%H:%M')})
        except (ValueError,TypeError): warnings.append('Occurrence invalide écartée')
    sessions=sorted({s['start']:s for s in sessions}.values(),key=lambda x:x['start'])
    if not sessions: warnings.append('Aucune séance exploitable dans les %d prochains jours'%HORIZON.get(source,DAYS_AHEAD))
    if not venue or not city: warnings.append('Lieu incomplet')
    if not updated: warnings.append('Date de mise à jour source absente')
    return {'key':source+':'+str(rid),'title':clean(title),'artists':artists,'category':cat,'description':clean(description),'venue':clean(venue) or 'Lieu à vérifier','city':clean(city),'address':clean(address),'geo':geo,'sessions':sessions,'period':{'start':r.get('date_start'),'end':r.get('date_end')},'priceText':clean(price),'priceVerified':False,'availability':'unknown','source':{'name':source,'id':str(rid),'url':url(link),'updatedAt':updated,'licence':licence},'lastCheckedAt':now.isoformat(),'quality':{'warnings':sorted(set(warnings)),'status':'incomplete' if warnings else 'usable'}}

def deduplicate(events):
    # Fusion seulement si titre, lieu, ville ET ensemble des séances identiques.
    out={}
    for e in events:
        fingerprint=tuple(fold(e[k]) for k in ('title','venue','city'))+(tuple(s['start'] for s in e['sessions']), json.dumps(e['period'],sort_keys=True) if not e['sessions'] else '')
        if fingerprint in out:
            out[fingerprint]['sources'].append(e['source'])
        else:
            e['sources']=[e['source']];out[fingerprint]=e
    return list(out.values())

# ---------- Offres affiliées (flux catalogue Awin) ----------
# Le flux n'ajoute aucun événement : il rattache un lien d'achat rémunéré et un prix aux événements déjà au catalogue,
# uniquement quand le titre correspond sans ambiguïté. L'adresse du flux (qui contient la clé) vient des secrets GitHub.
AFFILIATES={'fnac':{'env':'AWIN_FNAC_FEED','label':'Fnac Spectacles','host':'fnacspectacles.com'},
            'billetreduc':{'env':'AWIN_BILLETREDUC_FEED','label':'BilletRéduc','host':'billetreduc.com'}}
# Fever passe par l'API Impact (secrets IMPACT_ACCOUNT_SID et IMPACT_AUTH_TOKEN) : voir plus bas, « Fever ».
TITLE_STOP={'le','la','les','l','un','une','des','de','du','d','et','a','au','aux','en','avec','the','spectacle','concert','piece','theatre','show','live','paris','tournee','tour'}

def title_key(t):
    t=fold(clean(t)).split('|')[0]
    t=re.sub(r'\(.*?\)|\[.*?\]','',t)
    words=[w for w in re.split(r'[^a-z0-9]+',t) if w and w not in TITLE_STOP]
    return ' '.join(words)

VENUE_STOP={'theatre','eglise','salle','de','la','le','les','du','des','l','d','paris','grande','petite','grand','petit','the','espace','saint','sainte','st','et','a','au','centre','maison','cafe','scene','arrondissement'}
def venue_tokens(v): return {w for w in re.split(r'[^a-z0-9]+',fold(clean(v))) if len(w)>2 and w not in VENUE_STOP and not w.isdigit()}
def venue_ok(a,b):
    ta,tb=venue_tokens(a),venue_tokens(b)
    return bool(ta and tb and ta&tb)

def fetch_text(address):
    with urllib.request.urlopen(urllib.request.Request(address,headers={'User-Agent':'Venivi/1.0'}),timeout=120) as r: raw=r.read()
    if raw[:2]==b'\x1f\x8b': raw=gzip.decompress(raw)
    return raw.decode('utf-8-sig',errors='replace')

def col(row,*names):
    for n in names:
        v=row.get(n)
        if v not in (None,''): return v.strip()
    return ''

def parse_offers(text,host,today=None):
    offers={}; today=today or dt.date.today().isoformat()
    for row in csv.DictReader(io.StringIO(text)):
        when=col(row,'Tickets:event_date')[:10]
        if when and when<today: continue  # séance passée (flux Fnac : une ligne par date)
        link=col(row,'aw_deep_link','deep_link','tracking_url','Product URL','Url','URL','Link')
        name=col(row,'product_name','title','name','Product Name','Name')
        if not link.startswith('https://') or not name: continue
        target=col(row,'merchant_deep_link','link','Original URL','Landing Page')
        if target and host not in target: continue
        def num(v):
            try: return float(v.replace(',','.').replace('EUR','').strip())
            except ValueError: return float('nan')
        full=num(col(row,'search_price','display_price','price','Current Price','Price') or 'nan'); low=num(col(row,'Tickets:min_price') or 'nan')
        # Prix réduit BilletRéduc (« à partir de »), sauf valeurs aberrantes (forfaits à 2 € sur une place à 30 €).
        price=low if low==low and (full!=full or low>=0.25*full) else full
        k=title_key(fnac_title(name,col(row,'Tickets:venue_name','venue','Venue','Venue Name','Location')))
        if len(k)<4: continue
        venue=clean(col(row,'Tickets:venue_name','venue','Venue','Venue Name','Location','merchant_category'))
        if venue in ('.','None'): continue  # cartes cadeaux, adhésions : pas des spectacles
        o={'url':link,'title':clean(name)[:160],'venue':venue[:120],'gk':(k,fold(venue))}
        if price==price and 0<price<5000: o['price']=round(price,2)
        offers.setdefault(k,[]).append(o)
    return offers

def venue_index(offers):
    idx={}
    for k,lst in offers.items():
        t=set(k.split())
        for o in lst:
            for w in venue_tokens(o['venue'] or ''): idx.setdefault(w,[]).append((t,o))
    return idx

def fuzzy_candidates(title,venue,idx):
    # Titre très proche (pas identique) ET même salle. Si le titre partenaire ajoute des mots
    # (« Bébé Concert : Roméo et Juliette »), on exige une ressemblance plus forte.
    te=set(title_key(title).split())
    if len(te)<2: return []
    best=None; seen=set()
    for w in venue_tokens(venue):
        for t2,o in idx.get(w,[]):
            if id(o) in seen or len(t2)<2: continue
            seen.add(id(o)); inter=len(te&t2)
            if inter<2 or inter/min(len(te),len(t2))<0.8: continue
            jac=inter/len(te|t2); need=0.75 if len(t2-te)>len(te-t2) else 0.5
            if jac>=need and (best is None or jac>best[0]): best=(jac,o)
    return [best[1]] if best else []

def match_offers(events,offers,key,label):
    # Rattache à chaque événement l'offre la moins chère du partenaire ; renvoie (nombre rattaché, groupes utilisés).
    used=set(); matched=0; index=venue_index(offers)
    for e in events:
        v=e.get('venue') or ''; known=bool(v and v!='Lieu à vérifier')
        cand=offers.get(title_key(e['title'])) or []
        if known:
            # Même titre ne veut pas dire même spectacle : la salle doit concorder quand elle est connue des deux côtés.
            cand=[o for o in cand if o['venue'] and venue_ok(v,o['venue'])] or fuzzy_candidates(e['title'],v,index)
            if not cand: continue
        elif len(cand)!=1: continue
        cand=sorted(cand,key=lambda o:o.get('price') if o.get('price') is not None else 1e9)
        used.update(c['gk'] for c in cand)
        o=cand[0]; e.setdefault('offers',{})[key]={'url':o['url'],'price':o.get('price'),'label':label}; matched+=1
    return matched,used

def attach_offers(events,now):
    states=[]
    for key,cfg in AFFILIATES.items():
        address=os.environ.get(cfg['env'])
        if not address: states.append({'name':key,'status':'not_configured'}); continue
        try:
            text=fetch_text(address)
            offers=parse_offers(text,cfg['host'],now.date().isoformat())
            matched,used=match_offers(events,offers,key,cfg['label'])
            state={'name':key,'status':'ok','checkedAt':now.isoformat(),'offers':sum(map(len,offers.values())),'matched':matched}
            if key=='fnac':
                # La Fnac devient aussi une source : ses spectacles d'Île-de-France absents du catalogue sont ajoutés,
                # et ses dates partout en France alimentent la recherche d'artiste (« prochaines dates à… »).
                added=fnac_events(text,used,events,now); events.extend(added); state['added']=len(added)
                TOURS[:]=fnac_tours(text,now)
            states.append(state)
        except Exception as ex:
            states.append({'name':key,'status':'error','message':type(ex).__name__,'attemptedAt':now.isoformat()})
    states.append(attach_fever(events,now))
    return states

# ---------- Fever (Impact) : offres et sorties culturelles d'Île-de-France ----------
# Lecture seule par l'API Impact, avec les secrets IMPACT_ACCOUNT_SID et IMPACT_AUTH_TOKEN (jamais dans le site).
# Le catalogue Fever est mondial : on ne garde que l'Île-de-France, en euros, les offres commissionnées
# (pas les « Tier 4/5 »), et les sorties culturelles (pas les visites, cours, jeux, dégustations, cartes cadeaux).
IMPACT='https://api.impact.com'
FEVER_LICENCE={'name':'catalogue partenaire Fever','url':'https://feverup.com/fr/paris','publisher':'Fever'}
FEVER_SKIP=re.compile(r'carte[- ]cadeau|gift ?card|\bvisite|\bvisit\b|\bcours\b|atelier|workshop|degustation|gastronom|brunch|croisiere|bateau|balade|\bbus\b|escape|jeu de piste|jeu d.exploration|exploration game|\bgame\b|enquete|tir a l|karting|\bspa\b|massage|pilates|reformer|yoga|excursion|restaurant|cocktail|bar a |sport|padel|quiz|apero|peinture|paint|food|wine|\bvin\b|biere|parc d|zoo|aquarium|coupe-file|musee|museum|pass |cruise|\bclass\b|bakery|places de cinema|\bvr\b|realite virtuelle|\bjeu\b|drop off|illuminations tour')
FEVER_RULES=[('concert',r'candlelight|concert|jazz|gospel|orchestre|piano|quatuor|symphon|r[ée]cital|ballet of lights'),
             ('opera',r'op[ée]ra|messie|requiem|musique classique|vivaldi|mozart|chopin'),
             ('humour',r'humour|stand.?up|comedy|com[ée]die club|one.?man|one.?woman|seul en sc[èe]ne'),
             ('musical',r'com[ée]die musicale|musical'),('danse',r'\bdanse|ballet|flamenco|tango'),('cirque',r'cirque|magie|magicien|mentalis'),
             ('theatre',r'th[ée][aâ]tre|spectacle|cabaret|revue|show'),
             ('expo',r'exposition|\bexpo\b|immersi|mus[ée]e|exhibition|galerie'),('festival',r'festival|cin[ée]ma|ciné-concert|projection')]
ENGLISH=re.compile(r'^📱 smartphone tickets|\b(the|your|you|with|and)\b.*\b(the|your|you)\b',re.I)

def impact_get(path,sid,token,params=None):
    import base64
    url=path if path.startswith('http') else IMPACT+path
    if params: url+=('&' if '?' in url else '?')+urllib.parse.urlencode(params)
    auth=base64.b64encode(('%s:%s'%(sid,token)).encode()).decode()
    with urllib.request.urlopen(urllib.request.Request(url,headers={'Accept':'application/json','Authorization':'Basic '+auth,'User-Agent':'Venivi/1.0'}),timeout=60) as r:
        return json.load(r)

def fever_catalogs(sid,token):
    # Le catalogue mondial « Impact Catalog » de Fever (identifiant 15532 aujourd'hui), pas celui du Royaume-Uni.
    want=os.environ.get('FEVER_CATALOG_ID')
    if want: return [want]
    data=impact_get('/Mediapartners/%s/Catalogs'%sid,sid,token)
    cats=[c for c in data.get('Catalogs') or [] if 'fever' in fold(str(c.get('AdvertiserName') or c.get('CampaignName') or ''))]
    ids=[str(c.get('Id')) for c in cats if 'uk' not in fold(str(c.get('Name') or '')).split()]
    return ids or ['15532']

def fever_items(sid,token,mode_out=None):
    # Plusieurs façons de demander, de la plus légère à la plus lourde : Impact refuse certains filtres selon les comptes (erreur 400).
    rows=[]
    for cid in fever_catalogs(sid,token):
        path='/Mediapartners/%s/Catalogs/%s/Items'%(sid,cid); idf="ParentName = 'Ile-de-France'"
        tries=[('filtre+pages',path,{'Query':idf,'PageSize':1000}),('filtre',path,{'Query':idf}),
               ('recherche',('/Mediapartners/%s/Catalogs/ItemSearch'%sid),{'Query':"CatalogId = '%s' AND ParentName = 'Ile-de-France'"%cid,'PageSize':1000}),
               ('tout',path,{'PageSize':1000}),('tout-simple',path,None)]
        last=None
        for mode,p0,params in tries:
            try: got=impact_pages(p0,sid,token,params)
            except urllib.error.HTTPError as ex:
                if ex.code!=400: raise
                last=ex; continue
            rows.extend(got)
            if mode_out is not None: mode_out.append(mode)
            break
        else:
            raise last
    return rows

def impact_pages(path,sid,token,params):
    rows=[]; page=1
    for _ in range(500):
        data=impact_get(path,sid,token,params); items=data.get('Items') or []; rows.extend(items)
        nxt=data.get('@nextpageuri') or data.get('NextPageUri') or ''
        if nxt: path=nxt; params=None
        elif params and 'PageSize' in params and len(items)>=int(params['PageSize']) and str(data.get('@page') or '')!=str(data.get('@numpages') or '-'):
            page+=1; params=dict(params,Page=page)
        else: break
        time.sleep(.25)
    return rows

def fv(r,*names):
    for n in names:
        v=r.get(n)
        if isinstance(v,list): v=', '.join(map(str,v))
        if v not in (None,''): return str(v).strip()
    return ''

def fever_day(v,today):
    t=re.sub(r'[^0-9]','',str(v or ''))[:8]
    try: d=dt.date(int(t[:4]),int(t[4:6]),int(t[6:8]))
    except ValueError: return None
    return max(d,today)

def fever_rows(items,now):
    # Accepte les éléments de l'API (Name, Url…) comme les lignes du fichier téléchargé (Product Name, Product URL…).
    today=now.astimezone(PARIS_TZ).date(); last=today+dt.timedelta(days=DAYS_AHEAD); out=[]
    for r in items:
        if fv(r,'ParentName','Parent Name')!='Ile-de-France' or fv(r,'Currency')!='EUR': continue
        if fv(r,'Category').startswith(('Tier 4','Tier 5')): continue
        name=clean(fv(r,'Name','Product Name')); link=fv(r,'Url','Product URL')
        if not name or not link.startswith('https://') or FEVER_SKIP.search(fold(name)): continue
        desc=clean(html_unescape(fv(r,'Description','Product Description')))
        # Le genre se lit dans le titre (la description parle souvent d'autre chose : « bus amphibien… humour »).
        cat=next((c for c,rx in FEVER_RULES if re.search(rx,fold(name))),None)
        if not cat: continue
        day=fever_day(fv(r,'LaunchDate','Product Launch Date'),today)
        if not day or day>last: continue
        try: price=round(float(fv(r,'CurrentPrice','Current Price')),2)
        except ValueError: price=None
        cp=re.search(r'(\d{5})&intsrc',urllib.parse.unquote(fv(r,'MobileUrl','Mobile URL')))
        city='Paris' if not cp or cp.group(1).startswith('75') else fv(r,'Text2') or 'Paris'
        out.append({'id':fv(r,'CatalogItemId','Unique Merchant SKU','Id'),'title':name,'venue':clean(fv(r,'Material')) or 'Lieu à vérifier','city':city,
                    'url':link,'price':price if price and 0<price<5000 else None,'category':cat,'day':day,
                    'description':'' if ENGLISH.search(desc[:200]) else desc[:600]})
    return out

def html_unescape(s):
    import html
    return html.unescape(s or '').replace('\xa0',' ')

def attach_fever(events,now):
    sid=os.environ.get('IMPACT_ACCOUNT_SID'); token=os.environ.get('IMPACT_AUTH_TOKEN')
    if not sid or not token: return {'name':'fever','status':'not_configured'}
    try:
        mode=[]; items=fever_items(sid,token,mode); st=fever_merge(events,fever_rows(items,now),now,len(items)); st['mode']=(mode or ['?'])[0]; return st
    except Exception as ex:
        code=getattr(ex,'code',None)  # 400 : demande refusée ; 401 : codes refusés ; 403 : droits « Catalogs » non cochés
        detail=''
        try: detail=re.sub(r'\s+',' ',ex.read().decode('utf-8','replace'))[:200] if code else ''
        except Exception: pass
        return {'name':'fever','status':'error','message':type(ex).__name__+(' %s'%code if code else ''),'detail':detail,'attemptedAt':now.isoformat()}

def fever_merge(events,rows,now,received=0):
    offers={}
    for r in rows:
        k=title_key(r['title'])
        if len(k)>=4: offers.setdefault(k,[]).append({'url':r['url'],'title':r['title'],'venue':r['venue'],'price':r['price'],'gk':(k,fold(r['venue'])),'row':r})
    matched,used=match_offers(events,offers,'fever','Fever')
    known={}
    for e in events:
        for s_ in e.get('sessions') or []: known.setdefault(s_.get('localDate'),[]).append((set(title_key(e.get('title','')).split()),venue_tokens(e.get('venue') or '')))
    added=0; seen=set()
    for k,lst in offers.items():
        for o in lst:
            r=o['row']; gk=o['gk']
            if gk in used or gk in seen: continue
            seen.add(gk); tk=set(k.split()); vt=venue_tokens(r['venue'])
            if any(vt&v and len(tk&t)>=max(1,min(len(tk),len(t))//2) for t,v in known.get(r['day'].isoformat(),[])): continue
            raw={'id':'fv'+r['id'],'category':r['category'],'title':r['title'],'venue':r['venue'],'city':r['city'],'geo':None,'url':r['url'],'artists':[],
                 'description':(r['description']+' ' if r['description'] else '')+'Autres dates sur Fever.',
                 'priceText':('À partir de %s €'%r['price']).replace('.0 €',' €') if r['price'] else '',
                 'pairs':[(dt.datetime(r['day'].year,r['day'].month,r['day'].day,tzinfo=PARIS_TZ),)*2]}
            e=normalize(raw,'fever',now)
            if e and e['sessions']:
                e['offers']={'fever':{'url':r['url'],'price':r['price'],'label':'Fever'}}; events.append(e); added+=1
    return {'name':'fever','status':'ok','checkedAt':now.isoformat(),'received':received,'kept':len(rows),'matched':matched,'added':added}

# ---------- Fnac Spectacles comme source ----------
FNAC_LICENCE={'name':'catalogue partenaire Fnac Spectacles','url':'https://www.fnacspectacles.com/','publisher':'Fnac Spectacles'}
IDF_BOX=(48.10,49.25,1.40,3.60)  # lat min, lat max, lon min, lon max
FNAC_CATS={'Humoriste, One Man, Woman show':'humour','Seul en scène':'humour','Café-Théâtre':'humour','Improvisation':'humour',
  'Comédie':'theatre','Théâtre contemporain':'theatre','Théâtre classique':'theatre','Grand spectacle':'theatre','Cabaret, Revue':'theatre',
  'Repas spectacle':'theatre','Autres spectacles':'theatre','Spectacles de plein air':'theatre','Performance':'theatre','Lecture, Poésie':'theatre',
  'Comédie Musicale':'musical','Théâtre Musical':'musical',
  'Spectacles pour enfants':'jeune','Théâtre pour enfants':'jeune','Marionnette, Mime, Contes':'jeune','Concerts pour enfants':'jeune',
  'Variété Française':'concert','Pop Rock, Indé':'concert','Rap':'concert','Jazz':'concert',"R'N'B, Soul, Funk, Gospel, Reggae":'concert',
  'Hard Rock/Metal':'concert','Musiques du monde':'concert','Electro':'concert','Variété Internationale':'concert','Punk, Rock':'concert','Blues, Country, Folk':'concert',
  'Classique':'opera','Opéra, opérette':'opera','Musique sacrée':'opera','Baroque':'opera','Musique contemporaine':'opera','Chœur, chorale':'opera',
  'Ballet et danse traditionnelle':'danse','Danse contemporaine et urbaine':'danse','Autre spectacle de danse':'danse',
  'Magie, hypnose, mentalisme':'cirque','Cirque contemporain':'cirque','Cirque traditionnel':'cirque','Spectacle sur glace':'cirque',
  'Festivals':'festival','Cinéconcert & musique de film':'festival','Cinéma':'cinema',
  'Exposition':'expo','Exposition + Musée':'expo','Exposition immersive':'expo','Salon, Foire':'salon'}
# Parcs, musées, visites, sport, ateliers, cartes cadeaux : pas des sorties culturelles au sens de Venivi.
FNAC_FALLBACK={'Concerts':'concert','Theatre':'theatre'}
SMALL={'les','le','la','sur','sous','en','de','du','des','aux','et'}

def city_name(c):
    words=re.split(r'[\s-]+',clean(c).lower())
    return '-'.join(w if (i and w in SMALL) else w[:1].upper()+w[1:] for i,w in enumerate(words) if w)

def fnac_rows(text,now):
    today=now.astimezone(PARIS_TZ).date(); last=today+dt.timedelta(days=DAYS_AHEAD)
    for row in csv.DictReader(io.StringIO(text)):
        mc=col(row,'merchant_category'); cat=FNAC_CATS.get(mc) or (FNAC_FALLBACK.get(col(row,'category_name')) if mc in ('','None') else None)
        if not cat: continue
        try: day=dt.date.fromisoformat(col(row,'Tickets:event_date')[:10])
        except ValueError: continue
        if day<today or day>last: continue
        link=col(row,'aw_deep_link'); name=clean(col(row,'Tickets:event_name','product_name'))
        venue=clean(col(row,'Tickets:venue_name'))
        if not link.startswith('https://') or not name or venue in ('','.','None'): continue
        try: lat=float(col(row,'Tickets:latitude') or 'x'); lon=float(col(row,'Tickets:longitude') or 'x')
        except ValueError: lat=lon=None
        def num(v):
            try: return float(v.replace(',','.'))
            except ValueError: return None
        full=num(col(row,'search_price') or 'x'); low=num(col(row,'Tickets:min_price') or 'x')
        price=low if low is not None and (full is None or low>=0.25*full) else full
        yield {'cat':cat,'day':day,'url':link,'title':fnac_title(name,venue),'venue':venue,
               'city':city_name(col(row,'Tickets:venue_address','Tickets:event_location_city')),'lat':lat,'lon':lon,
               'price':round(price,2) if price and 0<price<5000 else None,
               'artists':[a for a in (clean(col(row,'Tickets:primary_artist')),clean(col(row,'Tickets:second_artist'))) if a and a not in ('.','None')],
               'description':clean(col(row,'description'))[:600]}

def fnac_title(name,venue=''):
    # « Ana Godefroy - On s'accroche - Comédie De Paris, Paris » → « Ana Godefroy - On s'accroche » ; « Linh - La Tournée » → « Linh »
    parts=[x.strip() for x in re.split(r'\s+[-–]\s+',name)]
    if len(parts)>1 and fold(parts[-1]) in ('paris','tournee','en tournee'): parts=parts[:-1]
    if len(parts)>1 and ',' in parts[-1] and (not venue or venue_tokens(parts[-1].split(',')[0])&venue_tokens(venue)): parts=parts[:-1]  # « salle, ville » en fin de titre
    elif len(parts)>1 and venue and venue_tokens(parts[-1]) and venue_tokens(parts[-1])<=venue_tokens(venue)|{'paris'}: parts=parts[:-1]  # « … - Théâtre Bo Saint-Martin »
    if len(parts)>1 and re.match(r'^(la\s+|en\s+)?tourn[ée]e\b',parts[-1],re.I): parts=parts[:-1]
    return ' - '.join(parts) or name

def in_idf(r): return r['lat'] is not None and IDF_BOX[0]<=r['lat']<=IDF_BOX[1] and IDF_BOX[2]<=r['lon']<=IDF_BOX[3]

def fnac_events(text,used,events,now):
    groups={}
    for r in fnac_rows(text,now):
        if not in_idf(r): continue
        gk=(title_key(r['title']),fold(r['venue']))
        if len(gk[0])<3 or gk in used: continue
        groups.setdefault(gk,[]).append(r)
    # Garde-fou anti-doublon : même jour, même salle et titre proche d'un événement déjà au catalogue.
    known={}
    for e in events:
        tk=set(title_key(e.get('title','')).split()); vt=venue_tokens(e.get('venue') or '')
        for s_ in e.get('sessions') or []: known.setdefault(s_.get('localDate'),[]).append((tk,vt))
    out=[]
    for gk,rows in groups.items():
        tk=set(gk[0].split()); vt=venue_tokens(rows[0]['venue'])
        if any(vt&v and len(tk&t)>=max(1,min(len(tk),len(t))//2) for r in rows[:5] for t,v in known.get(r['day'].isoformat(),[])): continue
        best=min(rows,key=lambda r:r['price'] if r['price'] is not None else 1e9); r0=rows[0]
        days=sorted({r['day'] for r in rows})
        raw={'id':hashlib.sha1(('%s|%s'%gk).encode()).hexdigest()[:12],'category':r0['cat'],'title':r0['title'],'venue':r0['venue'],'city':r0['city'],
             'geo':{'lat':r0['lat'],'lon':r0['lon']} if r0['lat'] else None,'url':best['url'],'artists':r0['artists'],
             'description':('Jeune public. ' if r0['cat']=='jeune' else '')+r0['description'],
             'priceText':('À partir de %s €'%best['price']).replace('.0 €',' €') if best['price'] else '',
             'pairs':[(dt.datetime(d.year,d.month,d.day,tzinfo=PARIS_TZ),)*2 for d in days]}
        e=normalize(raw,'fnac',now)
        if e and e['sessions']:
            e['offers']={'fnac':{'url':best['url'],'price':best['price'],'label':'Fnac Spectacles'}}
            out.append(e)
    return out

TOURS=[]
TOUR_CATS={'concert','humour','musical','opera','cirque','danse','jeune'}
def fnac_tours(text,now):
    # Index national léger : un artiste → ses prochaines dates (ville, salle), un lien d'achat.
    by={}
    for r in fnac_rows(text,now):
        if r['cat'] not in TOUR_CATS: continue
        name=r['artists'][0] if r['artists'] else r['title'].split(' - ')[0]
        if len(name)<3: continue
        by.setdefault(fold(name),{'n':name,'rows':[]})['rows'].append(r)
    out=[]
    for k,g in by.items():
        rows=sorted(g['rows'],key=lambda r:r['day']); seen=set(); dates=[]
        for r in rows:
            if (r['day'],r['city']) in seen: continue
            seen.add((r['day'],r['city'])); dates.append([r['day'].isoformat(),r['city'],r['venue'][:40],1 if in_idf(r) else 0])
            if len(dates)>=6: break
        prices=[r['price'] for r in rows if r['price']]
        out.append([g['n'],rows[0]['url'],min(prices) if prices else None,dates])
    out.sort(key=lambda x:fold(x[0]))
    return out

def publish(path,data):
    tmp=path.with_suffix(path.suffix+'.tmp');tmp.write_text(data,encoding='utf8');tmp.replace(path)

# ---------- Fichier lu par le site : compact (séances regroupées, licences en table) ----------
def compact_sessions(sessions):
    days={}
    for x in sessions:
        d=x.get('localDate'); t=x.get('localTime') or ''
        if d and d not in days: days[d]='' if t=='00:00' else t
    items=sorted(days.items()); s_=[]; r_=[]; i=0
    while i<len(items):
        j=i
        while j+1<len(items) and items[j+1][1]==items[i][1] and dt.date.fromisoformat(items[j+1][0])-dt.date.fromisoformat(items[j][0])==dt.timedelta(days=1): j+=1
        if j-i>=2: r_.append([items[i][0],items[j][0]]+([items[i][1]] if items[i][1] else []))
        else: s_.extend(d+('T'+t if t else '') for d,t in items[i:j+1])
        i=j+1
    return s_,r_

def browser_catalog(result):
    lic=[]; out=[]
    for e in result['events']:
        if not e.get('sessions'): continue  # sans date, rien à afficher
        src=e.get('source') or {}; L=src.get('licence') or {}
        if L not in lic: lic.append(L)
        s_,r_=compact_sessions(e['sessions'])
        x={'k':e['key'],'t':e['title'],'c':e['category'],'v':e.get('venue',''),'ci':e.get('city','')}
        d=e.get('description') or ''
        if len(d)>300: d=d[:300].rsplit(' ',1)[0]+'…'  # la fiche complète reste sur le site source
        g=e.get('geo') or {}
        try: g=[round(float(g['lat']),4),round(float(g['lon']),4)]
        except (KeyError,TypeError,ValueError): g=None
        for short,val in (('a',e.get('artists')),('d',d),('ad',e.get('address')),('g',g),('s',s_),('r',r_),('o',e.get('offers')),('p',e.get('priceText'))):
            if val: x[short]=val
        x['src']={'n':src.get('name'),'l':lic.index(L),**({'u':src['url']} if src.get('url') and src.get('name') not in ('fnac','fever') else {}),**({'up':src['updatedAt']} if src.get('updatedAt') else {})}
        out.append(x)
    return {'v':2,'generatedAt':result['generatedAt'],'sources':result['sources'],'affiliates':result['affiliates'],'L':lic,'events':out}

def js(name,obj):
    return 'window.%s=%s;\n'%(name,json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))

def sync():
    now=dt.datetime.now(UTC); path=ROOT/'data/catalog.json'; REJECTS.clear(); TOURS.clear()
    old=json.loads(path.read_text()) if path.exists() else {'events':[]}
    events=[]; states=[]
    keyed=bool(openagenda_uids() and os.getenv('OPENAGENDA_KEY'))
    loaders=[('paris','paris',paris_records),('openagenda','openagenda' if keyed else 'oa',openagenda_records if keyed else oa_public_records),('ticketmaster','ticketmaster',ticketmaster_records)]
    for name,kind,loader in loaders:
        if name=='ticketmaster' and not os.getenv('TICKETMASTER_KEY'):
            states.append({'name':name,'status':'not_configured'});continue
        try:
            rows=loader(); normalized=[]; rejected=0
            for r in rows:
                e=normalize(r,kind,now)
                if e:
                    if kind=='oa': e['source']['name']='openagenda'
                    normalized.append(e)
                else: rejected+=1
            st={'name':name,'status':'ok','checkedAt':now.isoformat(),'received':len(rows),'accepted':len(normalized),'excluded':rejected}
            if REJECTS.get(kind): st['reasons']=REJECTS[kind]
            events.extend(normalized);states.append(st)
        except Exception as ex:
            events.extend(e for e in old['events'] if e['source']['name']==name)
            states.append({'name':name,'status':'error','message':type(ex).__name__,'attemptedAt':now.isoformat()})
    merged=deduplicate(events); offer_states=attach_offers(merged,now)
    if not TOURS and (ROOT/'data/tours.js').exists(): pass  # flux Fnac indisponible : l'index précédent reste en ligne
    result={'schemaVersion':1,'generatedAt':now.isoformat(),'sources':states,'affiliates':offer_states,'events':merged}
    text=json.dumps(result,ensure_ascii=False,indent=1)
    publish(path,text)
    publish(ROOT/'data/catalog.js',js('MEKO_CATALOG',browser_catalog(result)))
    if TOURS: publish(ROOT/'data/tours.js',js('VENIVI_TOURS',{'generatedAt':now.isoformat(),'artists':TOURS}))
    print(json.dumps({'sources':states,'affiliates':offer_states,'events':len(result['events']),'tours':len(TOURS)},ensure_ascii=False))
    return all(s['status']!='error' for s in states)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--watch',action='store_true');args=p.parse_args()
    while True:
        ok=sync()
        if not args.watch: raise SystemExit(0 if ok else 1)
        time.sleep(21600)
