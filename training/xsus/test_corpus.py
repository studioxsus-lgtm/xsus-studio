import copy
import json
import pathlib
import tempfile
import unittest
from corpus import ROOT, audit_additions, build, quality, sha
from scale import digest, load_dataset

BASE=ROOT/'data/xsus-progressive-corpus.json'
MANIFEST=ROOT/'data/xsus-corpus-v2/manifest.json'


class CorpusTests(unittest.TestCase):
    def fixture(self,tmp):
        manifest=json.loads(MANIFEST.read_text()); src=manifest['sources'][0]
        (tmp/src['path']).write_bytes((MANIFEST.parent/src['path']).read_bytes())
        path=tmp/'manifest.json'; path.write_text(json.dumps(manifest)); return path,manifest,src

    def test_seeded_corpus_integrity_and_balance(self):
        data,audit=build(MANIFEST,BASE); original=load_dataset(BASE)
        self.assertEqual(data['training'][:108],original['training']); self.assertEqual(data['evaluation'],original['evaluation'])
        self.assertEqual(audit['evaluationSha256'],digest(original['evaluation']))
        self.assertEqual(audit['datasetSha256'],digest({k:data[k] for k in ('training','evaluation')}))
        self.assertEqual((audit['training']['records'],audit['addedTraining']['records'],audit['topics'],audit['trilingualTopics']), (198,90,30,30))
        self.assertEqual(audit['training']['languages'],{'en':66,'fr':66,'sq':66}); self.assertEqual(len(audit['domains']),11)
        self.assertFalse(audit['productionReady']); self.assertFalse(audit['sourceDeclarationVerified'])
        self.assertEqual(build(MANIFEST,BASE),(data,audit))

    def test_source_integrity_tamper(self):
        with tempfile.TemporaryDirectory() as d:
            path,manifest,src=self.fixture(pathlib.Path(d)); (path.parent/src['path']).write_text('tampered')
            with self.assertRaisesRegex(ValueError,'checksum mismatch'): build(path,BASE)

    def test_original_and_frozen_eval_digests(self):
        with tempfile.TemporaryDirectory() as d:
            path,manifest,src=self.fixture(pathlib.Path(d))
            manifest['baseSha256']='0'*64; path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError,'checksum mismatch'): build(path,BASE)
            manifest['baseSha256']=sha(BASE.read_bytes()); manifest['evaluationSha256']='0'*64; path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError,'Protected evaluation digest'): build(path,BASE)

    def test_unknown_license_or_missing_declaration(self):
        with tempfile.TemporaryDirectory() as d:
            for k,value in [('license','unknown'),('provenance','scraped'),('authorization','')]:
                path,manifest,src=self.fixture(pathlib.Path(d)); src[k]=value; path.write_text(json.dumps(manifest))
                with self.assertRaises(ValueError): build(path,BASE)

    def test_manifest_path_escape_and_symlink(self):
        with tempfile.TemporaryDirectory() as d:
            tmp=pathlib.Path(d); inside=tmp/'inside'; inside.mkdir(); path,manifest,src=self.fixture(inside)
            outside=tmp/'external.tsv'; outside.write_bytes((inside/src['path']).read_bytes()); link=inside/'linked.tsv'; link.symlink_to(outside)
            for name in ('../external.tsv','linked.tsv',str(outside)):
                src['path']=name; path.write_text(json.dumps(manifest))
                with self.assertRaises(ValueError): build(path,BASE)

    def test_quality_nontrivial_and_control_checks(self):
        for bad in ('short',('word '*40),('word1 word2 word3 '*25),'This apparently ordinary sentence deliberately contains a contact address test@example.com along with several other distinct words to exercise the guard correctly.','This is a distinct enough passage about a small workshop with several different materials and an unexpected \u202e control inside the text.'):
            with self.assertRaises(ValueError): quality(bad)
        example='Një mjeshtër përgatiti një karrige të vogël me dru të thatë dhe kontrolloi çdo nyje para se ta vendoste pranë dritares.'
        self.assertEqual(quality(example),example)

    def test_exact_and_lexical_near_duplicate_across_splits(self):
        text='A museum guide carefully checked the written descriptions beside the old collection and corrected several dates before the gallery opened to visitors.'
        base={'training':[],'evaluation':[dict(id='heldout',text=text)]}
        with self.assertRaisesRegex(ValueError,'Exact duplicate'): audit_additions(base,[dict(id='copy',text=text.upper()+'!')])
        with self.assertRaisesRegex(ValueError,'Near duplicate'): audit_additions(base,[dict(id='copy',text=text.replace('carefully','quietly')+' Later the doors were painted blue.')])
        distinct='At the riverbank researchers counted migrating birds before breakfast and recorded wind direction in notebooks while the sun rose above distant hills.'
        audit_additions(base,[dict(id='new',text=distinct)])
        with self.assertRaisesRegex(ValueError,'Exact duplicate'): audit_additions(base,[dict(id='new',text=distinct),dict(id='new2',text=distinct)])

    def test_jsonl_source_and_duplicate_source(self):
        with tempfile.TemporaryDirectory() as d:
            tmp=pathlib.Path(d); path,manifest,src=self.fixture(tmp)
            t='The rehearsal was moved to a smaller room after the organizer inspected several available venues and discussed their acoustic properties with the musicians.'
            raw=(json.dumps(dict(id='rehearsal-en',topic='rehearsal',domain='music',language='en',text=t))+'\n').encode(); (tmp/'extra.jsonl').write_bytes(raw)
            extra=copy.deepcopy(src); extra.update(id='extra',path='extra.jsonl',format='jsonl-v1',sha256=sha(raw)); manifest['sources'].append(extra); path.write_text(json.dumps(manifest))
            data,audit=build(path,BASE); self.assertEqual(audit['addedTraining']['records'],91); self.assertEqual(data['training'][-1]['group'],'corpus-v2-rehearsal')
            extra['id']=src['id']; path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError,'Invalid source ID'): build(path,BASE)


if __name__=='__main__': unittest.main()
