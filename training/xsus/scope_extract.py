"""Reproduce selected real QA rows from verified licensed upstream files.
Network-independent. The full upstream datasets are not redistributed here.
"""
import argparse,json,hashlib,re
from pathlib import Path
from grounding_data import require
from domain_data import source_rows,LANGS,norm
from domain_extract import gitblob
ROOT=Path(__file__).resolve().parents[2];DIR=ROOT/'data/xsus-scope-v13'
def h32(text):
    h=2166136261
    for ch in text:h=((h^ord(ch))*16777619)&0xffffffff
    return h
def ulen(s):return len(s.encode('utf-16-le'))//2
def derive_natural(root):
    meta=json.loads((DIR/'provenance.json').read_text());out=[]
    for src in meta['sources'][:2]:
        sid=src['id'];path=root/sid/Path(src['path']).name;raw=path.read_bytes();require(gitblob(raw)==src['blobSha'],'Upstream data hash mismatch')
        data=json.loads(raw)['data']
        for ai in src['selectedArticleIndices']:
            article=data[ai];paras=[]
            for pi,p in enumerate(article['paragraphs']):
                ctx=p['context']
                if not 100<=ulen(ctx)<=1800 or re.search(r'<(?:script|iframe)',ctx,re.I):continue
                def valid(xs):
                    ans=[]
                    for v in xs or []:
                        t=v.get('text');i=v.get('answer_start')
                        if isinstance(t,str) and t.strip() and ulen(t)<=150 and type(i) is int and i>=0 and ctx[i:i+len(t)]==t and dict(text=t,start=i) not in ans:ans.append(dict(text=t,start=i))
                    return ans
                qa=[]
                for q in p['qas']:
                    if not isinstance(q.get('question'),str) or not 6<=ulen(q['question'])<=350 or not isinstance(q.get('id'),str):continue
                    impossible=q.get('is_impossible') is True;a=valid(q.get('answers'));pa=valid(q.get('plausible_answers'))
                    if not(pa if impossible else a):continue
                    qa.append(dict(id=q['id'],question=q['question'],impossible=impossible,answers=[] if impossible else a,plausible=pa if impossible else []))
                pos=sorted([q for q in qa if not q['impossible']],key=lambda q:h32(q['id']))[:src['maxAnswerable']]
                neg=sorted([q for q in qa if q['impossible']],key=lambda q:h32(q['id']))[:src['maxImpossible']]
                if not pos or len(pos)<2 and not neg:continue
                paras.append(dict(id=f'{sid}:{ai}:{pi}',source=sid,language='en' if sid=='squad' else 'fr',article=article['title'],articleIndex=ai,paragraphIndex=pi,passage=ctx,qas=pos+neg))
            out.extend(sorted(paras,key=lambda p:h32(p['id']))[:src['maxParagraphs']])
    return sorted(out,key=lambda p:(p['source'],p['articleIndex'],p['paragraphIndex']))
def derive_known(root):
    b=root/'unicode-org/cldr-json/cldr-json'
    # Verify each exact CLDR input against parent provenance before using it.
    provenance=json.loads((ROOT/'data/xsus-domain-evidence-v12/provenance.json').read_text())
    src=next(s for s in provenance['sources'] if s['repo']=='unicode-org/cldr-json')
    files={p['path']:p['blobSha'] for p in src['paths']}
    def get(path):
        full=root/src['repo']/path;raw=full.read_bytes();require(gitblob(raw)==files[path],'CLDR blob mismatch');return json.loads(raw)
    d=get('cldr-json/cldr-core/supplemental/likelySubtags.json')['supplemental']['likelySubtags']
    names={k:{l:get(f'cldr-json/cldr-localenames-full/main/{l}/{k}.json')['main'][l]['localeDisplayNames'][k] for l in LANGS} for k in ('languages','scripts','territories')}
    old=source_rows();ids={r['id'] for r in old};existing={norm(x) for r in old for x in r['names'].values()};seen=set();rows=[]
    for code,val in sorted(d.items()):
        if not re.fullmatch('[a-z]{2,3}',code) or code=='und' or 'language:'+code in ids:continue
        a,s,t=val.split('-')[:3]
        if a!=code:continue
        n={l:names['languages'][l].get(code) for l in LANGS}
        if not n['en'] or any(v and norm(v) in existing for v in n.values()):continue
        if any(not names['scripts'][l].get(s) or not names['territories'][l].get(t) for l in LANGS):continue
        labels={l:n[l] or n['en'] for l in LANGS}
        alias={l+'|'+norm(v) for l,v in labels.items()}
        if alias&seen:continue
        seen.update(alias)
        rows.append(dict(id='language:'+code,source='cldr-fresh',domain='language',group='language:'+code,names=labels,fallbackLanguages=[l for l in LANGS if not n[l]],facts=dict(likelyScript=dict(key=s,values={l:names['scripts'][l][s] for l in LANGS}),likelyTerritory=dict(key=t,values={l:names['territories'][l][t] for l in LANGS}),languageCode=dict(key=code,values={l:code for l in LANGS}))))
    return rows
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--natural-root',type=Path);p.add_argument('--cldr-root',type=Path);p.add_argument('--write-known',action='store_true');args=p.parse_args()
    if args.natural_root:
        actual=[json.loads(line) for f in sorted((DIR/'natural-qa').glob('part-*.jsonl')) for line in f.read_text().splitlines()]
        require(derive_natural(args.natural_root)==actual,'Selected raw QA records do not match exact extraction');print('XSUS_SCOPE_NATURAL_REPLAY_OK',len(actual))
    if args.cldr_root:
        rows=derive_known(args.cldr_root)
        if args.write_known:
            path=DIR/'fresh-known.jsonl';require(not path.exists(),'Refusing overwrite');path.write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rows))
        else:require(rows==[json.loads(line) for line in (DIR/'fresh-known.jsonl').read_text().splitlines()],'Fresh CLDR derivation differs')
        print('XSUS_SCOPE_CLDR_REPLAY_OK',len(rows))
if __name__=='__main__':main()
