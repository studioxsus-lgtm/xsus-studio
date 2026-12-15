"""Governed, bounded multilingual training-corpus builder; no network acquisition."""
import argparse
import collections
import hashlib
import json
import pathlib
import re
import unicodedata
from scale import LANGS, atomic_write, digest, load_dataset, require, validate_dataset

ROOT = pathlib.Path(__file__).resolve().parents[2]
MAX_RECORDS = 3000
MAX_SOURCE_BYTES = 8 * 1024 * 1024
KEY = re.compile(r'[a-z0-9][a-z0-9-]{0,47}')
WORD = re.compile(r'[^\W_]+', re.UNICODE)
PRIVATE = re.compile(r'[\w.+-]+@[\w.-]+\.[a-z]{2,}|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----', re.I)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def read_verified(path, expected, limit=MAX_SOURCE_BYTES):
    require(isinstance(expected,str) and re.fullmatch(r'[0-9a-f]{64}',expected),'Invalid SHA-256 declaration')
    require(path.is_file() and path.stat().st_size <= limit,'Missing or oversized source')
    raw=path.read_bytes()
    require(len(raw)<=limit and sha(raw)==expected,'Source checksum mismatch')
    return raw


def safe_source(root, name):
    require(isinstance(name,str) and name and not pathlib.Path(name).is_absolute(),'Source must be relative')
    path=(root/name).resolve()
    require(path.is_relative_to(root.resolve()) and path!=root.resolve(),'Source path escapes manifest directory')
    return path


def words(text):
    return WORD.findall(unicodedata.normalize('NFC',text).casefold())


def shingles(tokens):
    return set(zip(tokens,tokens[1:],tokens[2:]))


def quality(text):
    require(isinstance(text,str) and 80<=len(text)<=4000,'Source passage length')
    normalized=unicodedata.normalize('NFC',text).strip()
    require(not PRIVATE.search(normalized),'Possible email address or private key')
    require(not any(unicodedata.category(c) in ('Cc','Cs','Cf') and c not in '\t\n\r' for c in normalized),'Unexpected control or format character')
    tokens=words(normalized)
    require(20<=len(tokens)<=650 and len(set(tokens))/len(tokens)>=0.35,'Passage word count or diversity')
    require(sum(c.isalpha() for c in normalized)/len(normalized)>=0.55,'Passage letter ratio')
    trigrams=list(zip(tokens,tokens[1:],tokens[2:]))
    require(len(set(trigrams))/len(trigrams)>=0.65,'Excessive repeated phrases')
    return normalized


def rows(raw,fmt):
    for number,line in enumerate(raw.decode('utf-8',errors='strict').splitlines(),1):
        if not line.strip() or (fmt=='passages-tsv-v1' and line.startswith('#')): continue
        if fmt=='passages-tsv-v1':
            fields=line.split('\t'); require(len(fields)==4,f'Invalid TSV row {number}')
            row=dict(zip(('topic','domain','language','text'),fields))
            row['id']=f"{row['topic']}-{row['language']}"
        else:
            row=json.loads(line)
            require(isinstance(row,dict) and set(row)=={'id','topic','domain','language','text'},f'Invalid JSONL row {number}')
        yield row


def audit_additions(base, additions):
    """Detect exact matches and lexical near-copies against protected and training data.

    This is not semantic or cross-language plagiarism detection. Existing legacy
    records are preserved, not reclassified or removed by this new policy.
    """
    seen={}; index=collections.defaultdict(set); exact=set()
    for r in base['training']+base['evaluation']:
        tokens=words(r['text']); exact.add(tuple(tokens)); gram=shingles(tokens)
        seen[r['id']]=gram
        for g in gram: index[g].add(r['id'])
    comparisons=0
    for r in additions:
        tokens=words(r['text']); key=tuple(tokens); require(key not in exact,'Exact duplicate passage')
        gram=shingles(tokens); candidates=set().union(*(index[g] for g in gram))
        require(len(candidates)<=MAX_RECORDS,'Near-duplicate candidate budget')
        for rid in sorted(candidates):
            comparisons+=1; require(comparisons<=2_000_000,'Near-duplicate comparison budget')
            other=seen[rid]; shared=len(gram & other)
            require(not (shared>=8 and (shared/len(gram|other)>=0.60 or shared/min(len(gram),len(other))>=0.80)),f'Near duplicate: {r["id"]} versus {rid}')
        exact.add(key); seen[r['id']]=gram
        for g in gram: index[g].add(r['id'])
    return comparisons


def build(manifest_path,base_path):
    manifest_path=pathlib.Path(manifest_path); base_path=pathlib.Path(base_path)
    require(manifest_path.stat().st_size<=65536,'Manifest size limit')
    manifest=json.loads(manifest_path.read_text(encoding='utf-8'))
    require(isinstance(manifest,dict) and set(manifest)=={'version','baseSha256','evaluationSha256','sources'} and manifest['version']=='1.0.0','Invalid manifest schema')
    read_verified(base_path,manifest['baseSha256']); base=load_dataset(base_path)
    require(digest(base['evaluation'])==manifest['evaluationSha256'],'Protected evaluation digest mismatch')
    sources=manifest['sources']; require(isinstance(sources,list) and 1<=len(sources)<=32,'Invalid source count')
    added=[]; source_ids=set(); ids={r['id'] for r in base['training']+base['evaluation']}; domains=collections.Counter(); topics=collections.defaultdict(set); source_stats=[]; byte_total=0
    for src in sources:
        require(isinstance(src,dict) and set(src)=={'id','path','sha256','format','license','provenance','authorization'},'Invalid source declaration')
        sid=src['id']; require(isinstance(sid,str) and KEY.fullmatch(sid) and sid not in source_ids,'Invalid source ID'); source_ids.add(sid)
        require(src['format'] in ('passages-tsv-v1','jsonl-v1') and src['license']=='CC0-1.0' and src['provenance'] in ('original-synthetic','original-authored'),'Unsupported source license or provenance')
        require(isinstance(src['authorization'],str) and 12<=len(src['authorization'])<=512,'Missing rights declaration')
        raw=read_verified(safe_source(manifest_path.parent,src['path']),src['sha256']); byte_total+=len(raw); require(byte_total<=MAX_SOURCE_BYTES,'Total source byte budget')
        count=0; languages=collections.Counter()
        for r in rows(raw,src['format']):
            require(all(isinstance(r[k],str) and KEY.fullmatch(r[k]) for k in ('id','topic','domain')) and r['language'] in LANGS,'Invalid passage identifiers')
            rid=f'v2-{sid}-{r["id"]}'; require(len(rid)<=80 and rid not in ids,'Duplicate or too-long passage ID'); ids.add(rid)
            text=quality(r['text']); added.append(dict(id=rid,language=r['language'],text=text,license=src['license'],provenance=src['provenance'],source=f'xsus-corpus-v2:{sid}',group=f'corpus-v2-{r["topic"]}'))
            count+=1; languages[r['language']]+=1; domains[r['domain']]+=1; topics[r['topic']].add(r['language'])
            require(len(added)+len(base['training'])+len(base['evaluation'])<=MAX_RECORDS,'Corpus record budget')
        require(count>0,'Empty source'); source_stats.append(dict(id=sid,sha256=src['sha256'],license=src['license'],provenance=src['provenance'],records=count,languages=dict(sorted(languages.items()))))
    comparisons=audit_additions(base,added)
    data=validate_dataset(dict(training=base['training']+added,evaluation=base['evaluation']))
    require(data['evaluation']==base['evaluation'],'Protected evaluation changed')
    def stats(records):
        return dict(records=len(records),words=sum(len(words(r['text'])) for r in records),utf8Bytes=sum(len(r['text'].encode()) for r in records),languages=dict(sorted(collections.Counter(r['language'] for r in records).items())))
    report=dict(version='1.0.0',experimental=True,productionReady=False,sourceDeclarationVerified=False,languageLabelsHumanVerified=False,qualityChecks='lexical heuristics; not semantic deduplication, factual verification, or PII screening guarantee',baseSha256=manifest['baseSha256'],evaluationSha256=digest(data['evaluation']),datasetSha256=digest(data),baseTraining=stats(base['training']),addedTraining=stats(added),training=stats(data['training']),evaluation=stats(data['evaluation']),domains=dict(sorted(domains.items())),topics=len(topics),trilingualTopics=sum(set(LANGS)==v for v in topics.values()),nearDuplicateComparisons=comparisons,sources=source_stats)
    return {'version':'1.0.0',**data},report


def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--manifest',type=pathlib.Path,default=ROOT/'data/xsus-corpus-v2/manifest.json'); p.add_argument('--base',type=pathlib.Path,default=ROOT/'data/xsus-progressive-corpus.json'); p.add_argument('--output',type=pathlib.Path,required=True); p.add_argument('--report',type=pathlib.Path,required=True); a=p.parse_args()
    require(a.output.resolve()!=a.report.resolve(),'Output and audit report must be distinct')
    require(not a.output.exists() and not a.report.exists(),'Use new output and report paths; never overwrite source data')
    data,report=build(a.manifest,a.base)
    for path,obj in ((a.output,data),(a.report,report)): atomic_write(path,lambda f:f.write((json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()))
    print(json.dumps(report,ensure_ascii=False))


if __name__=='__main__': main()
