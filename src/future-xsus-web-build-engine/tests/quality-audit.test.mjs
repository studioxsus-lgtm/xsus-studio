import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditGeneratedWebsite,auditWebsitePage,balancedCss} from '../quality-audit.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {privateLayoutScript,publicCsp} from '../publication.mjs';
import {createHash} from 'node:crypto';
const spec={name:'QA',pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Welcome'}]},{path:'contact.html',title:'Contact',sections:[{kind:'hero',title:'Contact'}]}]};
const files=()=>generateUnifiedProject(spec).files;
test('generated gate checks real pages and exposes technical evidence',()=>{
 const r=generateUnifiedProject(spec);assert.equal(r.validation.valid,true);assert.equal(r.validation.technical.method,'static');assert(r.validation.technical.pages.every(p=>p.links===2&&p.stylesheets===1&&p.viewport&&p.responsiveCss));
});
test('CSS delimiter checks respect strings, comments and escapes; invalid CSS and JS fail',()=>{
 assert(balancedCss('a::before{content:"}";color:rgb(0,0,0)}/* { */'));
 for(const css of ['a{','a{color:rgb(0,0,0}','a{content:"unterminated}','/* open'])assert(!balancedCss(css));
 const f=files();f['design.css']+=' a{';f['bad.js']='let = ;';f['index.html']=f['index.html'].replace('</body>','<script src="bad.js"></script></body>');
 const audit=auditGeneratedWebsite(f);assert(!audit.valid);assert(audit.errors.some(e=>e.code==='invalid_css_structure'));assert(audit.errors.some(e=>e.code==='invalid_script_syntax'));
});
test('duplicate IDs, missing fragments and unbound controls fail while disabled draft controls are explicit',()=>{
 const f=files();f['index.html']=f['index.html'].replace('</main>','<p id="one">A</p><p id="one">B</p><a href="#missing">Missing</a><a href="#">Empty</a><button type="button">No handler</button><button disabled>Disabled</button></main>');
 const a=auditWebsitePage(f,'index.html');for(const code of ['duplicate_id','missing_fragment','inactive_link','unwired_control'])assert(a.issues.includes(code));assert(a.warnings.includes('disabled_controls'));assert.equal(a.disabledControls,1);
});
test('cross-page fragment requires an existing target ID',()=>{
 const f=files();f['contact.html']=f['contact.html'].replace('</main>','<p id="contact">Contact</p></main>');f['index.html']=f['index.html'].replace('</main>','<a href="contact.html#contact">Contact</a></main>');
 assert.deepEqual(auditWebsitePage(f,'index.html').issues,[]);f['contact.html']=f['contact.html'].replace('id="contact"','id="other"');assert(auditWebsitePage(f,'index.html').issues.includes('missing_fragment'));
});
test('publication check and final publication reject duplicate IDs and malformed CSS, private layout is hash-pinned only',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-qa4-'));const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject(spec)}})});
 const {server}=createPersistentGateway({runtime,allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));await rm(directory,{force:true,recursive:true})});
 const id=(await runtime.generate('owner',{name:'QA',prompt:'Build QA'})).job.id,url='http://127.0.0.1:'+server.address().port+'/projects/'+id+'/publication';
 const request=(sourceRevision=0)=>({sourceRevision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
 const call=(suffix,body)=>fetch(url+suffix,{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify(body)});
 let r=await(await call('/check',request())).json();assert(r.ready);// Public render adds one trusted keyboard skip anchor targeting main.
 assert(r.pages.every(p=>p.technical.links===3&&p.technical.issues.length===0));
 const preview=await(await call('/preview',{...request(),path:'index.html'})).json();const hash=createHash('sha256').update(privateLayoutScript).digest('base64');assert(preview.html.includes(privateLayoutScript));assert.match(preview.html,/class="xsus-skip-link" href="#xsus-main-content"/);assert(preview.html.includes('sha256-'+hash));assert(!publicCsp.includes(hash));assert.equal(preview.submissionsEnabled,false);
 const broken=files();broken['index.html']=broken['index.html'].replace('</main>','<p id="duplicate">One</p><p id="duplicate">Two</p></main>');
 await runtime.saveVersion('owner',id,broken,0);r=await(await call('/check',request(1))).json();assert(!r.ready);assert(r.pages.find(p=>p.path==='index.html').technical.issues.includes('duplicate_id'));assert.equal((await call('',{...request(1),action:'publish',approved:true})).status,400);
 const badCss=files();badCss['design.css']+='a{';await runtime.saveVersion('owner',id,badCss,1);r=await(await call('/check',request(2))).json();assert(!r.ready);assert(r.pages.every(p=>p.technical.issues.includes('invalid_css_structure')));
 assert.equal((await fetch('http://127.0.0.1:'+server.address().port+'/sites/'+id+'/index.html')).status,404);
 await runtime.saveVersion('owner',id,files(),2);r=await(await call('/check',request(3))).json();assert(r.ready);
});
test('basket controls are trusted only in a rendered order form with exact runtime',async()=>{
 const {advancedBasketScript}=await import('../advanced-basket.mjs');
 const button='<button type="button" data-basket-step="1">+</button>',f=files();
 const source=(html,script='')=>f['index.html'].replace('</main>',html+'</main>').replace('</body>',script+'</body>');
 const wrapped='<form data-order>'+button+'</form>',script='<script>'+advancedBasketScript+'</script>';
 const assess=(html,rendered)=>auditWebsitePage({...f,'index.html':html},'index.html',{rendered}).issues;
 assert(assess(source(wrapped,script),false).includes('unwired_control'));
 assert(assess(source(wrapped),true).includes('unwired_control'));
 assert(assess(source(button,script),true).includes('unwired_control'));
 assert(!assess(source(wrapped,script),true).includes('unwired_control'));
});
