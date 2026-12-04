"""Bounded, source-preserving bilingual text operations (not neural generation)."""
import re
from collections import Counter

_WORDS = re.compile(r"[^\W\d_]+", re.UNICODE)
_BOUNDARY = re.compile(r"(?<=[.!?])\s+")
_STOP = {
    'en': frozenset('a an the and or to of in on for is are was were be been with as it this that from by at we they you i'.split()),
    'sq': frozenset('një dhe ose të e i në me për nga që është janë ishte ishin ka kanë si ky kjo këto atë ajo ai unë ne ju'.split()),
}
_REWRITES = {
    'en': {'asap':'as soon as possible','fyi':'for your information','gonna':'going to','wanna':'want to',"can't":'cannot',"don't":'do not',"doesn't":'does not',"won't":'will not',"isn't":'is not',"aren't":'are not',"didn't":'did not'},
    'sq': {"s'kam":'nuk kam',"s'ke":'nuk ke',"s'ka":'nuk ka',"s'kemi":'nuk kemi',"s'keni":'nuk keni',"s'kanë":'nuk kanë',"s'është":'nuk është',"s'janë":'nuk janë',"s'dua":'nuk dua',"s'di":'nuk di'},
}

def _validate(text, language):
    if language not in _STOP or not isinstance(text,str) or not text.strip() or len(text)>4096:
        raise ValueError('Invalid text or language')
    text.encode('utf-8')

def _sentence_spans(text):
    # Avoid splitting known short abbreviations, initials or decimal notation.
    start=0
    result=[]
    for boundary in _BOUNDARY.finditer(text):
        end=boundary.start()
        fragment=text[start:end].strip()
        if re.search(r'\b(?:mr|mrs|ms|dr|prof|etc|p\.sh|z|znj)\.$',fragment,re.I) or re.search(r'\b[A-Z]\.$',fragment):
            continue
        left=start+len(text[start:end])-len(text[start:end].lstrip())
        right=end-len(text[start:end])+len(text[start:end].rstrip())
        if left<right: result.append((left,right))
        start=boundary.end()
    if text[start:].strip():
        result.append((start+len(text[start:])-len(text[start:].lstrip()),len(text.rstrip())))
    return result

def summarize(text, language, max_sentences=3):
    """Select verbatim source sentences, retaining original order and offsets."""
    _validate(text, language)
    if type(max_sentences) is not int or not 1<=max_sentences<=5: raise ValueError('Invalid sentence limit')
    spans=_sentence_spans(text)
    if not spans: raise ValueError('No sentences')
    words=[tuple(w.casefold() for w in _WORDS.findall(text[a:b]) if w.casefold() not in _STOP[language]) for a,b in spans]
    frequency=Counter(w for row in words for w in set(row))
    scores=[sum(frequency[w] for w in set(row))/max(1,len(set(row))) for row in words]
    chosen=sorted(sorted(range(len(spans)),key=lambda i:(-scores[i],i))[:max_sentences])
    evidence=[{'start':spans[i][0],'end':spans[i][1],'text':text[slice(*spans[i])]} for i in chosen]
    return {'status':'completed' if len(chosen)<len(spans) else 'unchanged','text':'\n'.join(e['text'] for e in evidence),'evidence':evidence,'method':'extractive','review_required':False}

def professionalize(text, language):
    """Expand a small reviewed set of colloquial contractions; preserve facts verbatim."""
    _validate(text, language)
    if any(c in text for c in ('`','"','“','”')) or re.search(r'https?://|\S+@\S+',text):
        return {'status':'review_required','text':text,'changes':[],'method':'controlled_rewrite','review_required':True}
    rules=_REWRITES[language]
    pattern=re.compile(r'(?<!\w)(?:'+'|'.join(re.escape(k) for k in sorted(rules,key=len,reverse=True))+r')(?!\w)',re.I)
    edits=[]
    def replace(match):
        original=match.group(); replacement=rules[original.casefold()]
        if original[0].isupper() and not replacement.isupper(): replacement=replacement[0].upper()+replacement[1:]
        edits.append({'start':match.start(),'end':match.end(),'before':original,'after':replacement})
        return replacement
    output=pattern.sub(replace,text)
    return {'status':'completed' if edits else 'unchanged','text':output,'changes':edits,'method':'controlled_rewrite','review_required':False}

def operate(text, language, operation):
    if operation=='summarize': return summarize(text,language)
    if operation=='professionalize': return professionalize(text,language)
    raise ValueError('Unsupported text operation')
