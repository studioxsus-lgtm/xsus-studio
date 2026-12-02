"""Offline, non-promoting V7 experiment using XSUS's native checkpoint.

Run from the Future XSUS Core package. No production registry is modified.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
from random import Random
from time import perf_counter
import tracemalloc
import unicodedata

from ..data.preparation.corpus import load_corpus
from ..models.checkpoint import load_checkpoint, save_checkpoint
from ..text.generation.generate import generate
from .train import _prepare_examples, _encode, _mean_loss

ROOT = Path(__file__).resolve().parents[1]


def normalized(text):
    return ' '.join(unicodedata.normalize('NFKC', text).casefold().split())


def key(example):
    return (normalized(example.conversation.text), tuple(
        (turn.role, normalized(turn.text)) for turn in example.conversation.history))


def audit(training, evaluation):
    keys = Counter(key(row) for row in training)
    targets = {normalized(row.response) for row in training}
    eval_keys = {key(row) for row in evaluation}
    return {'training_rows': len(training), 'unique_conversations': len(keys),
            'duplicate_conversations': len(training) - len(keys),
            'evaluation_rows': len(evaluation),
            'conversation_overlap': len(keys.keys() & eval_keys),
            'evaluation_rows_with_shared_target': sum(normalized(row.response) in targets for row in evaluation)}


def clean_training(training, evaluation):
    """Exclude exact normalized prompts and targets; semantic overlap remains possible."""
    excluded = {key(row) for row in evaluation}
    targets = {normalized(row.response) for row in evaluation}
    groups = {}
    for row in training:
        groups.setdefault(key(row), []).append(row)
    return tuple(rows[0] for k, rows in groups.items()
                 if k not in excluded and len({normalized(r.response) for r in rows}) == 1
                 and normalized(rows[0].response) not in targets)


def metrics(tokenizer, model, cases):
    started = perf_counter()
    encoded = _encode(tokenizer, _prepare_examples(cases, model.prompt_format))
    loss = _mean_loss(model, encoded)
    outputs = [generate(tokenizer, model, row.conversation, max_new_tokens=96) for row in cases]
    return {'loss_per_token': round(loss, 6),
            'exact_matches': sum(normalized(output) == normalized(row.response) for output, row in zip(outputs, cases)),
            'cases': len(cases), 'elapsed_seconds': round(perf_counter() - started, 3)}


def main(argv=None):
    from .vectorized import VectorizedTrainer
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--epochs', type=int, default=3)
    args = parser.parse_args(argv)
    baseline = ROOT / 'models/checkpoints/xsus-en-written-v5.json.gz'
    if args.epochs < 1 or args.output.exists() or args.output.resolve().is_relative_to(ROOT / 'models'):
        parser.error('positive epochs and a new output outside the model registry are required')
    legacy = load_corpus(ROOT / 'data/training-v5.jsonl')
    added = load_corpus(ROOT / 'data/v7-authored.jsonl')
    holdout = load_corpus(ROOT / 'evaluation/v7-holdout.jsonl')
    regression = load_corpus(ROOT / 'evaluation/quality-v5.jsonl')
    full_audit = audit(legacy + added, holdout + regression)
    # Keep the new experimental holdout separate from legacy regression tests.
    training = clean_training(legacy + added, holdout + regression)
    if not training or audit(training, holdout + regression)['conversation_overlap']:
        raise ValueError('invalid clean training split')
    tokenizer, model, revision = load_checkpoint(baseline)
    report = {'baseline_revision': revision, 'audit': full_audit,
              'cleaned_audit': audit(training, holdout + regression),
              'legacy_checkpoint_provenance_note': 'manifest claims are not independently authenticated',
              'semantic_contamination_excluded': False, 'epochs': args.epochs,
              'baseline': metrics(tokenizer, model, holdout),
              'baseline_regression': metrics(tokenizer, model, regression)}
    # A bounded fine-tune on original authored examples, with a reproducible
    # replay sample from the cleaned existing data to mitigate forgetting.
    rng = Random(23)
    new_keys = {key(r) for r in added}
    fresh = [r for r in training if key(r) in new_keys]
    replay = [r for r in training if key(r) not in new_keys]
    selected = tuple(fresh + rng.sample(replay, min(64, len(replay))))
    encoded = _encode(tokenizer, _prepare_examples(selected, model.prompt_format))
    trainer = VectorizedTrainer(model)
    tracemalloc.start()
    started = perf_counter()
    for _ in range(args.epochs):
        rng.shuffle(encoded)
        for prompt, targets in encoded:
            prefix = prompt.copy()
            for target in targets:
                trainer.train_step(prefix, target, 0.002)
                prefix.append(target)
    trainer.copy_to(model)
    report['training_seconds'] = round(perf_counter() - started, 3)
    report['training_python_peak_bytes'] = tracemalloc.get_traced_memory()[1]
    tracemalloc.stop()
    report['training_examples'] = len(selected)
    save_checkpoint(args.output, tokenizer, model)
    tokenizer, model, revision = load_checkpoint(args.output)
    report['candidate_revision'] = revision
    report['candidate'] = metrics(tokenizer, model, holdout)
    report['candidate_regression'] = metrics(tokenizer, model, regression)
    report['release_authorized'] = False
    report['candidate_improved'] = (report['candidate']['loss_per_token'] < report['baseline']['loss_per_token']
                                    and report['candidate']['exact_matches'] > report['baseline']['exact_matches']
                                    and report['candidate_regression']['loss_per_token'] <= report['baseline_regression']['loss_per_token']
                                    and report['candidate_regression']['exact_matches'] >= report['baseline_regression']['exact_matches'])
    report['data_sha256'] = {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest()
                             for name in ('data/training-v5.jsonl', 'data/v7-authored.jsonl', 'evaluation/v7-holdout.jsonl', 'evaluation/quality-v5.jsonl')}
    print(json.dumps(report, indent=2, allow_nan=False))
    return report


if __name__ == '__main__':
    main()
