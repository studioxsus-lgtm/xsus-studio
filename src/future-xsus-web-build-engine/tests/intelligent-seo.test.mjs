import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {auditIntelligentSeo,applyIntelligentSeo} from '../intelligent-seo.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
import {writeSeo,readSeo} from '../seo.mjs';
const a='owner',id=randomUUID(),scope={projectId:id,sourceRevision:1};
const html=(lang,head,body,nav='<nav><a href="index.html">Home</a><a href="about.html">About</a></nav>')=>'<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+head+'<link rel="stylesheet" href="style.css"></head><body><header><strong>Atelier QA</strong>'+nav+'</header><main>'+body+'</main><script src="logic.js"></script></body></html>';
const localeData={
 en:['Bicycle repair workshop','About our trained mechanics','Our bicycle repair workshop provides clear information about brake adjustment, wheel care and routine bicycle maintenance.','Meet the mechanics and discover how they inspect tyres, clean drivetrains and explain repair options for every bicycle.'],
 sq:['Servis biçikletash','Rreth ekipit të servisit','Servisi i biçikletave ofron informacion për rregullimin e frenave, kujdesin e rrotave dhe mirëmbajtjen e biçikletës.','Njihuni me ekipin që kontrollon gomat, pastron transmisionin dhe shpjegon mundësitë e riparimit për çdo biçikletë.'],
 fr:['Atelier de réparation de vélos','À propos des mécaniciens','Notre atelier de réparation de vélos présente les réglages des freins, le soin des roues et l’entretien des bicyclettes.','Découvrez les mécaniciens qui inspectent les pneus, nettoient les transmissions et expliquent les options de réparation.']
};
for(const [lang,copy] of Object.entries(localeData))test('metadata proposals grounded in page text are unique and preserve every non-metadata byte in '+lang,()=>{
 const common='<title>QA</title><meta name="description" content="Same"><meta property="og:type" content="website"><meta name="robots" content="noindex">';
 const [h1,h2,p1,p2]=copy,files={'index.html':html(lang,common,'<h1>'+h1+'</h1><p>'+p1+'</p><h2>Section</h2><p>'+p1+'</p>'),'about.html':html(lang,common,'<h1>'+h2+'</h1><p>'+p2+'</p><h2>Section</h2><p>'+p2+'</p>'),'style.css':'body{color:black}','logic.js':'window.qa=true;'};
 const before=auditIntelligentSeo({...scope,files});assert.equal(before.summary.repairablePages,2);assert(before.pages.every(p=>p.topics.length>0&&p.proposal.title&&p.proposal.description));assert.equal(before.rankingGuaranteed,false);assert.equal(before.pages[0].issues.includes('duplicate_title'),true);
 const plan=applyIntelligentSeo({...scope,files,planDigest:before.planDigest,paths:before.pages.map(p=>p.path)});
 assert(plan.after.summary.score>before.summary.score);assert(plan.after.summary.issues<before.summary.issues);assert.equal(plan.after.summary.repairablePages,0);
 for(const p of before.pages){const old=files[p.path],next=plan.files[p.path];assert.equal(next.slice(next.indexOf('</head>')),old.slice(old.indexOf('</head>')));assert.equal(readSeo(next).title,p.proposal.title);assert.equal(readSeo(next).description,p.proposal.description);assert(next.includes('<meta property="og:type" content="website">'));assert(next.includes('<meta name="robots" content="noindex">'))}
 assert.equal(plan.files['logic.js'],files['logic.js']);assert.equal(plan.files['style.css'],files['style.css']);assert.throws(()=>applyIntelligentSeo({...scope,files,planDigest:'0'.repeat(64),paths:['index.html']}),/Revision conflict/);
});
test('audit measures real local navigation and structural problems, never fabricates alt text or external checks',()=>{
 const head='<title>Complete title for workshop</title><meta name="description" content="This is a good and distinct description of the bicycle workshop.">';
 const files={'index.html':html('en',head,'<h1>One</h1><h3>Jump</h3><img src="photo"><img alt="" src="decorative"><p>Short content.</p><a href="missing.html">Missing</a><a href="#missing">Missing anchor</a><a href="https://invalid.example/">External</a>','<nav><a href="index.html">Home</a></nav>'),'about.html':html('en',head,'<h1>One</h1><p>Short content.</p>'),'style.css':'body{}','logic.js':''};
 const r=auditIntelligentSeo({...scope,files}),home=r.pages.find(p=>p.path==='index.html'),about=r.pages.find(p=>p.path==='about.html');
 assert.equal(home.brokenLinks,2);assert.equal(home.externalLinks,1);assert(home.issues.includes('heading_order'));assert(home.issues.includes('missing_image_alt'));assert(home.issues.includes('thin_content'));assert(about.issues.includes('unreachable_page'));assert.equal(r.publicationAuthorized,false);assert.equal(home.proposal,null);
});
test('comments or inline scripts containing fake metadata are not modified; valid existing metadata remains unchanged',()=>{
 const good='<title>Professional bicycle maintenance workshop</title><meta name="description" content="Grounded information on bicycle maintenance and workshop services.">';
 const files={'index.html':html('en',good,'<h1>Bicycle workshop</h1><p>We share practical guidance about bicycle maintenance and brake repair, tyre inspection and chain cleaning for people who ride every day.</p>','<nav><a href="index.html">Home</a></nav>'),'style.css':'body{}','logic.js':''};
 const a=auditIntelligentSeo({...scope,files});assert.equal(a.pages[0].proposal,null);
 const suspicious={...files,'index.html':files['index.html'].replace(good,'<!-- <title>fake</title> --><title>QA</title>')};assert.equal(auditIntelligentSeo({...scope,files:suspicious}).pages[0].proposal,null)
});
test('actual authenticated HTTP audit, approved saved version and public metadata only after explicit republish',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-intelligent-seo-'));t.after(()=>rm(directory,{force:true,recursive:true}));
 const pages=[{path:'index.html',title:'Bicycle workshop',sections:[{kind:'hero',title:'Bicycle maintenance workshop',body:localeData.en[2]}]},{path:'about.html',title:'Our mechanics',sections:[{kind:'hero',title:'Our mechanics and bicycle inspection',body:localeData.en[3]}]}];
 const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'SEO QA Bicycle Workshop',pages,language:'en',design:{visualProfile:'professional'}})}});
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>[a,'other'].includes(token)?{id:token}:null,generate:generation,publicOrigin:'https://future-xsus-web-build-engine.onrender.com'});
 const {server}=createPersistentGateway({runtime,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close()});
 const base='http://127.0.0.1:'+server.address().port,job=(await runtime.generate(a,{name:'SEO QA Bicycle Workshop',prompt:'professional website'})).job,pid=job.id,original=importArchive((await runtime.download(a,pid)).archive).files,files={...original};
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')))files[path]=writeSeo(files[path],{title:'QA',description:'Duplicate'});
 await runtime.saveVersion(a,pid,files,0);const url=base+'/projects/'+pid+'/seo-intelligence',call=async(method,body,token=a,origin)=>{const response=await fetch(url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...(origin?{Origin:origin}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:await response.json()}};
 assert.equal((await call('GET',null,null)).status,401);assert.equal((await call('GET',null,'other')).status,404);assert.equal((await call('GET',null,a,'https://evil.invalid')).status,403);
 const audit=(await call('GET')).body;assert.equal(audit.sourceRevision,1);assert.equal(audit.summary.repairablePages,2);assert.equal(audit.publication.published,false);
 const req={action:'apply',expectedRevision:1,planDigest:audit.planDigest,paths:audit.pages.map(p=>p.path),approved:true};assert.equal((await call('POST',{...req,approved:false})).status,400);assert.equal((await call('POST',{...req,paths:['bogus.html']})).status,400);assert.equal((await call('POST',{...req,planDigest:'0'.repeat(64)})).status,409);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},pub=await runtime.mutatePublication(a,pid,{...opts,action:'publish',approved:true});
 const result=await call('POST',req);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.revision,2);assert(result.body.after.score>result.body.before.score);assert.equal(result.body.publication.sourceRevision,1);assert.equal(result.body.publicationAuthorized,false);assert.equal((await call('POST',req)).status,409);
 const saved=await runtime.getVersion(a,pid,2);assert.deepEqual((await runtime.getVersion(a,pid,1)).files,files);for(const path of req.paths)assert.equal(saved.files[path].slice(saved.files[path].indexOf('</head>')),files[path].slice(files[path].indexOf('</head>')));
 const live=await (await fetch(base+'/sites/'+pid+'/index.html')).text();assert(live.includes('<title>QA</title>'));
 const pub2=await runtime.mutatePublication(a,pid,{...opts,sourceRevision:2,expectedRelease:pub.release,action:'publish',approved:true});
 for(const path of req.paths){const response=await fetch(base+'/sites/'+pid+'/'+path);assert.equal(response.status,200);assert.equal(response.headers.get('x-robots-tag'),'noindex, nofollow');const html=await response.text();assert.equal(readSeo(html).title,readSeo(saved.files[path]).title);assert.equal(readSeo(html).description,readSeo(saved.files[path]).description);assert(html.includes('rel="canonical"'));assert(html.includes('property="og:description"'))}
 assert.equal((await fetch(base+'/sites/'+pid+'/sitemap.xml')).status,404);await runtime.mutatePublication(a,pid,{action:'unpublish',expectedRelease:pub2.release});
 const after=(await call('GET')).body;assert.equal(after.sourceRevision,2);assert.equal(after.publication.published,false);assert.equal(after.summary.score,result.body.after.score);
});
