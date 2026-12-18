"""Train bounded rule-priority policy, evaluate open-world proof generation."""
import argparse,collections,copy,json,tempfile
from pathlib import Path
import numpy as np
from grounding_data import require
from contextual_data import stable
from alignment_model import fit_head
from scope_model import safe_save,safe_load,linear_shapes
from proof_generation_data import DIR,select,get_sources,parse_audit
from proof_generation_model import (DIM,compile_theory,atom,grounded,goal_dist,opposite,feats,solve,verified_result,verify_proof,verify_saturation,as_atom)
BUDGET=12
def dump(p,v):p.write_text(json.dumps(v,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
def fit_policy(rows):
    require(rows and all(r['split']=='train' for r in rows),'Training split only')
    xs=[];ys=[];questions=0;states=0
    # Fixed hash order, bounded to 2400 nontrivial source-independent proofs.
    qlist=sorted([(r,q) for r in rows for q in r['questions']],key=lambda z:stable(z[0]['id']+':'+z[1]['id']))
    for r,q in qlist:
        if questions>=2400:break
        text=r['theory'];question=q['question']
        try:exact=solve(text,question)
        except ValueError:continue
        if exact['label'] not in ('true','false') or not exact['depth'] or exact['depth']>3:continue
        proof=exact['proofs'][exact['label']]
        facts,rules=compile_theory(text);goal=atom(question,variable=False);gr=grounded(facts,rules,goal);dist=goal_dist(gr,goal)
        known=set(facts.values());questions+=1
        for node in proof:
            if node['fact'] is not None:continue
            k,c=node['rule'],node['binding'];h=as_atom(node['atom'])
            candidates=[g for g in gr if g[3] in dist and g[3] not in known and all(a in known for a in g[2])]
            pos=[g for g in candidates if (g[0],g[1],g[3])==(k,c,h)]
            if h in known:continue
            require(len(pos)==1,'Training proof priority')
            neg=[g for g in candidates if g!=pos[0]]
            if neg:
                states+=1
                for g in [pos[0],*neg]:
                    xs.append(feats(g,goal,known,dist));ys.append(int(g==pos[0]))
            known.add(h)
    require(xs,'Priority supervision')
    head=fit_head(np.asarray(xs,np.float32),np.asarray(ys,np.int32))
    return head,dict(theories=len(rows),generatedTrainingProofs=questions,rankingStates=states,ruleCandidates=len(ys),positiveCandidates=sum(ys),sourceLabelsUsed=False,maxGeneratedProofDepth=3)
def record(r,q,head):
    text=r['theory'];question=q['question'];result=dict(id=r['id']+':'+q['id'],family=r['family'],depth=q['depth'],expected=q['label'],policies={})
    for policy in ('exact','fifo','goal','learned'):
        try:
            x=solve(text,question,None if policy=='exact' else BUDGET,policy,head)
            cert=verified_result(text,question,x)
            verified_proofs={k:verify_proof(text,question,p,k) for k,p in x['proofs'].items()}
            result['policies'][policy]=dict(label=x['label'],certificate=cert,applications=x['applications'],proofFound=q['label'] in verified_proofs and verified_proofs[q['label']],proofCount=len(verified_proofs),allProofsValid=all(verified_proofs.values()),generatedDepth=x['depth'],saturated=x['saturated'])
            if policy=='exact':
                # Independent replay rejects a fabricated root/provenance.
                result['proofs']=x['proofs'];result['scope']=x['scope']
                result['known']=x['known']
                if x['proofs']:
                    key=sorted(x['proofs'])[0];bad=copy.deepcopy(x['proofs'][key]);bad[-1]['atom'][3]=not bad[-1]['atom'][3]
                    result['tamperRejected']=not verify_proof(text,question,bad,key)
                else:result['tamperRejected']=None
        except ValueError:
            result['policies'][policy]=dict(label='unsupported',certificate=False,applications=0,proofFound=False,proofCount=0,allProofsValid=False,generatedDepth=None,saturated=False)
    return result
def summarize(rows):
    out={}
    for v in ('exact','fifo','goal','learned'):
        rr=[(r,r['policies'][v]) for r in rows];n=len(rr);known=[(r,p) for r,p in rr if r['expected']!='unknown']
        out[v]=dict(questions=n,certifiedCorrect=sum(p['certificate'] and p['label']==r['expected'] for r,p in rr),
                    certifiedWrong=sum(p['certificate'] and p['label']!=r['expected'] for r,p in rr),
                    incomplete=sum(p['label']=='incomplete' for _,p in rr),unsupported=sum(p['label']=='unsupported' for _,p in rr),
                    proofableQuestions=len(known),verifiedCorrectProofs=sum(p['proofFound'] for _,p in known),
                    proofCount=sum(p['proofCount'] for _,p in rr),invalidProofQuestions=sum(p['proofCount']>0 and not p['allProofsValid'] for _,p in rr),
                    meanApplications=float(np.mean([p['applications'] for _,p in rr])))
        deep=[(r,p) for r,p in known if r['depth']>=4];out[v]['deepProofable']=len(deep);out[v]['deepVerifiedProofs']=sum(p['proofFound'] for _,p in deep)
    out['tamperRejected']=sum(r.get('tamperRejected') is True for r in rows);out['tamperControls']=sum(r.get('tamperRejected') is not None for r in rows)
    out['byDepth']={}
    for d in sorted({r['depth'] for r in rows}):
        rr=[r for r in rows if r['depth']==d and r['expected']!='unknown']
        if rr:out['byDepth'][str(d)]=dict(proofable=len(rr),**{v:sum(r['policies'][v]['proofFound'] for r in rr) for v in ('exact','fifo','goal','learned')})
    return out
def evaluate(rows,head):
    out=[];audit=collections.Counter()
    for r in rows:
        try:
            a=parse_audit(r);audit['factTheories']+=a['factMatch'];audit['ruleTheories']+=a['ruleMatch'];audit['questions']+=a['questions']
        except ValueError:audit['unsupportedTheories']+=1
        for q in r['questions']:out.append(record(r,q,head))
    return out,dict(audit)
def run(rows,audit,d):
    d.mkdir(parents=True,exist_ok=False)
    h,training=fit_policy(rows['train']);m=safe_save(d/'priority.npz',h);h=safe_load(d/'priority.npz',m,linear_shapes(DIM))
    print('FIT',json.dumps(training),flush=True)
    # Fixed budget and policies before evaluating held-out splits. No promotion.
    dump(d/'policy.json',dict(budget=BUDGET,experimental=True,productionReady=False,sourceTruthVerified=False))
    result=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,sourceAudit=audit,training=training,model=m,budget=BUDGET,results={},parsing={})
    pred={}
    for split in ('calibration','challenge'):
        rr,pa=evaluate(rows[split],h);pred[split]=rr;result['results'][split]=summarize(rr);result['parsing'][split]=pa
        print(split,json.dumps(result['results'][split]),'PARSE',json.dumps(pa),flush=True)
    result['notes']='Synthetic English controlled grammar, explicit negation and finite Horn rules under OWA. Facts and rules supplied, not real-world truth or open natural-language QA. Source formal annotation used only for parse audit. Generated proofs use source text, no annotated proof inputs. Trained priority labels from generated depth <=3 proofs; alternative rules are weak ranking negatives. Fixed budget 12; incomplete queries never certified unknown. No production authorization.'
    dump(d/'summary.json',result)
    # Store metrics and generated proof structure using canonical token hashes,
    # not source text or formal annotations in the published prediction file.
    from hashlib import sha256
    def hide(a):return sha256(json.dumps(a,separators=(',',':')).encode()).hexdigest()
    for rs in pred.values():
        for r in rs:
            r.pop('known',None)
            if 'proofs' in r:
                for p in r['proofs'].values():
                    for n in p:
                        n['atom']=hide(n['atom']);n['premises']=[hide(a) for a in n['premises']]
                        n['binding']=hide(n['binding']) if n['binding'] is not None else None
    dump(d/'predictions.json',pred)
def main():
    a=argparse.ArgumentParser();a.add_argument('--root',type=Path);a.add_argument('--download',action='store_true');a.add_argument('--output',required=True,type=Path);v=a.parse_args()
    require(bool(v.root)^v.download,'Select sources')
    if v.download:
        with tempfile.TemporaryDirectory() as t:root=Path(t);get_sources(root);rows,audit=select(root)
    else:rows,audit=select(v.root)
    require(audit==json.loads((DIR/'provenance.json').read_text()),'Pinned selection')
    run(rows,audit,v.output)
if __name__=='__main__':main()
