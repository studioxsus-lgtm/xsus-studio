"""Frozen, answer-blind decoding benchmark for two independent language models."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter
import unicodedata

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.text.generation.conversation_format import prompt_tokens as en_prompt
from languages.en.data.preparation.corpus import parse_example
from languages.en.text.generation.decoding_v1012 import beam_search
from languages.en.text.generation.response_verification_v109 import strict_json,exact_json
from languages.sq.models.checkpoint_v1017 import load as load_sq
from languages.sq.training.experiment_v1017 import prompt_tokens as sq_prompt
from languages.neural_decoding_v1020 import decode,repeats

ROOT=Path(__file__).resolve().parent
PROFILES=('greedy','legacy_beam','utf8_beam')
MAX_TOKENS=64


def norm(text): return ' '.join(unicodedata.normalize('NFKC',text).casefold().split())


def load_experiment(language):
    root=ROOT/language
    path=root/f'evaluation/v1019-{language}-experimental.npz'
    if language=='en':
        model,tokenizer,fmt=TransformerV10.load(path)
        if fmt!='plain': raise ValueError('plain format required')
        older='v1016-instruction-holdout.jsonl'
        prompt=lambda row:en_prompt(tokenizer,parse_example(row).conversation)
    elif language=='sq':
        model,tokenizer=load_sq(path); older='v1017-holdout.jsonl'
        prompt=lambda row:sq_prompt(tokenizer,row)
    else: raise ValueError('unsupported language')
    paths=[root/'evaluation'/older,root/'evaluation/v1019-holdout.jsonl']
    suites={name:[json.loads(line) for line in p.read_text(encoding='utf-8').splitlines()] for name,p in zip(('legacy','v1019'),paths,strict=True)}
    return model,tokenizer,prompt,suites,path,{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}


def run_profile(model,tokenizer,prompt,profile):
    if len(prompt)+MAX_TOKENS>model.context: raise ValueError('benchmark prompt exceeds shared bound')
    started=perf_counter(); forwards=None
    if profile=='greedy':
        tokens=tuple(model.generate(prompt,MAX_TOKENS)); completed=len(tokens)<MAX_TOKENS
    elif profile=='legacy_beam':
        beams=beam_search(model,prompt,width=4,max_tokens=MAX_TOKENS,alpha=.6)
        best=next((b for b in beams if b.finished),None); tokens=best.tokens if best else (); completed=best is not None
    elif profile=='utf8_beam':
        result=decode(model,tokenizer,prompt,width=4,max_tokens=MAX_TOKENS,alpha=.6,no_repeat=3)
        tokens=result['tokens']; completed=result['completed']; forwards=result['forward_calls']
    else: raise ValueError('unknown profile')
    try: output=tokenizer.decode(tokens).strip(); valid_utf8=True
    except UnicodeDecodeError: output=tokenizer.decode(tokens,errors='replace').strip(); valid_utf8=False
    return {'output':output,'completed':completed,'valid_utf8':valid_utf8,'nonempty':bool(output),'repeated_trigram':any(repeats(tokens[:i],t,3) for i,t in enumerate(tokens)),
            'generated_tokens':len(tokens),'forward_calls':forwards,'seconds':perf_counter()-started}


def grade(result,row):
    # Reference fields are consulted only after decoding the prompt.
    output=result['output']; eligible=result['completed'] and result['valid_utf8'] and result['nonempty']
    is_json=row.get('json',False) or row.get('category')=='structured'
    valid_json=correct_json=False
    if is_json and eligible:
        try: value=strict_json(output); valid_json=isinstance(value,dict); correct_json=valid_json and exact_json(value,strict_json(row['response']))
        except ValueError: pass
    return {**result,'id':row['id'],'exact_match':eligible and norm(output)==norm(row['response']),
            'required_terms':eligible and all(norm(t) in norm(output) for t in row['required']) if not is_json else None,
            'valid_json':valid_json if is_json else None,'exact_structure':correct_json if is_json else None}


def summarize(rows):
    keys=('completed','valid_utf8','nonempty','repeated_trigram','exact_match','required_terms','valid_json','exact_structure')
    return {'cases':len(rows),**{k:sum(r[k] is True for r in rows) for k in keys},'text_cases':sum(r['required_terms'] is not None for r in rows),'json_cases':sum(r['valid_json'] is not None for r in rows),'seconds':sum(r['seconds'] for r in rows),'generated_tokens':sum(r['generated_tokens'] for r in rows),'details':rows}


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument('--language',choices=('en','sq'),required=True); a=parser.parse_args(argv)
    model,tok,prompt,suites,path,digests=load_experiment(a.language)
    report={'language':a.language,'parameters':model.parameter_count,'vocabulary':tok.vocab_size,'checkpoint_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'dataset_sha256':digests,'max_tokens':MAX_TOKENS,'beam_width':4,'alpha':.6,'no_repeat_ngram':3,'production_authorized':False,'independent_annotation_verified':False,'weights_changed':False,'suites':{}}
    for name,cases in suites.items():
        report['suites'][name]={profile:summarize([grade(run_profile(model,tok,prompt(row),profile),row) for row in cases]) for profile in PROFILES}
    report['candidate_improved']=all(s['utf8_beam']['exact_match']>=s['greedy']['exact_match'] and s['utf8_beam']['required_terms']>=s['greedy']['required_terms'] and s['utf8_beam']['exact_structure']>=s['greedy']['exact_structure'] for s in report['suites'].values()) and any(s['utf8_beam']['exact_match']>s['greedy']['exact_match'] for s in report['suites'].values())
    print(json.dumps(report,indent=2,ensure_ascii=False,allow_nan=False))


if __name__=='__main__': main()
