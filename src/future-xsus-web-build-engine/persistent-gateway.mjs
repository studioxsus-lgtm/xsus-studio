import {clarificationQuestions} from './requirements-intent.mjs';
import {MEDIA_MAX_BODY} from './media-library.mjs';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {gzip,brotliCompress,constants as zlibConstants} from 'node:zlib';
import {promisify} from 'node:util';
import {createPublicDeliveryCache} from './public-delivery-cache.mjs';
const zip=promisify(gzip),brotli=promisify(brotliCompress);
function encodingQuality(value,codec){if(typeof value!=='string')return 0;let wildcard=null,explicit=null;for(const item of value.split(',')){const [name,...params]=item.trim().toLowerCase().split(';');let q=1;for(const p of params){const m=/^\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)\s*$/.exec(p);if(!m){q=0;break}q=Number(m[1])}if(name.trim()===codec)explicit=q;if(name.trim()==='*')wildcard=q}return explicit??wildcard??0}
export function acceptsGzip(value){return encodingQuality(value,'gzip')>0}
export function preferredPublicEncoding(value){const br=encodingQuality(value,'br'),gz=encodingQuality(value,'gzip');return br>0&&br>=gz?'br':gz>0?'gzip':null}
const compressPublic=(plain,encoding)=>encoding==='br'?brotli(plain,{params:{[zlibConstants.BROTLI_PARAM_QUALITY]:4}}):zip(plain,{level:4});
export async function encodePublicBody(plain,acceptEncoding,cache=null,scope=null){
 const encoding=plain.length>=1024?preferredPublicEncoding(acceptEncoding):null;
 if(!encoding)return {body:plain,encoding:null};
 // Moderate quality to bound compute. Only freshly rendered, static public
 // HTML can reuse an identical compressed representation.
 const body=cache&&scope?await cache.compress(plain,scope,encoding):await compressPublic(plain,encoding);
 return {body,encoding};
}
import {createObservability} from './observability.mjs';
import {publicCsp} from './publication.mjs';
import {secureHeaders,publicPermissions} from './public-security-policy.mjs';
import {createAdmission} from './admission.mjs';
import {readBoundedBody} from './abuse-protection.mjs';
export function createPersistentGateway({runtime,maxBodyBytes,admission=createAdmission(),allowedOrigins=[],primaryHost=null,onGenerationFailure=()=>{},onIsolationDenial=()=>{},resources=null,managedGeneration=false,abuse=null,onAbuse=()=>{},bodyTimeoutMs=10000,deliveryCacheBytes=4000000}={}){
 // Source-bearing authenticated requests need room for bounded local font CSS.
 // A caller-supplied limit is respected exactly; production already sets 1 MiB.
 // Generation and non-source routes retain the 64 KiB default.
 const sourceBodyBytes=maxBodyBytes===undefined?262144:maxBodyBytes;maxBodyBytes??=65536;
 if(typeof onGenerationFailure!=='function'||typeof onIsolationDenial!=='function'||typeof onAbuse!=='function'||!Number.isSafeInteger(bodyTimeoutMs)||bodyTimeoutMs<1||bodyTimeoutMs>15000)throw TypeError('Invalid diagnostic listener');
 if(resources&&['acquireRequest','acquireWork'].some(k=>typeof resources[k]!=='function'))throw TypeError('Invalid resource governor');
 if(abuse&&(['ingress','authenticate','account','diagnostics'].some(k=>typeof abuse[k]!=='function')||typeof runtime?.authorizeRequest!=='function'))throw TypeError('Invalid abuse protection');
 if(!runtime||['generate','get','list','download'].some(k=>typeof runtime[k]!=='function')||!Number.isInteger(maxBodyBytes)||maxBodyBytes<1024||maxBodyBytes>1048576)throw TypeError('Invalid gateway configuration');
 if(!Array.isArray(allowedOrigins)||allowedOrigins.length>10||allowedOrigins.some(origin=>{try{const u=new URL(origin);return u.protocol!=='https:'||u.origin!==origin}catch{return true}}))throw TypeError('Invalid allowed origins');
 const origins=new Set(allowedOrigins);
 const metrics=createObservability(),deliveryCache=createPublicDeliveryCache({maxBytes:deliveryCacheBytes,encode:compressPublic});
 const visitors=createAdmission({limit:30,windowMs:60000,maxActive:6});
 let ready=true;
 const server=createServer({connectionsCheckingInterval:1000},async(req,res)=>{
 const end=metrics.begin();res.once('finish',()=>end(res.statusCode));res.once('close',()=>end(null));
 const headers={'Cache-Control':'no-store',...secureHeaders};
 const send=(status,data)=>{if(res.destroyed||res.writableEnded)return;if(req.method==='POST'&&!req.readableEnded)headers.Connection='close';res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))};
 const origin=req.headers.origin;
 if(origin&&origins.has(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Vary']='Origin';headers['Access-Control-Expose-Headers']='Content-Disposition, Retry-After, X-Request-ID'}
 let release,releaseRequest,releaseWork,releaseIngress,releaseAuth,releaseAccount,resourceRejected=false;
 const readBody=limit=>readBoundedBody(req,limit,bodyTimeoutMs);
 const work=(options)=>{try{releaseWork=resources?.acquireWork(options)}catch(e){resourceRejected=true;throw e}};
 const generationRequest=req.method==='POST'&&req.url==='/projects';
 const generationOperation=generationRequest||req.method==='POST'&&/^\/projects\/[a-f0-9-]{36}\/regenerate$/.test(req.url);
 const generationSignal=new AbortController();
 if(managedGeneration&&generationOperation)res.once('close',()=>generationSignal.abort());
 try{
 if(req.method==='GET'&&req.url==='/health')return send(200,{status:'alive'});
 if(req.method==='GET'&&req.url==='/ready')return send(ready?200:503,{ready});
 if(!ready)return send(503,{error:'Service unavailable'});
 releaseIngress=abuse?.ingress();
 try{releaseRequest=resources?.acquireRequest()}catch(e){resourceRejected=true;throw e}
 let routeUrl=req.url,custom=false,binding;
 if(primaryHost){
  const host=String(req.headers.host||'').toLowerCase().replace(/:\d+$/,'');
  if(host!==primaryHost){
   if(typeof runtime.domainRoute!=='function'||! /^[a-z0-9.-]{3,253}$/.test(host))return send(404,{error:'Not found'});
   const route=await runtime.domainRoute(host,req.url);if(!route)return send(404,{error:'Not found'});
   if(route.proof){if(!['GET','HEAD'].includes(req.method))return send(405,{error:'Method not allowed'});res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store',...secureHeaders});return res.end(req.method==='HEAD'?undefined:route.proof)}
   if(req.url==='/robots.txt'){if(!['GET','HEAD'].includes(req.method))return send(405,{error:'Method not allowed'});const body='User-agent: *\nDisallow: /projects/\nDisallow: /.well-known/\nAllow: /\n';res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store',...secureHeaders});return res.end(req.method==='HEAD'?undefined:body)}
   if(!/^\/(?:|(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html|sitemap\.xml|contact|booking|order|collect\/[a-f0-9]{24})$/.test(req.url))return send(404,{error:'Not found'});
   if((['/contact','/booking','/order'].includes(req.url)||req.url.startsWith('/collect/'))&&req.method!=='POST')return send(405,{error:'Method not allowed'});
   routeUrl='/sites/'+route.project+(req.url==='/'?'/index.html':req.url);custom=true;
   if(req.method==='POST'){if(typeof route.bindingStamp!=='string'||! /^[a-f0-9]{64}$/.test(route.bindingStamp))return send(404,{error:'Not found'});binding={host,stamp:route.bindingStamp}}
  }
 }

 if((req.method==='GET'||req.method==='HEAD')&&req.url==='/robots.txt'){
 const body='User-agent: *\nDisallow: /projects/\nDisallow: /health\nDisallow: /ready\nAllow: /sites/\n';
 res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Content-Length':Buffer.byteLength(body),'Cache-Control':'public, max-age=300',...secureHeaders});return res.end(req.method==='HEAD'?undefined:body)
 }
 const publicResponse=async(value,type,{receipt=false,status=200,onSuccess,servedRelease,indexable}={})=>{
  const plain=Buffer.from(value);
  const scope=!receipt&&status===200&&servedRelease&&type.startsWith('text/html')&&['GET','HEAD'].includes(req.method)?JSON.stringify([routeUrl,servedRelease,custom,String(req.headers.host??'').toLowerCase()]):null;
  const {body,encoding}=await encodePublicBody(plain,req.headers['accept-encoding'],deliveryCache,scope);
  if(res.destroyed||res.writableEnded)return;
  res.writeHead(status,{'Cache-Control':'no-store','Content-Type':type,'Content-Length':body.length,'Vary':servedRelease&&origin&&origins.has(origin)?'Accept-Encoding, Origin':'Accept-Encoding',...(servedRelease?{'X-XSUS-Release':servedRelease,...(origin&&origins.has(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Expose-Headers':'X-XSUS-Release'}:{})}:{}),...(encoding?{'Content-Encoding':encoding}:{}),...(type.startsWith('text/html')?{'Content-Security-Policy':publicCsp,'X-Frame-Options':'DENY','Permissions-Policy':publicPermissions}:{}),...secureHeaders,...(receipt||indexable===false?{'X-Robots-Tag':'noindex, nofollow'}:{})});
  if(req.method==='GET'&&status===200&&!receipt&&typeof onSuccess==='function'){
   // Count a completed 200 HTML response, not a request attempt, preview, HEAD or receipt.
   // Keep the existing admission slot until the bounded write settles; logging failure
   // cannot prevent public delivery or create unbounded queued writes.
   await new Promise(resolve=>{let settled=false;const close=()=>{if(settled)return;settled=true;res.off('finish',finish);resolve()};const finish=()=>{if(settled)return;settled=true;res.off('close',close);try{Promise.resolve(onSuccess()).catch(()=>{}).finally(resolve)}catch{resolve()}};res.once('finish',finish);res.once('close',close);res.end(body)});return;
  }
  return res.end(req.method==='HEAD'?undefined:body)
 };
 const sitemapMatch=/^\/sites\/([a-f0-9-]{36})\/sitemap\.xml$/.exec(routeUrl);
 if(sitemapMatch){
  if(!['GET','HEAD'].includes(req.method))return send(405,{error:'Method not allowed'});if(typeof runtime.publicSitemap!=='function')return send(404,{error:'Not found'});
  release=admission.acquire('public-read:'+sitemapMatch[1]);return await publicResponse(await runtime.publicSitemap(sitemapMatch[1]),'application/xml; charset=utf-8')
 }
 const collectMatch=/^\/sites\/([a-f0-9-]{36})\/collect\/([a-f0-9]{24})$/.exec(routeUrl);
 if(collectMatch){
  if(typeof runtime.publicCollect!=='function')return send(503,{error:'Collection unavailable'});
  if(req.method!=='POST')return send(405,{error:'Method not allowed'});
  if(!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  if(req.headers['sec-fetch-site']==='cross-site'&&req.headers.origin!=='null')return send(403,{error:'Origin forbidden'});
  release=visitors.acquire(collectMatch[1]);const chunks=await readBody(8192);
  const form=new URLSearchParams(chunks.toString('utf8')),keys=['release','requestId','consent'],entries=[...form.entries()];
  if(entries.length>11||keys.some(k=>form.getAll(k).length!==1)||form.get('consent')!=='on'||entries.some(([k])=>form.getAll(k).length!==1))throw TypeError('Invalid collection request');
  const values=Object.create(null);for(const [k,v] of entries){if(keys.includes(k))continue;if(!/^f_[a-z][a-z0-9_]{0,23}$/.test(k))throw TypeError('Invalid collection request');values[k.slice(2)]=v}
  const result=await runtime.publicCollect(collectMatch[1],collectMatch[2],{release:form.get('release'),requestId:form.get('requestId'),values},custom,{recordAnalytics:true,...(binding?{binding}:{})});
  return await publicResponse(result.html,'text/html; charset=utf-8',{receipt:true,status:result.status});
 }
 const publicMatch=/^\/sites\/([a-f0-9-]{36})\/((?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html|contact|booking|order)$/.exec(routeUrl);
 if(publicMatch){
  if(typeof runtime.publicPage!=='function'||typeof runtime.publicSubmit!=='function')return send(503,{error:'Publication unavailable'});
  const [,id,path]=publicMatch;
  if(['GET','HEAD'].includes(req.method)&&path.endsWith('.html')){release=admission.acquire('public-read:'+id);const doc=typeof runtime.publicDocument==='function'?await runtime.publicDocument(id,path,custom):{html:await runtime.publicPage(id,path,custom)};return await publicResponse(doc.html,'text/html; charset=utf-8',{servedRelease:doc.release,indexable:doc.indexable,onSuccess:typeof runtime.recordPageView==='function'?()=>runtime.recordPageView(id,doc.analyticsPath??path,custom?'connectedDomain':'platform'):undefined})}
  if(req.method!=='POST'||!['contact','booking','order'].includes(path))return send(405,{error:'Method not allowed'});
  if(!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  if(req.headers['sec-fetch-site']==='cross-site'&&req.headers.origin!=='null')return send(403,{error:'Origin forbidden'});
  release=visitors.acquire(id);
  const buffer=await readBody(8192);
  const form=new URLSearchParams(buffer.toString('utf8'));let payload;
  if(path==='order'){
   const keys=['release','requestId','name','email','consent'],entries=[...form.entries()];
   if(keys.some(k=>form.getAll(k).length!==1)||form.get('consent')!=='on'||entries.length>105||entries.some(([k])=>form.getAll(k).length!==1))throw TypeError('Invalid order request');
   const items=[];for(const [k,v] of entries){if(keys.includes(k))continue;
    if(!/^qty-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(k)||! /^(?:0|[1-9][0-9]?|100)$/.test(v))throw TypeError('Invalid order quantity');
    if(v!=='0')items.push({id:k.slice(4),quantity:Number(v)});
   }
   payload={name:form.get('name'),email:form.get('email'),items};
  }else{
   const keys=path==='contact'?['release','requestId','name','email','message']:['release','requestId','name','email','slot','quantity'];
   if([...form.keys()].length!==keys.length||keys.some(k=>form.getAll(k).length!==1))throw TypeError('Invalid visitor request');
   payload={name:form.get('name'),email:form.get('email'),...(path==='contact'?{message:form.get('message')}:{slot:form.get('slot'),quantity:Number(form.get('quantity'))})};
  }
  try{return await publicResponse(await runtime.publicSubmit(id,{kind:path,release:form.get('release'),requestId:form.get('requestId'),payload},custom,{recordAnalytics:true,...(binding?{binding}:{})}),'text/html; charset=utf-8',{receipt:true})}
  catch(e){if(path==='order'&&typeof runtime.publicOrderFailure==='function'&&(e instanceof TypeError||['Offer changed','Insufficient stock','Mixed order currency','Revision conflict','Request ID conflict'].includes(e.message))){
   const invalid=e instanceof TypeError||e.message==='Mixed order currency';
   return await publicResponse(await runtime.publicOrderFailure(id,invalid?'invalid':'conflict',custom),'text/html; charset=utf-8',{receipt:true,status:e instanceof TypeError?400:409})
  }if(path==='booking'&&typeof runtime.publicBookingFailure==='function'&&(e instanceof TypeError||['Booking settings changed','Outside booking hours','Booking capacity not configured','Revision conflict','Insufficient capacity'].includes(e.message))){
   // An unpublished or disabled booking route stays a normal API error; a published
   // booking form gets a localized, private-data-free failure/return page.
   if(e instanceof TypeError&&!['Invalid booking hour','Ambiguous or nonexistent booking hour'].includes(e.message))throw e;
   const settings=['Booking settings changed','Booking capacity not configured','Revision conflict'].includes(e.message);
   return await publicResponse(await runtime.publicBookingFailure(id,settings?'settings':e.message==='Insufficient capacity'?'capacity':'hour',custom),'text/html; charset=utf-8',{receipt:true,status:e instanceof TypeError?400:409})
  }throw e}
 }
 if(custom)return send(404,{error:'Not found'});
 const storageMatch=req.url==='/project-storage';
 const mediaMatch=/^\/projects\/([a-f0-9-]{36})\/media$/.exec(req.url);
 const projectManagementMatch=/^\/projects\/([a-f0-9-]{36})\/manage$/.exec(req.url);
 const domainMatch=/^\/projects\/([a-f0-9-]{36})\/domain$/.exec(req.url);
 const backupMatch=/^\/projects\/([a-f0-9-]{36})\/backups(?:\/([a-f0-9-]{36})\/download)?$/.exec(req.url);
 const publicationMatch=/^\/projects\/([a-f0-9-]{36})\/publication(?:\/(check|preview))?$/.exec(req.url);
 const match=/^\/projects(?:\/([a-f0-9-]{36})(\/download)?)?$/.exec(req.url);
 const versionMatch=/^\/projects\/([a-f0-9-]{36})\/versions(?:\/([1-9][0-9]{0,14})(\/restore)?)?$/.exec(req.url);
 const memoryMatch=/^\/projects\/([a-f0-9-]{36})\/memory\/clear$/.exec(req.url);
 const proposalMatch=/^\/projects\/([a-f0-9-]{36})\/regenerate(?:\/(quality))?$/.exec(req.url);
 const operationsMatch=/^\/projects\/([a-f0-9-]{36})\/operations$/.exec(req.url);
 const accessMatch=/^\/projects\/([a-f0-9-]{36})\/(access|portal|business-access|business-portal)$/.exec(req.url);
 const collectionTestsMatch=/^\/projects\/([a-f0-9-]{36})\/collection-tests$/.exec(req.url);
 const dashboardMatch=/^\/projects\/([a-f0-9-]{36})\/generated-dashboards\/([a-z][a-z0-9_]{0,23})$/.exec(req.url);
 const generatedApiMatch=/^\/projects\/([a-f0-9-]{36})\/generated-apis\/([a-z][a-z0-9_]{0,23})\/pages\/([1-9][0-9]{0,2})$/.exec(req.url);
 const reportMatch=/^\/projects\/([a-f0-9-]{36})\/collections\/([a-f0-9]{24})\/reports\/([a-z][a-z0-9_]{0,23})$/.exec(req.url);
 const collectionsMatch=/^\/projects\/([a-f0-9-]{36})\/collections$/.exec(req.url);
 const seoIntelligenceMatch=/^\/projects\/([a-f0-9-]{36})\/seo-intelligence$/.exec(req.url);
 const monitoringMatch=/^\/projects\/([a-f0-9-]{36})\/monitoring$/.exec(req.url);
 const analyticsMatch=/^\/projects\/([a-f0-9-]{36})\/analytics$/.exec(req.url);
 if(!storageMatch&&!match&&!versionMatch&&!memoryMatch&&!proposalMatch&&!operationsMatch&&!publicationMatch&&!domainMatch&&!backupMatch&&!projectManagementMatch&&!mediaMatch&&!analyticsMatch&&!monitoringMatch&&!seoIntelligenceMatch&&!collectionsMatch&&!reportMatch&&!generatedApiMatch&&!dashboardMatch&&!accessMatch&&!collectionTestsMatch)return send(404,{error:'Not found'});
 if(origin&&!origins.has(origin))return send(403,{error:'Origin forbidden'});
 if(req.method==='OPTIONS'){
 if(!origin||!['GET','POST'].includes(req.headers['access-control-request-method']))return send(403,{error:'Preflight forbidden'});
 const requested=(req.headers['access-control-request-headers']||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
 if(requested.some(x=>!['authorization','content-type'].includes(x)))return send(403,{error:'Preflight forbidden'});
 res.writeHead(204,{...headers,'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600'});return res.end();
 }
 headers['Vary']=headers['Vary']?'Origin, Authorization':'Authorization';
 const auth=/^Bearer ([^\s]{1,8192})$/.exec(req.headers.authorization||'');if(!auth)return send(401,{error:'Unauthorized'});
 if(abuse)releaseAuth=abuse.authenticate();else release=admission.acquire(req.socket.remoteAddress||'unknown');
 const token=auth[1];
 // All recognized private project routes share the same early tenant check.
 // The two delegated portals are the only exceptions to owner-only access.
 if(typeof runtime.authorizeRequest==='function'){
  const target=[accessMatch,collectionTestsMatch,dashboardMatch,generatedApiMatch,reportMatch,collectionsMatch,analyticsMatch,mediaMatch,projectManagementMatch,seoIntelligenceMatch,monitoringMatch,backupMatch,domainMatch,publicationMatch,operationsMatch,memoryMatch,proposalMatch,versionMatch,match].find(Boolean);
  const scope=accessMatch&&['portal','business-portal'].includes(accessMatch[2])?accessMatch[2]:'owner';
  try{await runtime.authorizeRequest(token,target?.[1]??null,scope,actor=>{if(abuse)releaseAccount=abuse.account(actor,{mutation:req.method==='POST',generation:generationOperation})});}catch(e){
   if(['Unauthorized','Not found'].includes(e?.message))try{onIsolationDenial({scope,status:e.message==='Unauthorized'?401:404})}catch{}
   throw e
  }finally{releaseAuth?.();releaseAuth=null}
 }
 if(storageMatch){
  if(typeof runtime.storageUsage!=='function'||typeof runtime.optimizeStorage!=='function')return send(503,{error:'Storage unavailable'});
  if(req.method==='GET')return send(200,await runtime.storageUsage(token));
  if(req.method!=='POST')return send(405,{error:'Method not allowed'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  const chunks=await readBody(1024);
  let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
  work();return send(200,await runtime.optimizeStorage(token,input));
 }
 if(accessMatch){
  const [,id,kind]=accessMatch,get={access:'getAccess',portal:'getPortal','business-access':'getBusinessAccess','business-portal':'getBusinessPortal'}[kind],mutate={access:'mutateAccess',portal:'mutatePortal','business-access':'mutateBusinessAccess','business-portal':'mutateBusinessPortal'}[kind];
  if(typeof runtime[get]!=='function'||typeof runtime[mutate]!=='function')return send(503,{error:'Access service unavailable'});
  if(req.method==='GET')return send(200,await runtime[get](token,id));
  if(req.method!=='POST')return send(405,{error:'Method not allowed'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  const chunks=await readBody(8192);
  let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
  return send(200,await runtime[mutate](token,id,input));
 }
 if(collectionTestsMatch){
  if(typeof runtime.testCollections!=='function')return send(503,{error:'Collection testing unavailable'});
  if(req.method!=='POST')return send(405,{error:'Method not allowed'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  const chunks=await readBody(1024);
  let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
  work();return send(200,await runtime.testCollections(token,collectionTestsMatch[1],input));
 }
 if(dashboardMatch){if(req.method!=='GET')return send(405,{error:'Method not allowed'});if(typeof runtime.getGeneratedDashboard!=='function')return send(503,{error:'Dashboard unavailable'});return send(200,await runtime.getGeneratedDashboard(token,dashboardMatch[1],dashboardMatch[2]))}
 if(generatedApiMatch){if(req.method!=='GET')return send(405,{error:'Method not allowed'});if(typeof runtime.getGeneratedApi!=='function')return send(503,{error:'API unavailable'});return send(200,await runtime.getGeneratedApi(token,generatedApiMatch[1],generatedApiMatch[2],Number(generatedApiMatch[3])))}
 if(reportMatch){if(req.method!=='GET')return send(405,{error:'Method not allowed'});if(typeof runtime.getCollectionReport!=='function')return send(503,{error:'Collection unavailable'});return send(200,await runtime.getCollectionReport(token,reportMatch[1],reportMatch[2],reportMatch[3]))}
 if(collectionsMatch){
  if(typeof runtime.getCollections!=='function'||typeof runtime.mutateCollections!=='function')return send(503,{error:'Collection unavailable'});
  const id=collectionsMatch[1];if(req.method==='GET')return send(200,await runtime.getCollections(token,id));
  if(req.method!=='POST')return send(405,{error:'Method not allowed'});if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  const chunks=await readBody(8192);
  let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
  return send(200,await runtime.mutateCollections(token,id,input));
 }
 if(analyticsMatch){if(req.method!=='GET')return send(405,{error:'Method not allowed'});if(typeof runtime.getAnalytics!=='function')return send(503,{error:'Statistics unavailable'});return send(200,await runtime.getAnalytics(token,analyticsMatch[1]))}
 if(mediaMatch){
 if(typeof runtime.getMedia!=='function'||typeof runtime.mutateMedia!=='function')return send(503,{error:'Media library unavailable'});
 const id=mediaMatch[1];if(req.method==='GET')return send(200,await runtime.getMedia(token,id));
 if(req.method!=='POST')return send(405,{error:'Method not allowed'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(MEDIA_MAX_BODY);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 if(input?.action==='upload')work();return send(200,await runtime.mutateMedia(token,id,input));
 }
 if(projectManagementMatch){
 if(typeof runtime.manageProject!=='function')return send(503,{error:'Project management unavailable'});
 if(req.method!=='POST')return send(405,{error:'Method not allowed'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(4096);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 return send(200,await runtime.manageProject(token,projectManagementMatch[1],input));
 }
 if(seoIntelligenceMatch){
  if(typeof runtime.getIntelligentSeo!=='function'||typeof runtime.applyIntelligentSeo!=='function')return send(503,{error:'SEO intelligence unavailable'});
  const id=seoIntelligenceMatch[1];if(req.method==='GET')return send(200,await runtime.getIntelligentSeo(token,id));
  if(req.method!=='POST')return send(405,{error:'Method not allowed'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  const chunks=await readBody(32768);
  let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
  work();return send(200,await runtime.applyIntelligentSeo(token,id,input))
 }
 if(monitoringMatch){
  if(typeof runtime.getMonitoring!=='function'||typeof runtime.mutateMonitoring!=='function')return send(503,{error:'Monitoring unavailable'});
  const id=monitoringMatch[1];if(req.method==='GET')return send(200,await runtime.getMonitoring(token,id));
  if(req.method!=='POST')return send(405,{error:'Method not allowed'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  const chunks=await readBody(2048);
  let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
  return send(200,await runtime.mutateMonitoring(token,id,input))
 }
 if(backupMatch){
  if(typeof runtime.listBackups!=='function'||typeof runtime.mutateBackups!=='function'||typeof runtime.downloadBackup!=='function')return send(503,{error:'Backup service unavailable'});
  const [,id,backupId]=backupMatch;
  if(req.method==='GET'){
   if(!backupId)return send(200,await runtime.listBackups(token,id));
   work({readOnly:true});const result=await runtime.downloadBackup(token,id,backupId);res.writeHead(200,{...headers,'Content-Type':'application/gzip','Content-Disposition':'attachment; filename="xsus-backup-'+backupId+'.json.gz"','Content-Length':result.archive.length,'X-XSUS-Backup-SHA256':result.sha256});return res.end(result.archive)
  }
  if(req.method!=='POST'||backupId)return send(405,{error:'Method not allowed'});
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
  const chunks=await readBody(4096);
  let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
  if(['create','recover','verify','verify-recovery'].includes(input?.action))work();return send(200,await runtime.mutateBackups(token,id,input))
 }
 if(domainMatch){
 if(typeof runtime.getDomain!=='function'||typeof runtime.mutateDomain!=='function')return send(503,{error:'Domain service unavailable'});
 const id=domainMatch[1];if(req.method==='GET')return send(200,await runtime.getDomain(token,id));
 if(req.method!=='POST')return send(405,{error:'Method not allowed'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(4096);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 return send(200,await runtime.mutateDomain(token,id,input));
 }
 if(publicationMatch){
 if(typeof runtime.getPublication!=='function'||typeof runtime.mutatePublication!=='function')return send(503,{error:'Publication unavailable'});
 const id=publicationMatch[1],check=publicationMatch[2]==='check',preview=publicationMatch[2]==='preview';if(req.method==='GET'&&!check&&!preview)return send(200,await runtime.getPublication(token,id));if(check&&typeof runtime.checkPublication!=='function')return send(503,{error:'Publication check unavailable'});if(preview&&typeof runtime.previewPublication!=='function')return send(503,{error:'Publication preview unavailable'});
 if(req.method!=='POST')return send(405,{error:'Method not allowed'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(8192);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 if(check||preview||['publish','smart-publish'].includes(input?.action))work();return send(200,await (preview?runtime.previewPublication(token,id,input):check?runtime.checkPublication(token,id,input):runtime.mutatePublication(token,id,input)));
 }
 if(operationsMatch){
 if(typeof runtime.getOperations!=='function'||typeof runtime.mutateOperations!=='function')return send(503,{error:'Operation service unavailable'});
 const id=operationsMatch[1];if(req.method==='GET')return send(200,await runtime.getOperations(token,id));
 if(req.method!=='POST')return send(405,{error:'Method not allowed'});
 if(!/^application[/]json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(8192);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 return send(200,await runtime.mutateOperations(token,id,input));
 }
 if(memoryMatch){
 if(req.method!=='POST')return send(405,{error:'Method not allowed'});
 if(typeof runtime.clearProjectFocus!=='function')return send(503,{error:'Project memory unavailable'});
 if(!/^application[/]json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(4096);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 if(!input||Object.keys(input).length!==1||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<1)throw TypeError('Invalid revision');
 return send(200,await runtime.clearProjectFocus(token,memoryMatch[1],input.expectedRevision));
 }
 if(proposalMatch){
 if(req.method!=='POST')return send(405,{error:'Method not allowed'});
 if(typeof runtime.proposeVersion!=='function')return send(503,{error:'Regeneration unavailable'});
 if(!/^application[/]json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(sourceBodyBytes);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 if(proposalMatch[2]){work();if(typeof runtime.previewProposalQuality!=='function')return send(503,{error:'Proposal quality unavailable'});return send(200,await runtime.previewProposalQuality(token,proposalMatch[1],input))}
 if(!managedGeneration)work();return send(200,await runtime.proposeVersion(token,proposalMatch[1],input,{signal:generationSignal.signal}));
 }
 if(versionMatch){
 const [,project,number,restore]=versionMatch;
 if(typeof runtime.listVersions!=='function')return send(404,{error:'Not found'});
 if(req.method==='GET'&&!restore)return send(200,number?await runtime.getVersion(token,project,Number(number)):await runtime.listVersions(token,project));
 if(req.method!=='POST'||(number&&!restore))return send(405,{error:'Method not allowed'});
 if(!/^application[/]json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody((restore?maxBodyBytes:sourceBodyBytes));
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 if(!input||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw TypeError('Invalid revision');
 work();return send(201,restore?await runtime.restoreVersion(token,project,Number(number),input.expectedRevision):await runtime.saveVersion(token,project,input.files,input.expectedRevision,input.proposalId,input.qualityReceipt));
 }
 const id=match[1];
 if(req.method==='GET'){
 if(!id)return send(200,await runtime.list(token));
 if(!match[2])return send(200,await runtime.get(token,id));
 const result=await runtime.download(token,id);
 res.writeHead(200,{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="website.zip"','Content-Length':result.archive.length});return res.end(result.archive);
 }
 if(req.method==='POST'&&!id){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'Unsupported content type'});
 const chunks=await readBody(maxBodyBytes);
 let input;try{input=JSON.parse(chunks.toString('utf8'))}catch{return send(400,{error:'Invalid JSON'})}
 if(!managedGeneration)work();return send(201,await runtime.generate(token,input,{signal:generationSignal.signal}));
 }
 return send(405,{error:'Method not allowed'});
 }catch(e){if(['Body too large','Request body timeout','Request disconnected'].includes(e?.message)){headers['Connection']='close';const status=e.message==='Body too large'?413:e.message==='Request body timeout'?408:400;try{onAbuse({status,reason:e.message})}catch{};return send(status,{error:e.message})}if(e?.message==='Clarification required'){try{return send(422,{error:'Clarification required',questions:clarificationQuestions({status:'clarification_required',questions:e.questions})})}catch{return send(500,{error:'Internal error'})}}const semantic=e instanceof TypeError&&['New broken source dependencies','New invalid functional dependencies','Unsupported contextual edit','Contextual reference needs a target','Invalid contextual target','Page already exists','Color contrast too low','No changes','No repair needed','Invalid source for contextual edit','Invalid contextual result','Order requests excluded'].includes(e.message);const status=semantic?422:e instanceof TypeError?400:({'Unauthorized':401,'Not found':404,'Artifact unavailable':409,'Regeneration unavailable':503,'Revision conflict':409,'Proposal expired':409,'Proposal mismatch':409,'Proposal verification required':409,'Proposal quality blocked':422,'Version not found':404,'History quota exceeded':507,'Draft unavailable':422,'Generation timeout':504,'Generation capacity exceeded':429,'Generation queue timeout':429,'Generation cancelled':503,'Registry capacity exceeded':429,'Attempt history capacity exceeded':429,'Insufficient disk space':507,'Disk availability unknown':503,'Rate limit exceeded':429,'Account concurrency exceeded':429,'Rate capacity exceeded':429,'Service capacity exceeded':503,'Quota exceeded':507,'Media library quota exceeded':507,'Media image already exists':409,'Catalog image in use':409,'Catalog image not found':409,'Catalog image quota exceeded':507,'Operational record quota exceeded':507,'Project access quota exceeded':507,'Insufficient collection capacity':409,'Collection quota exceeded':507,'Duplicate collection value':409,'Invalid collection transition':409,'Backend publication verification failed':422,'Scenario coverage missing':422,'Named architecture coverage missing':422,'Publication verification failed':503,'Smart publication expired':409,'Smart publication verification required':409,'Collection testing unavailable':503,'Collection testing busy':429,'Invalid collection source':409,'Workflow source unavailable':409,'Business rule rejected':422,'Related record unavailable':409,'Related record in use':409,'Feature not available for this website':422,'Booking capacity not configured':409,'Booking configuration has active reservations':409,'Outside booking hours':409,'Booking settings changed':409,'Insufficient capacity':409,'Invalid booking transition':409,'Request ID conflict':409,'Publication quota exceeded':507,'Domain already reserved':409,'Disconnect domain first':409,'Disconnect subdomain first':409,'Subdomain already reserved':409,'Subdomain capacity exceeded':507,'Invalid subdomain transition':409,'Domain challenge expired':409,'Domain release verification unavailable':409,'Security audit unavailable':409,'SEO audit limit exceeded':422,'SEO repair blocked':422,'Monitoring busy':429,'Monitoring cooldown':429,'Monitoring requires publication':409,'Monitoring integrity failure':409,'Monitoring quota exceeded':507,'Backup busy':429,'Backup limit reached':409,'Backup too large':507,'Backup quota exceeded':507,'Backup integrity failure':409,'Recovery unavailable':409,'Project unavailable':409,'Invalid domain transition':409,'Domain capacity exceeded':429,'Invalid project transition':409,'Unpublish project first':409,'Resolve active requests first':409,'Offer changed':409,'Insufficient stock':409,'Mixed order currency':409,'Invalid order transition':409,'Order not billable':409,'Billing document already exists':409,'Invalid billing transition':409,'Invalid billing total':409,'Payment requires finalized billing document':409,'Payment exceeds outstanding balance':409,'Duplicate payment reference':409,'Payment exceeds refundable balance':409,'Invalid payment correction':409,'Resolve offline payments first':409,'CRM email already exists':409,'Unlink CRM records before changing email':409,'CRM record does not match email':409,'CRM record already linked':409,'Active orders exist':409,'Stock reconciliation required':409}[e?.message]||500);if([429,503].includes(status)||((generationOperation||resourceRejected)&&[507,504].includes(status))){
 const transient={'Rate limit exceeded':60,'Rate capacity exceeded':60,'Account concurrency exceeded':5,'Generation capacity exceeded':5,'Generation queue timeout':5,'Service capacity exceeded':5};
 const requestId=randomUUID();headers['X-Request-ID']=requestId;
 if(Object.hasOwn(transient,e.message))headers['Retry-After']=String(transient[e.message]);
 if(Object.hasOwn(transient,e.message))try{onAbuse({requestId,status,reason:e.message})}catch{}
 if(generationRequest)try{onGenerationFailure({requestId,status,reason:e.message})}catch{}
 }
 return send(status,{error:status===500?'Internal error':status===400&&!['Unsupported public source','Invalid booking hour','Ambiguous or nonexistent booking hour','Invalid business time zone','Invalid booking schedule'].includes(e.message)?'Invalid input':e.message})}finally{releaseWork?.();release?.();releaseAuth?.();releaseAccount?.();releaseIngress?.();releaseRequest?.()}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=50;server.keepAliveTimeout=5000;
 return Object.freeze({server,stopAccepting(){ready=false},isReady:()=>ready,metrics:()=>metrics.snapshot(),deliveryDiagnostics:()=>deliveryCache.diagnostics()});
}
