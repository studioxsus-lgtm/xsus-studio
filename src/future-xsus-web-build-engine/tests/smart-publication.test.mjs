import test from 'node:test';import assert from 'node:assert/strict';import {createSmartPublicationRegistry,smartScope} from '../smart-publication.mjs';
const scope=(overrides={})=>smartScope({owner:'owner',projectId:'11111111-1111-4111-8111-111111111111',files:{'index.html':'home','contact.html':'contact'},sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,mediaItems:[],domain:{stage:'unbound',revision:0},...overrides});
test('smart approval is owner, exact source, options, domain, and all rendered pages bound; expiry and reuse fail closed',()=>{
 let now=100;const registry=createSmartPublicationRegistry({clock:()=>now,ttlMs:100,max:2}),s=scope(),intent=registry.issue(s);
 assert.equal(intent.expiresAt,200);assert.deepEqual(intent.paths,['contact.html','index.html']);assert.equal(registry.rendered(intent.id,s,['index.html']),null);
 assert.throws(()=>registry.authorize(intent.id,s,'11111111-1111-4111-8111-111111111111'),/verification required/);
 assert.throws(()=>registry.rendered(intent.id,scope({owner:'other'}),['contact.html']),/expired/);
 for(const changed of [{sourceRevision:2},{operationsRevision:1},{indexable:true},{files:{'index.html':'edited','contact.html':'contact'}},{domain:{stage:'active',revision:1,domain:'example.test',activeUrl:'https://example.test/'}}])assert.throws(()=>registry.rendered(intent.id,scope(changed),['contact.html']),/Revision conflict/);
 assert.throws(()=>registry.rendered(intent.id,s,['unknown.html']),/Invalid/);const receipt=registry.rendered(intent.id,s,['contact.html']);assert(receipt);assert.equal(registry.rendered(intent.id,s,['index.html']),receipt);assert.equal(registry.authorize(intent.id,s,receipt).renderedPages,2);registry.consume(intent.id);assert.throws(()=>registry.authorize(intent.id,s,receipt),/expired/);
 const second=registry.issue(s);now=201;assert.throws(()=>registry.rendered(second.id,s,['index.html']),/expired/);
});
