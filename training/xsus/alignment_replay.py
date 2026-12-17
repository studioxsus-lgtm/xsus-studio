"""Verify every fresh QA record against pinned upstream Git blobs.

Optionally download only the two public, pinned dataset files into a
temporary folder; no external model or credentials are used.
"""
import argparse,hashlib,json,tempfile,urllib.request
from pathlib import Path
from grounding_data import require
from alignment_data import DIR,fresh
LIMIT=12_000_000

def blob_sha(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()

def verify(root):
    records=fresh();meta=json.loads((DIR/'provenance.json').read_text())
    for src in meta['sources']:
        filename=Path(src['path']).name;raw=(root/src['id']/filename).read_bytes()
        require(0<len(raw)<=LIMIT and blob_sha(raw)==src['blobSha'],'Upstream Git blob checksum')
        articles=json.loads(raw)['data']
        for r in records:
            if r['source']!=src['id']:continue
            a=articles[r['articleIndex']];p=a['paragraphs'][r['paragraphIndex']]
            require(a['title']==r['article'] and p['context']==r['passage'],'Source article or paragraph drift')
            index={q['id']:q for q in p['qas']}
            for q in r['qas']:
                original=index[q['id']]
                require(q['question']==original['question'] and q['impossible']==(original.get('is_impossible') is True),'Original question labels')
                for target,upstream in [('answers','answers'),('plausible','plausible_answers')]:
                    valid={(v['text'],v['answer_start']) for v in original.get(upstream,[])}
                    require(all((v['text'],v['start']) in valid for v in q[target]),'Source answer not annotated')
    print('XSUS_ALIGNMENT_SOURCE_REPLAY_OK '+str(len(records))+' paragraphs '+str(sum(len(r['qas']) for r in records))+' annotated questions',flush=True)

def download(root):
    meta=json.loads((DIR/'provenance.json').read_text())
    allowed={'squad':('rajpurkar/SQuAD-explorer','eee5fdbf62f8613a7812b03419e6b29617b74fd1','dataset/dev-v2.0.json'),'piaf':('etalab-ia/piaf-code','86948a73b26498948e70ad92e4b9b0231eac81f7','piaf-v1.0.json')}
    for src in meta['sources']:
        require((src['repo'],src['commit'],src['path'])==allowed[src['id']],'Unapproved source')
        url='https://raw.githubusercontent.com/'+src['repo']+'/'+src['commit']+'/'+src['path']
        with urllib.request.urlopen(url,timeout=60) as response:
            raw=response.read(LIMIT+1)
        require(len(raw)<=LIMIT and blob_sha(raw)==src['blobSha'],'Downloaded Git blob mismatch')
        path=root/src['id']/Path(src['path']).name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw)

def main():
    p=argparse.ArgumentParser(description=__doc__);g=p.add_mutually_exclusive_group(required=True);g.add_argument('--root',type=Path);g.add_argument('--download',action='store_true');args=p.parse_args()
    if args.root:verify(args.root)
    else:
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);download(root);verify(root)
if __name__=='__main__':main()
