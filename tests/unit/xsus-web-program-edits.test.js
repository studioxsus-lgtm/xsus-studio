import {it,expect} from 'vitest';
import {typedProgramCss} from '../../assets/js/xsus-web/workspace/program-input-domain.mjs';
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
it('V13.6 shows exact before/after tier changes and refuses unrelated fields or unreported rates',async()=>{
 const g={title:'Workshop estimate',inputs:[{key:'hours',label:'Hours',domain:{kind:'integer',min:0,max:100}}],outputs:[{key:'band1',label:'Tier 1 · up to 10 · 3 EUR/unit (all units)',program:{version:1,field:'hours',compare:'<=',threshold:10,yes:['$hours',3,'*'],no:[0]}},{key:'band2',label:'Tier 2 · above 10 · 1 EUR/unit (all units)',program:{version:1,field:'hours',compare:'>',threshold:10,yes:['$hours',1,'*'],no:[0]}},{key:'total',label:'Estimated total (EUR)',program:['$band1','$band2','+']}]};
 // A source-derived display contract with the same typed CSS/JS as the engine.
 const css=typedProgramCss,make=g=>({...before,'index.html':page(id,g),'design.css':before['design.css']+css,'xs-program.js':compileProgramArtifact([{id,graph:g},{id:otherId,graph:other}])});
 const next=structuredClone(g);next.outputs[0].label='Tier 1 · up to 12 · 3 EUR/unit (all units)';next.outputs[0].program.threshold=12;next.outputs[1].label='Tier 2 · above 12 · 4 EUR/unit (all units)';next.outputs[1].program.threshold=12;next.outputs[1].program.yes[1]=4;
 const ops=[{kind:'program-tier-rate',path:'index.html'},{kind:'program-tier-threshold',path:'index.html'}],meta={version:1,targets:[{path:'index.html',id,title:g.title,operations:2}]},f={kind:'section',path:'index.html',name:g.title};
 const result={reviewRequired:true,executable:false,contextualEditing:true,files:make(next),operations:ops,focus:f,programEdit:meta,proposalId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',baseRevision:5,restoredFrom:1,qualityVerification:{...qualityVerification,sourceRevision:5}};
 const prepare=r=>createRegeneration({editor:createSourceEditor(make(g)),propose:async()=>r}).prepare('Restore saved tier schedule');
 expect((await prepare(result)).tierRecallRevision).toBe(1);
 await expect(prepare({...result,restoredFrom:5})).rejects.toThrow('Invalid tier memory proposal');
 await expect(prepare({...result,baseRevision:4})).rejects.toThrow('Invalid tier memory proposal');
 const checked=checkedProgramEdit(meta,make(g),make(next),ops,f);expect(checked.tierChanges.map(c=>[c.before,c.after])).toEqual(g.outputs.slice(0,2).map((o,i)=>[o.label,next.outputs[i].label]));
 for(const mutate of [x=>x.inputs[0].domain.max=110,x=>x.outputs[0].label=x.outputs[0].label.replace('3 EUR','5 EUR'),x=>x.outputs[2].program.push(1,'+'),x=>x.outputs[1].label=x.outputs[1].label.replace('EUR','USD')]){const bad=structuredClone(next);mutate(bad);expect(()=>checkedProgramEdit(meta,make(g),make(bad),ops,f)).toThrow('Invalid program edit proposal')}
});
it('V14.7 authorizes only existing formula/decision changes and derives before/after rules',async()=>{
 const initial={title:'Bounded quote',inputs:[{key:'hours',label:'Hours',domain:{kind:'integer',min:0,max:100}},{key:'rate',label:'Rate',domain:{kind:'decimal',min:1,max:50}}],outputs:[{key:'base',label:'Base',program:['$hours','$rate','*']},{key:'total',label:'Total',program:{version:1,field:'hours',compare:'>=',threshold:10,yes:['$base',0.8,'*'],no:['$base']}}]};
 const make=g=>({...before,'index.html':page(id,g),'design.css':before['design.css']+typedProgramCss,'xs-program.js':compileProgramArtifact([{id,graph:g},{id:otherId,graph:other}])});
 const next=structuredClone(initial);next.outputs[1].program.threshold=15;
 const meta={version:1,targets:[{path:'index.html',id,title:initial.title,operations:1}]},focus={kind:'section',path:'index.html',name:initial.title},ops=[{kind:'program-natural-threshold',path:'index.html'}];
 const checked=checkedProgramEdit(meta,make(initial),make(next),ops,focus);expect(checked.businessRuleChanges[0]).toMatchObject({field:'Total',before:'If Hours >= 10, then (Base × 0.8), otherwise Base',after:'If Hours >= 15, then (Base × 0.8), otherwise Base'});
 const result={reviewRequired:true,executable:false,contextualEditing:true,files:make(next),operations:ops,focus,programEdit:meta,proposalId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',qualityVerification};
 expect((await createRegeneration({editor:createSourceEditor(make(initial)),propose:async()=>result}).prepare('Change threshold')).programEdit.businessRuleChanges).toEqual(checked.businessRuleChanges);
 for(const mutate of [x=>x.inputs[0].domain.max=110,x=>x.outputs[1].program.yes[1]=0.7,x=>x.outputs[0].program.push(2,'+'),x=>x.outputs[1].label='Different',x=>x.outputs[1].program.compare='>']){
  const bad=structuredClone(next);mutate(bad);expect(()=>checkedProgramEdit(meta,make(initial),make(bad),ops,focus)).toThrow('Invalid program edit proposal');
 }
 const revised=structuredClone(initial);revised.outputs[0].program=['$hours','$rate','*',2,'+'];revised.outputs[1].program={...revised.outputs[1].program,threshold:15,yes:['$base',0.7,'*']};
 const both=[{kind:'program-natural-formula',path:'index.html'},{kind:'program-natural-decision',path:'index.html'}],meta2={...meta,targets:[{...meta.targets[0],operations:2}]};
 expect(checkedProgramEdit(meta2,make(initial),make(revised),both,focus).businessRuleChanges).toHaveLength(2);
 expect(()=>checkedProgramEdit(meta2,make(initial),make(revised),[{...both[0],kind:'program-natural-threshold'},both[1]],focus)).toThrow('Invalid program edit proposal');
});
