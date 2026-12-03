"""Deterministic prose extraction from a pinned, CC BY 4.0 source checkout."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

from ...training.experiment_v7 import normalized

REVISION='c6945c32294e845a84b192a094fb1b7c2c452a6a'
LICENSE_SHA='7183ef9749eb9b75e710a81a4c812a9405cc184f087500581a973e5929ac3f5e'
ROOT=Path(__file__).resolve().parents[2]
DIRECTORIES={'grammar','punctuation','word-choice','scannable-content','procedures-instructions','text-formatting',
             'global-communications','accessibility','a-z-word-list-term-collections'}
_EMAIL=re.compile(r'\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b',re.I)
_PHONE=re.compile(r'(?<!\w)\+\d[\d ()-]{7,}\d(?!\w)')
_EXCLUDE=re.compile(r'\b(?:exploit|malware|ransomware|password|credential|vulnerability|cyberattack|weapon)\b',re.I)


def paragraphs(text):
    lines=text.splitlines()
    if lines and lines[0].strip()=='---':
        end=next((i for i,line in enumerate(lines[1:],1) if line.strip()=='---'),None)
        if end is None: return
        lines=lines[end+1:]
    blocks=[]; block=[]; fenced=False
    for line in lines:
        stripped=line.strip()
        if stripped.startswith(('```','~~~')):
            if block: blocks.append(block); block=[]
            fenced=not fenced; continue
        if fenced: continue
        if not stripped:
            if block: blocks.append(block); block=[]
        elif stripped.startswith(('#','|','>','- ','* ','+ ','!','<',':::','[!')) or re.match(r'^\d+[.)]\s',stripped):
            if block: blocks.append(block); block=[]
        else: block.append(stripped)
    if block: blocks.append(block)
    for index,block in enumerate(blocks,1):
        value=' '.join(block)
        # Exclude embedded links/code/tables/HTML and identifier-like content
        # instead of guessing at markup semantics or retaining URL targets.
        if any(c in value for c in ('`','[',']','<','>','|','http://','https://','@')) or _EMAIL.search(value) or _PHONE.search(value) or _EXCLUDE.search(value): continue
        value=' '.join(value.replace('*','').replace('_','').split())
        words=re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?",value)
        if 10<=len(words)<=250 and 50<=len(value)<=1500 and len(words)/max(1,len(value.split()))>=.7:
            yield index,value


def excluded_texts():
    paths=[*ROOT.joinpath('evaluation').glob('*.jsonl')]
    result=set()
    for path in paths:
        for line in path.read_text(encoding='utf-8').splitlines():
            try: row=json.loads(line)
            except json.JSONDecodeError: continue
            if not isinstance(row,dict): continue
            for key in ('prompt','response','query','text','left','right'):
                if isinstance(row.get(key),str): result.add(normalized(row[key]))
    return result


def extract(source,excluded):
    style=source/'styleguide'; seen=set(); result={'train':[],'validation':[]}
    for path in sorted(style.rglob('*.md')):
        relative=path.relative_to(style)
        if len(relative.parts)>1 and relative.parts[0] not in DIRECTORIES: continue
        if 'security' in str(relative).casefold() or relative.name in ('TOC.md','index.md'): continue
        file_name=path.relative_to(source).as_posix()
        split='validation' if int(hashlib.sha256(file_name.encode()).hexdigest()[:8],16)%10==0 else 'train'
        for index,text in paragraphs(path.read_text(encoding='utf-8-sig')):
            key=normalized(text)
            if key in seen or key in excluded: continue
            seen.add(key)
            result[split].append({'source_path':file_name,'paragraph':index,'text':text})
    if not all(result.values()): raise ValueError('empty corpus split')
    return result


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,required=True)
    parser.add_argument('--output-dir',type=Path,required=True)
    args=parser.parse_args(argv)
    revision=subprocess.run(['git','-C',str(args.source),'rev-parse','HEAD'],check=True,capture_output=True,text=True).stdout.strip()
    if revision!=REVISION or hashlib.sha256((args.source/'LICENSE').read_bytes()).hexdigest()!=LICENSE_SHA:
        raise ValueError('source revision or license mismatch')
    if subprocess.run(['git','-C',str(args.source),'status','--porcelain'],check=True,capture_output=True,text=True).stdout.strip():
        raise ValueError('source checkout must be clean')
    result=extract(args.source,excluded_texts())
    paths={name:args.output_dir/f'v1014-style-{name}.jsonl' for name in result}
    if any(path.exists() for path in paths.values()): raise ValueError('output already exists')
    report={}
    for name,rows in result.items():
        with paths[name].open('x',encoding='utf-8') as dest:
            for row in rows: dest.write(json.dumps(row,ensure_ascii=False,separators=(',',':'))+'\n')
        report[name]={'paragraphs':len(rows),'source_documents':len({r['source_path'] for r in rows}),
                      'words':sum(len(r['text'].split()) for r in rows),'sha256':hashlib.sha256(paths[name].read_bytes()).hexdigest()}
    print(json.dumps(report,indent=2))


if __name__=='__main__':
    main()
