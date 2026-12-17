"""Reproduce the selected corpus from the exact licensed upstream Git blobs.

No downloads are performed. Supply the verified source-root layout
<owner>/<repo>/<upstream path>. The checkpoint archive contains these files.
"""
import argparse
import collections
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from grounding_data import require
from domain_data import DIR,LANGS,source_rows
CLDR='unicode-org/cldr-json';NE='nvkelso/natural-earth-vector'
BASE='cldr-json/cldr-core/supplemental/'
def gitblob(data):return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
def extract(root):
    meta=json.loads((DIR/'provenance.json').read_text())
    for source in meta['sources']:
        for f in source['paths']:
            p=root/source['repo']/f['path'];require(p.is_file() and gitblob(p.read_bytes())==f['blobSha'],'Upstream blob mismatch: '+str(p))
    def get(repo,path):return json.loads((root/repo/path).read_text())
    names={k:{l:get(CLDR,f'cldr-json/cldr-localenames-full/main/{l}/{k}.json')['main'][l]['localeDisplayNames'][k] for l in LANGS} for k in ('territories','languages','scripts')}
    def loc(kind,k):return {l:names[kind][l].get(k) for l in LANGS}
    def shared(v):return {l:v for l in LANGS}
    def valid(o):return all(isinstance(o[l],str) and 0<len(o[l])<=120 and '\n' not in o[l] and '\r' not in o[l] for l in LANGS)
    def fact(key,values):return dict(key=key,values=values)
    contained=get(CLDR,BASE+'territoryContainment.json')['supplemental']['territoryContainment']
    currencies=get(CLDR,BASE+'currencyData.json')['supplemental']['currencyData']['region']
    likely=get(CLDR,BASE+'likelySubtags.json')['supplemental']['likelySubtags']
    rows=[];seen=set()
    def add(row):
        if not valid(row['names']) or any(not valid(x['values']) for x in row['facts'].values()) or len(row['facts'])<2:return
        keys={row['domain']+'|'+l+'|'+unicodedata.normalize('NFKC',v).lower() for l,v in row['names'].items()}
        if seen&keys:return
        seen.update(keys);rows.append(row)
    for macro in contained['001']['_contains']:
        for sub in contained[macro]['_contains']:
            if sub not in contained or contained[sub].get('_grouping'):continue
            for code in contained[sub]['_contains']:
                if not re.fullmatch('[A-Z]{2}',code):continue
                fs=dict(macroregion=fact(macro,loc('territories',macro)),subregion=fact(sub,loc('territories',sub)))
                date=meta['currencyAsOf'];active=[k for item in currencies.get(code,[]) for k,v in item.items() if v.get('_tender')!='false' and v.get('_from',date)<=date and v.get('_to',date)>=date]
                if len(active)==1:fs['currency']=fact(active[0],shared(active[0]))
                add(dict(id='territory:'+code,source='cldr',domain='territory',group='territory:'+sub,names=loc('territories',code),facts=fs))
    for code,val in sorted(likely.items()):
        if not re.fullmatch('[a-z]{2,3}',code) or code=='und':continue
        l,s,t=val.split('-')[:3]
        if l!=code:continue
        add(dict(id='language:'+code,source='cldr',domain='language',group='language:'+code,names=loc('languages',code),facts=dict(likelyScript=fact(s,loc('scripts',s)),likelyTerritory=fact(t,loc('territories',t)),languageCode=fact(code,shared(code)))))
    for f in get(NE,'geojson/ne_110m_populated_places.geojson')['features']:
        p=f['properties'];iso=p.get('ISO_A2')
        if not isinstance(iso,str) or not re.fullmatch('[A-Z]{2}',iso) or any(not p.get(k) for k in ('NAME','NAME_EN','NAME_FR','ADM1NAME','TIMEZONE','NE_ID')) or p['TIMEZONE']=='Unknown':continue
        fs=dict(cityTerritory=fact(iso,loc('territories',iso)),cityRegion=fact(p['ADM1NAME'],shared(p['ADM1NAME'])),cityTimezone=fact(p['TIMEZONE'],shared(p['TIMEZONE'])))
        add(dict(id='city:'+str(p['NE_ID']),source='natural-earth',domain='city',group='city:'+iso,names=dict(sq=p['NAME'],en=p['NAME_EN'],fr=p['NAME_FR']),facts=fs))
    require(dict(collections.Counter(r['domain'] for r in rows))==meta['counts'],'Derived counts')
    return sorted(rows,key=lambda x:x['id'])
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source-root',required=True,type=Path);args=p.parse_args()
    derived=extract(args.source_root);require(derived==sorted(source_rows(),key=lambda x:x['id']),'Source-derived corpus differs from committed rows')
    print(f'XSUS_DOMAIN_SOURCE_REPLAY_OK {len(derived)} exact selected records')
if __name__=='__main__':main()
