"""Deterministic frequency-weighted byte BPE; larger vocabulary, no external model."""
import collections
from scale import merge, require, segments

MAX_VOCAB=4096
MAX_CORPUS_BYTES=8*1024*1024
MAX_UNIQUE_SEGMENTS=150_000


class WeightedBPE:
    def __init__(self,merges):
        require(isinstance(merges,list) and len(merges)<=MAX_VOCAB-259,'Invalid merge table')
        self.vocab=[None]*3+[bytes([v]) for v in range(256)]; self.merges=[]; known=set(self.vocab[3:])
        for pair in merges:
            require(isinstance(pair,list) and len(pair)==2 and all(type(i) is int and 3<=i<len(self.vocab) for i in pair),'Invalid merge reference')
            a,b=pair; raw=self.vocab[a]+self.vocab[b]; require(len(raw)<=64 and raw not in known,'Invalid merged bytes'); self.merges.append([a,b]); self.vocab.append(raw); known.add(raw)
        self.ranks={tuple(p):i for i,p in enumerate(self.merges,259)}; self.cache={}

    @classmethod
    def train(cls,records,size=1024):
        require(type(size) is int and 259<=size<=MAX_VOCAB,'Invalid vocabulary size')
        seqs=collections.Counter(); used=0
        for row in records:
            text=row['text']; used+=len(text.encode()); require(used<=MAX_CORPUS_BYTES,'Tokenizer corpus byte budget (no silent truncation)')
            for seg in segments(text):
                seqs[tuple(v+3 for v in seg.encode())]+=1
                require(len(seqs)<=MAX_UNIQUE_SEGMENTS,'Tokenizer unique-segment budget')
        require(seqs,'Empty tokenizer sample'); model=cls([]); known=set(model.vocab[3:])
        while len(model.vocab)<size:
            pair_counts=collections.Counter()
            for seq,count in seqs.items():
                for pair in zip(seq,seq[1:]): pair_counts[pair]+=count
            best=next((p for p in sorted(pair_counts,key=lambda p:(-pair_counts[p],p[0],p[1])) if pair_counts[p]>=2 and len(model.vocab[p[0]]+model.vocab[p[1]])<=64 and model.vocab[p[0]]+model.vocab[p[1]] not in known),None)
            if best is None: break
            a,b=best; token=len(model.vocab); raw=model.vocab[a]+model.vocab[b]; model.vocab.append(raw); model.merges.append([a,b]); known.add(raw)
            updated=collections.Counter()
            for seq,count in seqs.items(): updated[tuple(merge(seq,a,b,token))]+=count
            seqs=updated
        return cls(model.merges)

    def encode_segment(self,segment):
        cached=self.cache.get(segment)
        if cached is not None: return cached
        ids=[v+3 for v in segment.encode()]
        while len(ids)>1:
            rank=min((self.ranks.get(p,MAX_VOCAB) for p in zip(ids,ids[1:])),default=MAX_VOCAB)
            if rank==MAX_VOCAB: break
            a,b=self.merges[rank-259]; ids=merge(ids,a,b,rank)
        seq=tuple(ids)
        if len(self.cache)<16384 and len(segment)<=256: self.cache[segment]=seq
        return seq

    def encode(self,text):
        require(isinstance(text,str) and len(text)<=100000,'Tokenizer input length')
        return [v for seg in segments(text) for v in self.encode_segment(seg)]

    def decode(self,ids):
        require(all(type(i) is int and 3<=i<len(self.vocab) for i in ids),'Invalid token'); return b''.join(self.vocab[i] for i in ids).decode('utf-8',errors='strict')
