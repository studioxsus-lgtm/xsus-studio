import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {checkDomainReleaseRequest,domainPublication,verifyDomainRelease} from '../domain-release.mjs';
const domain='qa.example.com',release='11111111-1111-4111-8111-111111111111',projectId='22222222-2222-4222-8222-222222222222',paths=['index.html','offer.html','bad.html','redirect.html','type.html'];
test('HTTPS checks pin public DNS, keep TLS verification, make HEAD-only requests to exact page routes and reject wrong release, redirects, and non-HTML',async()=>{
 const seen=[];const rows=await verifyDomainRelease({domain,release,paths},{resolve:async d=>({domain:d,address:'8.8.8.8'}),httpsRequest:(opts,callback)=>{
  seen.push(opts);assert.equal(opts.method,'HEAD');assert.equal(opts.agent,false);assert.equal(opts.hostname,domain);assert.equal(opts.servername,domain);assert.equal(opts.rejectUnauthorized,true);assert.equal(opts.minVersion,'TLSv1.2');assert.equal(opts.port,443);assert(!opts.headers.Authorization);assert(!opts.headers.Cookie);opts.lookup(domain,{},(err,ip,family)=>{assert.equal(err,null);assert.equal(ip,'8.8.8.8');assert.equal(family,4)});
  const req=new EventEmitter();req.destroy=()=>{};req.end=()=>queueMicrotask(()=>callback({statusCode:opts.path==='/redirect.html'?302:200,headers:{'content-type':opts.path==='/type.html'?'application/json':'text/html; charset=utf-8','x-xsus-release':opts.path==='/bad.html'?'wrong':release}}));return req
 }});
 assert.deepEqual(seen.map(o=>o.path).sort(),['/','/bad.html','/offer.html','/redirect.html','/type.html']);
 assert.deepEqual(rows,[{path:'index.html',passed:true},{path:'offer.html',passed:true},{path:'bad.html',passed:false,reason:'release-mismatch'},{path:'redirect.html',passed:false,reason:'http-302'},{path:'type.html',passed:false,reason:'content-type'}])
});
test('unsafe DNS and unavailable DNS never make an outbound request',async()=>{
 for(const address of ['127.0.0.1','169.254.169.254','10.0.0.1','192.168.1.1']){
  assert.deepEqual(await verifyDomainRelease({domain,release,paths:['index.html']},{resolve:async()=>({domain,address}),httpsRequest:()=>assert.fail('unsafe request')}),[{path:'index.html',passed:false,reason:'dns_unresolved'}])
 }
});
test('release checks require exact binding, published proof and only its paths',()=>{
 const pub=domainPublication({published:true,release,sourceRevision:1,verification:{projectId,release,sourceRevision:1,paths}},projectId),binding={stage:'active',revision:4,domain,activeUrl:'https://'+domain+'/'},request={action:'verify-release',expectedRevision:4,expectedRelease:release,paths:['index.html']};
 assert.deepEqual(pub.paths,paths);assert.doesNotThrow(()=>checkDomainReleaseRequest(request,pub,binding));
 assert.throws(()=>checkDomainReleaseRequest({...request,expectedRevision:3},pub,binding),/Revision conflict/);
 assert.throws(()=>checkDomainReleaseRequest({...request,paths:['not-owned.html']},pub,binding),/Invalid domain release path/);
 assert.throws(()=>checkDomainReleaseRequest(request,pub,{...binding,activeUrl:null}),/unavailable/);
 assert.throws(()=>checkDomainReleaseRequest({...request,paths:Array(9).fill('index.html')},pub,binding),/Invalid/);
 assert.equal(domainPublication({published:true,release,sourceRevision:1},projectId).verificationAvailable,false)
});
