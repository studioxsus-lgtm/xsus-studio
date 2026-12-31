// V17.4: explicit owner-only read endpoints. No arbitrary handler code,
// external I/O, SQL, caller-selected fields, status, sorting, or row limits.
import {schemaFingerprint,collectionSourceState} from './collection-source.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const slug=v=>fold(v).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{0,23}$/u.test(v)&&!['constructor','prototype'].includes(v);
const text=(v,max=80)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[<>|\u0000-\u001f]/u.test(v);
const id=v=>typeof v==='string'&&/^[a-f0-9]{24}$/u.test(v);
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const statuses=['approved','pending','rejected','cancelled','all'];
const fields=['text','email','date','integer','decimal','choice','computed','lookup'];
const quoted=/^["“«]([^"”»\n]+)["”»]$/u;
const config={
 en:{cue:/^(?:(?:private|public|owner) API|API\s*["“«:])/iu,head:/^Private API\s+["“«]([^"”»]+)["”»]\s*:\s*(.+)$/iu,collection:/^collection\s+/iu,field:/^fields\s+/iu,status:/^status\s+(.+)$/iu,sort:/^sort\s+(["“«][^"”»]+["”»])\s+(asc|desc)$/iu,limit:/^limit\s+(\d{1,2})$/iu,statuses:{approved:'approved',pending:'pending',rejected:'rejected',cancelled:'cancelled',all:'all'},directions:{asc:'asc',desc:'desc'},question:'Declare a private API with a unique quoted name, an existing private collection, exact quoted fields, status, sorting field and page limit (1–25). Public or write APIs are not supported.'},
 sq:{cue:/^(?:API (?:private|privat|publike|publik|e pronarit)|API\s*["“«:])/iu,head:/^API private\s+["“«]([^"”»]+)["”»]\s*:\s*(.+)$/iu,collection:/^koleksioni\s+/iu,field:/^fushat\s+/iu,status:/^statusi\s+(.+)$/iu,sort:/^rendit\s+(["“«][^"”»]+["”»])\s+(rritës|zbritës|rrites|zbrites)$/iu,limit:/^kufiri\s+(\d{1,2})$/iu,statuses:{miratuar:'approved','ne pritje':'pending',refuzuar:'rejected',anuluar:'cancelled','te gjitha':'all'},directions:{rrites:'asc',zbrites:'desc'},question:'Deklaro API private me emër unik në thonjëza, koleksion privat ekzistues, fusha të sakta, status, renditje dhe kufirin 1–25 për faqe. API publike ose me shkrim nuk mbështeten.'},
 fr:{cue:/^(?:API (?:priv[eé]e|publique|propri[eé]taire)|API\s*["“«:])/iu,head:/^API priv[eé]e\s+["“«]([^"”»]+)["”»]\s*:\s*(.+)$/iu,collection:/^collection\s+/iu,field:/^champs\s+/iu,status:/^statut\s+(.+)$/iu,sort:/^tri\s+(["“«][^"”»]+["”»])\s+(croissant|d[eé]croissant)$/iu,limit:/^limite\s+(\d{1,2})$/iu,statuses:{approuve:'approved','en attente':'pending',rejete:'rejected',annule:'cancelled',tous:'all'},directions:{croissant:'asc',decroissant:'desc'},question:'Déclarez une API privée avec un nom unique entre guillemets, une collection privée existante, des champs exacts, un statut, un tri et une limite de 1 à 25 par page. Les API publiques ou en écriture ne sont pas prises en charge.'}
};
// V18.4: explicit prose compiles to the same owner-only API contract.
// The entire sentence must match; no guessed fields, access, status or limits.
const prose={
 en:{cue:/^(?:create|add|build|I (?:want|need))\s+(?:an?\s+)?(?:(?:private|public|owner|write)\s+)?API\b/iu,
  pattern:/^(?:create|add|build|I (?:want|need)) (?:a )?private API (?:named|called) (["“«][^"”»]+["”»]) from collection (["“«][^"”»]+["”»]) returning fields (.+?) for (approved|pending|rejected|cancelled|all) records, sorted by (["“«][^"”»]+["”»]) (ascending|descending), with (\d{1,2}) records? per page\.?$/iu,
  join:/^(?:,\s*)?(?:and)?$/iu,directions:{ascending:'asc',descending:'desc'},statuses:{approved:'approved',pending:'pending',rejected:'rejected',cancelled:'cancelled',all:'all'}},
 sq:{cue:/^(?:krijo|shto|nd[eë]rto|dua|m[eë] duhet)\s+(?:nj[eë]\s+)?API\b/iu,
  pattern:/^(?:krijo|shto|nd[eë]rto|dua|m[eë] duhet) (?:nj[eë] )?API private (?:me emrin|të quajtur) (["“«][^"”»]+["”»]) nga koleksioni (["“«][^"”»]+["”»]) që kthen fushat (.+?) për regjistrat (e miratuar|në pritje|e refuzuar|e anuluar|e të gjitha gjendjeve), renditur sipas (["“«][^"”»]+["”»]) (rritës|zbritës), me (\d{1,2}) regjist(?:ra|ër) për faqe\.?$/iu,
  join:/^(?:,\s*)?(?:dhe)?$/iu,directions:{rrites:'asc',zbrites:'desc'},statuses:{'e miratuar':'approved','ne pritje':'pending','e refuzuar':'rejected','e anuluar':'cancelled','e te gjitha gjendjeve':'all'}},
 fr:{cue:/^(?:cr[eé]ez|ajoutez|construisez|je veux|je souhaite)\s+(?:une?\s+)?API\b/iu,
  pattern:/^(?:cr[eé]ez|ajoutez|construisez|je veux|je souhaite) (?:une )?API privée (?:nommée|appelée) (["“«][^"”»]+["”»]) depuis la collection (["“«][^"”»]+["”»]) retournant les champs (.+?) pour les dossiers (approuvés|en attente|refusés|annulés|de tous les statuts), triés par (["“«][^"”»]+["”»]) (croissant|décroissant), avec (\d{1,2}) dossiers? par page\.?$/iu,
  join:/^(?:,\s*)?(?:et)?$/iu,directions:{croissant:'asc',decroissant:'desc'},statuses:{approuves:'approved','en attente':'pending',refuses:'rejected',annules:'cancelled','de tous les statuts':'all'}}
};
function proseFields(raw,g){
 const matches=[...raw.matchAll(/["“«][^"”»\n]+["”»]/gu)];
 if(!matches.length||matches.length>8||raw.slice(0,matches[0].index).trim()||raw.slice(matches.at(-1).index+matches.at(-1)[0].length).trim())throw Error('Invalid prose fields');
 for(let i=1;i<matches.length;i++){const gap=raw.slice(matches[i-1].index+matches[i-1][0].length,matches[i].index).trim();if(!gap||!g.join.test(gap))throw Error('Invalid field separator')}
 return matches.map(m=>quote(m[0]));
}
function readProse(line,g){
 const m=g.pattern.exec(line);if(!m)throw Error('Incomplete prose API');
 return {key:slug(quote(m[1])),title:quote(m[1]),collection:quote(m[2]),fields:proseFields(m[3],g),status:g.statuses[fold(m[4])],orderBy:quote(m[5]),direction:g.directions[fold(m[6])],limit:Number(m[7])};
}
function validDraft(a,defs){
 return key(a.key)&&text(a.title)&&defs.length<4&&!defs.some(d=>d.key===a.key)&&statuses.includes(a.status)&&['asc','desc'].includes(a.direction)&&Number.isInteger(a.limit)&&a.limit>=1&&a.limit<=25&&new Set(a.fields.map(fold)).size===a.fields.length;
}
export const apiClarification=l=>({status:'clarification_required',questions:[config[l].question],executable:false,publicationAuthorized:false});
function quote(v){const m=quoted.exec(v);if(!m||!text(m[1]))throw Error('Invalid quoted name');return m[1]}
function quoteList(v){const matches=[...v.matchAll(/["“«][^"”»\n]+["”»]/gu)];if(!matches.length||matches.length>8||v.slice(0,matches[0].index).trim()||v.slice(matches.at(-1).index+matches.at(-1)[0].length).trim()||matches.slice(1).some((m,i)=>v.slice(matches[i].index+matches[i][0].length,m.index).trim()!==','))throw Error('Invalid API fields');return matches.map(m=>quote(m[0]))}
export function parseGeneratedApis(prompt,l){
 const c=config[l],g=prose[l],defs=[],rest=[];
 for(const raw of prompt.split(/\r?\n/u)){
  const line=raw.trim().replace(/^[-*]\s+/u,'');if(!c.cue.test(line)&&!g.cue.test(line)){rest.push(raw);continue}
  try{
   if(g.cue.test(line)){const draft=readProse(line,g);if(!validDraft(draft,defs))throw Error();defs.push(draft);continue}
   const m=c.head.exec(line);if(!m||!text(m[1])||!key(slug(m[1]))||defs.length>=4||defs.some(d=>d.key===slug(m[1])))throw Error();
   const parts=m[2].replace(/\.$/u,'').split('|').map(s=>s.trim());if(parts.length!==5||!c.collection.test(parts[0])||!c.field.test(parts[1]))throw Error();
   const status=c.status.exec(parts[2]),sort=c.sort.exec(parts[3]),limit=c.limit.exec(parts[4]);if(!status||!sort||!limit)throw Error();
   const names=quoteList(parts[1].replace(c.field,'')),state=c.statuses[fold(status[1])],direction=c.directions[fold(sort[2])],size=Number(limit[1]);
   if(!statuses.includes(state)||!['asc','desc'].includes(direction)||size<1||size>25||new Set(names.map(fold)).size!==names.length)throw Error();
   defs.push({key:slug(m[1]),title:m[1],collection:quote(parts[0].replace(c.collection,'')),fields:names,status:state,orderBy:quote(sort[1]),direction,limit:size});
  }catch{return apiClarification(l)}
 }
 return {prompt:defs.length?rest.join('\n'):prompt,defs};
}
export function normalizeGeneratedApis(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>4||new Set(raw.map(x=>x.key)).size!==raw.length)throw Error('Invalid API contract');
 return raw.map(a=>{
  if(!exact(a,['key','title','collectionId','fields','status','orderBy','direction','limit'])||!key(a.key)||!text(a.title)||slug(a.title)!==a.key||!id(a.collectionId)||!Array.isArray(a.fields)||!a.fields.length||a.fields.length>8||a.fields.some(f=>!key(f))||new Set(a.fields).size!==a.fields.length||!statuses.includes(a.status)||!a.fields.includes(a.orderBy)||!['asc','desc'].includes(a.direction)||!Number.isInteger(a.limit)||a.limit<1||a.limit>25)throw Error('Invalid API contract');
  return {key:a.key,title:a.title,collectionId:a.collectionId,fields:[...a.fields],status:a.status,orderBy:a.orderBy,direction:a.direction,limit:a.limit};
 });
}
export function compileGeneratedApis(defs,plans,l){
 if(!defs.length)return [];
 try{
  return normalizeGeneratedApis(defs.map(a=>{
   const hits=plans.filter(p=>fold(p.schema.title)===fold(a.collection));if(hits.length!==1||hits[0].schema.access!=='private')throw Error();
   const schema=hits[0].schema;
   const field=name=>{const hits=schema.fields.filter(f=>fold(f.label)===fold(name)||f.key===name);if(hits.length!==1||!hits[0].required||!fields.includes(hits[0].type))throw Error();return hits[0].key};
   return {key:a.key,title:a.title,collectionId:schemaFingerprint(schema),fields:a.fields.map(field),status:a.status,orderBy:field(a.orderBy),direction:a.direction,limit:a.limit};
  }));
 }catch{return apiClarification(l)}
}
function matches(a,c){return c?.schema.access==='private'&&schemaFingerprint(c.schema)===a.collectionId&&a.fields.every(k=>c.schema.fields.some(f=>f.key===k&&f.required&&fields.includes(f.type)))}
export function generatedApiAnalysis(files,apis){
 const defs=normalizeGeneratedApis(apis),state=collectionSourceState(files);
 return defs.map(a=>({...a,active:state.ok&&matches(a,state.records.find(r=>r.id===a.collectionId))===true}));
}
export function apiPage(data,api,page,sourceRevision){
 if(!Number.isInteger(page)||page<1||page>250)throw TypeError('Invalid API page');
 const c=data.collections.find(x=>x.id===api.collectionId&&x.active);if(!matches(api,c))throw Error('Not found');
 if(!Array.isArray(c.records)||c.records.length>c.schema.limit)throw Error('Invalid collection source');
 const rows=c.records.filter(r=>api.status==='all'||r.status===api.status);
 const value=(r,k)=>{if(!Object.hasOwn(r.values,k))throw Error('Invalid collection source');const v=r.values[k];if(typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12||typeof v==='string'&&v.length<=200)return v;throw Error('Invalid collection source')};
 for(const r of rows)for(const k of api.fields)value(r,k);
 const cmp=(a,b)=>a<b?-1:a>b?1:0;
 rows.sort((a,b)=>{const x=value(a,api.orderBy),y=value(b,api.orderBy);if(typeof x!==typeof y)throw Error('Invalid collection source');return (api.direction==='asc'?1:-1)*cmp(x,y)||cmp(a.id,b.id)});
 const total=rows.length,start=(page-1)*api.limit;
 return {version:1,publicAccess:false,sourceRevision,revision:data.revision,api,page,total,rows:rows.slice(start,start+api.limit).map(r=>Object.fromEntries(api.fields.map(k=>[k,value(r,k)])))};
}
