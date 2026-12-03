"""Albanian CC0 pretraining experiment with fixed-tokenizer comparison."""
import argparse
import hashlib
import json
from math import log
from pathlib import Path
import tomllib
import tracemalloc

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.text.tokenizer import BytePairTokenizer
from languages.en.training.experiment_v104 import fit,pretraining_rows
from .experiment_v1017 import ROOT,datasets,prose_data,tokenizer_for,encode,evaluate,norm
from ..data.preparation.licensed_corpus_v1018 import key,ALLOWED,EXCLUDE
from ..models.checkpoint_v1017 import load,save


def licensed_data(splits):
    manifest=tomllib.loads((ROOT/'data/manifests/v1018-common-voice.toml').read_text())
    docs=[]; seen_lines=set(); seen=set()
    for split,prefix in (('train','training'),('validation','validation')):
        path=f'data/v1018-cv-{split}.jsonl'; raw=(ROOT/path).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=manifest['sha256'][path]: raise ValueError('licensed corpus digest mismatch')
        rows=[json.loads(line) for line in raw.decode('utf-8').splitlines()]
        if len(rows)!=manifest[f'{prefix}_sentences'] or sum(len(r['text'].split()) for r in rows)!=manifest[f'{prefix}_words']: raise ValueError('licensed corpus count mismatch')
        part=[]
        for r in rows:
            text=r['text']; fingerprint=key(text); line=r['source_line']
            if type(line) is not int or line<1 or line in seen_lines or fingerprint in seen or not ALLOWED.fullmatch(text) or EXCLUDE.search(text): raise ValueError('invalid or duplicate source row')
            seen_lines.add(line); seen.add(fingerprint); part.append(text)
        docs.append(part)
    old_train,old_val=prose_data(splits)
    excluded={key(t) for t in old_train+old_val+[t for rows in splits for r in rows for t in (r['prompt'],r['response'],*(x['text'] for x in r.get('history',[])))]}
    if seen&excluded: raise ValueError('overlap with earlier data')
    return tuple(docs)


def corpus_loss(model,tokenizer,docs):
    rows=pretraining_rows(tokenizer,docs,model.context)
    count=sum(sum(mask) for _,_,mask in rows)
    return sum(model.loss_and_gradients(x,y,mask,gradients=False)[0]*sum(mask) for x,y,mask in rows)/count


def refit_tokenizer(train,cv_train,prose,merges):
    texts=cv_train+prose+[t for r in train for t in (r['prompt'],r['response'],*(x['text'] for x in r.get('history',[])))]
    return BytePairTokenizer.train(texts,max_merges=merges)


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=Path,required=True); p.add_argument('--pretrain-epochs',type=int,default=3); p.add_argument('--sft-epochs',type=int,default=12); p.add_argument('--new-merges',type=int,default=0); a=p.parse_args(argv)
    if not 1<=a.pretrain_epochs<=10 or not 1<=a.sft_epochs<=30 or not 0<=a.new_merges<=1024 or a.output.exists() or a.output.resolve().is_relative_to(ROOT/'models'): p.error('new experimental output outside registry and bounded epochs required')
    splits=datasets(); train,val,test=splits; cv_train,cv_val=licensed_data(splits); prose,prose_val=prose_data(splits)
    baseline,tokenizer=load(ROOT/'evaluation/v1017-sq-prose-experimental.npz')
    if tokenizer!=tokenizer_for(train): raise ValueError('baseline tokenizer mismatch')
    baseline_tokenizer=tokenizer
    if a.new_merges:
        tokenizer=refit_tokenizer(train,cv_train,prose,a.new_merges)
    model=TransformerV10(tokenizer.vocab_size,context=baseline.context,width=baseline.width,ff=baseline.ff,heads=baseline.heads,layers=baseline.layers)
    baseline_loss=corpus_loss(baseline,baseline_tokenizer,cv_val)
    tracemalloc.start()
    pretraining=fit(model,pretraining_rows(tokenizer,cv_train+prose,model.context),pretraining_rows(tokenizer,cv_val+prose_val,model.context),epochs=a.pretrain_epochs,patience=2)
    selected_prose_loss=corpus_loss(model,tokenizer,cv_val)
    sft=fit(model,encode(tokenizer,train,model.context),encode(tokenizer,val,model.context),epochs=a.sft_epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    save(a.output,model,tokenizer); model,tokenizer=load(a.output)
    prior=evaluate(baseline,baseline_tokenizer,test); candidate=evaluate(model,tokenizer,test)
    byte_count=sum(len(r['response'].encode())+1 for r in test)
    for metric in (prior,candidate): metric['bits_per_response_byte_plus_eos']=metric['loss_per_token']*metric['response_tokens']/(log(2)*byte_count)
    report={'language':'sq','parameters':model.parameter_count,'vocabulary':tokenizer.vocab_size,'licensed_train':len(cv_train),'licensed_validation':len(cv_val),'pretraining_documents':len(cv_train+prose),'validation_documents':len(cv_val+prose_val),'sft_rows':len(train),'sft_validation_rows':len(val),'pretraining':pretraining,'training':sft,'baseline':prior,'candidate':candidate,'licensed_validation_loss':{'baseline':baseline_loss,'after_pretraining':selected_prose_loss,'after_sft':corpus_loss(model,tokenizer,cv_val)},'checkpoint_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'checkpoint_bytes':a.output.stat().st_size,'peak_traced_python_bytes':peak,'english_weights_used':False,'independent_annotation_verified':False,'semantic_contamination_excluded':False,'production_authorized':False,'candidate_improved':candidate['loss_per_token']<=prior['loss_per_token'] and candidate['exact_matches']>prior['exact_matches'] and candidate['required_terms_present']>=prior['required_terms_present']}
    report['tokenizer_refitted']=bool(a.new_merges)
    report['candidate_improved']=candidate['bits_per_response_byte_plus_eos']<=prior['bits_per_response_byte_plus_eos'] and candidate['exact_matches']>prior['exact_matches'] and candidate['required_terms_present']>=prior['required_terms_present']
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
