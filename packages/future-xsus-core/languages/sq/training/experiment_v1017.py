"""Offline first Albanian causal Transformer, random weights and SQ-only data."""
import argparse
import hashlib
import json
from math import exp
from pathlib import Path
from time import perf_counter
import tomllib
import tracemalloc
import unicodedata

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.text.tokenizer import BOS,EOS,USER,ASSISTANT,BytePairTokenizer
from languages.en.training.experiment_v104 import fit,pretraining_rows
from ..models.checkpoint_v1017 import save,load

ROOT=Path(__file__).resolve().parents[1]


def norm(text):
    return ' '.join(unicodedata.normalize('NFC',text).casefold().split())


def datasets():
    manifest=tomllib.loads((ROOT/'data/manifests/v1017-pilot.toml').read_text())
    paths=('data/v1017-train.jsonl','evaluation/v1017-validation.jsonl','evaluation/v1017-holdout.jsonl')
    splits=[]
    for path in paths:
        raw=(ROOT/path).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=manifest['sha256'][path]: raise ValueError('corpus digest mismatch')
        splits.append([json.loads(line) for line in raw.decode('utf-8').splitlines()])
    if tuple(map(len,splits))!=tuple(manifest[key] for key in ('training_examples','validation_examples','holdout_examples')): raise ValueError('corpus count mismatch')
    seen=set(); ids=set(); targets=set()
    for rows in splits:
        for row in rows:
            if not all(isinstance(row[k],str) and norm(row[k]) for k in ('id','category','prompt','response')): raise ValueError('invalid row')
            history=row.get('history',[])
            if any(t['role'] not in ('user','assistant') or not isinstance(t['text'],str) or not norm(t['text']) for t in history): raise ValueError('invalid history')
            key=(norm(row['prompt']),tuple((t['role'],norm(t['text'])) for t in history))
            if row['id'] in ids or key in seen or norm(row['response']) in targets: raise ValueError('duplicate or overlapping content')
            ids.add(row['id']); seen.add(key); targets.add(norm(row['response']))
    return tuple(splits)


def tokenizer_for(rows):
    return BytePairTokenizer.train((text for row in rows for text in [row['prompt'],row['response'],*(t['text'] for t in row.get('history',[]))]),max_merges=128)


def prose_data(splits):
    manifest=tomllib.loads((ROOT/'data/manifests/v1017-pilot.toml').read_text())
    raw=(ROOT/'data/v1017-prose.jsonl').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=manifest['sha256']['data/v1017-prose.jsonl']: raise ValueError('prose digest mismatch')
    rows=[json.loads(line) for line in raw.decode('utf-8').splitlines()]
    count=manifest['prose_training_documents']; validation_count=manifest['prose_validation_documents']
    docs=[r['text'] for r in rows]
    excluded={norm(t) for split in splits for r in split for t in (r['prompt'],r['response'])}
    if len(docs)!=count+validation_count or len({r['id'] for r in rows})!=len(rows) or len(set(map(norm,docs)))!=len(docs) or set(map(norm,docs))&excluded: raise ValueError('prose overlap or count mismatch')
    return docs[:count],docs[count:]


def prompt_tokens(tokenizer,row):
    tokens=[BOS]
    for t in row.get('history',[]):
        tokens.extend([USER if t['role']=='user' else ASSISTANT,*tokenizer.encode(t['text'])])
        if t['role']=='assistant': tokens.append(EOS)
    return tokens+[USER,*tokenizer.encode(row['prompt']),ASSISTANT]


def encode(tokenizer,rows,context):
    result=[]
    for row in rows:
        p=prompt_tokens(tokenizer,row); targets=[*tokenizer.encode(row['response']),EOS]
        seq=p+targets
        if len(seq)-1>context: raise ValueError('example exceeds context')
        result.append((seq[:-1],seq[1:],[i>=len(p)-1 for i in range(len(seq)-1)]))
    return result


def evaluate(model,tokenizer,rows):
    total=count=correct=terms=generated=0; elapsed=first=0.; details=[]
    for row,(x,y,mask) in zip(rows,encode(tokenizer,rows,model.context),strict=True):
        loss,_=model.loss_and_gradients(x,y,mask,gradients=False)
        total+=loss*sum(mask); count+=sum(mask)
        prompt=prompt_tokens(tokenizer,row)
        start=perf_counter(); model.generate(prompt,1); first+=perf_counter()-start
        start=perf_counter(); tokens=model.generate(prompt,64); elapsed+=perf_counter()-start
        generated+=len(tokens)
        output=tokenizer.decode(tokens,errors='replace').strip()
        exact=norm(output)==norm(row['response']); match=all(norm(t) in norm(output) for t in row['required'])
        correct+=exact; terms+=match
        details.append({'id':row['id'],'output':output,'exact':exact,'required_terms':match})
    return {'loss_per_token':total/count,'perplexity':exp(total/count),'exact_matches':correct,'required_terms_present':terms,'cases':len(rows),'response_tokens':count,'tokens_per_second':generated/max(elapsed,1e-9),'mean_first_token_seconds':first/len(rows),'details':details}


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--output',type=Path,required=True); p.add_argument('--epochs',type=int,default=12); p.add_argument('--pretrain-epochs',type=int,default=0); a=p.parse_args(argv)
    if not 1<=a.epochs<=30 or not 0<=a.pretrain_epochs<=30 or a.output.exists() or a.output.resolve().is_relative_to(ROOT/'models'): p.error('new experimental output outside registry and bounded epochs required')
    train,val,test=datasets(); tokenizer=tokenizer_for(train)
    model=TransformerV10(tokenizer.vocab_size,context=256,width=64,ff=128,heads=4,layers=2)
    base=evaluate(model,tokenizer,test)
    tracemalloc.start(); pretraining=None
    if a.pretrain_epochs:
        prose,prose_val=prose_data((train,val,test))
        pretraining=fit(model,pretraining_rows(tokenizer,prose,model.context),pretraining_rows(tokenizer,prose_val,model.context),epochs=a.pretrain_epochs,patience=3)
    training=fit(model,encode(tokenizer,train,model.context),encode(tokenizer,val,model.context),epochs=a.epochs,patience=3)
    peak=tracemalloc.get_traced_memory()[1]; tracemalloc.stop()
    save(a.output,model,tokenizer); model,tokenizer=load(a.output); candidate=evaluate(model,tokenizer,test)
    report={'language':'sq','parameters':model.parameter_count,'vocabulary':tokenizer.vocab_size,'context':model.context,'layers':model.layers,'heads':model.heads,'training_rows':len(train),'validation_rows':len(val),'holdout_rows':len(test),'pretraining':pretraining,'training':training,'peak_traced_python_bytes':peak,'baseline_random':base,'candidate':candidate,'checkpoint_bytes':a.output.stat().st_size,'checkpoint_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'english_weights_used':False,'independent_annotation_verified':False,'production_authorized':False,'candidate_improved':candidate['loss_per_token']<base['loss_per_token'] and candidate['exact_matches']>base['exact_matches']}
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
