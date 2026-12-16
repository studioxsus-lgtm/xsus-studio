"""Independent confidence-abstention calibration and fresh challenge worlds.

This policy cannot fix highly confident false answers. It selects a single cutoff
on the separate calibration partition, then evaluates without changing weights.
"""
import argparse
import collections
import json
import pathlib
import random
import re
from reasoning_data import DIR, LANGS, TASKS, TEMPLATE_WORDS, build, digest, render, sample_world, require, words
from reasoning import evaluate, load_checkpoint, metrics, preprocess
from scale import atomic_write

THRESHOLDS=(0.,.5,.7,.8,.9,.95,.97,.99,.995,.999,.9995,1.)


def entities(row):
    return {s for s in re.findall(r'\b[A-Z][a-z]{6}\b',row['passage']+' '+row['question']) if s.casefold() not in TEMPLATE_WORDS}


def codes(row): return set(re.findall(r'\bZ\d{6}\b',row['passage']))


def build_calibration():
    base,base_audit=build(); rng=random.Random(8142027); prior=sum(base.values(),[]); names=set().union(*(entities(r) for r in prior)); values=set().union(*(codes(r) for r in prior)); parts={}
    for split in ('calibration','challenge'):
        out=[]
        for p in LANGS:
            for q in LANGS:
                for t in TASKS:
                    for i in range(6):
                        world,labels=sample_world(rng,names,values); row,_=render(f'v4-{split}-{p}-{q}-{t}-{i:02d}',split,t,p,q,i%3,world,labels,rng); out.append(row)
        parts[split]=out
    all_groups={r['group'] for r in prior}; all_names=set().union(*(entities(r) for r in prior)); all_codes=set().union(*(codes(r) for r in prior))
    for split,rows in parts.items():
        counts=collections.Counter((r['task'],r['style'],r['passageLanguage'],r['questionLanguage']) for r in rows)
        require(len(rows)==162 and len(counts)==81 and set(counts.values())=={2},'Calibration group balance')
        for r in rows:
            e,c=entities(r),codes(r); require(r['group'] not in all_groups and not e&all_names and not c&all_codes,'Calibration/challenge worlds overlap'); all_names|=e; all_codes|=c; all_groups.add(r['group'])
            require(len(r['sentences'])==6 and ' '.join(r['sentences'])==r['passage'] and (r['answer'] is None if r['task']=='missing' else r['answer'] in c),'Invalid calibration label')
    audit=dict(schema=1,experimental=True,productionReady=False,sourceDeclarationVerified=False,seed=8142027,baseAuditSha256=digest(base_audit),splits={k:dict(records=len(v),tokens=sum(len(words(r['passage']+' '+r['question'])) for r in v),sha256=digest(v),answerable=sum(r['answer'] is not None for r in v)) for k,v in parts.items()},notes='Extra independently generated fictional worlds; calibration and challenge do not overlap base study worlds or each other. Template families are reused, including original held-out style 2. Calibration is policy fitting, not weight training. The challenge is disjoint by world, not by template.')
    return parts,audit


def apply_threshold(rows,t):
    require(t in THRESHOLDS,'Unapproved threshold'); out=[]
    for r in rows:
        if r['answer'] is not None and r['confidence']<t:
            out.append({**r,'answer':None,'start':None,'end':None,'exact':r['reference'] is None})
        else: out.append(dict(r))
    return out


def choose(rows):
    require(rows and all(r['id'].startswith('v4-calibration-') for r in rows),'Only independent calibration rows may select threshold')
    grid=[]
    for t in THRESHOLDS:
        m=metrics(apply_threshold(rows,t)); require(m['answerable'] and m['missing'],'Both classes required'); score=.5*(m['answerableExact']/m['answerable']+m['correctAbstentions']/m['missing']); grid.append(dict(threshold=t,balancedExact=score,**m))
    return max(grid,key=lambda r:(r['balancedExact'],-r['threshold']))['threshold'],grid


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--study',type=pathlib.Path,required=True);a=p.parse_args()
    parts,audit=build_calibration();require(audit==json.loads((DIR/'calibration-audit.json').read_text()),'Pinned calibration audit mismatch')
    report=json.loads((a.study/'report.json').read_text()); runs={}; samples={}
    for name in ('noGraph','evidenceGraph'):
        ref=report['runs'][name];model,vocab=load_checkpoint(a.study/(name+'.pt'),ref['checkpointSha256']); model.eval()
        import torch
        torch.set_num_threads(4)
        cal=evaluate(model,parts['calibration'],preprocess(parts['calibration'],vocab))['samples']; threshold,scores=choose(cal)
        # Challenge evaluated only after policy is locked.
        ch=evaluate(model,parts['challenge'],preprocess(parts['challenge'],vocab))['samples']; tuned=apply_threshold(ch,threshold); old=ref['eval']['samples']; old_tuned=apply_threshold(old,threshold)
        runs[name]=dict(checkpointSha256=ref['checkpointSha256'],threshold=threshold,grid=scores,challengeRaw=metrics(ch),challengeCalibrated=metrics(tuned),originalEvalRaw=metrics(old),originalEvalCalibrated=metrics(old_tuned)); samples[name]=dict(calibration=cal,challengeRaw=ch,challengeCalibrated=tuned)
        print('XSUS_CALIBRATION '+json.dumps(dict(name=name,**runs[name]),ensure_ascii=False),flush=True)
    result=dict(experimental=True,productionReady=False,audit=audit,runs=runs,notes='Cutoff selected using only independent calibration worlds with balanced answerable accuracy and missing-answer abstention. Challenge worlds and original evaluation not used for cutoff selection. Confidence is softmax, not verified probability of truth; a cutoff may reduce recall or fail on high-confidence errors.')
    for name,value in [('calibration-summary.json',result),('calibration-report.json',{**result,'samples':samples})]:
        path=a.study/name; require(not path.exists(),'Refusing to overwrite calibration report');atomic_write(path,lambda f:f.write((json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()))
    print('XSUS_CALIBRATION_COMPLETE',flush=True)


if __name__=='__main__':main()
