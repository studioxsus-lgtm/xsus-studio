import json
import pathlib
import tempfile
import unittest
import torch
from scale import ByteBPE, Config, Decoder, LANGS, digest, load_dataset, run, validate_dataset, windows

ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=load_dataset(ROOT/'data/xsus-progressive-corpus.json')

class ScalingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        torch.set_num_threads(2)
        cls.tok=ByteBPE.train(DATA['training'])
        cls.small={k:[next(r for r in rows if r['language']==l) for l in LANGS] for k,rows in DATA.items()}
        cls.config=Config(context=16,width=16,heads=2,layers=2,ff=32)
        cls.plan=dict(epochs=2,batch=4,lr=0.003,seed=42,device='cpu',precision='fp32',threads=2)

    def test_exact_repository_tokenizer(self):
        original=json.loads((ROOT/'data/xsus-progressive-checkpoint.json').read_text())['tokenizer']
        self.assertEqual(self.tok.merges,original['merges'])
        self.assertEqual(digest(DATA),'180661f0846c14eed745db3b8f25f315c0957ff1d99b49219ae459c74bc2c97b')
        self.assertEqual(len(self.tok.vocab),355)

    def test_unicode(self):
        for s in ('Një çështje','élève','e\u0301','👩‍🔬','  \n\t','日本語'):
            self.assertEqual(self.tok.decode(self.tok.encode(s)),s)
        with self.assertRaises(ValueError): ByteBPE([[999,3]])

    def test_causal_prefix(self):
        m=Decoder(self.config).eval(); l=torch.tensor([0])
        with torch.no_grad():
            a=m(torch.tensor([[0,100,101]]),l); b=m(torch.tensor([[0,100,101,102,103]]),l)
        torch.testing.assert_close(a,b[:,:3],atol=1e-6,rtol=1e-5)
        self.assertTrue(torch.isneginf(a[:,:,0]).all())

    def test_windows(self):
        rows=windows(DATA['training'],self.tok,64)
        self.assertEqual(sum(len(y) for _,y,_ in rows),4985)
        self.assertEqual(sum(y.count(1) for _,y,_ in rows),108)
        self.assertTrue(all(len(x)==len(y)<=64 for x,y,_ in rows))

    def test_dataset_rejects_leakage_and_license(self):
        import copy
        for change in ('text','license','group'):
            d=copy.deepcopy(self.small)
            if change=='text': d['evaluation'][0]['text']=d['training'][0]['text'].upper()+'!'
            elif change=='license': d['training'][0]['license']='unknown'
            else: d['training'][0]['group']=d['evaluation'][0]['group']='shared'
            with self.assertRaises(ValueError): validate_dataset(d)

    def test_jsonl(self):
        with tempfile.TemporaryDirectory() as d:
            path=pathlib.Path(d)/'data.jsonl'; path.write_text(''.join(json.dumps(dict(split=k,**r),ensure_ascii=False)+'\n' for k,rows in self.small.items() for r in rows),encoding='utf-8')
            self.assertEqual(load_dataset(path),self.small)

    def test_cpu_resume_equivalence(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=pathlib.Path(d)/'full',pathlib.Path(d)/'resumed'
            full=run(self.small,self.config,self.plan,a)
            run(self.small,self.config,self.plan,b,stop_after=1)
            with self.assertRaises(ValueError): run(self.small,self.config,{**self.plan,'lr':0.004},b,resume=True)
            resumed=run(self.small,self.config,self.plan,b,resume=True)
            x,y=[torch.load(p/'state.pt',weights_only=True,map_location='cpu') for p in (a,b)]
            self.assertEqual(full['trainingLoss'],resumed['trainingLoss']); self.assertEqual(x['step'],y['step'])
            self.assertEqual(x['identity'],y['identity']); self.assertTrue(all(torch.equal(t,y['model'][k]) for k,t in x['model'].items()))
            for k,s in x['optimizer']['state'].items():
                for name,t in s.items(): self.assertTrue(torch.equal(t,y['optimizer']['state'][k][name]))
            self.assertEqual(full['evaluation'],resumed['evaluation'])
            self.assertFalse(resumed['gpuExecuted']); self.assertFalse(resumed['productionReady'])

    @unittest.skipIf(torch.cuda.is_available(),'CUDA is available')
    def test_cuda_does_not_fall_back(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaisesRegex(ValueError,'CUDA requested but unavailable'): run(self.small,self.config,{**self.plan,'device':'cuda'},d)

if __name__=='__main__': unittest.main()
