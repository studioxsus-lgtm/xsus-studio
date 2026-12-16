"""VIII.20 fixed source-topic holdouts and development-only replay of VIII.19."""
import collections
import hashlib
import json
import pathlib
from grounding_data import LANGS,ROOT,DIR as OLD,build as prior,make_row,exact_span,digest,require,WORD
DIR=ROOT/'data/xsus-evidence-v10'

def with_distractor(text,gold,other,reverse=False):
    if gold is not None and exact_span(other,gold) is not None:
        return text
    p=other+' '+text if reverse else text+' '+other
    return p if gold is None or exact_span(p,gold) is not None else text

def new_rows(topics):
    output={}
    for split in ('calibration','challenge'):
        ts=[t for t in topics if t['split']==split];rows=[]
        for i,t in enumerate(ts):
            for l,(p,q,qp,g,missing,rival) in t['cards'].items():
                a,b=(ts[(i+1)%len(ts)],ts[(i+2)%len(ts)])
                noise=a['cards'][l][0];noise2=b['cards'][l][0]
                off=exact_span(p,g);require(off is not None and len(WORD.findall(g))<=5 and exact_span(p,rival) is None,'Invalid source label '+t['id']+' '+l)
                conflict=p[:off[0]]+rival+p[off[1]:]
                # Same exact passage + unrelated sourced passage; source truth is not checked by the model.
                # Contradiction is a synthetic mutation of one claim, not the publisher's statement.
                cases=[('direct',with_distractor(p,g,noise,i%2==0),q,g),
                       ('paraphrase',with_distractor(p,g,noise,i%2==0),qp,g),
                       ('distractor-shift',with_distractor(p,g,noise2,i%2!=0),q,g),
                       ('missing',with_distractor(p,None,noise,i%2==0),missing,None),
                       ('removed',noise+' '+noise2,q,None),
                       ('contradiction',(p+' '+conflict if i%2==0 else conflict+' '+p),q,None)]
                for task,text,question,gold in cases:
                    row=make_row(f'v10-{split}-{t["id"]}-{l}-{task}',t['id'],split,l,text,question,gold,'source-context',task,t['source'])
                    row['originalLanguage']=t['nativeLanguage'];row['originalTreatment']=t['nativeTreatment'];row['evidenceClaim']=p if gold else None;row['sources']=[t['source'],a['source'],b['source']];rows.append(row)
        output[split]=rows
    return output

def development_rows():
    manifests=[json.loads((OLD/f).read_text())['topics'] for f in ('source-facts.json','transfer-facts.json')]
    old=sorted([t for ts in manifests for t in ts],key=lambda t:hashlib.sha256(t['id'].encode()).hexdigest())
    # Previously scored factual sets are now development only, not independent test.
    dev={}
    for split,topics in [('rankTrain',old[:18]),('verifyTrain',old[18:])]:
      rows=[]
      for i,t in enumerate(topics):
        for l,(p,q,qp,g,missing) in t['cards'].items():
            noise=topics[(i+1)%len(topics)]['cards'][l][0];noise2=topics[(i+2)%len(topics)]['cards'][l][0]
            options=[('direct',with_distractor(p,g,noise,i%2==0),q,g),('paraphrase',with_distractor(p,g,noise,i%2==0),qp,g),('distractor-shift',with_distractor(p,g,noise2,i%2!=0),q,g),('missing',with_distractor(p,None,noise,i%2==0),missing,None),('removed',noise+' '+noise2,q,None)]
            # Rival is another development value, avoiding duplicated or malformed answers.
            span=exact_span(p,g);rival=topics[(i+3)%len(topics)]['cards'][l][3]
            if span and exact_span(p,rival) is None and rival.casefold()!=g.casefold():
                cf=p[:span[0]]+rival+p[span[1]:];options.append(('contradiction',p+' '+cf,q,None))
            for task,text,question,gold in options:
                r=make_row('dev-'+t['id']+'-'+l+'-'+task,t['id'],split,l,text,question,gold,'development-source',task,t['source']);rows.append(r)
      dev[split]=rows
    oldparts,old_audit=prior()
    # Disjoint fictional worlds in ranker/verifier training; no fresh evaluation rows.
    for r in oldparts['train']:
        k='verifyTrain' if int(hashlib.sha256(r['group'].encode()).hexdigest(),16)%5==0 else 'rankTrain'
        dev[k].append({**r,'split':k})
    return dev,old,old_audit

def build():
    raw=(DIR/'source-cards.json').read_bytes();manifest=json.loads(raw);topics=manifest['topics'];dev,old,old_audit=development_rows()
    ids={t['id'] for t in old};urls={t['source'] for t in old}
    for t in topics:
        require(t['id'] not in ids and t['source'] not in urls and t['source'].startswith('https://') and set(t['cards'])==set(LANGS),'Topic or provenance overlap')
        ids.add(t['id']);urls.add(t['source'])
        require(t['nativeLanguage'] in LANGS and len(t['cards'][t['nativeLanguage']][0].split())<=25,'Source excerpt budget')
    parts={**dev,**new_rows(topics)}
    require(len(parts['calibration'])==108 and len(parts['challenge'])==216,'Fresh source count')
    groups={};ids=set()
    for split,rows in parts.items():
        for r in rows:
            require(r['id'] not in ids and r['split']==split and groups.get(r['group'],split)==split,'Split isolation')
            ids.add(r['id']);groups[r['group']]=split
            if r['answer'] is not None:require(exact_span(r['passage'],r['answer'])==(r['start'],r['end']),'Evidence offset')
    audit=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,manifestSha256=hashlib.sha256(raw).hexdigest(),priorAuditSha256=digest(old_audit),splits={k:dict(records=len(v),topics=len({x['group'] for x in v if x['kind'] in ('development-source','source-context')}),groups=len({x['group'] for x in v}),answerable=sum(x['answer'] is not None for x in v),languages=dict(collections.Counter(x['language'] for x in v)),sha256=digest(v)) for k,v in parts.items()},notes='Previously scored VIII.19 source data reused for development only; fresh source groups separate. Each fresh topic includes original-language short source excerpt (some edited), authored translations, direct/paraphrase/distractor/unsupported/removed/conflicting views. The contradictory variants are synthetic. Groups rather than rows are independent evaluation units; no human audit.')
    return parts,audit
if __name__=='__main__':print(json.dumps(build()[1],ensure_ascii=False,indent=2))
