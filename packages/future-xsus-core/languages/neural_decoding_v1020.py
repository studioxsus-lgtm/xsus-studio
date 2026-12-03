"""Experimental language-neutral beam decoder with bounded UTF-8 prefixes.

No reference answer, required phrase, or evaluation target is used to decode.
"""
import codecs
from dataclasses import dataclass
from math import isfinite

import numpy as np
from languages.en.models.transformer_v10 import TransformerV10
from languages.en.text.tokenizer import BytePairTokenizer,BYTE_OFFSET,EOS


@dataclass(frozen=True,slots=True)
class Candidate:
    tokens: tuple[int,...]=()
    log_probability: float=0.
    pending: bytes=b''
    text: str=''
    finished: bool=False

    def score(self,alpha):
        return self.log_probability/max(1,len(self.tokens)+int(self.finished))**alpha


def byte_pieces(tokenizer):
    pieces=[b'']*BYTE_OFFSET+[bytes([v]) for v in range(256)]
    for left,right in tokenizer.merges: pieces.append(pieces[left]+pieces[right])
    return tuple(pieces)


def advance_utf8(pending,piece):
    decoder=codecs.getincrementaldecoder('utf-8')('strict')
    decoder.setstate((pending,0))
    try: text=decoder.decode(piece,final=False)
    except UnicodeDecodeError: return None
    if any(not c.isprintable() and c not in '\n\t' for c in text): return None
    return decoder.getstate()[0],text


def repeats(tokens,token,n):
    sequence=tokens+(token,)
    if len(sequence)<n: return False
    gram=sequence[-n:]
    return any(sequence[start:start+n]==gram for start in range(len(sequence)-n))


def decode(model,tokenizer,prompt,*,width=4,max_tokens=64,alpha=.6,no_repeat=3):
    if not isinstance(model,TransformerV10) or not isinstance(tokenizer,BytePairTokenizer) or tokenizer.vocab_size!=model.vocab: raise ValueError('incompatible model and tokenizer')
    if not isinstance(prompt,(tuple,list)) or not prompt or len(prompt)>model.context or any(type(t) is not int or not 0<=t<model.vocab for t in prompt): raise ValueError('invalid prompt')
    if type(width) is not int or not 1<=width<=8 or type(max_tokens) is not int or not 1<=max_tokens<=128 or type(alpha) not in (int,float) or not isfinite(alpha) or not 0<=alpha<=1 or type(no_repeat) is not int or not 2<=no_repeat<=8: raise ValueError('invalid decoding bounds')
    pieces=byte_pieces(tokenizer); allowed=np.array([EOS,*range(BYTE_OFFSET,model.vocab)])
    beams=[Candidate()]; forwards=0
    for _ in range(max_tokens):
        expanded=[]
        for b in beams:
            if b.finished or len(prompt)+len(b.tokens)>model.context:
                expanded.append(b); continue
            logits=model.forward(list(prompt)+list(b.tokens))[0][-1,allowed]; forwards+=1
            if not np.isfinite(logits).all(): raise ValueError('non-finite logits')
            shifted=logits-logits.max(); probs=shifted-np.log(np.exp(shifted).sum())
            accepted=0
            for idx in np.argsort(-probs,kind='stable'):
                token=int(allowed[idx]); lp=b.log_probability+float(probs[idx])
                if token==EOS:
                    if b.pending or not b.text.strip(): continue
                    child=Candidate(b.tokens,lp,b.pending,b.text,True)
                else:
                    if repeats(b.tokens,token,no_repeat): continue
                    state=advance_utf8(b.pending,pieces[token])
                    if state is None: continue
                    pending,text=state
                    child=Candidate(b.tokens+(token,),lp,pending,b.text+text,False)
                expanded.append(child); accepted+=1
                if accepted==width: break
        if not expanded: break
        beams=sorted(expanded,key=lambda b:(-b.score(alpha),b.tokens,not b.finished))[:width]
        if all(b.finished or len(prompt)+len(b.tokens)>model.context for b in beams): break
    # Do not silently present an unfinished or invalid Unicode draft as complete.
    complete=[b for b in beams if b.finished and not b.pending and b.text.strip()]
    selected=complete[0] if complete else None
    return {'draft':selected.text.strip() if selected else None,'tokens':selected.tokens if selected else (),
            'completed':selected is not None,'candidate_count':len(beams),'forward_calls':forwards,
            'requires_human_review':True,'production_authorized':False}
