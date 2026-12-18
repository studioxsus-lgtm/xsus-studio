import copy
import unittest
import unicodedata
from formalization_model import compile_input, reason, verify, MAX_ATOMS
from formalization_study import REJECT, gold_closure, world
import random

class MultilingualFormalizationTests(unittest.TestCase):
    def assertLabel(self,t,q,lang,label):
        out=reason(t,q,lang)
        self.assertEqual(out['label'],label,out)
        self.assertTrue(verify(t,q,lang,out['certificate']))
        self.assertFalse(out['productionReady'])
        self.assertFalse(out['sourceTruthVerified'])
        return out['certificate']

    def test_native_english(self):
        self.assertLabel('Alice is calm. If X is calm then X is ready.','Alice is ready?','en','true')

    def test_native_albanian(self):
        self.assertLabel('Arta është e qetë. Nëse X është e qetë atëherë X është e gatshme.','Arta është e gatshme?','sq','true')

    def test_native_french(self):
        self.assertLabel('Léa est calme. Si X est calme alors X est prête.','Léa est prête?','fr','true')

    def test_masculine_variants(self):
        self.assertLabel('Beni është i kujdesshëm. Nëse X është i kujdesshëm atëherë X është i fortë.','Beni është i fortë?','sq','true')
        self.assertLabel('Alain est prudent. Si X est prudent alors X est fort.','Alain est fort?','fr','true')

    def test_explicit_mixed_sentences(self):
        t='Arta is calm. Besa është aktive. Arta connaît Besa. Si X est calme et Y est active et X connaît Y alors X aide Y.'
        out=reason(t,'Arta ndihmon Besa?','auto')
        self.assertEqual(out['label'],'true')
        self.assertEqual(out['sourceLanguages'],[['s1','en'],['s2','sq'],['s3','fr'],['s4','fr']])
        self.assertEqual(out['queryLanguage'],'sq')
        self.assertTrue(verify(t,'Arta ndihmon Besa?','auto',out['certificate']))

    def test_unary_translation_invariance(self):
        triples=[('Arta is calm. If X is calm then X is ready.','Arta is ready?','en'),
            ('Arta është e qetë. Nëse X është e qetë atëherë X është e gatshme.','Arta është e gatshme?','sq'),
            ('Arta est calme. Si X est calme alors X est prête.','Arta est prête?','fr')]
        certs=[self.assertLabel(t,q,l,'true') for t,q,l in triples]
        self.assertEqual(len({c['formalSha256'] for c in certs}),1)
        self.assertEqual(len({c['inputSha256'] for c in certs}),3)
        self.assertEqual(certs[0]['proofs'],certs[1]['proofs'])
        self.assertEqual(certs[0]['proofs'],certs[2]['proofs'])

    def test_binary_two_variable_binding(self):
        t='Arta is calm. Besa is active. Arta knows Besa. If X is calm and Y is active and X knows Y then X helps Y.'
        cert=self.assertLabel(t,'Arta helps Besa?','en','true')
        self.assertEqual(cert['proofs']['true'][-1]['binding'],{'?x':'Arta','?y':'Besa'})
        self.assertLabel(t,'Besa helps Arta?','en','unknown')

    def test_two_variable_no_converse(self):
        t='Arta njeh Besa. Nëse X njeh Y atëherë X ndihmon Y.'
        self.assertLabel(t,'Besa ndihmon Arta?','sq','unknown')

    def test_same_variable_requires_same_entity(self):
        t='Arta knows Besa. If X knows X then X is calm.'
        self.assertLabel(t,'Arta is calm?','en','unknown')
        self.assertLabel(t+' Arta knows Arta.','Arta is calm?','en','true')

    def test_constant_pivot(self):
        t='Arta connaît Chloé. Chloé voit Besa. Si X connaît Chloé et Chloé voit Y alors X aide Y.'
        self.assertLabel(t,'Arta aide Besa?','fr','true')

    def test_negative_antecedent(self):
        t='Arta nuk është e lodhur. Nëse X nuk është e lodhur atëherë X është aktive.'
        self.assertLabel(t,'Arta është aktive?','sq','true')
        self.assertLabel(t.replace('Arta nuk është','Arta është'),'Arta është aktive?','sq','unknown')

    def test_explicit_negative_relation(self):
        self.assertLabel('Arta n’aide pas Besa.','Arta aide Besa?','fr','false')
        self.assertLabel('Arta nuk i beson Besa.','Arta i beson Besa?','sq','false')
        self.assertLabel('Arta does not trust Besa.','Arta trusts Besa?','en','false')

    def test_negative_query(self):
        self.assertLabel('Arta is calm.','Arta is not calm?','en','false')
        self.assertLabel('Arta is not calm.','Arta is not calm?','en','true')

    def test_open_world_is_not_false(self):
        self.assertLabel('Arta est calme.','Arta est prête?','fr','unknown')

    def test_conflict_without_explosion(self):
        t='Arta is calm. Arta is not calm.'
        cert=self.assertLabel(t,'Arta is calm?','en','conflict')
        self.assertEqual(set(cert['proofs']),{'true','false'})
        self.assertLabel(t,'Arta is ready?','en','unknown')

    def test_cyclic_rules_no_self_support(self):
        t='Arta is calm. If X is happy then X is ready. If X is ready then X is happy.'
        self.assertLabel(t,'Arta is ready?','en','unknown')
        self.assertLabel(t+' Arta is happy.','Arta is ready?','en','true')

    def test_incomplete_and_exact_budget(self):
        t='Arta is calm. If X is calm then X is ready.'
        self.assertEqual(reason(t,'Arta is ready?','en',0)['decision'],'abstain')
        self.assertEqual(reason(t,'Arta is ready?','en',1)['label'],'true')
        self.assertEqual(reason('Arta is calm.','Arta is calm?','en',0)['label'],'true')

    def test_no_positive_certificate_before_conflict_check(self):
        t='Arta is calm. Arta is active. If X is active then X is not calm.'
        self.assertEqual(reason(t,'Arta is calm?','en',0)['decision'],'abstain')

    def test_authored_rejections(self):
        for lang,t,q in REJECT:
            with self.subTest(lang=lang,t=t,q=q):
                self.assertEqual(reason(t,q,lang)['decision'],'abstain')

    def test_bad_types_and_modes(self):
        for t,q,l,b in ((None,'Arta is calm?','en',5),('Arta is calm.',[], 'en',5),
                        ('Arta is calm.','Arta is calm?',[],5),('Arta is calm.','Arta is calm?','de',5),
                        ('Arta is calm.','Arta is calm?','en',True),('Arta is calm.','Arta is calm?','en',MAX_ATOMS+1)):
            self.assertEqual(reason(t,q,l,b)['decision'],'abstain')

    def test_unicode_normalization_not_accent_stripping(self):
        t='Léa est calme.';q='Léa est calme?'
        a=self.assertLabel(t,q,'fr','true')
        b=self.assertLabel(unicodedata.normalize('NFD',t),q,'fr','true')
        self.assertEqual(a['formalSha256'],b['formalSha256'])
        self.assertNotEqual(a['inputSha256'],b['inputSha256'])
        self.assertLabel(t,'Lea est calme?','fr','unknown')
        self.assertEqual(reason('Arta est prete.','Arta est prête?','fr')['decision'],'abstain')

    def test_strict_name_identity_and_no_pronouns(self):
        # A capitalized pronoun must not become a fresh proper name.
        for t,q,l in [('Arta is calm. She is ready.','Arta is ready?','en'),
                      ('Arta është e qetë. Ajo është aktive.','Arta është aktive?','sq'),
                      ('Arta est calme. Elle est active.','Arta est active?','fr'),
                      ('Arta is calm. she is ready.','Arta is ready?','en')]:
            self.assertEqual(reason(t,q,l)['decision'],'abstain')
        self.assertEqual(reason('Arta is calm.','arta is calm?','en')['decision'],'abstain')

    def test_bounds_no_facts_and_unbound_variables(self):
        for t in ('If X is calm then X is ready.','Arta is calm. If X is calm then Y is active.',
                  'X is calm.','Arta is calm.'*65):
            self.assertEqual(reason(t,'Arta is calm?','en')['decision'],'abstain')

    def test_domain_bound(self):
        t=' '.join('Z'+chr(97+i)+' is calm.' for i in range(21))
        self.assertEqual(reason(t,'Za is calm?','en')['decision'],'abstain')

    def test_duplicate_premise_rejected(self):
        self.assertEqual(reason('Arta is calm. If X is calm and X is calm then X is ready.','Arta is ready?','en')['decision'],'abstain')

    def test_tampered_proof_node(self):
        t='Arta is calm. If X is calm then X is ready.';q='Arta is ready?'
        c=self.assertLabel(t,q,'en','true')
        for field,value in [('source','s1'),('binding',{'?x':'Besa'}),('premises',[]),('atom',['Arta','ready',None,False])]:
            bad=copy.deepcopy(c);bad['proofs']['true'][-1][field]=value
            self.assertFalse(verify(t,q,'en',bad))

    def test_exact_closure_rejects_extra_fact(self):
        t='Arta is calm.';q='Arta is ready?';c=self.assertLabel(t,q,'en','unknown')
        c['closure'].append(['Arta','kind',None,True]);c['applications']+=1
        self.assertFalse(verify(t,q,'en',c))

    def test_unknown_requires_full_closure(self):
        t='Arta is calm. If X is calm then X is ready.';q='Arta is ready?'
        c=self.assertLabel(t,q,'en','true');c['label']='unknown';c['proofs']={};c['closure']=[['Arta','calm',None,True]];c['applications']=0
        self.assertFalse(verify(t,q,'en',c))

    def test_tampered_application_count(self):
        t='Arta is calm.';q='Arta is calm?';c=self.assertLabel(t,q,'en','true')
        c['applications']=1
        self.assertFalse(verify(t,q,'en',c))

    def test_certificate_bound_to_input_and_mode(self):
        t='Arta is calm.';q='Arta is calm?';c=self.assertLabel(t,q,'en','true')
        for tt,qq,ll in ((t+' ',q,'en'),(t,'Arta is not calm?','en'),(t,q,'auto')):
            self.assertFalse(verify(tt,qq,ll,c))

    def test_malformed_certificate(self):
        t='Arta is calm.';q='Arta is calm?'
        for c in (None,[],{'label':'true'}):
            self.assertFalse(verify(t,q,'en',c))

    def test_independent_join_oracle(self):
        rng=random.Random(921)
        for i in range(32):
            exp=('true','false','unknown','conflict')[i//8]
            stm,q,_=world(rng,i,exp)
            gold=gold_closure(stm);opposite=(*q[:3],not q[3])
            self.assertEqual((q in gold,opposite in gold),(exp in ('true','conflict'),exp in ('false','conflict')))

if __name__=='__main__':unittest.main()
