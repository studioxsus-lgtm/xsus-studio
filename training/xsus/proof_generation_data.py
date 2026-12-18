"""Pinned ProofWriter mirror, independent theory-family split; no old benchmark."""
import collections,hashlib,json,re,urllib.request
from pathlib import Path
from grounding_data import ROOT,require
from contextual_data import stable,norm
from proof_generation_model import VAR,atom,parse_rule,compile_theory
DIR=ROOT/'data/xsus-proof-generation-v22'
REV='ea98110c48c674c3f8c2b35b4c6b66b2146f7f8e'
BASE='https://huggingface.co/datasets/alexdeath53/proofwriter-source/resolve/'+REV+'/'
FILES={'train':('OWA-depth-3/train.parquet',4816,26875962,'d0aa84364fb262ac8dad1685cc27f48b45593cda66852cbcbcd706ddb2527c20'),
       'dev':('OWA-depth-5/dev.parquet',482,7371060,'3cd392b44a6cc411d03a5f60bd5fe6b7f1fdf23181c3053878f01e86d5a8aeff'),
       'test':('OWA-depth-5/test.parquet',948,17103054,'1524d918062615efb4cc25252187502e8ffdffcc8a39aeb7fb050a4730f08698')}
SPLITS={'train':'train','dev':'calibration','test':'challenge'}
LIMITS={'train':150,'dev':40,'test':100}
FAMILIES=('AttNeg','AttNoneg','RelNeg','RelNoneg')
def digest(v):return hashlib.sha256(json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode()).hexdigest()
def get_sources(root):
    root.mkdir(parents=True,exist_ok=True)
    for k,(p,_,size,_) in FILES.items():
        with urllib.request.urlopen(BASE+p,timeout=120) as r:b=r.read(size+1)
        (root/(k+'.parquet')).write_bytes(b)
def read_raw(root,k):
    import pyarrow.parquet as pq
    p,n,size,sha=FILES[k];f=root/(k+'.parquet')
    require(f.stat().st_size==size and hashlib.sha256(f.read_bytes()).hexdigest()==sha,'Pinned source checksum')
    source=pq.ParquetFile(f);require(source.metadata.num_rows==n,'Source counts')
    rows=[]
    for b in source.iter_batches(batch_size=64,columns=['id','theory','triples','rules','questions']):
        for x in b.to_pylist():
            x['family']=x['id'].split('-')[0];require(x['family'] in FAMILIES,'Source family')
            x['key']=digest(sorted(norm(t) for t in x['theory'].split('.') if t.strip()))
            # Keep formal annotations solely for parsing audit; never solver input.
            r=[]
            for q,v in json.loads(x['questions']).items():
                label=str(v['answer']).lower();require(label in ('true','false','unknown'),'OWA label')
                if k=='train' and v['QDep']>3:continue
                r.append(dict(id=q,question=v['question'],label=label,depth=v['QDep'],representation=v['representation']))
            x['questions']=r
            x['triples']=json.loads(x['triples']);x['rules']=json.loads(x['rules'])
            x['split']=SPLITS[k];rows.append(x)
    require(len({x['id'] for x in rows})==n,'Source IDs')
    return rows
def select(root):
    raw={k:read_raw(root,k) for k in FILES};seen=set();out={};audit={}
    for k in ('test','dev','train'):
        selected=[];exclude=0
        for fam in FAMILIES:
            rs=sorted([x for x in raw[k] if x['family']==fam],key=lambda x:stable('v832:'+x['id']))
            picked=0
            for x in rs:
                if x['key'] in seen:exclude+=1;continue
                selected.append(x);seen.add(x['key']);picked+=1
                if picked==LIMITS[k]:break
            require(picked==LIMITS[k],'Enough independent theories')
        out[SPLITS[k]]=selected
        qs=[q for x in selected for q in x['questions']]
        audit[SPLITS[k]]=dict(theories=len(selected),questions=len(qs),exactDuplicatesSkipped=exclude,byFamily=dict(collections.Counter(x['family'] for x in selected)),byLabel=dict(collections.Counter(q['label'] for q in qs)),depths=dict(collections.Counter(str(q['depth']) for q in qs)),digest=digest(selected))
    require(len({x['key'] for rs in out.values() for x in rs})==sum(len(rs) for rs in out.values()),'Theory disjointness')
    return out,dict(revision=REV,sourceFiles={k:dict(url=BASE+p,rows=n,bytes=size,sha256=sha) for k,(p,n,size,sha) in FILES.items()},selection=audit)
def formal_atom(t):
    # This pinned OWA source retains ~ in rule-body notation; its semantics
    # are explicit negative evidence (paper Appendix A.2), not CWA absence.
    x=re.findall(r'"([^"\\]+)"',t.replace('\\"','"'))
    require(len(x)==4 and x[3] in ('+','-','~'),'Formal source atom')
    return tuple(VAR if y in ('someone','something') else y.lower() for y in x[:3])+(x[3]=='+',)
def formal_rule(t):
    parts=[formal_atom(v) for v in re.findall(r'\([^()]*\)',t) if len(re.findall(r'"([^"\\]+)"',v.replace('\\"','"')))==4]
    require(len(parts)>=2,'Formal source rule')
    return tuple(parts[:-1]),parts[-1]
def parse_audit(r):
    # Diagnostic only, independently compare controlled compiler output to
    # source representations. No fallback or selection based on audit.
    facts,rules=compile_theory(r['theory'])
    ff=collections.Counter(formal_atom(x['representation']) for x in r['triples'].values())
    rr=collections.Counter((tuple(sorted(b)),h) for b,h in (formal_rule(x['representation']) for x in r['rules'].values()))
    actual=collections.Counter((tuple(sorted(b)),h) for b,h in rules.values())
    return dict(factMatch=collections.Counter(facts.values())==ff,ruleMatch=actual==rr,
                questions=sum(atom(x['question'],variable=False)==formal_atom(x['representation']) for x in r['questions']))
