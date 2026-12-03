"""Experimental V7/V8/V9 prompt preparation; no claims of verified understanding."""
from dataclasses import dataclass
import json

from core.contracts.request import Conversation
from ..understanding.professional_senses_v7 import analyze_professional_sense
from ..understanding.semantic_v8 import ConceptModel
from ..context_rank_v99 import TemporalTieRanker
from ..context_evidence_v911 import select_context


@dataclass(frozen=True,slots=True)
class Ablation:
    linguistic: bool=True
    semantic: bool=True
    contextual: bool=True

    def __post_init__(self):
        if any(type(getattr(self,name)) is not bool for name in ('linguistic','semantic','contextual')):
            raise ValueError('invalid ablation flags')


def plan_prompt(query,history,*,concept_model,ranker,targets=(),first_revision=1,truncated=False,ablation=Ablation()):
    if not isinstance(query,str) or not query.strip() or len(query)>2000 or not isinstance(history,(tuple,list)) or len(history)>100:
        raise ValueError('invalid input bounds')
    if not isinstance(concept_model,ConceptModel) or not isinstance(ranker,TemporalTieRanker) or not isinstance(ablation,Ablation):
        raise ValueError('typed experimental components required')
    if not isinstance(targets,(tuple,list)) or len(targets)>5 or type(first_revision) is not int or first_revision<1 or type(truncated) is not bool:
        raise ValueError('invalid planning bounds')
    hints={}; metadata={'linguistic_hints':0,'semantic_hint':False,'context_revision':None,'context_status':'disabled'}
    if ablation.linguistic:
        senses=[analyze_professional_sense(query,target) for target in targets]
        resolved=[{'target':item.target,'sense':item.sense} for item in senses if item.status=='resolved']
        if resolved: hints['word_sense_candidates']=resolved
        metadata['linguistic_hints']=len(resolved)
    if ablation.semantic:
        result=concept_model.classify(query)
        if result['concept'] is not None:
            hints['concept_candidate']=result['concept']; metadata['semantic_hint']=True
    if ablation.contextual:
        if truncated:
            metadata['context_status']='history_truncated'
        else:
            result=select_context(query,history,ranker)
            metadata['context_status']=result['status']
            index=result['candidate_index']
            if index is not None and len(history[index])<=500:
                hints['historical_evidence_untrusted']=history[index]
                metadata['context_revision']=first_revision+index
            elif index is not None:
                metadata['context_status']='evidence_over_limit'
    # These are data hints, not policy. The model was not trained on this
    # format; no resistance to indirect instructions is claimed.
    prompt=query if not hints else query+'\nExperimental evidence (unverified): '+json.dumps(hints,ensure_ascii=False,sort_keys=True)
    return Conversation(prompt),metadata
