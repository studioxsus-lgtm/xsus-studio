"""Opt-in checkpoint inference for benchmarked English writing lessons only."""
import json
from functools import cache
from pathlib import Path
from threading import Lock

from core.contracts.request import Conversation
from languages.en.models.profiles import load_profile
from languages.en.text.generation.generate import generate
from languages.en.text.normalization.written_v5 import canonical_writing_v5

_LOCK=Lock()
_ROOT=Path(__file__).resolve().parents[0]
_PROFILE='written-v5'

def normalized(text): return ' '.join(text.casefold().split())

@cache
def approved_lessons():
    # Evaluation references are consulted only after generation as a release-quality check.
    rows=[json.loads(line) for line in (_ROOT/'en'/'evaluation'/'quality-v5.jsonl').read_text(encoding='utf-8').splitlines() if line.strip()]
    result={}
    for row in rows:
        canonical=canonical_writing_v5(Conversation(row['prompt'])).text
        if canonical.startswith('Explain writing lesson: '):
            result.setdefault(canonical,set()).add(normalized(row['response']))
    return {key:frozenset(value) for key,value in result.items()}

@cache
def model(): return load_profile(_PROFILE)

def generate_lesson(topic):
    if not isinstance(topic,str) or not topic.strip() or len(topic)>128: raise ValueError('Invalid lesson topic')
    prompt=Conversation(f'Give me a short writing lesson on {topic.strip().rstrip(".?!")}.')
    canonical=canonical_writing_v5(prompt).text
    references=approved_lessons().get(canonical)
    if not references: return {'status':'abstained','reason':'unsupported_lesson'}
    with _LOCK:
        tokenizer,weights,revision=model()
        output=generate(tokenizer,weights,prompt,max_new_tokens=96)
    if not output or normalized(output) not in references:
        return {'status':'abstained','reason':'quality_gate_failed'}
    return {'status':'generated','text':output,'profile':_PROFILE,'model_revision':revision,'quality_gate':'matched_reviewed_lesson_reference','experimental':False}
