"""Fail-closed evidence verification for an explicitly typed snapshot claim.

The caller supplies untrusted records, not an authority for source truth.
The verifier compares against a separately loaded, pinned trusted registry.
The answer remains review-only; this is deliberately not general NLP.
"""
from proof_data import safe_key,valid_value,FIELDS,REVISION
from types import MappingProxyType
from collections.abc import Mapping
from grounding_data import require
def open_registry():
    from proof_data import load,registry
    groups,_=load();return freeze(registry(groups))

def freeze(index):
    require(isinstance(index,dict) and 0<len(index)<=5000,'Registry bounds')
    # Copy nested fields; caller mutations cannot change the trusted state.
    return MappingProxyType({k:MappingProxyType({**r,'source':MappingProxyType(dict(r['source']))}) for k,r in index.items()})
def verify(index,target,records,candidate):
    def out(reason,proof=None):
        return dict(experimental=True,productionReady=False,sourceTruthVerified=False,snapshotRecordVerified=proof is not None,decision='review-only' if proof is not None else 'abstain',reason=reason,evidenceProof=proof,generatedAnswer=None)
    if type(target) is not dict or set(target)!= {'entity','field'} or not safe_key(target['entity']) or not isinstance(target['field'],str) or target['field'] not in FIELDS or not valid_value(candidate):
        return out('malformed-target')
    key=(target['entity'],target['field'])
    if key not in index:return out('unknown-target')
    if not isinstance(records,list) or not 1<=len(records)<=12:return out('evidence-bounds')
    seen={}
    for r in records:
        if type(r) is not dict or set(r)!= {'entity','field','value','source'} or not safe_key(r['entity']) or not isinstance(r['field'],str) or r['field'] not in FIELDS or not valid_value(r['value']):return out('malformed-record')
        s=r['source']
        if type(s) is not dict or set(s)!= {'revision','path','blobSha','pointer','selector'} or any(not isinstance(v,str) or not 1<=len(v)<=300 for v in s.values()):return out('malformed-provenance')
        k=(r['entity'],r['field'])
        if k in seen:return out('conflicting-record' if r['value']!=seen[k]['value'] else 'duplicate-record')
        seen[k]=r
    # Authenticate every supplied record. A valid target cannot launder
    # unrelated forged evidence or a conflicting row elsewhere in the input.
    for k,r in seen.items():
        trusted=index.get(k)
        if trusted is None:return out('unknown-evidence')
        if r['source']!=dict(trusted['source']):return out('source-mismatch')
        if r['value']!=trusted['value']:return out('snapshot-value-mismatch')
    if key not in seen:return out('missing-target')
    if candidate!=seen[key]['value']:return out('candidate-mismatch')
    r=seen[key]
    return out('verified-snapshot-record',dict(entity=r['entity'],field=r['field'],value=r['value'],source=dict(r['source'])))

def verify_rendered(index,target,records,candidate,question,passage):
    """Bind the proof to the exact supported rendering of query and records.

    Closed grammar by design. Arbitrary paraphrases/free prose abstain; the
    learned model is a separate review tool, not a way to bypass this check.
    """
    base=verify(index,target,records,candidate)
    if not base['snapshotRecordVerified']:return base
    def reject(reason):
        return {**base,'snapshotRecordVerified':False,'decision':'abstain','reason':reason,'evidenceProof':None}
    if not isinstance(question,str) or not 1<=len(question)<=500 or not isinstance(passage,str) or not 1<=len(passage)<=3000:return reject('rendering-bounds')
    from proof_data import question as render_question,line,LANGS
    t=next(r for r in records if r['entity']==target['entity'] and r['field']==target['field'])
    if question not in {render_question(t,l,s) for l in LANGS for s in range(5)}:return reject('question-binding-mismatch')
    lines=passage.split('\n')
    if len(lines)!=len(records) or any(not x for x in lines):return reject('passage-record-count')
    allowed=[{line(r,l,s) for l in LANGS for s in range(5)} for r in records]
    matched=set()
    for x in lines:
        ix=[i for i,v in enumerate(allowed) if x in v]
        if len(ix)!=1 or ix[0] in matched:return reject('passage-binding-mismatch')
        matched.add(ix[0])
    if len(matched)!=len(records):return reject('passage-binding-mismatch')
    return {**base,'reason':'verified-rendered-snapshot-record'}
