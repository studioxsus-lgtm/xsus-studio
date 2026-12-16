"""Experimental regression floor, defined after VIII.18 local study.
Not a production-readiness decision or a pre-registered statistical test.
"""
import argparse
import json
import pathlib
from consistency import DIR,CLASSES,require
TARGETS=('challenge','paraphrase','counterfactual','reordered','crossQuestion')

def assess(r,audit):
    require(r['schema']==1 and r['experimental'] is True and r['productionReady'] is False and tuple(r['classes'])==CLASSES and r['audit']==audit,'Unrecognized study')
    v=r['variants'];require(set(v)=={'frozenV817','independent','paired'},'Missing matched controls')
    candidate=v['paired'];cal=candidate['calibration'];fail=[]
    if cal['records']!=720 or cal['wrongAnswers']>2:fail.append('calibration error bound')
    for key in TARGETS:
        m=candidate['results'][key]['total'];expected=audit['splits'][key]
        if m['records']!=expected['records'] or m['answerable']!=expected['answerable']:fail.append(key+' partition mismatch')
        if m['wrongAnswers']!=0:fail.append(key+' wrong answer')
        if m['correctAnswers']<250:fail.append(key+' answer coverage')
    pair=candidate['pairs']['paraphrase']
    if pair['answerablePairs']!=360 or pair['bothCorrectAnswered']<200:fail.append('paired answerable coverage')
    for name in ('frozenV817','independent'):
        if pair['bothCorrectAnswered']<=v[name]['pairs']['paraphrase']['bothCorrectAnswered']:fail.append('paired control '+name)
        if candidate['results']['challenge']['total']['correctAnswers']<=v[name]['results']['challenge']['total']['correctAnswers']:fail.append('primary control '+name)
    return dict(passed=not fail,failures=fail,experimental=True,productionReady=False,gateDefinedAfterLocalOutcome=True,notes='Post-outcome fixed regression floor on this synthetic benchmark only; no public activation.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--report',type=pathlib.Path,required=True);a=p.parse_args();r=assess(json.loads(a.report.read_text()),json.loads((DIR/'audit.json').read_text()));print('XSUS_CONSISTENCY_GATE '+json.dumps(r));require(r['passed'],'Experimental regression floor failed')
