import {it,expect} from 'vitest';
import {compileProgramArtifact} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
import {checkedProgramEdit,programLayoutCss} from '../../assets/js/xsus-web/workspace/program-edit-contract.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {checkedFunctionalImpact} from '../../assets/js/xsus-web/workspace/functional-impact.mjs';
const id='xs-program-1',otherId='xs-program-2',graph={title:'Quote',inputs:[{key:'hours',label:'Hours'},{key:'rate',label:'Rate'}],outputs:[{key:'total',label:'Total',program:['$base',10,'+']},{key:'base',label:'Base',program:['$hours','$rate','*']}]};
const changed={...graph,outputs:[{key:'total',label:'Total',program:['$base','$discount','-']},graph.outputs[1],{key:'discount',label:'Discount',program:['$base',0.1,'*']}],layout:'stack'},other={title:'Area',inputs:[{key:'length',label:'Length'},{key:'width',label:'Width'}],outputs:[{key:'area',label:'Area',program:['$length','$width','*']},{key:'border',label:'Border',program:['$length','$width','+']}]};
const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;'),block=(id,g)=>'<section data-xs-program="'+esc(JSON.stringify(g))+'" aria-labelledby="'+id+'"><h2 id="'+id+'">'+g.title+'</h2>'+g.outputs.map(o=>'<output data-xs-program-output="'+o.key+'"></output>').join('')+'</section>';
const page=(id,g)=>'<!doctype html><html lang="en"><head><title>QA</title></head><body><main><h1>QA</h1>'+block(id,g)+'<p>Unchanged content</p></main><script src="xs-program.js" defer></script></body></html>';
const before={'index.html':page(id,graph),'tools.html':page(otherId,other),'design.css':'body{color:black}','xs-program.js':compileProgramArtifact([{id,graph},{id:otherId,graph:other}])};
const after={...before,'index.html':page(id,changed),'design.css':before['design.css']+programLayoutCss,'xs-program.js':compileProgramArtifact([{id,graph:changed},{id:otherId,graph:other}])};
const operations=[{kind:'program-add-output',path:'index.html'},{kind:'program-formula',path:'index.html'},{kind:'program-layout',path:'index.html'}];
const metadata={version:1,targets:[{path:'index.html',id,title:'Quote',operations:3}]},focus={kind:'section',path:'index.html',name:'Quote'};
const qualityVerification={version:1,required:true,sourceRevision:0,pages:['index.html','tools.html'],staticPassed:true,issues:[],issueCount:0};
it('checks canonical generated JS, exact destination region and scoped CSS; rejects unrelated and injected code',()=>{
 expect(checkedProgramEdit(metadata,before,after,operations,focus)).toEqual(metadata);
 for(const bad of [
 {...after,'tools.html':after['tools.html'].replace('Unchanged content','Unexpected change')},
 {...after,'index.html':after['index.html'].replace('Unchanged content','Unexpected change')},
 {...after,'xs-program.js':after['xs-program.js']+'\nfetch("https://example.invalid")'},
 {...after,'design.css':after['design.css']+'\nbody{display:none}'},
 ])expect(()=>checkedProgramEdit(metadata,before,bad,operations,focus)).toThrow('Invalid program edit proposal');
 expect(()=>checkedProgramEdit({...metadata,targets:[{...metadata.targets[0],id:otherId}]},before,after,operations,focus)).toThrow('Invalid program edit proposal');
});
it('requires checked proposal and browser quality gate for a program edit',async()=>{
 const result={reviewRequired:true,executable:false,contextualEditing:true,files:after,operations,focus,programEdit:metadata,proposalId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',qualityVerification};
 const editor=createSourceEditor(before),regeneration=createRegeneration({editor,propose:async()=>result});
 const pending=await regeneration.prepare('Edit program "Quote": ...');expect(pending.programEdit).toEqual(metadata);expect(pending.qualityVerification.required).toBe(true);expect(editor.snapshot().files).toEqual(before);
 const denied=createRegeneration({editor,propose:async()=>({...result,qualityVerification:undefined})});await expect(denied.prepare('Edit program "Quote": ...')).rejects.toThrow('Program edit verification required');
});
it('validates actual program dependency impact and shared runtime path',()=>{
 const raw={version:1,method:'static-functional',complete:true,truncated:false,beforeCount:2,afterCount:2,unchangedDefinitionCount:1,changedCount:1,relationshipCount:0,runtimeEffectCount:2,capabilityChangeCount:0,reviewPageCount:2,beforeIssueCount:0,afterIssueCount:0,newIssueCount:0,changes:[{path:'index.html',kind:'program',id,title:'Quote',change:'updated',aspects:['program-results','formula','program-dependencies','program-layout']}],relationships:[],runtimeEffects:[{path:'index.html',kind:'program',id,title:'Quote',runtime:'xs-program.js'},{path:'tools.html',kind:'program',id:otherId,title:'Area',runtime:'xs-program.js'}],capabilityChanges:[],reviewPages:['index.html','tools.html']};
 expect(checkedFunctionalImpact(raw,before,after)).toEqual(raw);
 expect(()=>checkedFunctionalImpact({...raw,changes:[{...raw.changes[0],id:'xs-program-999'}]},before,after)).toThrow('Invalid functional impact report');
});
