"""Original source-grounded instruction fixtures and answer-blind evaluation."""
import hashlib
import json
import re
import tomllib
import unicodedata

from languages.neural_decoding_experiment_v1020 import run_profile

DIGESTS={'en':'2a276fa8b0960b9717e8656b26e4d559014a767988b254756858436067f1f3cf',
         'sq':'b925eaa0e654aa80c407b138307ff160e290a7a3df525a972e9cf8634fabcab7'}
LABELS={'en':('Source','Question','Answer using the source only.'),'sq':('Burimi','Pyetja','Përgjigju vetëm nga burimi.')}


def norm(text): return ' '.join(unicodedata.normalize('NFKC',text).casefold().split())


def span(text,source):
    value=norm(text)
    return bool(value) and re.search(r'(?<!\w)'+re.escape(value)+r'(?!\w)',norm(source)) is not None


def load_grounded(root,language):
    manifest=tomllib.loads((root/'data/manifests/v1021-grounded.toml').read_text())
    if manifest['language']!=language or manifest['sha256']!=DIGESTS[language]: raise ValueError('grounded manifest mismatch')
    raw=(root/'data/v1021-grounded.jsonl').read_bytes()
    if hashlib.sha256(raw).hexdigest()!=DIGESTS[language]: raise ValueError('grounded corpus digest mismatch')
    splits={'train':[],'validation':[],'holdout':[]}; ids=set(); sources=set(); targets=set()
    for line in raw.decode('utf-8').splitlines():
        row=json.loads(line)
        if set(row)!={'id','split','source','question','response','supported'} or type(row['supported']) is not bool or not all(isinstance(row[k],str) and norm(row[k]) for k in ('id','source','question','response')): raise ValueError('invalid grounded row')
        if row['split'] not in splits or not row['id'].startswith(language+'21-') or row['id'] in ids or norm(row['source']) in sources or norm(row['response']) in targets: raise ValueError('source or target overlap')
        if span(row['response'],row['source'])!=row['supported']: raise ValueError('incorrect extractive fixture')
        ids.add(row['id']); sources.add(norm(row['source'])); targets.add(norm(row['response'])); splits[row['split']].append(row)
    if tuple(map(len,splits.values()))!=tuple(manifest[key] for key in ('training','validation','holdout')): raise ValueError('unexpected split size')
    return tuple(splits.values())


def instruction(row,language):
    source,question,directive=LABELS[language]
    return {'id':row['id'],'category':'grounded','prompt':f'{directive}\n{source}: {row["source"]}\n{question}: {row["question"]}',
            'response':row['response'],'required':[row['response']]}


def grade_grounded(result,row):
    output=result['output']; eligible=result['completed'] and result['valid_utf8'] and result['nonempty']
    exact=eligible and norm(output)==norm(row['response'])
    numbers=set(re.findall(r'\d+',output)); source_numbers=set(re.findall(r'\d+',row['source']))
    return {**result,'id':row['id'],'supported':row['supported'],'exact':exact,
            'source_span':eligible and span(output,row['source']),
            'correct_abstention':exact if not row['supported'] else None,
            'unsupported_numeric_literal':bool(numbers-source_numbers)}


def grounded_metrics(model,tok,prompt,rows,language):
    result=[grade_grounded(run_profile(model,tok,prompt(instruction(row,language)),'greedy'),row) for row in rows]
    return {'cases':len(result),'supported_cases':sum(r['supported'] for r in result),'exact':sum(r['exact'] for r in result),
            'source_span':sum(r['source_span'] for r in result),'correct_abstentions':sum(r['correct_abstention'] is True for r in result),
            'unsupported_numeric_literal':sum(r['unsupported_numeric_literal'] for r in result),'details':result}
