"""Provenance-pinned multilingual knowledge cards and separated evaluations."""
import collections
import json
import pathlib
import re
import unicodedata
from corpus import ROOT, KEY, audit_additions, build as build_v2, quality, read_verified, sha, words
from scale import LANGS, digest, require, validate_dataset

DIR=ROOT/'data/xsus-knowledge-v3'
V2_MANIFEST=ROOT/'data/xsus-corpus-v2/manifest.json'
BASE=ROOT/'data/xsus-progressive-corpus.json'


def clean_field(s):
    require(isinstance(s,str) and 0<len(s)<=600 and s==s.strip() and s==unicodedata.normalize('NFC',s),'Invalid knowledge field')
    require(not any(unicodedata.category(c) in ('Cc','Cs','Cf') for c in s),'Invalid knowledge field Unicode')
    require(not any(marker in s.casefold() for marker in ('question:','answer:')),'Reserved QA marker')
    return s


def qa_prompt(question): return 'Question: '+question+'\nAnswer: '


def parse(raw):
    cards=[]; ids=set(); partitions={}; langs=collections.defaultdict(set); prompts=set()
    for number,line in enumerate(raw.decode('utf-8',errors='strict').splitlines(),1):
        if not line or line.startswith('#'): continue
        a=line.split('\t'); require(len(a)==9,f'Invalid card row {number}')
        split,group,domain,lang,text,q,y,probe,alt=a
        require(split in ('train','eval') and KEY.fullmatch(group) and KEY.fullmatch(domain) and lang in LANGS,'Invalid card identity')
        require(partitions.get(group,split)==split,'Card topic crosses split'); partitions[group]=split
        rid=f'v3-{group}-{lang}'; require(rid not in ids,'Duplicate knowledge card'); ids.add(rid); langs[group].add(lang)
        q,y,probe,alt=map(clean_field,(q,y,probe,alt)); require(q.casefold()!=probe.casefold() and y.casefold()!=alt.casefold(),'Identical question/probe or choices')
        for p in (q,probe):
            k=(lang,' '.join(p.casefold().split())); require(k not in prompts,'Duplicate question or probe'); prompts.add(k)
        passage=quality(text); require(domain!='fiction' or re.search(r'(?<!\w)'+re.escape(y.casefold())+r'(?!\w)',passage.casefold()),'Fictional answer missing from passage')
        cards.append(dict(id=rid,split=split,topic=group,domain=domain,language=lang,text=passage,question=q,answer=y,probe=probe,distractor=alt))
        require(len(cards)<=2000,'Card count budget')
    require(cards and set(partitions.values())=={'train','eval'} and all(v==set(LANGS) for v in langs.values()),'Both splits and all three languages per topic required')
    return cards


def build(manifest_path=DIR/'manifest.json',cards_path=DIR/'cards.tsv'):
    meta=json.loads(pathlib.Path(manifest_path).read_text()); require(set(meta)=={'version','license','provenance','cardsSha256','baseDatasetSha256','legacyEvaluationSha256'} and meta['version']=='1.0.0' and meta['license']=='CC0-1.0' and meta['provenance']=='original-synthetic','Invalid knowledge manifest')
    prev,prev_audit=build_v2(V2_MANIFEST,BASE); base={k:prev[k] for k in ('training','evaluation')}
    require(prev_audit['datasetSha256']==meta['baseDatasetSha256'] and digest(base['evaluation'])==meta['legacyEvaluationSha256'],'Prior corpus identity mismatch')
    cards=parse(read_verified(pathlib.Path(cards_path),meta['cardsSha256']))
    def record(c,text): return dict(id=c['id'],language=c['language'],text=text,license=meta['license'],provenance=meta['provenance'],source='xsus-knowledge-v3',group='knowledge-v3-'+c['topic'])
    comparisons=audit_additions(base,[record(c,c['text']) for c in cards])
    tr=[record(c,c['text']+'\n'+qa_prompt(c['question'])+c['answer']) for c in cards if c['split']=='train']; held=[record(c,c['text']) for c in cards if c['split']=='eval']
    data=validate_dataset(dict(training=base['training']+tr,evaluation=base['evaluation']+held)); require(data['evaluation'][:len(base['evaluation'])]==base['evaluation'],'Legacy evaluation changed')
    # Questions withheld from tuning and BPE fitting must not appear verbatim anywhere in training.
    text='\n'.join(r['text'].casefold() for r in data['training']); require(not any(c['probe'].casefold() in text for c in cards),'Probe leaked into training')
    def stats(rs): return dict(records=len(rs),words=sum(len(words(r['text'])) for r in rs),utf8Bytes=sum(len(r['text'].encode()) for r in rs),languages=dict(sorted(collections.Counter(r['language'] for r in rs).items())))
    report=dict(experimental=True,productionReady=False,sourceDeclarationVerified=False,baseDatasetSha256=meta['baseDatasetSha256'],datasetSha256=digest(data),legacyEvaluationSha256=meta['legacyEvaluationSha256'],evaluationSha256=digest(data['evaluation']),cardsSha256=meta['cardsSha256'],baseTraining=stats(base['training']),addedTraining=stats(tr),training=stats(data['training']),legacyEvaluation=stats(base['evaluation']),newEvaluation=stats(held),evaluation=stats(data['evaluation']),topics={k:len({c['topic'] for c in cards if c['split']==k}) for k in ('train','eval')},knowledgeProbes={k:sum(c['split']==k for c in cards) for k in ('train','eval')},fictionalProbes={k:sum(c['split']==k and c['domain']=='fiction' for c in cards) for k in ('train','eval')},nearDuplicateComparisons=comparisons,notes='Original synthetic source declaration; lexical isolation only. Train-fact paraphrases intentionally refer to trained facts and answer strings. Held-out passages and their probes are excluded from training and tokenizer fitting; no semantic or human factual audit.')
    return data,cards,report
