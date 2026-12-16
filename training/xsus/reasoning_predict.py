"""Offline experimental reference inference; no public route or answer generation."""
import argparse
import json
from reasoning import load_checkpoint, predict


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--checkpoint',required=True); p.add_argument('--sha256',required=True)
    p.add_argument('--passage',required=True); p.add_argument('--question',required=True)
    a=p.parse_args(); model,vocab=load_checkpoint(a.checkpoint,a.sha256)
    print(json.dumps({'experimental':True,'productionReady':False,**predict(model,a.passage,a.question,vocab)},ensure_ascii=False))


if __name__=='__main__': main()
