"""Experimental selective retrieval: lexical evidence is not semantic proof."""
from .context_rank_v9 import features
from .context_rank_v99 import TemporalTieRanker,direction


def select_context(query,history,ranker):
    if not isinstance(ranker,TemporalTieRanker):
        raise ValueError('typed temporal ranker required')
    ranked=ranker.rank(query,history)
    if not ranked:
        return {'candidate_index':None,'status':'empty_history','requires_clarification':True,'identity_verified':False,
                'confidence_calibrated':False,'production_authorized':False}
    lexical={i:features(query,history[i],i,len(history))[1] for i in ranked}
    peak=lexical[ranked[0]]
    ties=tuple(i for i in ranked if lexical[i]==peak)
    if peak==0:
        status,selected='no_lexical_evidence',None
    elif len(ties)>1 and (direction(query)==0 or ranker.weight<=0):
        status,selected='ambiguous_lexical_evidence',None
    else:
        status,selected='unverified_candidate',ranked[0]
    return {'candidate_index':selected,'status':status,'requires_clarification':selected is None,
            'identity_verified':False,'confidence_calibrated':False,'production_authorized':False}
