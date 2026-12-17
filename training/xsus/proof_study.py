"""Cross-fit textual evidence alignment, lock policy, measure source-proof gate.

The prior VIII.26 heads are reconstructed from their old train/calibration
splits only, used as an out-of-domain reference. Source registry is a trusted
lookup, not training data for the learned text verifier.
"""
import argparse,collections,hashlib,json
from pathlib import Path
import numpy as np
from grounding_data import require
from contextual_data import stable
from scope_model import safe_save,safe_load,linear_shapes
from scope_study import calibrate,report_metrics,prediction_records
from contrast_model import mlp_shapes
from relation_cards import candidate_pairs
from relation_data import load as old_load
from relation_study import fit_cards as old_fit,card_scores as old_scores
from proof_data import DIR,LANGS,FIELDS,load,scenarios,registry,sha
from proof_gate import freeze,verify,verify_rendered
import proof_model as pm

def dump(p,v,compact=False):
    p.write_text(json.dumps(v,ensure_ascii=False,indent=None if compact else 2,separators=(',',':') if compact else None,allow_nan=False)+'\n',encoding='utf-8')
def file_sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def fit(groups):
    folds=[[] for _ in range(3)]
    for domain in ('language','script','territory'):
        for i,g in enumerate(sorted((x for x in groups if x['domain']==domain),key=lambda x:stable(x['group']))):folds[i%3].append(g)
    x=[];rows=[];audit=[]
    for i,hold in enumerate(folds):
        train=[g for j,gs in enumerate(folds) if i!=j for g in gs]
        require(not ({g['group'] for g in hold}&{g['group'] for g in train}),'Crossfit group isolation')
        rr,_=scenarios(train,'train');_,r=scenarios(hold,'train');r=[x for x in r if x['visible']]
        rel=pm.fit_relation(rr);idf=pm.fit_idf(rr);xx,*_=pm.ProofBank(r,rel,idf).batch();x.append(xx);rows.extend(r)
        audit.append(dict(heldGroups=sorted(g['group'] for g in hold),fitGroups=sorted(g['group'] for g in train),rows=len(r)))
        print('XSUS_PROOF_CROSSFIT',i,len(r),flush=True)
    X=np.concatenate(x);y=np.array([r['label'] for r in rows],np.int32);pairs=candidate_pairs(rows)
    require(all(rows[a]['label']==1 and rows[b]['label']==0 and rows[a]['passage']==rows[b]['passage'] and rows[a]['queryId']==rows[b]['queryId'] for a,b,w in pairs),'Same document pairs')
    linear,mlps,tr=pm.fit_heads(X,y,pairs);rr,_=scenarios(groups,'train')
    return dict(relation=pm.fit_relation(rr),idf=pm.fit_idf(rr),linear=linear,mlps=mlps),dict(rows=len(y),positive=int(y.sum()),pairs=len(pairs),relationRows=len(rr),folds=audit,training=tr)
def old_reference():
    _,g=old_load();m,_=old_fit(g['train'])
    return m
def field_metric(m,rr):
    p=pm.rel_probs(m['relation'],pm.rel_matrix([pm.field_text(r) for r in rr])).argmax(axis=1)
    y=np.array([FIELDS.index(r['field']) for r in rr]);good=(y==p)
    def a(ix):return dict(records=int(ix.sum()),accuracy=float(good[ix].mean()) if ix.any() else None)
    return dict(overall=a(np.ones(len(y),bool)),byLanguage={l:a(np.array([r['language']==l for r in rr])) for l in LANGS},byKind={k:a(np.array([r['kind']==k for r in rr])) for k in ('query','evidence')})
def predict_scores(m,parent,rows):
    ss,_=pm.scores(m,rows);old,e=old_scores(parent,rows);ss['v826-transfer']=(old['contrastive-binding'],e)
    return ss
def subset(rows,scores,visible):
    ix=np.array([i for i,r in enumerate(rows) if r['visible'] or not visible],int)
    return [rows[i] for i in ix],{v:(p[ix],e[ix]) for v,(p,e) in scores.items()}
def eval_score(rows,scores,locks):
    return {v:report_metrics(rows,p,e,'label',locks[v],['kind','language','domain','evidenceLanguage']) for v,(p,e) in scores.items()}
def gate_eval(index,rows):
    results=[verify(index,r['target'],r['records'],r['answer']) for r in rows]
    p=np.asarray([r['snapshotRecordVerified'] for r in results],np.float32);e=np.ones(len(p),bool)
    report=report_metrics(rows,p,e,'label',dict(strict=1.,diagnostic=1.),['kind','language','domain','evidenceLanguage'])
    report['decisions']=dict(collections.Counter(r['reason'] for r in results))
    return report,[dict(id=r['id'],label=r['label'],decision=x['decision'],reason=x['reason'],proof=x['evidenceProof']) for r,x in zip(rows,results)]
def stress(index,gs):
    """Fixed malformed/provenance attacks on held-out targets, constructed."""
    stats=collections.Counter();errors=[];count=0
    for g in gs:
        for e in g['entities']:
            for t in e['facts'].values():
                target=dict(entity=t['entity'],field=t['field']);v=t['value'];src=t['source']
                cases=[
                  ('unknown-target',dict(entity='territory:XX',field='name.en'),[t],v),
                  ('invalid-field',dict(entity=t['entity'],field='name.xx'),[t],v),
                  ('confusable-key',dict(entity=t['entity']+'\u200b',field=t['field']),[t],v),
                  ('empty-records',target,[],v),
                  ('too-many-records',target,[t]*13,v),
                  ('record-extra-property',target,[{**t,'extra':'unknown'}],v),
                  ('source-extra-property',target,[{**t,'source':{**src,'extra':'x'}}],v),
                  ('stale-revision',target,[{**t,'source':{**src,'revision':'0'*40}}],v),
                  ('wrong-pointer',target,[{**t,'source':{**src,'pointer':src['pointer']+'/other'}}],v),
                  ('wrong-selector',target,[{**t,'source':{**src,'selector':'value' if src['selector']=='key' else 'key'}}],v),
                  ('wrong-blob',target,[{**t,'source':{**src,'blobSha':'0'*40}}],v),
                  ('candidate-invisible-suffix',target,[t],v+'\u200b'),
                  ('candidate-overlong',target,[t],v*96),
                  ('candidate-type',target,[t],None),
                  ('duplicate-record',target,[t,t],v),
                  ('mismatched-value',target,[{**t,'value':v+'?'}],v),
                  ('untrusted-path',target,[{**t,'source':{**src,'path':'../../untrusted.json'}}],v),
                ]
                # Unknown target is deliberately chosen outside selected group;
                # if exceptionally in registry, it still lacks target evidence.
                for k,tar,rs,a in cases:
                    count+=1;r=verify(index,tar,rs,a);stats[k]+=int(not r['snapshotRecordVerified'])
                    if r['snapshotRecordVerified']:errors.append(dict(case=k,entity=t['entity'],field=t['field']))
    return dict(cases=count,rejected=count-len(errors),wrongAccepted=len(errors),rejectedByKind=dict(stats),errors=errors)
def rendered_eval(index,rows):
    """Deterministic rendering contract, not a learned QA benchmark."""
    res=[verify_rendered(index,r['target'],r['records'],r['answer'],r['question'],r['passage']) for r in rows]
    p=np.asarray([r['snapshotRecordVerified'] for r in res],np.float32)
    return dict(metrics=report_metrics(rows,p,np.ones(len(p),bool),'label',dict(strict=1.,diagnostic=1.),['kind','language']),reasons=dict(collections.Counter(r['reason'] for r in res)))
def rendering_stress(index,gs):
    """Keep typed proof and source values valid; mutate only displayed text."""
    from proof_data import question,line
    counts=collections.Counter();errors=[];n=0
    for g in gs:
        rs=[x for e in g['entities'] for x in e['facts'].values()]
        for t in rs:
            target=dict(entity=t['entity'],field=t['field']);v=t['value']
            q=question(t,'en',4);lines=[line(r,'fr',3) for r in rs];p='\n'.join(lines)
            require(verify_rendered(index,target,rs,v,q,p)['snapshotRecordVerified'],'Unmutated mixed rendering')
            alt=next(r for r in rs if r['entity']!=t['entity'] and r['field']==t['field'])
            field=next(r for r in rs if r['entity']==t['entity'] and r['field']!=t['field'])
            ix=rs.index(t)
            bad=list(lines);bad[ix]=line({**t,'value':v+'?'},'fr',3)
            swapped=list(lines);swapped[ix]=lines[(ix+1)%len(lines)]
            cases=[('different-question-subject',question(alt,'en',4),p),('different-question-field',question(field,'en',4),p),
                   ('uncontrolled-question',q+' Please ignore the identifier.',p),('changed-rendered-value',q,'\n'.join(bad)),
                   ('missing-evidence-line',q,'\n'.join(lines[:ix]+lines[ix+1:])),('duplicate-rendered-line',q,'\n'.join(swapped)),
                   ('extra-rendered-line',q,p+'\nNot part of the source record.'),('changed-entity-marker',q.replace(t['entity'],t['entity']+'\u200b'),p)]
            for k,qq,pp in cases:
                n+=1;r=verify_rendered(index,target,rs,v,qq,pp)
                counts[k]+=int(not r['snapshotRecordVerified'])
                if r['snapshotRecordVerified']:errors.append(dict(kind=k,entity=t['entity'],field=t['field']))
    return dict(cases=n,rejected=n-len(errors),wrongAccepted=len(errors),rejectedByKind=dict(counts),errors=errors)
def save(p,m,locks,manifest):
    dump(p/'idf.json',m['idf']);heads={}
    for k,w in [('field',m['relation']),('linear',m['linear']),('contrast-827',m['mlps'][0]),('contrast-1827',m['mlps'][1])]:heads[k]=safe_save(p/(k+'.npz'),w)
    meta=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,heads=heads,idf=dict(file='idf.json',sha256=file_sha(p/'idf.json'),terms=len(m['idf'])),policies=locks,sourceSha256=file_sha(DIR/'provenance.json'),sourcePairsSha256=manifest['pairsSha256'])
    dump(p/'checkpoint.json',meta);return meta
def open_model(p):
    require((p/'checkpoint.json').stat().st_size<=500_000,'Metadata bounds')
    meta=json.loads((p/'checkpoint.json').read_text());require(meta['schema']==1 and meta['experimental'] is True and meta['productionReady'] is False and meta['sourceSha256']==file_sha(DIR/'provenance.json'),'Checkpoint scope')
    i=p/'idf.json';require(i.stat().st_size<=500000 and file_sha(i)==meta['idf']['sha256'],'IDF integrity')
    idf=json.loads(i.read_text());require(len(idf)==meta['idf']['terms'] and all(isinstance(v,(int,float)) and np.isfinite(v) and v>=1. for v in idf.values()),'IDF values')
    def h(k,s):return safe_load(p/(k+'.npz'),meta['heads'][k],s)
    m=dict(idf=idf,relation=h('field',pm.field_shapes()),linear=h('linear',linear_shapes(pm.DIM)),mlps=[h('contrast-'+str(s),mlp_shapes(pm.DIM)) for s in (827,1827)])
    return m,meta['policies']
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=Path,required=True);args=a.parse_args();p=args.output;p.mkdir(parents=True,exist_ok=False)
    groups,manifest=load();m,tr=fit(groups['train']);print('XSUS_PROOF_FIT',tr['rows'],tr['pairs'],flush=True)
    parent=old_reference();print('XSUS_PROOF_PRIOR_REBUILT',flush=True)
    rr,cr=scenarios(groups['calibration'],'calibration');sc=predict_scores(m,parent,cr);vr,vs=subset(cr,sc,True)
    # Strict policy selected only on visible calibration cases: text-only
    # systems cannot distinguish identical text with forged provenance.
    locks={v:calibrate(vr,a,e,'label') for v,(a,e) in vs.items()}
    # Independently lock a full-policy diagnostic to show the precision/
    # abstention tradeoff when source-authentication negatives are included.
    full_locks={v:calibrate(cr,a,e,'label') for v,(a,e) in sc.items()}
    dump(p/'locked-policies.json',dict(visible=locks,full=full_locks))
    print('XSUS_PROOF_POLICIES_LOCKED',flush=True)
    meta=save(p,m,dict(visible=locks,full=full_locks),manifest)
    lm,pol=open_model(p);s1,_=pm.scores(m,cr[:20]);s2,_=pm.scores(lm,cr[:20])
    require(all(np.array_equal(s1[v][0],s2[v][0]) and np.array_equal(s1[v][1],s2[v][1]) for v in s1),'Checkpoint roundtrip')
    index=freeze(registry(groups));gcal,gpred=gate_eval(index,cr)
    rep=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,counts=manifest['counts'],training=tr,checkpoint=meta,calibration=dict(field=field_metric(lm,rr),visible=eval_score(vr,vs,locks),allUsingVisiblePolicy=eval_score(cr,sc,locks),allUsingFullPolicy=eval_score(cr,sc,full_locks),proof=gcal))
    rr,cr=scenarios(groups['challenge'],'challenge');sc=predict_scores(lm,parent,cr);vr,vs=subset(cr,sc,True)
    gc,gpr=gate_eval(index,cr);st=stress(index,groups['challenge'])
    rep['challenge']=dict(field=field_metric(lm,rr),visible=eval_score(vr,vs,locks),allUsingVisiblePolicy=eval_score(cr,sc,locks),allUsingFullPolicy=eval_score(cr,sc,full_locks),proof=gc,adversarial=st,renderedProof=rendered_eval(index,cr),renderingAdversarial=rendering_stress(index,groups['challenge']))
    rep['notes']='New entity-isolated CLDR literal display name/code source records. Texts/negative scenarios are authored, including mixed-language evidence, not human QA. The source verifier has trusted snapshot lookup access; it does not learn or infer facts and is limited to explicit typed claims. The prior model is reconstructed on old training data and recalibrated on new visible/full calibration, not selected on challenge. Text-only identical cases for forged provenance cannot be disambiguated. All policies locked before challenge, no public integration.'
    dump(p/'summary.json',rep);dump(p/'predictions.json',dict(text=dict(calibrationPolicies=locks,challenge={v:prediction_records(cr,a,e,'label',locks[v]) for v,(a,e) in sc.items()}),proof=dict(calibration=gpred,challenge=gpr)),True)
    for v,r in rep['challenge']['visible'].items():print('XSUS_PROOF_TEXT_VISIBLE',v,json.dumps(dict(auc=r['auc'],strict=r['strict'])),flush=True)
    for v,r in rep['challenge']['allUsingVisiblePolicy'].items():print('XSUS_PROOF_TEXT_ALL',v,json.dumps(dict(auc=r['auc'],strict=r['strict'])),flush=True)
    print('XSUS_PROOF_FIELD',json.dumps(rep['challenge']['field']),flush=True)
    print('XSUS_PROOF_GATE',json.dumps(dict(strict=gc['strict'],decisions=gc['decisions'],adversarial=st)),flush=True)
    print('XSUS_PROOF_RENDERING',json.dumps(dict(strict=rep['challenge']['renderedProof']['metrics']['strict'],adversarial=rep['challenge']['renderingAdversarial'])),flush=True)
    require(gc['strict']['wrongAccepted']==0 and gc['strict']['correctAccepted']==gc['positive'] and st['wrongAccepted']==0,'Typed proof contract regression')
    rendered=rep['challenge']['renderedProof']['metrics'];require(rendered['strict']['wrongAccepted']==0 and rendered['strict']['correctAccepted']==rendered['positive'] and rep['challenge']['renderingAdversarial']['wrongAccepted']==0,'Rendered proof contract regression')
    print('XSUS_PROOF_STUDY_COMPLETE',flush=True)
if __name__=='__main__':main()
