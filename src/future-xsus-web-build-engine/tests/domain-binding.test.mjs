import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {verifyOwnership} from '../../future-xsus-domain-engine/ownership.mjs';
import {DOMAIN_ENGINE_REVISION} from '../domain-binding.mjs';
const mainHost='future-xsus-web-build-engine.onrender.com',hostname='qa-owned.example.com';
const pages=['index','contact','menu'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p,body:'Confirmed '+p}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Domain QA',pages,language:'en',design:{visualProfile:'restaurant'}})}});
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'xsus-domain-'));let expectedTxt=null,probeReady=false,port,now=Date.now();
 const call=(path,{host=mainHost,method='GET',token,body,headers={}}={})=>new Promise((resolve,reject)=>{const r=request({hostname:'127.0.0.1',port,path,method,headers:{Host:host,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text:Buffer.concat(chunks).toString('utf8')}))});r.on('error',reject);r.end(body?JSON.stringify(body):undefined)});
 const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:generation,domainAdapters:{clock:()=>now,verify:(c,o)=>verifyOwnership(c,{...o,resolver:{resolveTxt:async name=>expectedTxt&&name===expectedTxt.name?[[expectedTxt.value]]:[]}}),verifyRelease:async({domain,release,paths})=>Promise.all(paths.map(async path=>{const r=await call(path==='index.html'?'/':'/'+path,{host:domain,method:'HEAD'});const reason=r.status!==200?'http-'+r.status:r.headers['x-xsus-release']!==release?'release-mismatch':null;return {path,passed:reason===null,...(reason?{reason}:{})}})),probe:async(domain,token)=>{if(!probeReady)return {status:'not_ready',reason:'tls_or_connection'};const r=await call('/.well-known/xsus-domain/'+token,{host:domain});return r.status===200&&r.text==='xsus-domain-route='+token?{status:'verified'}:{status:'not_ready',reason:'route_not_verified'}}}};
 const runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime,primaryHost:mainHost,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));port=server.address().port;t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const [first,second]=await Promise.all([runtime.generate('owner',{name:'Domain QA',prompt:'restaurant'}),runtime.generate('other',{name:'Other QA',prompt:'restaurant'})]);const id=first.job.id,otherId=second.job.id;
 const mutate=(action,body={},token='owner',project=id)=>call('/projects/'+project+'/domain',{method:'POST',token,body:{action,...body}});
 const get=(token='owner',project=id)=>call('/projects/'+project+'/domain',{token});
 return {runtime,config,id,otherId,call,mutate,get,setTxt:r=>{expectedTxt={name:r.recordName,value:r.token}},ready:()=>{probeReady=true},unready:()=>{probeReady=false},advance:ms=>{now+=ms},removeTxt:()=>{expectedTxt=null}}
}
test('real domain engine TXT contract, exact owner/project isolation, TLS/routing gate, host isolation and canonical custom URL',async t=>{
 const f=await fixture(t);assert.equal((await f.get()).status,200);assert.equal((await f.get('other')).status,404);assert.equal((await f.call('/projects/'+f.id+'/domain')).status,401);
 assert.equal((await f.mutate('begin',{domain:'xsusstudio.com',expectedRevision:0})).status,400);
 const one=JSON.parse((await f.mutate('begin',{domain:hostname,expectedRevision:0})).text);
 assert.equal(one.engineRevision,DOMAIN_ENGINE_REVISION);assert.equal(one.stage,'pending_dns');assert.equal(one.recordName,'_xsus-verification.'+hostname);
 assert.equal((await f.mutate('begin',{domain:hostname,expectedRevision:0},'other',f.otherId)).status,409);
 assert.equal((await f.call('/',{host:hostname})).status,404);
 assert.equal((await f.mutate('activate',{approved:true,expectedRevision:one.revision})).status,409);
 const rejected=JSON.parse((await f.mutate('verify',{expectedRevision:one.revision})).text);assert.equal(rejected.stage,'pending_dns');assert.equal(rejected.hostingReason,'txt_not_verified');
 f.setTxt(one);const verified=JSON.parse((await f.mutate('verify',{expectedRevision:rejected.revision})).text);assert.equal(verified.stage,'verified');assert.equal(verified.activeUrl,null);
 const pending=JSON.parse((await f.mutate('activate',{approved:true,expectedRevision:verified.revision})).text);assert.equal(pending.stage,'verified');assert.equal(pending.hostingReason,'tls_or_connection');
 f.ready();const active=JSON.parse((await f.mutate('activate',{approved:true,expectedRevision:pending.revision})).text);assert.equal(active.stage,'active');assert.equal(active.activeUrl,'https://'+hostname+'/');
 assert.equal((await f.call('/',{host:hostname})).status,404); // still private
 const pub=await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,indexable:true,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 const home=await f.call('/',{host:hostname});assert.equal(home.status,200);assert.match(home.text,/href="\/menu.html"/);assert.match(home.text,/rel="canonical" href="https:\/\/qa-owned.example.com\/"/);
 const defaultPage=await f.call('/sites/'+f.id+'/index.html');assert.match(defaultPage.text,/rel="canonical" href="https:\/\/qa-owned.example.com\/"/);
 const traffic=await f.runtime.getAnalytics('owner',f.id);assert.equal(traffic.periods[7].views,2);assert.deepEqual(traffic.periods[7].topPages,[{path:'index.html',views:2}]);
 const sitemap=await f.call('/sitemap.xml',{host:hostname});assert.equal(sitemap.status,200);assert.match(sitemap.text,/<loc>https:\/\/qa-owned.example.com\/<\/loc>/);
 assert.doesNotMatch(sitemap.text,/sites\/|onrender.com/);assert.equal((await f.call('/projects/'+f.id+'/domain',{host:hostname,token:'owner'})).status,404);
 assert.equal((await f.call('/sites/'+f.id+'/index.html',{host:hostname})).status,404);
 assert.equal((await f.call('/',{host:'unrelated.example.com',headers:{'X-Forwarded-Host':hostname}})).status,404);
 const restarted=await createPersistentRuntime(f.config);assert.equal((await restarted.getDomain('owner',f.id)).stage,'active');
 f.advance(86400001);f.removeTxt();assert.equal((await f.call('/',{host:hostname})).status,404);const revoked=JSON.parse((await f.get()).text);assert.equal(revoked.stage,'verified');assert.equal(revoked.activeUrl,null);
 await f.runtime.mutatePublication('owner',f.id,{action:'unpublish',expectedRelease:pub.release});assert.equal((await f.call('/',{host:hostname})).status,404);
 assert.equal((await f.mutate('disconnect',{approved:false,expectedRevision:revoked.revision})).status,400);
 assert.equal((await f.mutate('disconnect',{approved:true,expectedRevision:revoked.revision})).status,200);assert.equal(JSON.parse((await f.get()).text).stage,'unbound');
});
test('expired challenges do not activate or permit a second project to overwrite a live binding',async t=>{
 const f=await fixture(t);const one=JSON.parse((await f.mutate('begin',{domain:'www.example.com',expectedRevision:0})).text);
 assert.equal((await f.mutate('verify',{expectedRevision:0})).status,409);assert.equal(one.dnsTarget,mainHost);assert.equal(one.apexAddress,'216.24.57.1');
 assert.equal((await f.mutate('begin',{domain:'different.example.com',expectedRevision:one.revision})).status,409);
 f.advance(900001);assert.equal((await f.mutate('verify',{expectedRevision:one.revision})).status,409);const renewed=JSON.parse((await f.mutate('begin',{domain:'www.example.com',expectedRevision:one.revision})).text);assert.notEqual(renewed.token,one.token);
});

test('domain release verification checks exact anonymous custom-host routes and cannot expose unpublished or another project',async t=>{
 const f=await fixture(t);const initial=JSON.parse((await f.get()).text);assert.deepEqual(initial.publication,{projectId:f.id,published:false,release:null,sourceRevision:null,verificationAvailable:false,paths:[]});
 const began=JSON.parse((await f.mutate('begin',{domain:hostname,expectedRevision:0})).text);f.setTxt(began);const verified=JSON.parse((await f.mutate('verify',{expectedRevision:began.revision})).text);f.ready();const active=JSON.parse((await f.mutate('activate',{approved:true,expectedRevision:verified.revision})).text);
 assert.equal(active.publication.published,false);assert.equal((await f.call('/',{host:hostname})).status,404);
 const published=await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,includeOrders:false,indexable:false,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 const current=JSON.parse((await f.get()).text);assert.equal(current.publication.release,published.release);assert.equal(current.publication.verificationAvailable,true);
 const request={expectedRevision:active.revision,expectedRelease:published.release,paths:['index.html','menu.html','contact.html']};
 assert.equal((await f.mutate('verify-release',request,'other')).status,404);
 assert.equal((await f.mutate('verify-release',{...request,expectedRevision:active.revision-1})).status,409);
 assert.equal((await f.mutate('verify-release',{...request,paths:['https://example.com/']})).status,400);
 assert.equal((await f.mutate('verify-release',{...request,paths:['missing.html']})).status,400);
 assert.equal((await f.mutate('verify-release',{...request,domain:'foreign.example.com'})).status,400);
 const response=await f.mutate('verify-release',request);assert.equal(response.status,200);const report=JSON.parse(response.text);assert.equal(report.domain,hostname);assert.equal(report.release,published.release);assert.equal(report.passed,3);assert.equal(report.total,3);assert.equal(report.projectId,f.id);assert.equal(report.domainRevision,active.revision);
 assert.equal((await f.runtime.getAnalytics('owner',f.id)).periods[7].views,0);
 const replaced=await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,includeOrders:false,indexable:false,expectedRelease:published.release,sourceRevision:0,operationsRevision:0});assert.notEqual(replaced.release,published.release);
 assert.equal((await f.mutate('verify-release',request)).status,409);
 const next=await f.mutate('verify-release',{...request,expectedRelease:replaced.release,paths:['index.html']});assert.equal(JSON.parse(next.text).passed,1);
 await f.runtime.mutatePublication('owner',f.id,{action:'unpublish',expectedRelease:replaced.release});
 assert.equal((await f.mutate('verify-release',{...request,expectedRelease:replaced.release})).status,409);assert.equal((await f.call('/',{host:hostname})).status,404);assert.equal(JSON.parse((await f.get()).text).publication.published,false);
});

test('V11.7 custom domain renews both TXT and exact hosting route; explicit DNS revocation disables automatic activation',async t=>{
 const f=await fixture(t);const began=JSON.parse((await f.mutate('begin',{domain:hostname,expectedRevision:0})).text);
 f.setTxt(began);const verified=JSON.parse((await f.mutate('verify',{expectedRevision:began.revision})).text);f.ready();
 assert.equal((await f.runtime.runHostingMaintenance()).custom.attempted,0);
 const active=JSON.parse((await f.mutate('activate',{approved:true,expectedRevision:verified.revision})).text);
 const pub=await f.runtime.mutatePublication('owner',f.id,{action:'publish',approved:true,includeCatalog:false,includeOrders:false,indexable:false,expectedRelease:null,sourceRevision:0,operationsRevision:0});
 f.advance(86400001);f.unready();assert.equal((await f.call('/',{host:hostname})).status,404);const failed=JSON.parse((await f.get()).text);assert.equal(failed.renewal.approved,true);assert.equal(failed.hostingReason,'tls_or_connection');
 assert.equal((await f.runtime.runHostingMaintenance()).custom.attempted,0);f.ready();f.advance(300001);
 assert.equal((await f.runtime.runHostingMaintenance()).custom.verified,1);const live=await f.call('/',{host:hostname});assert.equal(live.status,200);assert.equal(live.headers['x-xsus-release'],pub.release);
 f.advance(12*3600000+1);f.removeTxt();assert.equal((await f.runtime.runHostingMaintenance()).custom.failed,1);assert.equal((await f.call('/',{host:hostname})).status,404);
 const revoked=JSON.parse((await f.get()).text);assert.equal(revoked.renewal.approved,false);assert.equal(revoked.hostingReason,'txt_not_verified');assert.equal(revoked.activeUrl,null);
 f.setTxt(began);f.advance(86400001);assert.equal((await f.runtime.runHostingMaintenance()).custom.attempted,0);assert.equal((await f.call('/',{host:hostname})).status,404);
 const reapproved=JSON.parse((await f.mutate('activate',{approved:true,expectedRevision:revoked.revision})).text);assert.equal(reapproved.renewal.approved,true);assert.equal((await f.call('/',{host:hostname})).headers['x-xsus-release'],pub.release);
 assert.equal((await f.call('/sites/'+f.id+'/index.html')).status,200);
});
