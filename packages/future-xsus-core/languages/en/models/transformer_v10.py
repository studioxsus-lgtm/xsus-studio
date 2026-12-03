"""Experimental XSUS causal Transformer; NumPy, trained from scratch."""
import json
from pathlib import Path
import numpy as np

from ..text.tokenizer import BytePairTokenizer, EOS, BYTE_OFFSET
from ..text.normalization.model_input import FORMATS


def _norm(x):
    centered=x-x.mean(axis=-1,keepdims=True)
    inv=1/np.sqrt((centered*centered).mean(axis=-1,keepdims=True)+1e-5)
    return centered*inv,inv


def _norm_back(gradient,normalized,inv):
    return inv*(gradient-gradient.mean(axis=-1,keepdims=True)-normalized*(gradient*normalized).mean(axis=-1,keepdims=True))


class TransformerV10:
    def __init__(self,vocab,context=128,width=48,ff=96,seed=23,heads=1,layers=1):
        if any(type(n) is not int or n<1 for n in (vocab,context,width,ff)) or vocab>4096 or context>512 or width>256 or ff>1024:
            raise ValueError('invalid model dimensions')
        if type(heads) is not int or not 1<=heads<=16 or width%heads:
            raise ValueError('invalid attention head count')
        if type(layers) is not int or not 1<=layers<=8:
            raise ValueError('invalid Transformer block count')
        self.vocab,self.context,self.width,self.ff=vocab,context,width,ff
        self.heads=heads
        self.layers=layers
        rng=np.random.default_rng(seed)
        shapes={'embedding':(vocab,width),'position':(context,width),'q':(width,width),'k':(width,width),
                'v':(width,width),'o':(width,width),'up':(width,ff),'down':(ff,width),'head':(width,vocab),'bias':(vocab,)}
        for layer in range(1,layers):
            shapes.update({f'b{layer}_{name}':shapes[name] for name in ('q','k','v','o','up','down')})
        self.params={name:(np.zeros(shape,dtype=np.float32) if name=='bias' else
                          (rng.standard_normal(shape)* (0.03 if name in ('embedding','position') else 1/np.sqrt(shape[0]))).astype(np.float32)) for name,shape in shapes.items()}

    @property
    def parameter_count(self):
        return sum(p.size for p in self.params.values())

    def _block_params(self,layer):
        prefix='' if layer==0 else f'b{layer}_'
        return {name:self.params[prefix+name] for name in ('q','k','v','o','up','down')}

    def _block_forward(self,x,p):
        length=len(x)
        n1,i1=_norm(x)
        q,k,v=n1@p['q'],n1@p['k'],n1@p['v']
        if self.heads==1:
            scores=(q@k.T)/np.sqrt(self.width)
            scores[np.triu_indices(length,1)]=-np.inf
            a=np.exp(scores-scores.max(axis=1,keepdims=True)); a/=a.sum(axis=1,keepdims=True)
            av=a@v
        else:
            size=self.width//self.heads
            q,k,v=(t.reshape(length,self.heads,size).transpose(1,0,2) for t in (q,k,v))
            scores=(q@k.transpose(0,2,1))/np.sqrt(size)
            future=np.triu_indices(length,1)
            scores[:,future[0],future[1]]=-np.inf
            a=np.exp(scores-scores.max(axis=-1,keepdims=True)); a/=a.sum(axis=-1,keepdims=True)
            av=(a@v).transpose(1,0,2).reshape(length,self.width)
        y=x+av@p['o']
        n2,i2=_norm(y)
        u=n2@p['up']; h=np.maximum(u,0)
        z=y+h@p['down']
        return z,(n1,i1,q,k,v,a,av,n2,i2,u,h)

    def forward(self,tokens):
        ids=np.asarray(tokens,dtype=np.int64)
        if ids.ndim!=1 or not 1<=len(ids)<=self.context or (ids<0).any() or (ids>=self.vocab).any():
            raise ValueError('invalid token sequence')
        p=self.params
        x=p['embedding'][ids]+p['position'][:len(ids)]
        blocks=[]
        for layer in range(self.layers):
            x,cache=self._block_forward(x,self._block_params(layer)); blocks.append(cache)
        n3,i3=_norm(x)
        logits=n3@p['head']+p['bias']
        return logits,(ids,blocks,n3,i3)

    def loss_and_gradients(self,tokens,targets,mask,*,gradients=True):
        logits,cache=self.forward(tokens)
        targets=np.asarray(targets,dtype=np.int64); mask=np.asarray(mask,dtype=bool)
        if targets.shape!=(len(tokens),) or mask.shape!=targets.shape or not mask.any() or (targets<0).any() or (targets>=self.vocab).any():
            raise ValueError('invalid targets or response mask')
        shifted=logits-logits.max(axis=1,keepdims=True)
        exponent=np.exp(shifted); denom=exponent.sum(axis=1,keepdims=True)
        loss=float((np.log(denom[:,0])-shifted[np.arange(len(targets)),targets])[mask].mean())
        if not gradients:
            return loss,None
        d=exponent/denom; d[np.arange(len(targets)),targets]-=1; d*=mask[:,None]/mask.sum()
        ids,blocks,n3,i3=cache; p=self.params; g={}
        g['head']=n3.T@d; g['bias']=d.sum(axis=0)
        dx=_norm_back(d@p['head'].T,n3,i3)
        for layer in reversed(range(self.layers)):
            dx,block_grads=self._block_backward(dx,blocks[layer],self._block_params(layer))
            prefix='' if layer==0 else f'b{layer}_'
            g.update({prefix+name:value for name,value in block_grads.items()})
        g['embedding']=np.zeros_like(p['embedding']); np.add.at(g['embedding'],ids,dx)
        g['position']=np.zeros_like(p['position']); g['position'][:len(ids)]=dx
        return loss,g

    def _block_backward(self,dz,cache,p):
        n1,i1,q,k,v,a,av,n2,i2,u,h=cache; g={}; length=len(dz)
        g['down']=h.T@dz; du=(dz@p['down'].T)*(u>0)
        g['up']=n2.T@du; dy=dz+_norm_back(du@p['up'].T,n2,i2)
        g['o']=av.T@dy; dav=dy@p['o'].T
        if self.heads==1:
            da=dav@v.T; dv=a.T@dav
            ds=a*(da-(da*a).sum(axis=1,keepdims=True))/np.sqrt(self.width)
            dq=ds@k; dk=ds.T@q
        else:
            size=self.width//self.heads
            dav=dav.reshape(length,self.heads,size).transpose(1,0,2)
            da=dav@v.transpose(0,2,1); dv=a.transpose(0,2,1)@dav
            ds=a*(da-(da*a).sum(axis=-1,keepdims=True))/np.sqrt(size)
            dq=ds@k; dk=ds.transpose(0,2,1)@q
            dq,dk,dv=(t.transpose(1,0,2).reshape(length,self.width) for t in (dq,dk,dv))
        g['q']=n1.T@dq; g['k']=n1.T@dk; g['v']=n1.T@dv
        dx=dy+_norm_back(dq@p['q'].T+dk@p['k'].T+dv@p['v'].T,n1,i1)
        return dx,g

    def generate(self,prompt,max_tokens=64):
        if not prompt or type(max_tokens) is not int or not 1<=max_tokens<=256:
            raise ValueError('invalid generation bounds')
        prefix=list(prompt); result=[]
        for _ in range(max_tokens):
            logits=self.forward(prefix[-self.context:])[0][-1].copy()
            eos=logits[EOS]; logits[:BYTE_OFFSET]=-np.inf; logits[EOS]=eos
            token=int(np.argmax(logits))
            if token==EOS:
                break
            result.append(token); prefix.append(token)
        return result

    def save(self,path,tokenizer,prompt_format):
        if tokenizer.vocab_size!=self.vocab or prompt_format not in FORMATS:
            raise ValueError('invalid tokenizer or prompt format')
        meta={'format':'xsus-en-transformer-v10.1','vocab':self.vocab,'context':self.context,
              'width':self.width,'ff':self.ff,'merges':tokenizer.merges,'prompt_format':prompt_format}
        if self.heads!=1:
            meta.update(format='xsus-en-transformer-v10.3',heads=self.heads)
        if self.layers!=1:
            meta.update(format='xsus-en-transformer-v10.6',heads=self.heads,layers=self.layers)
        metadata=json.dumps(meta)
        with Path(path).open('xb') as destination:
            np.savez_compressed(destination,metadata=np.array(metadata),**self.params)

    @classmethod
    def load(cls,path):
        with np.load(path,allow_pickle=False) as archive:
            meta=json.loads(str(archive['metadata']))
            if meta['format'] not in ('xsus-en-transformer-v10.1','xsus-en-transformer-v10.3','xsus-en-transformer-v10.6') or meta['prompt_format'] not in FORMATS:
                raise ValueError('invalid checkpoint format')
            heads=1 if meta['format']=='xsus-en-transformer-v10.1' else meta['heads']
            layers=meta['layers'] if meta['format']=='xsus-en-transformer-v10.6' else 1
            model=cls(meta['vocab'],meta['context'],meta['width'],meta['ff'],heads=heads,layers=layers)
            tokenizer=BytePairTokenizer(tuple(tuple(pair) for pair in meta['merges']))
            if tokenizer.vocab_size!=model.vocab or set(archive.files)!=set(model.params)|{'metadata'}:
                raise ValueError('checkpoint structure mismatch')
            for name,array in model.params.items():
                value=archive[name]
                if value.shape!=array.shape or value.dtype!=np.float32 or not np.isfinite(value).all():
                    raise ValueError('invalid checkpoint weights')
                model.params[name]=value.copy()
        return model,tokenizer,meta['prompt_format']


class Adam:
    def __init__(self,model):
        self.m={k:np.zeros_like(v) for k,v in model.params.items()}; self.v={k:np.zeros_like(v) for k,v in model.params.items()}; self.step=0

    def update(self,model,gradients,lr):
        self.step+=1
        norm=np.sqrt(sum(float((g*g).sum()) for g in gradients.values()))
        scale=min(1.,1./max(norm,1e-8))
        for k,g in gradients.items():
            g=g.astype(np.float32)*scale
            self.m[k]=.9*self.m[k]+.1*g; self.v[k]=.999*self.v[k]+.001*g*g
            model.params[k]-=lr*(self.m[k]/(1-.9**self.step))/(np.sqrt(self.v[k]/(1-.999**self.step))+1e-8)
