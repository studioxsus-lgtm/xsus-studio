import unittest
from intent_model import reason,verify
from dialogue_study import example


class IntentTests(unittest.TestCase):
    def result(self,*turns,lang='sq',brief=None):
        r=reason(list(turns),lang,brief)
        self.assertTrue(verify(list(turns),lang,r,brief),r)
        self.assertFalse(r['actionsExecuted'])
        return r

    def test_create(self):
        r=self.result('Krijo aplikacion me porosi dhe klientë, pa pagesa')
        self.assertEqual(r['requested'],[dict(operation='create',target='app'),
            dict(operation='add',target='orders'),dict(operation='add',target='clients')])
        self.assertEqual(r['prohibited'],[dict(operation='add',target='payments')])

    def test_synonyms(self):
        for phrase in ('appointments','rendez-vous','réservations','rezervimet'):
            self.assertEqual(self.result(phrase)['requested'][0]['target'],'bookings')

    def test_edit(self):
        self.assertEqual(self.result('Modifie les rapports',lang='fr')['requested'][0]['operation'],'edit')

    def test_publish(self):
        self.assertEqual(self.result('Publiko aplikacionin')['requested'][0]['operation'],'publish')

    def test_scoped_negation(self):
        r=self.result('Mos fshi porositë dhe klientët, por shto pagesat')
        self.assertEqual([x['target'] for x in r['prohibited']],['orders','clients'])
        self.assertEqual(r['requested'],[dict(operation='add',target='payments')])

    def test_remove_without(self):
        r=self.result('Remove tasks without login',lang='en')
        self.assertEqual(r['prohibited'],[dict(operation='add',target='login')])

    def test_verb_changes(self):
        r=self.result('Add search and update inventory then test payments',lang='en')
        self.assertEqual([x['operation'] for x in r['requested']],['add','edit','test'])

    def test_dedup(self):
        self.assertEqual(len(self.result('alerts and notifications')['requested']),1)

    def test_conflict(self):
        r=self.result('Add orders and delete orders',lang='en')
        self.assertEqual(r['issues'],[['conflict','orders']])
        self.assertEqual(r['requested'],[])

    def test_prohibited_conflict(self):
        self.assertEqual(self.result('shto njoftime, pa njoftime')['decision'],'clarify')

    def test_correction(self):
        r=self.result('Shto njoftime','Korrigjim, hiq njoftimet')
        self.assertEqual(r['requested'],[dict(operation='remove',target='notifications')])

    def test_uncertain(self):
        r=self.result('Maybe remove orders',lang='en')
        self.assertEqual(r['decision'],'clarify')
        self.assertFalse(r['requested'])

    def test_alternative(self):
        r=self.result('Shto detyra apo rezervime?')
        self.assertEqual(r['question'],'Cilin opsion dëshiron, detyra apo rezervime?')
        self.assertFalse(r['requested'])

    def test_follow(self):
        r=self.result('Remove tasks or orders?', 'orders',lang='en')
        self.assertEqual(r['requested'],[dict(operation='remove',target='orders')])

    def test_incomplete(self):
        self.assertEqual(self.result('Hiq')['decision'],'clarify')

    def test_incomplete_reply(self):
        r=self.result('Hiq','pagesat')
        self.assertEqual(r['requested'],[dict(operation='remove',target='payments')])

    def test_incomplete_negative(self):
        r=self.result('Do not delete','orders',lang='en')
        self.assertEqual(r['prohibited'],[dict(operation='remove',target='orders')])

    def test_multi_turn(self):
        r=self.result('Krijo app për Android me porosi', 'E dyta',brief=example())
        self.assertEqual(r['context']['known'],{'Platform':'Android','Storage':'Local'})
        self.assertEqual(r['requested'][-1]['target'],'orders')

    def test_feature_negation_does_not_exclude_platform(self):
        r=self.result('App without payments for Android',brief=example(),lang='en')
        self.assertEqual(r['context']['known'],{'Platform':'Android'})

    def test_french(self):
        r=self.result('Crée une application iOS avec recherche et commandes',brief=example(),lang='fr')
        self.assertEqual(r['context']['selected'],'Storage')
        self.assertIn('données',r['question'])

    def test_unsupported(self):
        for turns in ([],[''],['preorders'],['random'],['orders','nonsense'],['x'*1501],['x\x00']):
            self.assertEqual(reason(turns)['decision'],'abstain')

    def test_language(self):
        self.assertEqual(reason(['orders'],'de')['decision'],'abstain')

    def test_tamper(self):
        r=self.result('Shto klientë')
        r['certificate']['evidence'][0]['span']=[0,1]
        self.assertFalse(verify(['Shto klientë'],'sq',r))

    def test_replay(self):
        r=self.result('Shto klientë')
        self.assertFalse(verify(['Fshi klientë'],'sq',r))

    def test_negative_not_request(self):
        r=self.result('Ne pas supprimer les commandes',lang='fr')
        self.assertEqual(r['requested'],[])
        self.assertEqual(r['prohibited'],[dict(operation='remove',target='orders')])
