import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createManagedSubdomains,normalizeSubdomainLabel,MANAGED_SUBDOMAIN_BASE} from '../managed-subdomains.mjs';
const mainHost='future-xsus-web-build-engine.onrender.com',hostname='qa-v103-site.'+MANAGED_SUBDOMAIN_BASE;
const pages=['index','offer','contact'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p,body:'Confirmed '+p}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Managed QA',pages,language:'en',design:{visualProfile:'restaurant'}})}});
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'xsus-managed-'));let probeReady=false,port,now=Date.now();
 const call=(path,{host=mainHost,method='GET',token,body,headers={}}={})=>new Promise((resolve,reject)=>{const r=request({hostname:'127.0.0.1',port,path,method,headers:{Host:host,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text:Buffer.concat(chunks).toString('utf8')}))});r.on('error',reject);r.end(body?JSON.stringify(body):undefined)});
 const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:generation,subdomainAdapters:{clock:()=>now,probe:async(domain,token)=>{if(!probeReady)return {status:'not_ready',reason:'dns_unresolved'};const r=await call('/.well-known/xsus-domain/'+token,{host:domain});return r.status===200&&r.text==='xsus-domain-route='+token?{status:'verified'}:{status:'not_ready',reason:'route_not_verified'}},verifyRelease:async({domain,release,paths})=>Promise.all(paths.map(async path=>{const r=await call(path==='index.html'?'/':'/'+path,{host:domain,method:'HEAD'});const reason=r.status!==200?'http-'+r.status:r.headers['x-xsus-release']!==release?'release-mismatch':null;return {path,passed:reason===null,...(reason?{reason}:{})}}))}};
 const runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime,primaryHost:mainHost,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));port=server.address().port;t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const [first,second]=await Promise.all([runtime.generate('owner',{name:'Managed QA',prompt:'restaurant'}),runtime.generate('other',{name:'Other QA',prompt:'restaurant'})]);const id=first.job.id,otherId=second.job.id;
 const mutate=(action,body={},token='owner',project=id)=>call('/projects/'+project+'/domain',{method:'POST',token,body:{action,...body}}),get=(token='owner',project=id)=>call('/projects/'+project+'/domain',{token});
 return {runtime,config,id,otherId,call,mutate,get,ready:()=>{probeReady=true},unready:()=>{probeReady=false},advance:ms=>{now+=ms}}
}
const data=r=>JSON.parse(r.text),managed=r=>data(r).managedSubdomain;
test('managed name policy isolates the platform namespace and protects system names',()=>{
 for(const bad of ['www','admin','api','mail','xsus','web','ab','001','a..b','xsus.com','-abc','abc-','xn--abc','a/b','AAb','aaa '])assert.throws(()=>normalizeSubdomainLabel(bad),/Invalid/);
 assert.equal(normalizeSubdomainLabel('qa-v103-site'),'qa-v103-site')
});
test('real HTTP reserve, DNS gate, owner isolation, exact custom host routes, release verification, withdrawal and permanent anti-hijack protection',async t=>{
 const f=await fixture(t);assert.equal(managed(await f.get()).stage,'unbound');assert.equal((await f.get('other')).status,404);assert.equal((await f.call('/projects/'+f.id+'/domain')).status,401);
 assert.equal((await f.mutate('begin',{domain:hostname,expectedRevision:0})).status,400);
 assert.equal((await f.mutate('reserve-subdomain',{label:'admin',expectedRevision:0})).status,400);
 const reserved=managed(await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:0}));assert.equal(reserved.stage,'reserved');assert.equal(reserved.domain,hostname);assert.equal(reserved.activeUrl,null);
 assert.equal((await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:0},'other',f.otherId)).status,409);
 assert.equal((await f.mutate('activate-subdomain',{approved:false,expectedRevision:reserved.revision})).status,400);
 assert.equal((await f.call('/',{host:hostname})).status,404);
 const pending=managed(await f.mutate('activate-subdomain',{approved:true,expectedRevision:reserved.revision}));assert.equal(pending.stage,'reserved');assert.equal(pending.hostingReason,'dns_unresolved');assert.equal(pending.activeUrl,null);
 f.ready();const active=managed(await f.mutate('activate-subdomain',{approved:true,expectedRevision:pending.revision}));assert.equal(active.stage,'active');assert.equal(active.activeUrl,'https://'+hostname+'/');
 assert.equal((await f.call('/',{host:hostname})).status,404); // private remains private
 const pub=await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,includeOrders:false,indexable:true,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 for(const path of ['/','/offer.html','/contact.html']){const r=await f.call(path,{host:hostname});assert.equal(r.status,200);assert.equal(r.headers['x-xsus-release'],pub.release);assert.match(r.text,new RegExp('https://'+hostname.replaceAll('.','\\.')+'/'))}
 assert.equal((await f.call('/sites/'+f.id+'/index.html',{host:hostname})).status,404);assert.equal((await f.call('/projects/'+f.id+'/domain',{host:hostname,token:'owner'})).status,404);assert.equal((await f.call('/',{host:'unrelated.'+MANAGED_SUBDOMAIN_BASE,headers:{'X-Forwarded-Host':hostname}})).status,404);
 const sitemap=await f.call('/sitemap.xml',{host:hostname});assert.equal(sitemap.status,200);assert(sitemap.text.includes('https://'+hostname+'/offer.html'));
 const checked=await f.mutate('verify-subdomain-release',{expectedRevision:active.revision,expectedRelease:pub.release,paths:['index.html','offer.html','contact.html']});assert.equal(checked.status,200);assert.equal(data(checked).passed,3);
 const restarted=await createPersistentRuntime(f.config);assert.equal((await restarted.getDomain('owner',f.id)).managedSubdomain.stage,'active');
 const released=await f.runtime.mutatePublication('owner',f.id,{action:'unpublish',expectedRelease:pub.release});assert.equal(released.published,false);assert.equal((await f.call('/',{host:hostname})).status,404);
 assert.equal((await f.mutate('verify-subdomain-release',{expectedRevision:active.revision,expectedRelease:pub.release,paths:['index.html']})).status,409);
 assert.equal((await f.mutate('release-subdomain',{approved:true,expectedRevision:active.revision-1})).status,409);
 const gone=managed(await f.mutate('release-subdomain',{approved:true,expectedRevision:active.revision}));assert.equal(gone.stage,'unbound');assert.equal(gone.revision,active.revision+1);
 assert.equal((await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:0},'other',f.otherId)).status,409);
 assert.equal((await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:gone.revision})).status,200)
});
test('activation lease is rechecked and fails closed on missing DNS; reserved-only names can be released and reallocated',async t=>{
 const f=await fixture(t);
 const reserve=managed(await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:0}));f.ready();const active=managed(await f.mutate('activate-subdomain',{approved:true,expectedRevision:reserve.revision}));const pub=await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,includeOrders:false,indexable:false,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 f.advance(86400001);assert.equal((await f.call('/',{host:hostname})).status,200);const renewed=managed(await f.get());assert(renewed.revision>active.revision&&renewed.activeUrl);
 f.advance(86400001);f.unready();assert.equal((await f.call('/',{host:hostname})).status,404);const pending=managed(await f.get());assert.equal(pending.stage,'reserved');assert.equal(pending.activeUrl,null);
 await f.runtime.mutatePublication('owner',f.id,{action:'unpublish',expectedRelease:pub.release});
 const b=managed(await f.mutate('reserve-subdomain',{label:'other-new-label',expectedRevision:0},'other',f.otherId));assert.equal(b.stage,'reserved');const bGone=managed(await f.mutate('release-subdomain',{approved:true,expectedRevision:b.revision},'other',f.otherId));assert.equal(bGone.stage,'unbound');
 const fGone=managed(await f.mutate('release-subdomain',{approved:true,expectedRevision:pending.revision}));assert.equal((await f.mutate('reserve-subdomain',{label:'other-new-label',expectedRevision:fGone.revision})).status,200)
});
test('managed reservation changes invalidate an earlier smart publishing intent',async t=>{
 const f=await fixture(t);const options={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};const check=await f.runtime.checkPublication('owner',f.id,{...options,smartPublish:true});assert(check.smartPublication);
 await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:0});
 await assert.rejects(f.runtime.previewPublication('owner',f.id,{...options,paths:['index.html'],smartPublicationId:check.smartPublication.id}),/Revision conflict/);
});
test('concurrent reservations are atomic, and releasing requires exact owner and monotonic revision',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-managed-atomic-'));t.after(()=>rm(directory,{force:true,recursive:true}));const store=createManagedSubdomains({directory});
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',input={action:'reserve-subdomain',expectedRevision:0,label:'concurrent-qa'};
 const results=await Promise.allSettled([store.mutate('owner',a,input),store.mutate('other',b,input)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.filter(x=>x.status==='rejected')[0].reason.message,'Subdomain already reserved');
 const winner=results[0].status==='fulfilled'?{id:a,owner:'owner',other:'other'}:{id:b,owner:'other',other:'owner'};
 await assert.rejects(store.mutate(winner.other,winner.id,{action:'release-subdomain',expectedRevision:1,approved:true}),/Not found/);
 const released=await store.mutate(winner.owner,winner.id,{action:'release-subdomain',expectedRevision:1,approved:true});assert.equal(released.revision,2);
 await assert.rejects(store.mutate(winner.owner,winner.id,input),/Revision conflict/);
 const restored=await createManagedSubdomains({directory}).get(winner.owner,winner.id);assert.equal(restored.revision,2);assert.equal(restored.stage,'unbound')
});

test('tenant boundary rejects domain mapping whose owner disagrees with the project registry',async t=>{
 const {readFile,writeFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto');
 const f=await fixture(t);const reserved=managed(await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:0}));
 f.ready();assert.equal(managed(await f.mutate('activate-subdomain',{approved:true,expectedRevision:reserved.revision})).stage,'active');
 await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,includeOrders:false,indexable:false,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 assert.equal((await f.call('/',{host:hostname})).status,200);
 const path=join(f.config.directory,'managed-subdomains','managed.json'),env=JSON.parse(await readFile(path,'utf8'));env.data.rows[0].owner='other';env.sha256=createHash('sha256').update(JSON.stringify(env.data)).digest('hex');await writeFile(path,JSON.stringify(env));
 assert.equal((await f.call('/',{host:hostname})).status,404);
 assert.equal((await f.call('/.well-known/xsus-domain/'+env.data.rows[0].proof,{host:hostname})).status,404);
 assert.equal((await f.call('/sites/'+f.id+'/index.html')).status,200);
});

test('V11.7 maintenance renews before expiry, retries transient failures without extending prior lease, and restores verified routes',async t=>{
 const f=await fixture(t);const reserved=managed(await f.mutate('reserve-subdomain',{label:'qa-v103-site',expectedRevision:0}));
 f.ready();assert.equal((await f.runtime.runHostingMaintenance()).managed.attempted,0);assert.equal((await f.call('/',{host:hostname})).status,404);
 const active=managed(await f.mutate('activate-subdomain',{approved:true,expectedRevision:reserved.revision}));
 const pub=await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,includeOrders:false,indexable:false,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 assert.equal(active.renewal.approved,true);assert.equal(active.renewal.validUntil-active.renewal.nextCheckAt,12*3600000);
 f.advance(12*3600000+1);const early=await f.runtime.runHostingMaintenance();assert.equal(early.managed.verified,1);const renewed=managed(await f.get());assert(renewed.renewal.validUntil>active.renewal.validUntil);
 f.advance(12*3600000+1);f.unready();const failed=await f.runtime.runHostingMaintenance();assert.equal(failed.managed.failed,1);
 const pending=managed(await f.get());assert.equal(pending.renewal.validUntil,renewed.renewal.validUntil);assert.equal(pending.stage,'active');assert.equal(pending.renewal.failures,1);
 assert.equal((await f.runtime.runHostingMaintenance()).managed.attempted,0);assert.equal((await f.call('/',{host:hostname})).headers['x-xsus-release'],pub.release);
 f.advance(12*3600000+1);assert.equal((await f.call('/',{host:hostname})).status,404);const expired=managed(await f.get());assert.equal(expired.stage,'reserved');assert.equal(expired.renewal.approved,true);
 f.ready();assert.equal((await f.call('/',{host:hostname})).status,404);f.advance(600001);
 const restored=await createPersistentRuntime(f.config);assert.equal((await restored.runHostingMaintenance()).managed.verified,1);
 const state=await restored.getDomain('owner',f.id);assert.equal(state.managedSubdomain.renewal.failures,0);assert.equal(state.publication.release,pub.release);
 // Withdrawal remains independent of lease recovery.
 await restored.mutatePublication('owner',f.id,{action:'unpublish',expectedRelease:pub.release});assert.equal((await f.call('/',{host:hostname})).status,404);
 const released=await restored.mutateDomain('owner',f.id,{action:'release-subdomain',approved:true,expectedRevision:state.managedSubdomain.revision});
 await restored.mutateDomain('owner',f.id,{action:'reserve-subdomain',label:'qa-v103-site',expectedRevision:released.managedSubdomain.revision});
 f.advance(86400001);assert.equal((await restored.runHostingMaintenance()).managed.attempted,0);assert.equal((await f.call('/',{host:hostname})).status,404);
});
