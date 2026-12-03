"""Experimental epoch-boundary continuation with model and Adam state."""
from dataclasses import dataclass
import hashlib
import json
import os
from pathlib import Path
from random import Random
from tempfile import NamedTemporaryFile
import numpy as np

from ..models.transformer_v10 import TransformerV10,Adam
from ..text.tokenizer import BytePairTokenizer


def fingerprint(rows):
    return hashlib.sha256(json.dumps(rows,separators=(',',':'),allow_nan=False).encode()).hexdigest()


@dataclass
class TrainingState:
    model: TransformerV10
    optimizer: Adam
    tokenizer: BytePairTokenizer
    dataset_sha256: str
    row_count: int
    total_epochs: int
    seed: int
    completed_epochs: int=0
    accumulate_steps: int=1

    @classmethod
    def initialize(cls,model,tokenizer,rows,total_epochs,seed=23,accumulate_steps=1):
        if not rows or type(total_epochs) is not int or not 1<=total_epochs<=30 or type(seed) is not int or tokenizer.vocab_size!=model.vocab or type(accumulate_steps) is not int or not 1<=accumulate_steps<=64:
            raise ValueError('invalid training plan')
        return cls(model,Adam(model),tokenizer,fingerprint(rows),len(rows),total_epochs,seed,accumulate_steps=accumulate_steps)

    @property
    def updates_per_epoch(self):
        return (self.row_count+self.accumulate_steps-1)//self.accumulate_steps

    def advance(self,rows,until_epoch):
        if (len(rows)!=self.row_count or fingerprint(rows)!=self.dataset_sha256 or type(until_epoch) is not int or
            not self.completed_epochs<=until_epoch<=self.total_epochs or self.optimizer.step!=self.completed_epochs*self.updates_per_epoch):
            raise ValueError('training state or dataset mismatch')
        for epoch in range(self.completed_epochs,until_epoch):
            indices=list(range(len(rows))); Random(self.seed+epoch).shuffle(indices)
            lr=.001*(1-.5*epoch/max(1,self.total_epochs-1))
            for start in range(0,len(indices),self.accumulate_steps):
                group=indices[start:start+self.accumulate_steps]
                if len(group)==1:
                    _,gradient=self.model.loss_and_gradients(*rows[group[0]])
                else:
                    combined={name:np.zeros_like(value,dtype=np.float64) for name,value in self.model.params.items()}; targets=0
                    for index in group:
                        _,gradient=self.model.loss_and_gradients(*rows[index])
                        count=sum(rows[index][2]); targets+=count
                        for name in combined: combined[name]+=gradient[name]*count
                    gradient={name:value/targets for name,value in combined.items()}
                self.optimizer.update(self.model,gradient,lr)
            self.completed_epochs=epoch+1

    def save(self,path):
        """Publish a new checkpoint atomically; never overwrite an existing file."""
        path=Path(path)
        metadata={'format':'xsus-en-training-state-v10.5','vocab':self.model.vocab,'context':self.model.context,
                  'width':self.model.width,'ff':self.model.ff,'heads':self.model.heads,'layers':self.model.layers,'merges':self.tokenizer.merges,
                  'dataset_sha256':self.dataset_sha256,'row_count':self.row_count,'total_epochs':self.total_epochs,
                  'seed':self.seed,'completed_epochs':self.completed_epochs,'optimizer_step':self.optimizer.step,'accumulate_steps':self.accumulate_steps}
        arrays={f'{prefix}_{name}':value for prefix,group in [('p',self.model.params),('m',self.optimizer.m),('v',self.optimizer.v)] for name,value in group.items()}
        with NamedTemporaryFile(dir=path.parent,delete=False) as temporary:
            temp=Path(temporary.name)
            try:
                np.savez_compressed(temporary,metadata=np.array(json.dumps(metadata)),**arrays)
                temporary.flush(); os.fsync(temporary.fileno()); temporary.close()
                os.link(temp,path)
            finally:
                temp.unlink(missing_ok=True)

    @classmethod
    def load(cls,path,rows):
        with np.load(path,allow_pickle=False) as archive:
            meta=json.loads(str(archive['metadata']))
            if meta['format']!='xsus-en-training-state-v10.5' or meta['dataset_sha256']!=fingerprint(rows) or meta['row_count']!=len(rows):
                raise ValueError('training state corpus mismatch')
            epoch,total,step=meta['completed_epochs'],meta['total_epochs'],meta['optimizer_step']
            accumulation=meta.get('accumulate_steps',1)
            if any(type(n) is not int for n in (epoch,total,step,meta['seed'],accumulation)) or not 0<=epoch<=total<=30 or total<1 or not 1<=accumulation<=64 or step!=epoch*((len(rows)+accumulation-1)//accumulation):
                raise ValueError('invalid training progress')
            model=TransformerV10(meta['vocab'],meta['context'],meta['width'],meta['ff'],heads=meta['heads'],layers=meta.get('layers',1))
            tokenizer=BytePairTokenizer(tuple(tuple(pair) for pair in meta['merges']))
            state=cls.initialize(model,tokenizer,rows,total,meta['seed'],accumulation)
            expected={'metadata'}|{f'{prefix}_{name}' for prefix in ('p','m','v') for name in model.params}
            if set(archive.files)!=expected:
                raise ValueError('training state structure mismatch')
            for prefix,group in [('p',model.params),('m',state.optimizer.m),('v',state.optimizer.v)]:
                for name,expected_array in group.items():
                    value=archive[f'{prefix}_{name}']
                    allowed=(np.dtype('float32'),) if prefix=='p' else (np.dtype('float32'),np.dtype('float64'))
                    if value.shape!=expected_array.shape or value.dtype not in allowed or not np.isfinite(value).all() or (prefix=='v' and (value<0).any()):
                        raise ValueError('invalid training state array')
                    group[name]=value.copy()
            state.completed_epochs=epoch; state.optimizer.step=step
        return state
