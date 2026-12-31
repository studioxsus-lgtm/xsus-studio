// Private generated read APIs. Compare the returned projection independently
// to the exact authenticated owner snapshot before rendering it.
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{0,23}$/u.test(v)&&!['constructor','prototype'].includes(v);
const slug=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const statuses=['approved','pending','rejected','cancelled','all'],types=['text','email','date','integer','decimal','choice','computed','lookup'];
const fields=['key','title','collectionId','fields','status','orderBy','direction','limit'];
export function checkedGeneratedApis(data){
 const apis=data.generatedApis;if(apis===undefined)return true;
 if(!Array.isArray(apis)||!apis.length||apis.length>4||new Set(apis.map(a=>a?.key)).size!==apis.length)throw Error('Invalid API response');
 for(const a of apis){
  if(!exact(a,[...fields,'active'])||!key(a.key)||typeof a.title!=='string'||a.title!==a.title.trim()||!a.title||a.title.length>80||/[<>|\u0000-\u001f]/u.test(a.title)||slug(a.title)!==a.key||typeof a.collectionId!=='string'||! /^[a-f0-9]{24}$/u.test(a.collectionId)||!Array.isArray(a.fields)||!a.fields.length||a.fields.length>8||a.fields.some(f=>!key(f))||new Set(a.fields).size!==a.fields.length||!statuses.includes(a.status)||!a.fields.includes(a.orderBy)||!['asc','desc'].includes(a.direction)||!Number.isInteger(a.limit)||a.limit<1||a.limit>25||typeof a.active!=='boolean')throw Error('Invalid API response');
  const c=data.collections.find(x=>x.id===a.collectionId&&x.active);const active=!!c&&c.schema.access==='private'&&a.fields.every(k=>c.schema.fields.some(f=>f.key===k&&f.required&&types.includes(f.type)));
  if(active!==a.active)throw Error('Invalid API response');
 }
 return true;
}
export function checkedApiResponse(result,data,api,page){
 checkedGeneratedApis(data);
 if(!api?.active||!Number.isInteger(page)||page<1||page>250||!data.generatedApis?.some(a=>JSON.stringify(a)===JSON.stringify(api)))throw Error('Invalid API response');
 const {active,...def}=api,c=data.collections.find(x=>x.id===api.collectionId&&x.active);
 if(!exact(result,['version','publicAccess','sourceRevision','revision','api','page','total','rows'])||result.version!==1||result.publicAccess!==false||result.sourceRevision!==data.sourceRevision||result.revision!==data.revision||!exact(result.api,fields)||JSON.stringify(result.api)!==JSON.stringify(def)||result.page!==page||!Array.isArray(result.rows))throw Error('Invalid API response');
 const records=c.records.filter(r=>api.status==='all'||r.status===api.status),cmp=(x,y)=>x===y?0:x<y?-1:1;
 records.sort((x,y)=>(api.direction==='asc'?1:-1)*cmp(x.values[api.orderBy],y.values[api.orderBy])||cmp(x.id,y.id));
 const expected=records.slice((page-1)*api.limit,page*api.limit);
 if(result.total!==records.length||result.rows.length!==expected.length||result.rows.some((r,i)=>!exact(r,api.fields)||api.fields.some(k=>r[k]!==expected[i].values[k])))throw Error('Invalid API response');
 return result;
}
const statusLabels={approved:'Approved',pending:'Pending',rejected:'Rejected',cancelled:'Cancelled',all:'All statuses'};
export function renderGeneratedApis({document,data,projectId,t,button,onRun,results}){
 if(!data.generatedApis?.length)return null;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy!==undefined)e.textContent=copy;return e},panel=make('section');panel.className='studio-ops-region studio-generated-apis';
 panel.append(make('h3',t('Generated APIs')),make('p',t('Owner only · Read-only · Verified response')));
 for(const api of data.generatedApis){
  const c=data.collections.find(x=>x.id===api.collectionId),label=k=>c?.schema.fields.find(f=>f.key===k)?.label??k,card=make('article');card.className='studio-ops-record';card.dataset.apiKey=api.key;
  card.append(make('strong',api.title),make('p','GET /projects/'+projectId+'/generated-apis/'+api.key+'/pages/1'),make('p',api.fields.map(label).join(' · ')+' · '+t(statusLabels[api.status])+' · '+label(api.orderBy)+' '+(api.direction==='asc'?'↑':'↓')+' · '+t('Page size')+': '+api.limit));
  if(!api.active){card.append(make('p',t('API unavailable: restore the original collection.')));panel.append(card);continue}
  if(onRun)card.append(button('Run API',()=>onRun(api.key,1)));
  const result=results.get(api.key);
  if(result){card.append(make('p',t('API verified')+' · '+t('Page')+' '+result.page+' · '+t('Records')+': '+result.total));
   if(!result.rows.length)card.append(make('p',t('No matching records')));
   for(const row of result.rows){const p=make('p',api.fields.map(k=>label(k)+': '+String(row[k])).join(' · '));p.dataset.apiRow='true';card.append(p)}
   if(onRun){card.append(button('Previous page',()=>onRun(api.key,result.page-1),result.page<=1),button('Next page',()=>onRun(api.key,result.page+1),result.page*api.limit>=result.total))}
  }
  panel.append(card);
 }
 return panel;
}
