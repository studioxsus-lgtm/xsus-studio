"""Extract licensed collaboration and communication prose from a pinned handbook."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

from .licensed_corpus_v1014 import paragraphs,excluded_texts
from ...training.experiment_v1015 import datasets
from ...training.experiment_v7 import normalized

REVISION='ea058864b9bc233807c159cc28b51257dfde7a11'
LICENSE_SHA='652c90a648afc5c6a9be4c4ce2d1fb81cd12c5046b38c18f603dc12b76b73643'
BOOK_LICENSE_SHA='edfd2f7d4b99623a99ae13a1336dcdaf7d1bc6f32882a85c81e491e0538462c7'
PREFIXES=('collaboration/leadership/leadership-building','collaboration/leadership/leadership-features',
          'collaboration/leadership/leadership-opportunities','collaboration/meetings-events-co-working/chairing',
          'collaboration/meetings-events-co-working/hybrid-collab/hybrid-collab-guidelines',
          'collaboration/meetings-events-co-working/remote-collab/',
          'communication/blogs/','communication/lay-summaries/','communication/presentations/',
          'communication/comms-overview/','communication/dif-articles/')
EXCLUDE=re.compile(r'\b(?:biolog\w*|virus\w*|pathogen\w*|gene\w*|genom\w*|clinical|medical|disease|drug\w*|infect\w*|hack\w*|attack\w*|security|exploit\w*|malware|weapon\w*|password\w*|credential\w*)\b',re.I)


def extract(source,excluded):
    root=source/'book/website'; seen=set(excluded); result={'train':[],'validation':[]}
    for path in sorted(root.rglob('*.md')):
        relative=path.relative_to(root).as_posix()
        if not relative.startswith(PREFIXES) or any(t in relative for t in ('personal','story','resource','case-study')): continue
        file_name=path.relative_to(source).as_posix()
        split='validation' if int(hashlib.sha256(file_name.encode()).hexdigest()[:8],16)%5==0 else 'train'
        for index,text in paragraphs(path.read_text(encoding='utf-8-sig')):
            key=normalized(text)
            if key in seen or EXCLUDE.search(text) or any(c in text for c in ('{','}','©','“','”')): continue
            seen.add(key)
            result[split].append({'source_path':file_name,'paragraph':index,'text':text})
    if not all(result.values()): raise ValueError('empty split')
    return result


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,required=True)
    parser.add_argument('--output-dir',type=Path,required=True)
    args=parser.parse_args(argv)
    def git(*args_):
        return subprocess.run(['git','-C',str(args.source),*args_],check=True,capture_output=True,text=True).stdout.strip()
    if git('rev-parse','HEAD')!=REVISION or git('status','--porcelain') or hashlib.sha256((args.source/'LICENSE.md').read_bytes()).hexdigest()!=LICENSE_SHA or hashlib.sha256((args.source/'book/website/LICENSE.md').read_bytes()).hexdigest()!=BOOK_LICENSE_SHA:
        raise ValueError('source revision, cleanliness or license mismatch')
    docs,val,*_=datasets()
    rows=extract(args.source,excluded_texts()|{normalized(t) for t in docs+val})
    paths={s:args.output_dir/f'v1016-turing-{s}.jsonl' for s in rows}
    if any(p.exists() for p in paths.values()): raise ValueError('output already exists')
    report={}
    for s,records in rows.items():
        with paths[s].open('x',encoding='utf-8') as out:
            for record in records: out.write(json.dumps(record,ensure_ascii=False,separators=(',',':'))+'\n')
        report[s]={'paragraphs':len(records),'documents':len({r['source_path'] for r in records}),'sha256':hashlib.sha256(paths[s].read_bytes()).hexdigest()}
    print(json.dumps(report,indent=2))


if __name__=='__main__':
    main()
