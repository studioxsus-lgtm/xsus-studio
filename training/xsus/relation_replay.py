"""Re-download only the pinned public sources and replay selected extraction."""
import argparse,json,re,tempfile,urllib.request
from pathlib import Path
from grounding_data import require
from relation_data import DIR,source,derive,load,filehash

def download(root,manifest):
    allowed={'UniversalDependencies/UD_English-EWT','UniversalDependencies/UD_French-GSD','UniversalDependencies/UD_Albanian-STAF','unicode-org/cldr-json'}
    for e in manifest['udSources']+manifest['cldrSources']:
        require(e['repo'] in allowed and re.fullmatch('[0-9a-f]{40}',e['commit']) and re.fullmatch('[A-Za-z0-9_./-]+',e['path']) and '..' not in e['path'].split('/') and 0<e['bytes']<=30_000_000,'Pinned source bounds')
        p=root/e['local'];require(root.resolve() in p.resolve().parents,'Local containment')
        url='https://raw.githubusercontent.com/'+e['repo']+'/'+e['commit']+'/'+e['path']
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'XSUS-relation-source-replay'}),timeout=45) as r:raw=r.read(e['bytes']+1)
        require(len(raw)==e['bytes'] and filehash(raw)==e['blobSha'],'Source integrity')
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(raw)
def replay(root):
    m=json.loads((DIR/'provenance.json').read_text())
    for e in m['udSources']+m['cldrSources']:source(root,e)
    require(derive(root,m)==load(),'Exact source reconstruction')
    print('XSUS_RELATION_SOURCE_REPLAY_OK',flush=True)
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--root',type=Path);a.add_argument('--download',action='store_true');args=a.parse_args()
    require(bool(args.root)^args.download,'Select a replay source')
    if args.download:
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);download(root,json.loads((DIR/'provenance.json').read_text()));replay(root)
    else:replay(args.root)
if __name__=='__main__':main()
