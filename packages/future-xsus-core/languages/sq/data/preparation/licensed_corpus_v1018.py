"""Deterministic Albanian CC0 sentence selection from the pinned Common Voice source."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

from ...training.experiment_v1017 import datasets,prose_data,norm

REVISION='54ca0b89dc9fee419a8a40f5fe122bffbee74805'
LICENSE_SHA='bf474cdfd02e162603358e4e3615182018cad27593d2bf5e75ca13e4a5a6af0c'
SOURCE_SHA='ece93c101464a7b0621eda90a2f8b2ef602d9c5e426d67390b712815d83517ca'
SOURCE_PATH='server/data/sq/sentence-collector.txt'
ALLOWED=re.compile(r"[A-ZÇËa-zçë][a-zçë ,.!?;:'’\-]*[.!?]$")
EXCLUDE=re.compile(r'\b(?:vras\w*|vrit\w*|vrar\w*|vdek\w*|vdiq\w*|vdes\w*|luft\w*|arm\w*|sulm\w*|bomb\w*|terror\w*|dhun\w*|plagos\w*|kërcën\w*|shpërth\w*|eksploz\w*|shkatërr\w*|granat\w*|ushtar\w*|shtën\w*|plumb\w*|abuz\w*|arrest\w*|burg\w*|trafik\w*|seksual\w*|virus\w*|bakter\w*|patogjen\w*|biolog\w*|gjenetik\w*|sëmund\w*|infekt\w*|helm\w*|drog\w*|krim\w*|haker\w*|fjalëkalim\w*|malware|exploit|password|adres\w*|telefon\w*)\b',re.I)


def key(text):
    # Collapse punctuation and word-order-only duplicates before splitting.
    return ' '.join(sorted(re.findall(r'[a-zçë]+',norm(text))))


def extract(raw,excluded,limit=1600):
    seen=set(excluded); rows=[]
    for i,line in enumerate(raw.decode('utf-8-sig').splitlines(),1):
        text=' '.join(line.split()); fingerprint=key(text)
        if not ALLOWED.fullmatch(text) or not 4<=len(text.split())<=22 or not 20<=len(text)<=180 or EXCLUDE.search(text) or fingerprint in seen or norm(text) in seen: continue
        seen.update((fingerprint,norm(text)))
        digest=hashlib.sha256(norm(text).encode()).hexdigest()
        rows.append((digest,{'source_line':i,'text':text}))
    rows=sorted(rows,key=lambda item:item[0])[:limit]
    result={'train':[],'validation':[]}
    for digest,row in rows:
        result['validation' if int(digest[:8],16)%10==0 else 'train'].append(row)
    if not all(result.values()): raise ValueError('empty corpus split')
    return result


def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--source',type=Path,required=True); p.add_argument('--output-dir',type=Path,required=True); a=p.parse_args(argv)
    def git(*args): return subprocess.run(['git','-C',str(a.source),*args],check=True,capture_output=True,text=True).stdout.strip()
    raw=(a.source/SOURCE_PATH).read_bytes()
    if git('rev-parse','HEAD')!=REVISION or git('status','--porcelain') or hashlib.sha256(raw).hexdigest()!=SOURCE_SHA or hashlib.sha256((a.source/'server/data/LICENSE').read_bytes()).hexdigest()!=LICENSE_SHA: raise ValueError('source revision or digest mismatch')
    splits=datasets(); prose,val=prose_data(splits)
    texts=prose+val+[t for rows in splits for r in rows for t in (r['prompt'],r['response'],*(x['text'] for x in r.get('history',[])))]
    excluded={k for t in texts for k in (norm(t),key(t))}
    result=extract(raw,excluded)
    paths={s:a.output_dir/f'v1018-cv-{s}.jsonl' for s in result}
    if any(path.exists() for path in paths.values()): raise ValueError('output already exists')
    report={}
    for s,rows in result.items():
        with paths[s].open('x',encoding='utf-8') as out:
            for row in rows: out.write(json.dumps(row,ensure_ascii=False,separators=(',',':'))+'\n')
        report[s]={'sentences':len(rows),'words':sum(len(r['text'].split()) for r in rows),'sha256':hashlib.sha256(paths[s].read_bytes()).hexdigest()}
    print(json.dumps(report,indent=2))


if __name__=='__main__': main()
