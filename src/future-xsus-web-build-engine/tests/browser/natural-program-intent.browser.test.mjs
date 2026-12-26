import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createCoreRegeneration} from '../../core-regeneration.mjs';
import {importArchive} from '../../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
import {examples as advanced} from '../fixtures/advanced-natural-program-fixtures.mjs';
const fixtures=[
 {language:'sq',prompt:'Krijo website për muze me 2 faqe: Kreu, Vizitat, ku vizitorët zgjedhin sa bileta duan. Çdo biletë kushton dymbëdhjetë euro. Shto pesë euro tarifë fikse. Jep 10% zbritje mbi nëntotalin për të paktën dhjetë bileta. Shfaq totalin. Vendose në faqen Vizitat. Pa pagesa online.',path:'vizitat.html',vectors:[[[9],['108','113','0','113']],[[10],['120','125','12','113']],[[15],['180','185','18','167']]],edit:'Ndrysho programin "Përllogaritja e çmimit": Ndrysho përqindjen e "Zbritja (EUR)" në pesëmbëdhjetë për qind.',after:[[10],['120','125','18','107']]},
 {language:'en',prompt:'Create a website for a cleaning company with 2 pages: Home, Estimate. I want a price calculator where customers enter the number of hours. The price per hour is 25 euros. Add 10 euros as a fixed fee. Offer 5% discount on the subtotal for at least 8 hours. Display the total price. Place it on page Estimate. No online payments.',path:'estimate.html',vectors:[[[7],['175','185','0','185']],[[8],['200','210','10','200']],[[12],['300','310','15','295']]]},
 {language:'fr',prompt:'Créez un site professionnel pour une agence avec 2 pages : Accueil, Devis. Les clients saisissent le nombre de jours. Chaque jour coûte vingt euros. Accordez une remise de 15% pour au moins sept jours. Affichez le total. Placez la sur la page Devis. Sans paiement en ligne.',path:'devis.html',vectors:[[[6],['120','0','120']],[[7],['140','21','119']],[[10],['200','30','170']]]},
 {language:'en',prompt:'Build a website for a courier. Visitors enter the number of kilometres. They also enter the unit price in euros. Add 10 euros as a fixed fee. Give 20% discount on the total for more than 50 kilometres. Show the total.',path:'index.html',vectors:[[[50,2],['100','110','0','110']],[[51,2],['102','112','22.4','89.6']],[[60,1.5],['90','100','20','80']]]}
];
for(const f of [...fixtures,...Object.entries(advanced).map(([language,f])=>({...f,language,advanced:true}))])test('natural prose runs in exported JS and private preview '+f.language+' '+f.path+(f.advanced?' advanced':''),async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v51-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA Natural',language:f.language})({...input,revision:input.expectedRevision})});
 const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,request={name:'QA Natural',language:f.language,prompt:f.prompt},post=(path,body,token='owner')=>fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const denied=await post('/projects',request,'not-owner');assert.equal(denied.status,401);await denied.text();
 const created=await post('/projects',request);assert.equal(created.status,201,await created.clone().text());const {job}=await created.json(),id=job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 const options={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 function prove(html,vectors=f.vectors){
  const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));const d=new JSDOM(html,{url:'https://example.invalid/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});t.after(()=>d.window.close());const box=d.window.document.querySelector('[data-xs-program]');assert(box);
  const fields=[...box.querySelectorAll('input[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];
  for(const [values,expected] of vectors){assert.equal(fields.length,values.length);values.forEach((v,i)=>{fields[i].value=String(v);fields[i].dispatchEvent(new d.window.Event('input',{bubbles:true}))});assert.deepEqual(outputs.map(x=>x.textContent),expected)}
  for(let i=0;i<fields.length;i++){
   const previous=fields[i].value;fields[i].value='-1';fields[i].dispatchEvent(new d.window.Event('input',{bubbles:true}));assert(outputs.every(x=>x.textContent===box.getAttribute('data-xs-program-bad')));
   fields[i].value=previous;fields[i].dispatchEvent(new d.window.Event('input',{bubbles:true}));
  }
  fields[0].value='';fields[0].dispatchEvent(new d.window.Event('input',{bubbles:true}));assert(outputs.every(x=>x.textContent===box.getAttribute('data-xs-program-empty')));assert.deepEqual(errors,[]);
 }
 const exported=files[f.path].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+files['xs-program.js']+'</script>');prove(exported);
 const preview=await runtime.previewPublication('owner',id,{...options,path:f.path});prove(preview.html);assert.equal(preview.submissionsEnabled,false);
 assert.equal((await runtime.checkPublication('owner',id,options)).ready,true);
 if(f.edit){
  const proposal=await runtime.proposeVersion('owner',id,{prompt:f.edit,language:f.language,expectedRevision:0,files,executionAllowed:false});
  assert(proposal.qualityVerification.required);assert(proposal.qualityVerification.staticPassed);assert.equal(proposal.files['index.html'],files['index.html']);
  const qa=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:0,paths:proposal.qualityVerification.pages,files:proposal.files});
  assert(qa.qualityReceipt);prove(qa.pages.find(p=>p.path===f.path).html,[f.after]);
  await runtime.saveVersion('owner',id,proposal.files,0,proposal.proposalId,qa.qualityReceipt);
  prove((await runtime.previewPublication('owner',id,{...options,sourceRevision:1,path:f.path})).html,[f.after]);
 }
 assert.equal((await runtime.getPublication('owner',id)).published,false);
});
