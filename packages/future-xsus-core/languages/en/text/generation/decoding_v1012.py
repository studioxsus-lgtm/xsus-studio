"""Bounded deterministic neural beam decoding and literal draft selection."""
from dataclasses import dataclass
from math import isfinite

from core.contracts.request import Conversation
from ..tokenizer import EOS,BYTE_OFFSET,BytePairTokenizer
from ..normalization.model_input import prepare_model_input
from .conversation_format import prompt_tokens
from .response_verification_v109 import ResponseContract,verify_response


@dataclass(frozen=True,slots=True)
class BeamCandidate:
    tokens: tuple[int,...]
    log_probability: float
    finished: bool

    def score(self,alpha):
        return self.log_probability/(max(1,len(self.tokens)+int(self.finished))**alpha)


def beam_search(model,prompt,*,width=4,max_tokens=96,alpha=.6):
    import numpy as np
    from ...models.transformer_v10 import TransformerV10
    if not isinstance(model,TransformerV10) or not isinstance(prompt,(tuple,list)) or not prompt or len(prompt)>model.context:
        raise ValueError('typed model and bounded prompt required')
    if type(width) is not int or not 1<=width<=8 or type(max_tokens) is not int or not 1<=max_tokens<=128 or type(alpha) not in (int,float) or not isfinite(alpha) or not 0<=alpha<=1:
        raise ValueError('invalid decoding bounds')
    beams=[BeamCandidate((),0.,False)]
    allowed=np.array([EOS,*range(BYTE_OFFSET,model.vocab)],dtype=np.int64)
    for _ in range(max_tokens):
        expanded=[]
        for candidate in beams:
            if candidate.finished:
                expanded.append(candidate); continue
            # Refuse to drop the earliest prompt context in this decoder.
            if len(prompt)+len(candidate.tokens)>model.context:
                expanded.append(candidate); continue
            logits=model.forward(list(prompt)+list(candidate.tokens))[0][-1,allowed]
            if not np.isfinite(logits).all(): raise ValueError('non-finite model logits')
            shifted=logits-logits.max(); log_probs=shifted-np.log(np.exp(shifted).sum())
            top=np.argsort(-log_probs,kind='stable')[:width]
            for index in top:
                token=int(allowed[index]); finished=token==EOS
                expanded.append(BeamCandidate(candidate.tokens if finished else candidate.tokens+(token,),
                                               candidate.log_probability+float(log_probs[index]),finished))
        # Stable tie-break by token IDs and completion flag.
        beams=sorted(expanded,key=lambda b:(-b.score(alpha),b.tokens,not b.finished))[:width]
        if all(b.finished or len(prompt)+len(b.tokens)>model.context for b in beams): break
    return tuple(beams)


def select_verified_beam(model,tokenizer,conversation,contract,*,prompt_format='plain',width=4,max_tokens=96,alpha=.6):
    from ...models.transformer_v10 import TransformerV10
    if not isinstance(model,TransformerV10) or not isinstance(tokenizer,BytePairTokenizer) or tokenizer.vocab_size!=model.vocab or not isinstance(conversation,Conversation) or not isinstance(contract,ResponseContract):
        raise ValueError('typed generation components required')
    prepared,rewrite=prepare_model_input(conversation,prompt_format)
    prompt=prompt_tokens(tokenizer,prepared)
    beams=beam_search(model,prompt,width=width,max_tokens=max_tokens,alpha=alpha)
    failures=[]; completed=0
    for candidate in beams:
        if not candidate.finished:
            failures.append('incomplete_candidate'); continue
        completed+=1
        try: output=tokenizer.decode(candidate.tokens).strip()
        except UnicodeDecodeError:
            failures.append('invalid_utf8'); continue
        if rewrite: output=rewrite.restore(output)
        verification=verify_response(output,contract)
        if verification['status']=='literal_contract_satisfied':
            return {'draft':output,'verification':verification,'candidate_count':len(beams),'completed_examined':completed,
                    'generated_tokens':len(candidate.tokens),'requires_human_review':True,'production_authorized':False}
        failures.extend(verification['failures'])
    return {'draft':None,'verification':{'status':'rejected','failures':tuple(failures)},'candidate_count':len(beams),
            'completed_examined':completed,'generated_tokens':0,'requires_human_review':True,'production_authorized':False}
