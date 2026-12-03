"""Language-neutral offline gradient accumulation and prose rehearsal.

No corpus, checkpoint or learned vocabulary is shared between languages.
"""
import hashlib
import json
from math import isfinite
from random import Random
from time import perf_counter
import tomllib

import numpy as np
from languages.en.models.transformer_v10 import Adam


def load_new(root,language):
    manifest=tomllib.loads((root/'data/manifests/v1019-instructions.toml').read_text())
    if manifest['language']!=language: raise ValueError('language mismatch')
    paths=('data/v1019-instructions.jsonl','evaluation/v1019-validation.jsonl','evaluation/v1019-holdout.jsonl')
    splits=[]; seen=set()
    for path,count in zip(paths,('training','validation','holdout'),strict=True):
        raw=(root/path).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=manifest['sha256'][path]: raise ValueError('dataset digest mismatch')
        rows=[json.loads(line) for line in raw.decode('utf-8').splitlines()]
        if len(rows)!=manifest[count]: raise ValueError('dataset count mismatch')
        for r in rows:
            if not r['id'].startswith(language+'19-') or r['id'] in seen: raise ValueError('dataset ID mismatch')
            seen.add(r['id'])
        splits.append(rows)
    return tuple(splits)


def mean_loss(model,rows):
    count=sum(sum(mask) for _,_,mask in rows)
    if not count: raise ValueError('empty target set')
    return sum(model.loss_and_gradients(x,y,m,gradients=False)[0]*sum(m) for x,y,m in rows)/count


def fit_rehearsal(model,instructions,rehearsal,val,prose_val,*,epochs=3,lr=.0003,accumulate=4,seed=23):
    if not 1<=epochs<=30 or not 1<=accumulate<=32 or not isfinite(lr) or not 0<lr<=.001: raise ValueError('invalid training settings')
    if not all((instructions,rehearsal,val,prose_val)): raise ValueError('empty training or validation split')
    rows=list(instructions)+list(rehearsal); rng=Random(seed); optimizer=Adam(model)
    def measure():
        instruction=mean_loss(model,val); prose=mean_loss(model,prose_val)
        return {'instruction_loss':instruction,'prose_loss':prose,'selection_loss':.8*instruction+.2*prose}
    initial=measure(); best_loss=float('inf'); best=None; best_epoch=0; records=[]; started=perf_counter()
    for epoch in range(epochs):
        rng.shuffle(rows)
        for start in range(0,len(rows),accumulate):
            batch=rows[start:start+accumulate]; gradients={k:np.zeros_like(v) for k,v in model.params.items()}; count=0
            for x,y,mask in batch:
                targets=sum(mask); _,g=model.loss_and_gradients(x,y,mask)
                for k in gradients: gradients[k]+=g[k]*targets
                count+=targets
            if not count: raise ValueError('empty gradient batch')
            optimizer.update(model,{k:g/count for k,g in gradients.items()},lr*(1-.5*epoch/max(1,epochs-1)))
        record={'epoch':epoch+1,**measure()}; records.append(record)
        if record['selection_loss']<best_loss:
            best_loss=record['selection_loss']; best_epoch=epoch+1; best={k:v.copy() for k,v in model.params.items()}
        if epoch+1-best_epoch>=3: break
    model.params=best
    return {'initial':initial,'epochs':records,'selected_epoch':best_epoch,'training_updates':optimizer.step,'seconds':perf_counter()-started,'instruction_rows':len(instructions),'rehearsal_rows':len(rehearsal),'gradient_accumulation':accumulate,'learning_rate':lr}
