"""Albanian-only experimental checkpoint envelope around the shared numerical architecture."""
import json
from pathlib import Path
import numpy as np

from languages.en.models.transformer_v10 import TransformerV10
from languages.en.text.tokenizer import BytePairTokenizer

FORMAT='xsus-sq-transformer-v1017'


def save(path,model,tokenizer):
    if model.vocab!=tokenizer.vocab_size:
        raise ValueError('tokenizer mismatch')
    meta={'format':FORMAT,'language':'sq','vocab':model.vocab,'context':model.context,'width':model.width,
          'ff':model.ff,'heads':model.heads,'layers':model.layers,'merges':tokenizer.merges}
    with Path(path).open('xb') as destination:
        np.savez_compressed(destination,metadata=np.array(json.dumps(meta)),**model.params)


def load(path):
    with np.load(path,allow_pickle=False) as archive:
        meta=json.loads(str(archive['metadata']))
        if meta.get('format')!=FORMAT or meta.get('language')!='sq':
            raise ValueError('Albanian checkpoint required')
        model=TransformerV10(meta['vocab'],meta['context'],meta['width'],meta['ff'],heads=meta['heads'],layers=meta['layers'])
        tokenizer=BytePairTokenizer(tuple(tuple(pair) for pair in meta['merges']))
        if tokenizer.vocab_size!=model.vocab or set(archive.files)!=set(model.params)|{'metadata'}:
            raise ValueError('checkpoint structure mismatch')
        for name,value in model.params.items():
            array=archive[name]
            if array.shape!=value.shape or array.dtype!=np.float32 or not np.isfinite(array).all():
                raise ValueError('invalid checkpoint weights')
            model.params[name]=array.copy()
    return model,tokenizer
