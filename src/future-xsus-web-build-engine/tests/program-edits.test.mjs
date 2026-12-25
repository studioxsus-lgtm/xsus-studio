import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {prepareProgramEdit} from '../program-edits.mjs';
import {programState,programLayoutCss} from '../program-source.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]},{path:'tools.html',title:'Tools',sections:[{kind:'hero',title:'Tools'}]}]}})};
const prompt='Create a professional repair website with 2 pages: Home, Tools. No online payments.\nInteractive tool: Quote\nFields: Hours; Rate; Materials\nResults: Total = Subtotal plus Tax; Subtotal = Hours times Rate plus Materials; Tax = Subtotal times 20%\nInteractive tool: Area\nFields: Length; Width\nResults: Area = Length times Width; Perimeter = (Length plus Width)*2\nTool page: tools.html\nData collection: Work requests\nFields: Name = text; Email = email\nAccess: private\nRules: unique Email; maximum 25';
const command='Edit program "Quote" on page "Home": Change formula of "Tax" to "Subtotal times 10%"; Add result "Discount" with formula "Subtotal times 5%"; Change formula of "Total" to "Subtotal plus Tax minus Discount"; Set layout to one column.';
async function generate(text=prompt,language='en'){const r=await generateFromPrompt({name:'QA Editor',prompt:text,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r}
test('coordinate graph outputs, scoped layout and original JS while preserving all unrelated definitions and data schema',async()=>{
 const files=(await generate()).result.project.files,result=prepareProgramEdit(files,command,'en'),after=result.files;
 assert.deepEqual(Object.keys(files).filter(p=>files[p]!==after[p]).sort(),['design.css','index.html','xs-program.js']);
 assert.equal(after['tools.html'],files['tools.html']);assert.deepEqual(collectionSourceState(after).records.map(({id,schema,block,path})=>({id,schema,block,path})),collectionSourceState(files).records.map(({id,schema,block,path})=>({id,schema,block,path})));
 const graph=programState(after,'index.html').records[0].graph;assert.equal(graph.layout,'stack');assert.deepEqual(graph.outputs.map(n=>n.key),['total','subtotal','tax','discount']);
 assert.match(after['xs-program.js'],/values.get\("discount"\)/);assert.equal(after['design.css'],files['design.css']+programLayoutCss);assert.equal(inspectPublicationSource(after,'index.html').ok,true);assert.equal(inspectPublicationSource(after,'tools.html').ok,true);
 const impact=compareFunctionalImpact(files,after);assert.equal(impact.newIssueCount,0);assert.equal(impact.changedCount,1);assert.equal(impact.unchangedDefinitionCount,2);assert.deepEqual(impact.changes[0].aspects,['program-results','formula','program-dependencies','program-layout']);
 assert.deepEqual(result.focus,{kind:'section',path:'index.html',name:'Quote'});
});
test('atomic edits across two program targets, add/reroute/remove/reorder/label plus saved follow-up',async()=>{
 const files=(await generate()).result.project.files;
 const both='Edit program "Quote" on page "Home": Add field "Delivery"; Change formula of "Subtotal" to "Hours times Rate plus Materials plus Delivery"; Rename field "Hours" to "Work hours";\nEdit program "Area" on page "Tools": Rename result "Perimeter" to "Border"; Move result "Border" before "Area"; Set layout to compact.';
 const result=prepareProgramEdit(files,both,'en');assert.equal(result.operations.length,6);assert.equal(result.programEdit.targets.length,2);
 const quote=programState(result.files,'index.html').records[0].graph,area=programState(result.files,'tools.html').records[0].graph;assert.equal(quote.inputs[0].key,'hours');assert.equal(quote.inputs[0].label,'Work hours');assert(quote.inputs.some(n=>n.key==='delivery'));assert.equal(area.outputs[0].label,'Border');assert.equal(area.layout,'compact');
 const follow=prepareProgramEdit(result.files,'Change formula of "Border" to "(Length plus Width)*3"','en',{focus:result.focus});assert.equal(follow.operations[0].path,'tools.html');assert.equal(follow.files['index.html'],result.files['index.html']);
 const removed=prepareProgramEdit(follow.files,'Edit program "Quote": Remove field "Delivery"; Change formula of "Subtotal" to "hours times Rate plus Materials"','en');assert(!programState(removed.files,'index.html').records[0].graph.inputs.some(n=>n.key==='delivery'));
});
test('reject dangling references, cycles, unknown paths, unsupported code, duplicate formulas or unused inputs atomically',async()=>{
 const files=(await generate()).result.project.files,original=structuredClone(files);
 for(const cmd of [
  'Edit program "Quote": Remove result "Subtotal"',
  'Edit program "Quote": Change formula of "Subtotal" to "Total plus Hours"',
  'Edit program "Quote": Change formula of "Tax" to "fetch(1)"',
  'Edit program "Quote" on page "Missing": Set layout to one column',
  'Edit program "Quote": Add field "Delivery"',
  'Edit program "Quote": Change formula of "Tax" to "Subtotal times 10%"; Change formula of "Tax" to "Subtotal times 5%"',
  'Edit program "Quote": Set layout to one column; Send data to server',
  'Edit program "Quote": Change percentage of "Subtotal" to 10%'
 ]){assert.throws(()=>prepareProgramEdit(files,cmd,'en'),/Clarification required/,cmd);assert.deepEqual(files,original)}
});
test('SQ and FR natural scoped edits compile correctly',async()=>{
 const sq='Krijo website për servis. Pa pagesa online.\nMjet interaktiv: Oferta\nFushat: Orët; Tarifa\nRezultatet: Baza = Orët shumëzuar me Tarifa; Totali = Baza plus 10';
 const fr='Créez un site professionnel pour un atelier.\nOutil interactif: Devis\nChamps: Heures; Tarif\nRésultats: Base = Heures multiplié par Tarif; Total = Base plus 10';
 for(const [lang,p,c] of [
  ['sq',sq,'Ndrysho programin "Oferta":\nShto rezultatin "Zbritja" me formulën "Baza shumëzuar me 10%"; Ndrysho formulën e "Totali" në "Baza minus Zbritja"; Paraqitja me dy kolona.'],
  ['fr',fr,'Modifiez le programme « Devis »: Ajoutez un résultat « Remise » avec la formule « Base multiplié par 10% »; Modifiez la formule de « Total » en « Base moins Remise »; Disposition en deux colonnes.']
 ]){const files=(await generate(p,lang)).result.project.files,r=prepareProgramEdit(files,c,lang);assert.equal(programState(r.files,'index.html').records[0].graph.outputs.length,3);assert.equal(programState(r.files,'index.html').records[0].graph.layout,'columns');
  const follow=prepareProgramEdit(r.files,lang==='sq'?'Ndrysho përqindjen e "Zbritja" në pesëmbëdhjetë për qind':'Modifiez le pourcentage de "Remise" à quinze pour cent',lang,{focus:r.focus});
  assert.equal(follow.operations[0].kind,'program-percent');assert.equal(programState(follow.files,'index.html').records[0].graph.outputs.at(-1).program.at(-4),15)
 }
});
test('server independently replays exact program edit, mandates quality receipt and preserves private collection records on save',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-edit-')),regenerate=async input=>createCoreRegeneration({transport,name:'QA Editor',language:'en'})({...input,revision:input.expectedRevision});
 const rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate});
 t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const {job}=await rt.generate('owner',{name:'QA Editor',prompt,language:'en'}),id=job.id,files=importArchive((await rt.download('owner',id)).archive).files;
 await rt.saveVersion('owner',id,files,0);
 const collection=(await rt.getCollections('owner',id)).collections[0];await rt.mutateCollections('owner',id,{action:'create',collectionId:collection.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:{name:'QA person',email:'qa@example.invalid'}}});
 const req={prompt:command,language:'en',expectedRevision:1,files,executionAllowed:false};const p=await rt.proposeVersion('owner',id,req);
 assert(p.qualityVerification.required);assert(p.qualityVerification.staticPassed);assert.equal(p.functionalImpact.changedCount,1);
 await assert.rejects(rt.saveVersion('owner',id,p.files,1,p.proposalId),/Proposal verification required/);
 const forged=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const e=await regenerate(input);return {...e,files:{...e.files,'tools.html':e.files['tools.html'].replace('</main>','<p>forged</p></main>')}}}});
 await assert.rejects(forged.proposeVersion('owner',id,req),/Invalid program edit proposal/);
 const quality=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,paths:p.qualityVerification.pages,files:p.files});assert(quality.qualityReceipt);
 const saved=await rt.saveVersion('owner',id,p.files,1,p.proposalId,quality.qualityReceipt);assert.equal(saved.revision,2);assert.equal(saved.memory.focus.name,'Quote');assert.equal(saved.memory.analysis.programs.programs.find(r=>r.title==='Quote').layout,'stack');
 const records=await rt.getCollections('owner',id);assert.equal(records.collections[0].records[0].values.email,'qa@example.invalid');assert.equal(records.revision,1);assert.equal(records.sourceRevision,2);
 const follow=await rt.proposeVersion('owner',id,{prompt:'Change percentage of "Tax" to fifteen percent',language:'en',expectedRevision:2,files:p.files,executionAllowed:false});assert.equal(follow.operations[0].kind,'program-percent');assert.equal(follow.focus.name,'Quote');assert(follow.qualityVerification.staticPassed);assert.deepEqual(programState(follow.files,'index.html').records[0].graph.outputs.find(o=>o.key==='tax').program,['$subtotal',15,100,'/','*']);
 assert.equal((await rt.getPublication('owner',id)).published,false);
});

test('conditional percentage edits preserve the exact predicate and other branch; ambiguous rates remain blocked',async()=>{
 const base='Create a print shop website.\nInteractive tool: Print price\nFields: Copies; Rate\nResults: Base = Copies times Rate; Discount = ';
 const command='Edit program "Print price": Change percentage of "Discount" to twelve percent.';
 for(const [expr,side] of [['if(Copies >= 100, Base times 8%, Base times 0)','yes'],['if(Copies >= 100, Base times 0, Base times 8%)','no']]){
  const files=(await generate(base+expr)).result.project.files,result=prepareProgramEdit(files,command,'en');
  const before=programState(files,'index.html').records[0].graph.outputs[1].program,after=programState(result.files,'index.html').records[0].graph.outputs[1].program;
  assert.deepEqual(after,{...before,[side]:['$base',12,100,'/','*']});
 }
 for(const expr of ['if(Copies >= 100, Base times 8%, Base times 3%)','if(Copies >= 100, Base times 8% plus Base times 3%, Base times 0)','if(Copies >= 100, Base times 0, Base times 0)']){
  const files=(await generate(base+expr)).result.project.files,frozen=structuredClone(files);
  assert.throws(()=>prepareProgramEdit(files,command,'en'),/Clarification required/);assert.deepEqual(files,frozen);
 }
});
