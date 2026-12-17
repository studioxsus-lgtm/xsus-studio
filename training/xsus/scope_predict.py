"""Checksum-verified offline scope and claim review. No authoritative answer."""
import argparse,json
from pathlib import Path
import numpy as np
from grounding_data import require
from contextual_data import LANGS
from domain_eval import load_models
from scope_data import DIR,audit
from scope_model import (POLICIES,LEX_DIM,FEATURE_DIM,gate_shapes,linear_shapes,mlp_shapes,
                         safe_load,claim_features)
from scope_study import GATES,CLAIMS,SEEDS,gate_scores,claim_scores
def open_study(parentdir,studydir):
    p=parentdir/'fit.json';q=studydir/'summary.json'
    require(0<p.stat().st_size<=100000 and 0<q.stat().st_size<=2_000_000,'Report bounds')
    parent=json.loads(p.read_text());r=json.loads(q.read_text())
    require(r['schema']==1 and r['experimental'] is True and r['productionReady'] is False and r['sourceTruthVerified'] is False and r['parent']==parent and r['audit']==audit()==json.loads((DIR/'audit.json').read_text()),'Study provenance')
    models,relation=load_models(parentdir,parent);enc={k:models[k] for k in ('parent','hard')}
    gates={v:safe_load(studydir/r['gateModels'][v]['file'],r['gateModels'][v],gate_shapes(v=='hybrid-gate')) for v in ('text-gate','hybrid-gate')}
    claims={v:safe_load(studydir/r['claimModels'][v]['file'],r['claimModels'][v],linear_shapes(LEX_DIM if v=='lexical-logistic' else FEATURE_DIM)) for v in ('lexical-logistic','hybrid-logistic')}
    claims['hybrid-mlp']=[safe_load(studydir/r['claimModels'][f'hybrid-mlp-{s}']['file'],r['claimModels'][f'hybrid-mlp-{s}'],mlp_shapes()) for s in SEEDS]
    policies={kind:{v:{k:r[kind][v]['policy'][k] for k in ('strict','diagnostic')} for v in variants} for kind,variants in [('gate',GATES),('claim',CLAIMS)]}
    require(all(p in POLICIES for d in policies.values() for v in d.values() for p in v.values()),'Unknown threshold')
    return relation,enc,gates,claims,policies

def predict(study,question,language,document,document_language,answer=None,gate_variant='hybrid-gate',claim_variant='hybrid-mlp'):
    rel,enc,gates,claims,policies=study
    require(gate_variant in GATES and claim_variant in CLAIMS and language in LANGS and document_language in LANGS,'Model or language contract')
    require(isinstance(question,str) and 0<len(question)<=500 and question.strip() and isinstance(document,str) and 0<len(document)<=2000 and document.strip(),'Input bounds')
    require(answer is None or isinstance(answer,str) and 0<len(answer)<=150 and answer.strip(),'Proposed answer bounds')
    row=dict(question=question,document=document,language=language,documentLanguage=document_language)
    gp=float(gate_scores([row],rel,gates)[gate_variant][0]);gpol=policies['gate'][gate_variant]
    elig=gp>=gpol['strict'];gd=dict(variant=gate_variant,score=gp,catalogEligibleForReview=bool(elig),route='catalog-review-only' if elig else 'outside-catalog-or-uncertain',diagnosticOnly=bool(gp>=gpol['diagnostic']))
    cd=None
    if answer is not None:
        x,e=claim_features([dict(question=question,passage=document,answer=answer)],enc)
        cp=float(claim_scores(x,e,claims)[claim_variant][0]);policy=policies['claim'][claim_variant]
        accept=bool(e[0] and cp>=policy['strict'])
        cd=dict(variant=claim_variant,proposedAnswer=answer,score=cp,exactSpan=bool(e[0]),supportedCandidateForReview=answer if accept else None,diagnosticOnly=bool(e[0] and cp>=policy['diagnostic']),reason='experimental-extractive-candidate' if accept else 'abstain')
    return dict(experimental=True,productionReady=False,sourceTruthVerified=False,generatedAnswer=None,catalogGate=gd,claim=cd)
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--parent',required=True,type=Path);a.add_argument('--study',required=True,type=Path);a.add_argument('--input',required=True,type=Path);args=a.parse_args()
    require(0<args.input.stat().st_size<=20000,'Input file bounds');row=json.loads(args.input.read_text())
    require(isinstance(row,dict) and set(row)<=set(('question','language','document','document_language','answer','gate_variant','claim_variant')) and all(k in row for k in ('question','language','document','document_language')),'Input JSON contract')
    print(json.dumps(predict(open_study(args.parent,args.study),**row),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
