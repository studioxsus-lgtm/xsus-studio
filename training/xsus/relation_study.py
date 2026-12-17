"""Experimental multilingual grounded query-relation alignment, frozen holdout."""
import argparse,hashlib,json
from pathlib import Path
import numpy as np
from grounding_data import require
from contextual_data import stable
from scope_model import safe_save,safe_load,linear_shapes
from scope_study import calibrate,report_metrics,prediction_records
from contrast_model import mlp_shapes
from relation_data import DIR,load,LANGS
from relation_cards import build,candidate_pairs,RELATIONS
import relation_model as cm
import relation_ud as um

def dump(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def fit_cards(groups):
    folds=[[] for _ in range(3)]
    for domain in ('currency','unit'):
        for i,g in enumerate(sorted((g for g in groups if g['domain']==domain),key=lambda g:stable(g['group']))):folds[i%3].append(g)
    rows=[];xx=[];audit=[]
    for i,hold in enumerate(folds):
        train=[g for j,f in enumerate(folds) if i!=j for g in f];rr,_=build(train,'train');_,r=build(hold,'train')
        require(not ({g['group'] for g in train}&{g['group'] for g in hold}),'Group crossfit')
        rel=cm.fit_relation(rr);idf=cm.idf_fit(rr);x,*_=cm.CardBank(r,rel,idf).batch();xx.append(x);rows.extend(r)
        audit.append(dict(heldGroups=sorted(g['group'] for g in hold),fitGroups=sorted(g['group'] for g in train),rows=len(r)))
        print('XSUS_RELATION_CROSSFIT',i,len(r),flush=True)
    x=np.concatenate(xx);y=np.array([r['label'] for r in rows],np.int32);pairs=candidate_pairs(rows)
    linear,mlps,tr=cm.fit_heads(x,y,pairs)
    rr,_=build(groups,'train')
    return dict(relation=cm.fit_relation(rr),idf=cm.idf_fit(rr),linear=linear,mlps=mlps),dict(rows=len(y),positive=int(y.sum()),pairs=len(pairs),relationRows=len(rr),folds=audit,training=tr)
def card_scores(m,rows):
    x,e,l,h=cm.CardBank(rows,m['relation'],m['idf']).batch()
    return cm.head_scores(m,x,e,l,h),e
def compare_rel(m,rows):
    pred=cm.rel_probs(m['relation'],cm.rel_matrix([cm.rel_text(r) for r in rows])).argmax(axis=1)
    y=np.asarray([RELATIONS.index(r['relation']) for r in rows]);correct=pred==y
    def a(ix):return dict(records=int(ix.sum()),accuracy=float(correct[ix].mean()) if ix.any() else None)
    return dict(overall=a(np.ones(len(y),bool)),byLanguage={l:a(np.array([r['language']==l for r in rows])) for l in LANGS},byKind={k:a(np.array([r['kind']==k for r in rows])) for k in ('query','evidence')})
def pair_accuracy(rows,p):
    pp=candidate_pairs(rows);w=sum(float(p[a]>p[b])+.5*float(p[a]==p[b]) for a,b,_ in pp)
    return dict(pairs=len(pp),winsWithHalfTies=w,accuracy=w/len(pp) if pp else None)
def card_report(rows,ps,e,locks):
    out={};pred={}
    for v,p in ps.items():
        out[v]=report_metrics(rows,p,e,'label',locks[v],['kind','language','source','relation'])
        out[v]['pairRanking']=pair_accuracy(rows,p);pred[v]=prediction_records(rows,p,e,'label',locks[v])
    return out,pred
def save(p,card,ud,locks):
    dump(p/'idf.json',card['idf']);heads={}
    for k,m in [('relation',card['relation']),('binding-linear',card['linear']),('binding-826',card['mlps'][0]),('binding-1826',card['mlps'][1]),('ud-dense',ud['dense']),('ud-context',ud['context']),('ud-contrast',ud['contrast'])]:heads[k]=safe_save(p/(k+'.npz'),m)
    meta=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,heads=heads,idf=dict(file='idf.json',sha256=sha(p/'idf.json'),terms=len(card['idf'])),policies=locks,sourceSha256=sha(DIR/'provenance.json'))
    dump(p/'checkpoint.json',meta)
    return meta
def open_model(p):
    require((p/'checkpoint.json').stat().st_size<=500_000,'Metadata bounds')
    m=json.loads((p/'checkpoint.json').read_text());require(m['schema']==1 and m['experimental'] is True and m['productionReady'] is False and m['sourceSha256']==sha(DIR/'provenance.json'),'Checkpoint scope')
    i=p/'idf.json';require(i.stat().st_size<=500_000 and sha(i)==m['idf']['sha256'],'IDF integrity')
    idf=json.loads(i.read_text());require(len(idf)==m['idf']['terms'] and all(isinstance(v,(int,float)) and np.isfinite(v) and v>=1. for v in idf.values()),'IDF values')
    def h(k,s):return safe_load(p/(k+'.npz'),m['heads'][k],s)
    c=dict(idf=idf,relation=h('relation',cm.rel_shapes()),linear=h('binding-linear',linear_shapes(cm.DIM)),mlps=[h('binding-'+str(s),mlp_shapes(cm.DIM)) for s in (826,1826)])
    u=dict(dense=h('ud-dense',linear_shapes(um.DIM)),context=h('ud-context',um.sparse_shapes()),contrast=h('ud-contrast',um.sparse_shapes()))
    return c,u,m['policies']
def predict_card(state,question,passage,answer):
    require(isinstance(question,str) and 0<len(question)<=500 and isinstance(answer,str) and 0<len(answer)<=95 and isinstance(passage,str) and len(passage)<=3000,'Card runtime bounds')
    card,_,locks=state;ps,e=card_scores(card,[dict(question=question,passage=passage,answer=answer)])
    s=float(ps['contrastive-binding'][0]);accepted=bool(e[0] and s>=locks['card']['contrastive-binding']['strict'])
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,score=s,evidenceCandidate=answer if accepted else None,decision='review-only' if accepted else 'abstain')
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--output',type=Path,required=True);args=a.parse_args();p=args.output;p.mkdir(parents=True,exist_ok=False)
    ud,facts=load();card,ct=fit_cards(facts['train']);print('XSUS_CARD_FIT',ct['rows'],ct['pairs'],flush=True)
    u,ut=um.fit(um.queries(ud['train']));print('XSUS_UD_FIT',json.dumps(ut),flush=True)
    rr,cr=build(facts['calibration'],'calibration');ps,e=card_scores(card,cr);cl={v:calibrate(cr,s,e,'label') for v,s in ps.items()}
    ul,uc,up=um.evaluate(u,um.queries(ud['calibration']))
    locks=dict(card=cl,ud=ul);dump(p/'locked-policies.json',locks)
    print('XSUS_RELATION_POLICIES_LOCKED',flush=True)
    ccal,cp=card_report(cr,ps,e,cl);rcal=compare_rel(card,rr)
    meta=save(p,card,u,locks)
    loaded=open_model(p);s2,e2=card_scores(loaded[0],cr[:20]);s1,e1=card_scores(card,cr[:20]);require(np.array_equal(e1,e2) and all(np.array_equal(s1[v],s2[v]) for v in s1),'Checkpoint roundtrip')
    qq=um.queries(ud['calibration'])[:10];r0,_=um.candidate_rows(qq);s1=um.scores(u,r0);s2=um.scores(loaded[1],r0);require(all(np.array_equal(s1[v],s2[v]) for v in s1),'UD roundtrip')
    rr,cr=build(facts['challenge'],'challenge');ps,e=card_scores(loaded[0],cr);cch,cpr=card_report(cr,ps,e,cl)
    _,uch,upr=um.evaluate(loaded[1],um.queries(ud['challenge']),ul)
    rep=dict(schema=1,experimental=True,productionReady=False,sourceTruthVerified=False,counts=json.loads((DIR/'provenance.json').read_text())['counts'],training=dict(cards=ct,ud=ut),checkpoint=meta,relation=dict(calibration=rcal,challenge=compare_rel(loaded[0],rr)),card=dict(calibration=ccal,challenge=cch),ud=dict(calibration=uc,challenge=uch),notes='UD direct annotated syntactic roles, not semantic entailment; CLDR source-derived values and authored language patterns/negatives, not independently human-labelled QA. FR grouped by document/block proxy; SQ author-isolated small challenge. Review only; no public deployment. All thresholds fixed on calibration.')
    dump(p/'summary.json',rep);dump(p/'predictions.json',dict(card=dict(calibration=cp,challenge=cpr),ud=dict(calibration=up,challenge=upr)))
    for v,r in cch.items():print('XSUS_CARD_CHALLENGE',v,json.dumps(dict(auc=r['auc'],ranking=r['pairRanking'],strict=r['strict'])),flush=True)
    for v,r in uch.items():print('XSUS_UD_CHALLENGE',v,json.dumps(r['metrics']),flush=True)
    print('XSUS_RELATION_CLASSIFICATION',json.dumps(rep['relation']['challenge']),flush=True)
    print('XSUS_RELATION_STUDY_COMPLETE',flush=True)
if __name__=='__main__':main()
