import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,brief,transport} from './fixtures/v15-component-generation-fixtures.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const specs={name:'QA',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]},{path:'menu.html',title:'Menu',sections:[{kind:'hero',title:'Menu'}]}]};
const extra=(files,markup,path='index.html')=>({...files,[path]:files[path].replace('</body>',markup+'</body>')});
const base=()=>generateUnifiedProject(specs).files;
for(const [lang,c] of Object.entries(cases))test('canonical generated component remains publishable: '+lang,async()=>{
 const r=await generateFromPrompt({name:'QA secure',language:lang,prompt:brief(lang)},transport);assert.equal(r.status,'draft');const files=r.result.project.files;
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))assert.deepEqual(inspectPublicationSource(files,p),{ok:true});
 const bad={...files,'xs-configurator.js':files['xs-configurator.js']+'\n// unreviewed change'};assert(!inspectPublicationSource(bad,c.path).ok);
});
test('unreviewed or noncanonical executable references are rejected before publishing',()=>{
 const f=base(),scripts=[
 '<script>window.unreviewed=1</script>',
 '<script src="unknown.js" defer></script>',
 '<script src="https://example.invalid/a.js" defer></script>',
 '<script src="data:text/javascript,void(0)" defer></script>',
 '<script type="module" src="unknown.js" defer></script>',
 '<script src="xs-configurator.js" defer></script>',
 '<form><script>void(0)</script></form>',
 '<script src="./xs-search.js" defer></script>',
 '<SCRIPT SRC="unknown.js" DEFER></SCRIPT>',
 '<script src="unknown.js" defer> </script>'
 ];
 for(const script of scripts){const next=extra({...f,'unknown.js':'void 0'},script);assert.deepEqual(inspectPublicationSource(next,'index.html'),{ok:false,reason:script.includes('xs-configurator.js')?'invalid_component':'unsafe_script'},script)}
 assert(publicCsp.includes("connect-src 'none'"));assert(publicCsp.includes("worker-src 'none'"));assert(publicCsp.includes("frame-src 'none'"));assert(!publicCsp.includes("'unsafe-eval'"));assert(!publicCsp.includes('allow-same-origin'));
});
test('search runtime is pinned to exact generator bytes and cannot be duplicated or attached to unrelated pages',()=>{
 const f=generateUnifiedProject({...specs,name:'QA catalog',pages:[specs.pages[0],{path:'products.html',title:'Products',sections:[{kind:'features',title:'Products',items:[{title:'A',body:'First'},{title:'B',body:'Second'}]}]}]}).files;
 // Use real generated search fixture; the specific product type determines the search page.
 const path=Object.keys(f).find(p=>p.endsWith('.html')&&f[p].includes('xs-search.js'));
 assert(path,JSON.stringify(Object.keys(f)));assert(inspectPublicationSource(f,path).ok);
 const tag='<script src="xs-search.js" defer></script>';
 assert.deepEqual(inspectPublicationSource({...f,'xs-search.js':'void 0'},path),{ok:false,reason:'unsafe_script'});
 assert.deepEqual(inspectPublicationSource(extra(f,tag,path),path),{ok:false,reason:'unsafe_script'});
 const different=Object.keys(f).find(p=>p.endsWith('.html')&&p!==path&&!f[p].includes('data-xs-search'));assert(different);assert.deepEqual(inspectPublicationSource(extra(f,tag,different),different),{ok:false,reason:'unsafe_script'});
});
test('authenticated publication preflight rejects unreviewed scripts while draft and previously published revision remain intact',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v158-'));const rt=await createPersistentRuntime({directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject(specs)}})});
 const {server}=createPersistentGateway({runtime:rt,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA',prompt:'Build QA'})).job.id,url='http://127.0.0.1:'+server.address().port,root=url+'/projects/'+id+'/publication',site=url+'/sites/'+id+'/index.html';
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},call=(path,body,token='owner')=>fetch(root+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert((await(await call('/check',opts)).json()).ready);
 const release=await(await call('',{...opts,action:'publish',approved:true})).json();assert(release.published);
 const bad=extra(files,'<script>window.unreviewed=1</script>');await rt.saveVersion('owner',id,bad,1);
 const updated={...opts,sourceRevision:2,expectedRelease:release.release};
 const r=await(await call('/check',updated)).json();assert(!r.ready);assert.equal(r.pages.find(p=>p.path==='index.html').reason,'unsafe_script');
 assert.equal((await call('',{...updated,action:'publish',approved:true})).status,400);
 assert.equal((await call('/check',updated,'other')).status,404);
 const publicResponse=await fetch(site);assert.equal(publicResponse.status,200);assert.equal(publicResponse.headers.get('x-xsus-release'),release.release);assert(! (await publicResponse.text()).includes('window.unreviewed'));
 assert.deepEqual((await rt.getVersion('owner',id,2)).files,bad);
 await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});assert.equal((await fetch(site)).status,404);
});
