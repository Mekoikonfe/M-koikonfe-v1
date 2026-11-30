import datetime as dt, gzip, os, sys, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'ingestion'))
import sync

CSV = ('aw_deep_link,product_name,search_price,merchant_deep_link,Tickets:venue_name,Tickets:min_price\n'
       'https://www.awin1.com/pclick.php?p=1&a=3166405&m=20796,Restons calmes ! | de et avec Alil Vardar,28.0000,https://www.billetreduc.com/spectacle/restons-calme-412570,La Grande Comédie,17.5000\n'
       'https://www.awin1.com/pclick.php?p=2&a=3166405&m=20796,Le Malade imaginaire,22,https://www.billetreduc.com/spectacle/malade-1,Théâtre Hébertot,22\n'
       'https://www.awin1.com/pclick.php?p=3&a=3166405&m=20796,Le Malade imaginaire,19,https://www.billetreduc.com/spectacle/malade-2,Théâtre de la Huchette,19\n'
       'https://www.awin1.com/pclick.php?p=4&a=3166405&m=20796,Hors domaine,10,https://autre-site.example/x,Ailleurs,10\n'
       'https://www.awin1.com/pclick.php?p=5&a=3166405&m=20796,Duo jazz,32,https://www.billetreduc.com/spectacle/duo-5,Le Baiser Salé,2\n'
       'https://www.awin1.com/pclick.php?p=6&a=3166405&m=20796,Les 4 Saisons de Vivaldi & Petite Musique de Nuit de Mozart,30,https://www.billetreduc.com/spectacle/v-6,Eglise de la Madeleine,22\n'
       'https://www.awin1.com/pclick.php?p=7&a=3166405&m=20796,Bébé Concert : Roméo et Juliette,10,https://www.billetreduc.com/spectacle/r-7,La Seine Musicale,10\n')

class Resp:
    def __init__(self, b): self.b = b
    def read(self): return self.b
    def __enter__(self): return self
    def __exit__(self, *a): return False

class AffiliateTest(unittest.TestCase):
    def setUp(self): self.now = dt.datetime(2026, 11, 26, tzinfo=dt.timezone.utc)
    def run_attach(self, events, payload):
        with mock.patch.dict(os.environ, {'AWIN_BILLETREDUC_FEED': 'https://productdata.awin.com/x'}), \
             mock.patch('urllib.request.urlopen', return_value=Resp(payload)):
            return sync.attach_offers(events, self.now)

    def test_title_key(self):
        self.assertEqual(sync.title_key('Restons calmes ! | de et avec Alil Vardar'), 'restons calmes')
        self.assertEqual(sync.title_key('RESTONS CALMES'), 'restons calmes')

    def test_match_gzip_and_price(self):
        ev = [{'title': 'Restons calmes', 'venue': 'La Grande Comédie'}]
        st = self.run_attach(ev, gzip.compress(CSV.encode()))
        br=[s for s in st if s['name']=='billetreduc'][0]; self.assertEqual(br['status'], 'ok'); self.assertEqual(br['matched'], 1)
        self.assertEqual(ev[0]['offers']['billetreduc']['price'], 17.5)
        self.assertTrue(ev[0]['offers']['billetreduc']['url'].startswith('https://www.awin1.com/'))

    def test_ambiguous_title_needs_venue(self):
        ev = [{'title': 'Le Malade imaginaire', 'venue': 'Théâtre du Châtelet'}, {'title': 'Le Malade imaginaire', 'venue': 'Théâtre de la Huchette'}]
        self.run_attach(ev, CSV.encode())
        self.assertNotIn('offers', ev[0]); self.assertEqual(ev[1]['offers']['billetreduc']['price'], 19)

    def test_fuzzy_same_venue(self):
        ev = [{'title': 'Les 4 Saisons de Vivaldi Intégrale & Petite Musique de Nuit de Mozart', 'venue': 'Église de la Madeleine'},
              {'title': 'Les 4 Saisons de Vivaldi Intégrale & Petite Musique de Nuit de Mozart', 'venue': 'Église Saint-Sulpice'},
              {'title': 'Roméo et Juliette', 'venue': 'La Seine Musicale - Grande Seine'}]
        self.run_attach(ev, CSV.encode())
        self.assertEqual(ev[0]['offers']['billetreduc']['price'], 22)
        self.assertNotIn('offers', ev[1]); self.assertNotIn('offers', ev[2])

    def test_aberrant_low_price_ignored(self):
        ev = [{'title': 'Duo jazz', 'venue': 'Le Baiser Salé'}]
        self.run_attach(ev, CSV.encode()); self.assertEqual(ev[0]['offers']['billetreduc']['price'], 32)

    def test_foreign_links_and_missing_feed(self):
        ev = [{'title': 'Hors domaine', 'venue': 'Ailleurs'}]
        self.run_attach(ev, CSV.encode()); self.assertNotIn('offers', ev)
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual(sync.attach_offers([], self.now)[0]['status'], 'not_configured')

FNAC = ('aw_deep_link,product_name,search_price,merchant_deep_link,Tickets:venue_name,Tickets:min_price,Tickets:event_date\n'
        'https://www.awin1.com/pclick.php?p=9&a=3166405&m=12494,E-carte Cadeau,15,https://www.fnacspectacles.com/eventseries/e-carte-1/,.,15,2034-12-31\n'
        'https://www.awin1.com/pclick.php?p=10&a=3166405&m=12494,Restons calmes,30,https://www.fnacspectacles.com/event/restons-1/,La Grande Comédie,25,2026-11-01\n'
        'https://www.awin1.com/pclick.php?p=11&a=3166405&m=12494,Restons calmes,30,https://www.fnacspectacles.com/event/restons-2/,La Grande Comédie,24,2026-12-12\n')

class FnacTest(AffiliateTest):
    def test_fnac_future_dates_and_both_partners(self):
        ev = [{'title': 'Restons calmes', 'venue': 'La Grande Comédie'}, {'title': 'E-carte Cadeau', 'venue': ''}]
        def op(req, timeout=0): return Resp(FNAC.encode() if 'fnac' in req.full_url else CSV.encode())
        with mock.patch.dict(os.environ, {'AWIN_FNAC_FEED': 'https://x.example/fnac', 'AWIN_BILLETREDUC_FEED': 'https://x.example/br'}), \
             mock.patch('urllib.request.urlopen', side_effect=op):
            sync.attach_offers(ev, self.now)
        self.assertEqual(ev[0]['offers']['fnac']['price'], 24)
        self.assertIn('p=11', ev[0]['offers']['fnac']['url'])
        self.assertEqual(ev[0]['offers']['billetreduc']['price'], 17.5)
        self.assertNotIn('offers', ev[1])

if __name__ == '__main__': unittest.main()
