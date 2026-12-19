import unittest
from reference_model import reason,verify


class ReferenceTests(unittest.TestCase):
    def result(self,*turns,lang='sq'):
        r=reason(list(turns),lang)
        self.assertTrue(verify(list(turns),lang,r),r)
        self.assertFalse(r['actionsExecuted'])
        return r

    def targets(self,*turns,lang='sq'):
        return [e['target'] for e in self.result(*turns,lang=lang)['intents']]

    def test_singular(self):
        self.assertEqual(self.targets('Shto menunë','Testoje'),['menu'])

    def test_plural(self):
        self.assertEqual(self.targets('Shto porositë dhe klientët','Testoji të dyja'),['orders','clients'])

    def test_focus(self):
        self.assertEqual(self.targets('Shto porositë dhe klientët','Testo të fundit','Ndryshoje'),['clients'])

    def test_switch(self):
        self.assertEqual(self.targets('Add tasks and search','Test the first','Edit the other',lang='en'),['search'])

    def test_en(self):
        self.assertEqual(self.targets('Add search','Test it',lang='en'),['search'])

    def test_fr(self):
        self.assertEqual(self.targets('Ajoute les commandes et les clients','Teste-les',lang='fr'),['orders','clients'])

    def test_ambiguous(self):
        r=self.result('Shto porositë dhe klientët','Testoje')
        self.assertEqual(r['decision'],'clarify')
        self.assertEqual(r['intents'],[])
        self.assertEqual(r['options'],['orders','clients'])

    def test_reply(self):
        self.assertEqual(self.targets('Shto porositë dhe klientët','Testoje','E dyta'),['clients'])

    def test_reply_name(self):
        self.assertEqual(self.targets('Shto porositë dhe klientët','Testoje','porositë'),['orders'])

    def test_missing(self):
        self.assertEqual(self.result('Test it',lang='en')['decision'],'clarify')

    def test_named_after_missing(self):
        self.assertEqual(self.targets('Test it','search',lang='en'),['search'])

    def test_negative(self):
        r=self.result('Shto porositë','Mos e hiq atë')
        self.assertEqual(r['intents'],[dict(operation='remove',target='orders',polarity='prohibited')])

    def test_exclusion(self):
        self.assertEqual(self.targets('Shto porositë pa pagesa','Testoje'),['orders'])

    def test_excluded_only(self):
        self.assertEqual(self.result('Mos shto pagesa','Testoje')['decision'],'clarify')

    def test_ellipsis(self):
        r=self.result('Testo porositë','Edhe për klientët')
        self.assertEqual(r['intents'],[dict(operation='test',target='clients',polarity='requested')])

    def test_ellipsis_negative(self):
        r=self.result('Do not delete tasks','Same for orders',lang='en')
        self.assertEqual(r['intents'][0]['polarity'],'prohibited')

    def test_mixed_actions(self):
        self.assertEqual(reason(['Add orders and remove tasks','Same for clients'])['decision'],'abstain')

    def test_three(self):
        self.assertEqual(self.result('Shto porositë, klientët dhe detyrat','Testoji të dyja')['decision'],'clarify')

    def test_all(self):
        self.assertEqual(self.targets('Shto porositë, klientët dhe detyrat','Testoji'),['orders','clients','tasks'])

    def test_reset(self):
        r=self.result('Add notifications','Start over','Test it',lang='en')
        self.assertEqual(r['decision'],'clarify')
        self.assertFalse(r['options'])

    def test_replacement(self):
        self.assertEqual(self.targets('Add search','Add orders','Test it',lang='en'),['orders'])

    def test_app(self):
        self.assertEqual(self.targets('Krijo aplikacion me porosi','Testoje'),['orders'])

    def test_history(self):
        r=self.result('Add orders',*(['Test it']*23),lang='en')
        self.assertEqual(len(r['certificate']['trace']),24)
        self.assertEqual(r['certificate']['trace'][-1]['origin'],0)

    def test_limit(self):
        self.assertEqual(reason(['Add orders']*25)['decision'],'abstain')

    def test_unsupported(self):
        for turns in ([],[''],['nonsense'],['Add orders and clients','Test it','menu']):
            self.assertEqual(reason(turns)['decision'],'abstain')

    def test_invalid_language(self):
        self.assertEqual(reason(['Add orders'],'de')['decision'],'abstain')

    def test_tamper(self):
        turns=['Add menu','Test it']
        r=self.result(*turns)
        r['certificate']['trace'][1]['origin']=1
        self.assertFalse(verify(turns,'sq',r))

    def test_replay(self):
        r=self.result('Add menu','Test it')
        self.assertFalse(verify(['Add tasks','Test it'],'sq',r))
