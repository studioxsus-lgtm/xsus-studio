import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {importArchive} from '../../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={
 sq:{prompt:'Krijo website për servis biçikletash. Pa pagesa online.\nMjet interaktiv: Oferta\nFushat: Orët; Tarifa; Materialet\nRezultatet: Totali = Nëntotali plus TVSH; Nëntotali = Orët shumëzuar me Tarifa plus Materialet; TVSH = Nëntotali shumëzuar me 20%',vectors:[[[3,20,10],['84','70','14']],[[4,25,5],['126','105','21']]]},
 en:{prompt:'Create a website for a transport company. No online payments.\nInteractive tool: Trip estimate\nFields: Distance; Fuel used; Fuel price\nResults: Cost = Fuel used times Fuel price; Consumption = Fuel used divided by Distance times 100; Cost per km = Cost divided by Distance',vectors:[[[200,14,2],['28','7','0.14']],[[0,14,2],['28',null,null]]]},
 fr:{prompt:'Créez un site professionnel pour un atelier. Sans paiement en ligne.\nOutil interactif: Devis\nChamps: Surface; Tarif unitaire\nRésultats: Total = Base moins Remise; Remise = si(Base >= 100, Base multiplié par 10%, Base multiplié par 0); Base = Surface multiplié par Tarif unitaire',vectors:[[[10,9],['90','0','90']],[[10,10],['90','10','100']],[[12,10],['108','12','120']]]}
};
for(const [language,{prompt,vectors}] of Object.entries(fixtures))test('export, private QA and actual public HTTPS contract renderer agree '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-graph-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)}),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{prompt,name:'QA Program',language}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 const base='http://127.0.0.1:'+server.address().port,url=base+'/sites/'+id+'/index.html';const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 function dom(html,beforeParse){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));const d=new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse});t.after(()=>d.window.close());return {d,errors}}
 function prove({d,errors}){const box=d.window.document.querySelector('[data-xs-program]'),inputs=[...box.querySelectorAll('input')],outputs=[...box.querySelectorAll('output')];assert(inputs.length>1);assert.equal(outputs.length,3);
  assert(outputs.every(o=>o.textContent===box.getAttribute('data-xs-program-empty')));
  for(const [values,expected] of vectors){for(let i=0;i<values.length;i++){inputs[i].value=String(values[i]);inputs[i].dispatchEvent(new d.window.Event('input',{bubbles:true}))}assert.deepEqual(outputs.map(o=>o.textContent),expected.map(x=>x??box.getAttribute('data-xs-program-bad')))}
  inputs[0].value='';inputs[0].dispatchEvent(new d.window.Event('input',{bubbles:true}));assert(outputs.every(o=>o.textContent===box.getAttribute('data-xs-program-empty')));assert.deepEqual(errors,[]);
 }
 const exported=files['index.html'].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+files['xs-program.js']+'</script>');prove(dom(exported));
 const report=await runtime.checkPublication('owner',id,opts);assert(report.ready,JSON.stringify(report));
 const pre=await runtime.previewPublication('owner',id,{...opts,path:'index.html'});prove(dom(pre.html));assert.equal(pre.submissionsEnabled,false);
 const batch=await runtime.previewPublication('owner',id,{...opts,paths:['index.html']}),qa=batch.pages[0];assert.equal(qa.behavior.programCases,8);
 async function measure(html){let resolve;const receipt=new Promise(r=>resolve=r);dom(html,w=>{w.postMessage=data=>{if(data?.type==='xsus-behavior-v1')resolve(data)}});let timer;try{return await Promise.race([receipt,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Missing program receipt')),3000)})])}finally{clearTimeout(timer)}}
 const good=await measure(qa.html);assert.equal(good.caseCount,8);assert.equal(good.passed,8,JSON.stringify(good));
 const broken=await measure(qa.html.replace("value=evaluate(selected,values)","value=0").replace("):evaluate(selected,values)","):0"));assert(broken.failed>0,JSON.stringify(broken));
 assert.equal((await fetch(url)).status,404);
 await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 const res=await fetch(url);assert.equal(res.status,200);assert.match(res.headers.get('content-security-policy'),/sandbox allow-forms allow-scripts/);prove(dom(await res.text()));
 assert.equal((await runtime.getOperations('owner',id)).contacts.length,0);
});
