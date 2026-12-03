"""Compare uninterrupted versus epoch-boundary resumed training on real corpus."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter
import numpy as np

from ..data.preparation.corpus import load_corpus
from ..models.transformer_v10 import TransformerV10
from ..training.experiment_v102 import prepare_split,train_tokenizer,encoded_rows
from ..training.training_state_v105 import TrainingState

ROOT=Path(__file__).resolve().parents[1]


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--layers',type=int,choices=(1,2),default=1)
    parser.add_argument('--accumulate-steps',type=int,default=1)
    args=parser.parse_args(argv)
    legacy,added,v7,regression,test=(load_corpus(ROOT/name) for name in ('data/training-v5.jsonl','data/v7-authored.jsonl','evaluation/v7-holdout.jsonl','evaluation/quality-v5.jsonl','evaluation/v10-generation-holdout.jsonl'))
    train,_,_,_=prepare_split(legacy+added,v7+regression+test)
    tokenizer=train_tokenizer(train); rows=encoded_rows(tokenizer,train,256)
    def fresh():
        return TrainingState.initialize(TransformerV10(tokenizer.vocab_size,context=256,width=64,ff=128,heads=4,layers=args.layers),tokenizer,rows,4,accumulate_steps=args.accumulate_steps)
    started=perf_counter(); continuous=fresh(); continuous.advance(rows,4); continuous_seconds=perf_counter()-started
    started=perf_counter(); interrupted=fresh(); interrupted.advance(rows,2)
    with TemporaryDirectory(prefix='xsus-resume-v105-') as name:
        path=Path(name)/'state.npz'; interrupted.save(path); bytes_count=path.stat().st_size
        restored=TrainingState.load(path,rows); restored.advance(rows,4)
    resumed_seconds=perf_counter()-started
    def identical(left,right):
        return all(np.array_equal(left[k],right[k]) for k in left)
    report={'training_rows':len(rows),'parameters':continuous.model.parameter_count,'layers':args.layers,'accumulate_steps':args.accumulate_steps,'epochs':4,'interrupted_after_epoch':2,
            'optimizer_updates':continuous.optimizer.step,'resumed_optimizer_updates':restored.optimizer.step,
            'model_weights_bit_exact':identical(continuous.model.params,restored.model.params),
            'adam_first_moment_bit_exact':identical(continuous.optimizer.m,restored.optimizer.m),
            'adam_second_moment_bit_exact':identical(continuous.optimizer.v,restored.optimizer.v),
            'dataset_sha256':continuous.dataset_sha256,'temporary_training_state_bytes':bytes_count,
            'continuous_seconds':continuous_seconds,'resumed_seconds':resumed_seconds,'production_authorized':False}
    print(json.dumps(report,indent=2,allow_nan=False))


if __name__=='__main__':
    main()
