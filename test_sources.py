import datetime as dt, json, os, sys, pathlib, unittest
from unittest import mock
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'ingestion'))
import sync

NOW = dt.datetime(2026, 12, 1, 6, tzinfo=dt.timezone.utc)
HEAD = ('aw_deep_link,product_name,search_price,merchant_deep_link,merchant_category,category_name,description,'
        'Tickets:primary_artist,Tickets:event_date,Tickets:event_name,Tickets:venue_name,Tickets:venue_address,Tickets:min_price,Tickets:latitude,Tickets:longitude\n')
def frow(p, name, day, venue, city, lat, lon, cat='Pop Rock, Indé', artist='', price='29'):
    vals = [f'https://www.awin1.com/pclick.php?p={p}&a=3166405&m=12494', name, price, f'https://www.fnacspectacles.com/e/{p}/', cat, 'Concerts', 'Un concert.', artist, day, name, venue, city, price, lat, lon]
    return ','.join('"%s"' % str(v).replace('"', '""') for v in vals) + '\n'
FNAC = HEAD + ''.join([
    frow(1, 'Adèle Castillon - Tournée', '2027-02-05', 'Zénith de Paris - La Villette', 'PARIS', 48.893, 2.380, artist='Adèle Castillon'),
    frow(2, 'Adèle Castillon - Tournée', '2027-03-25', 'Transbordeur', 'VILLEURBANNE', 45.784, 4.860, artist='Adèle Castillon', price='35.2'),
    frow(3, 'Restons calmes', '2026-12-12', 'La Grande Comédie', 'PARIS', 48.88, 2.34, cat='Comédie'),
    frow(4, 'Parc Astérix', '2026-12-12', 'Parc Astérix', 'PLAILLY', 49.13, 2.57, cat="Parc d'attraction"),
    frow(5, 'Ninho', '2027-06-01', 'Stade Vélodrome', 'MARSEILLE', 43.27, 5.39, cat='Rap', artist='Ninho', price='49'),
    frow(6, 'Expo Lumière', '2026-12-02', 'Atelier des Lumières', 'PARIS', 48.86, 2.38, cat='Exposition immersive', price='17'),
    frow(7, 'Expo Lumière', '2026-12-03', 'Atelier des Lumières', 'PARIS', 48.86, 2.38, cat='Exposition immersive', price='17'),
    frow(8, 'Expo Lumière', '2026-12-04', 'Atelier des Lumières', 'PARIS', 48.86, 2.38, cat='Exposition immersive', price='17'),
])

class Resp:
    def __init__(self, b): self.b = b
    def read(self): return self.b
    def __enter__(self): return self
    def __exit__(self, *a): return False

class FnacSourceTest(unittest.TestCase):
    def run_sync(self, events):
        with mock.patch.dict(os.environ, {'AWIN_FNAC_FEED': 'https://x.example/fnac'}, clear=True), \
             mock.patch('urllib.request.urlopen', return_value=Resp(FNAC.encode())):
            states = sync.attach_offers(events, NOW)
        return states
    def test_adds_idf_shows_and_skips_known_and_parks(self):
        events = [{'title': 'Restons calmes', 'venue': 'La Grande Comédie', 'sessions': []}]
        st = self.run_sync(events)[0]
        titles = sorted(e['title'] for e in events)
        self.assertEqual(titles, ['Adèle Castillon', 'Expo Lumière', 'Restons calmes'])  # ni le parc, ni Villeurbanne, ni doublon
        self.assertEqual(st['added'], 2)
        adele = next(e for e in events if e['title'] == 'Adèle Castillon')
        self.assertEqual(adele['category'], 'concert'); self.assertEqual(adele['city'], 'Paris')
        self.assertEqual(adele['sessions'][0]['localDate'], '2027-02-05'); self.assertEqual(adele['sessions'][0]['localTime'], '00:00')
        self.assertEqual(adele['offers']['fnac']['price'], 29.0); self.assertEqual(adele['artists'], ['Adèle Castillon'])
        self.assertEqual(events[0]['offers']['fnac']['price'], 29.0)
    def test_tours_index_all_france(self):
        self.run_sync([])
        tours = {t[0]: t for t in sync.TOURS}
        self.assertIn('Ninho', tours); self.assertNotIn('Parc Astérix', tours)
        self.assertEqual([d[1] for d in tours['Adèle Castillon'][3]], ['Paris', 'Villeurbanne'])
        self.assertEqual(tours['Adèle Castillon'][3][0][3], 1); self.assertEqual(tours['Ninho'][3][0][3], 0)
    def test_city_names(self):
        self.assertEqual(sync.city_name('BOULOGNE BILLANCOURT'), 'Boulogne-Billancourt')
        self.assertEqual(sync.city_name('NEUILLY SUR SEINE'), 'Neuilly-sur-Seine')

class OpenAgendaPublicTest(unittest.TestCase):
    def test_category_rules(self):
        self.assertEqual(sync.oa_category({'title_fr': 'Concert de jazz au parc'}), 'concert')
        self.assertIsNone(sync.oa_category({'title_fr': 'Atelier CV France Travail'}))
        self.assertEqual(sync.oa_category({'title_fr': 'Nuit X', 'originagenda_title': 'Shotgun'}), 'concert')
    def test_long_exhibition_becomes_days(self):
        r = {'uid': 1, 'title_fr': 'Exposition photo', 'canonicalurl': 'https://openagenda.com/e/1', 'location_name': 'Galerie', 'location_city': 'Paris',
             'firstdate_begin': '2026-11-01T09:00:00+00:00', 'lastdate_begin': '2027-01-10T09:00:00+00:00', 'updatedat': '2026-11-30T10:00:00+00:00'}
        e = sync.normalize(r, 'oa', NOW)
        self.assertEqual(e['key'], 'oa:1'); self.assertEqual(e['category'], 'expo')
        self.assertGreater(len(e['sessions']), 30); self.assertEqual(e['sessions'][0]['localTime'], '00:00')
    def test_timings_are_exact_instants(self):
        r = {'uid': 2, 'title_fr': 'Concert rock', 'canonicalurl': 'https://openagenda.com/e/2', 'location_name': 'Le Trabendo', 'location_city': 'Paris',
             '_timings': [{'begin': '2026-12-12T19:30:00+00:00', 'end': '2026-12-12T22:00:00+00:00'}], 'updatedat': 'x'}
        self.assertEqual(sync.normalize(r, 'oa', NOW)['sessions'][0]['localTime'], '20:30')

class BrowserCatalogTest(unittest.TestCase):
    def test_compact_sessions(self):
        mk = lambda d, t: {'localDate': d, 'localTime': t}
        s, r = sync.compact_sessions([mk('2026-12-0%d' % i, '10:00') for i in range(1, 6)] + [mk('2026-12-09', '20:30'), mk('2026-12-10', '00:00')])
        self.assertEqual(r, [['2026-12-01', '2026-12-05', '10:00']]); self.assertEqual(s, ['2026-12-09T20:30', '2026-12-10'])
    def test_licences_in_table_and_empty_dropped(self):
        lic = {'name': 'ODbL 1.0', 'url': 'https://x', 'publisher': 'Ville'}
        ev = lambda k, sess: {'key': k, 'title': k, 'category': 'concert', 'venue': 'V', 'city': 'Paris', 'sessions': sess, 'source': {'name': 'paris', 'url': 'https://p', 'licence': lic}}
        out = sync.browser_catalog({'generatedAt': 'g', 'sources': [], 'affiliates': [], 'events': [ev('a', [{'localDate': '2026-12-12', 'localTime': '20:00'}]), ev('b', [])]})
        self.assertEqual(out['v'], 2); self.assertEqual(len(out['events']), 1); self.assertEqual(out['L'], [lic])
        self.assertEqual(out['events'][0]['src']['l'], 0); self.assertEqual(out['events'][0]['s'], ['2026-12-12T20:00'])
        self.assertNotIn('<', sync.js('X', {'t': '</script>'}))

class FeverSlotTest(unittest.TestCase):
    def test_fever_waits_for_secret_and_reads_impact_columns(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertIn({'name': 'fever', 'status': 'not_configured'}, sync.attach_offers([], NOW))
        csv = 'Product Name,Product URL,Current Price,Venue\nCandlelight : Hommage à Queen,https://fever.pxf.io/abc,32,Église Saint-Eustache\n'
        offers = sync.parse_offers(csv, 'feverup.com', '2026-12-01')
        o = offers[sync.title_key('Candlelight : Hommage à Queen')][0]
        self.assertEqual((o['price'], o['venue']), (32.0, 'Église Saint-Eustache'))

if __name__ == '__main__': unittest.main()
