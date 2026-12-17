"""Fetch only allowlisted immutable source files and replay exact selection."""
import argparse,json,tempfile,urllib.request
from pathlib import Path
from grounding_data import require
from proof_data import DIR,REPO,REVISION,KINDS,LANGS,load,select,filehash
def download(root,manifest):
    allowed={f'cldr-json/cldr-localenames-full/main/{l}/{k}.json' for l in LANGS for k in KINDS}|{'LICENSE'}
    for e in manifest['sources']:
        require(e['repo']==REPO and e['commit']==REVISION and e['path'] in allowed and 0<e['bytes']<=100000,'Source allowlist')
        p=root/e['local'];require(root.resolve() in p.resolve().parents,'Local containment')
        url='https://raw.githubusercontent.com/'+REPO+'/'+REVISION+'/'+e['path']
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'XSUS-proof-replay'}),timeout=45) as r:b=r.read(e['bytes']+1)
        require(len(b)==e['bytes'] and filehash(b)==e['blobSha'],'Source integrity')
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
def replay(root):
    g,m=load();require(g==select(root,m['sources']),'Exact source selection replay')
    print('XSUS_PROOF_SOURCE_REPLAY_OK',flush=True)
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--root',type=Path);a.add_argument('--download',action='store_true');v=a.parse_args();require(bool(v.root)^v.download,'Specify source')
    if v.download:
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);_,m=load();download(root,m);replay(root)
    else:replay(v.root)
if __name__=='__main__':main()
