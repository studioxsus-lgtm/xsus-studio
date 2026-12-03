"""Experimental symmetric int8 weight archive; dequantizes for NumPy inference."""
import json
from pathlib import Path
import numpy as np

from .transformer_v10 import TransformerV10
from ..text.tokenizer import BytePairTokenizer
from ..text.normalization.model_input import FORMATS


def save_quantized(path,model,tokenizer,format_name):
    if tokenizer.vocab_size!=model.vocab or format_name not in FORMATS:
        raise ValueError('invalid tokenizer or prompt format')
    arrays={}; scales={}; maximum_error=0.
    for name,value in model.params.items():
        if not np.isfinite(value).all(): raise ValueError('nonfinite model weights')
        peak=float(np.max(np.abs(value)))
        scale=peak/127 if peak else 1.
        quantized=np.clip(np.rint(value/scale),-127,127).astype(np.int8)
        arrays[name]=quantized; scales[name]=scale
        maximum_error=max(maximum_error,float(np.max(np.abs(value-quantized.astype(np.float32)*scale))))
    meta={'format':'xsus-en-transformer-int8-v10.14','vocab':model.vocab,'context':model.context,'width':model.width,
          'ff':model.ff,'heads':model.heads,'layers':model.layers,'merges':tokenizer.merges,'prompt_format':format_name,'scales':scales}
    with Path(path).open('xb') as destination:
        np.savez_compressed(destination,metadata=np.array(json.dumps(meta,allow_nan=False)),**arrays)
    return maximum_error


def load_quantized(path):
    with np.load(path,allow_pickle=False) as archive:
        meta=json.loads(str(archive['metadata']))
        if meta['format']!='xsus-en-transformer-int8-v10.14' or meta['prompt_format'] not in FORMATS:
            raise ValueError('invalid quantized checkpoint format')
        model=TransformerV10(meta['vocab'],meta['context'],meta['width'],meta['ff'],heads=meta['heads'],layers=meta['layers'])
        tokenizer=BytePairTokenizer(tuple(tuple(pair) for pair in meta['merges']))
        if tokenizer.vocab_size!=model.vocab or set(archive.files)!=set(model.params)|{'metadata'} or set(meta['scales'])!=set(model.params):
            raise ValueError('quantized checkpoint structure mismatch')
        for name,expected in model.params.items():
            value=archive[name]; scale=meta['scales'][name]
            if value.dtype!=np.int8 or value.shape!=expected.shape or type(scale) not in (int,float) or not np.isfinite(scale) or scale<=0 or (value==-128).any():
                raise ValueError('invalid quantized tensor')
            restored=value.astype(np.float32)*scale
            if not np.isfinite(restored).all(): raise ValueError('nonfinite dequantized weights')
            model.params[name]=restored.astype(np.float32)
    return model,tokenizer,meta['prompt_format']
