"""Conservative source-relative passage retrieval; never infer missing facts."""
import re
import unicodedata
from languages.text_operations_v3 import _sentence_spans

_WORDS=re.compile(r'[^\W_]+',re.UNICODE)
_STOP={
 'en':frozenset('a an the and or to of in on for is are was were be been with as it this that from by at we they you i what when where who how why which does do did has have had will would can could should please according text source'.split()),
 'sq':frozenset('a e i të një dhe ose në me për nga që është janë ishte ishin ka kanë si ky kjo këto atë ajo ai unë ne ju çfarë cfare cili cila cilat cilët kur ku kush pse sa sipas tekstit tekstin teksti ju lutem'.split()),
}
def terms(text,language):
    value=unicodedata.normalize('NFC',text).casefold()
    return {w for w in _WORDS.findall(value) if w not in _STOP[language] and len(w)>1}

def locate_passage(source,question,language):
    if language not in _STOP or not isinstance(source,str) or not source.strip() or len(source)>4096 or not isinstance(question,str) or not question.strip() or len(question)>512:
        raise ValueError('Invalid source or question')
    source.encode('utf-8');question.encode('utf-8')
    keys=terms(question,language)
    if not keys or len(keys)>24: return {'status':'abstained','reason':'insufficient_question_terms'}
    matches=[]
    for start,end in _sentence_spans(source):
        if keys <= terms(source[start:end],language):
            matches.append({'start':start,'end':end,'text':source[start:end]})
    if len(matches)!=1:
        return {'status':'abstained','reason':'ambiguous_passage' if matches else 'missing_evidence'}
    return {'status':'located','method':'exact_term_match','evidence':matches[0],'external_truth_verified':False}
