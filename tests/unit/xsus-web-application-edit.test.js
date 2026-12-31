import {test,expect} from 'vitest';
import {compileProgramArtifact} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
import {typedProgramCss} from '../../assets/js/xsus-web/workspace/program-input-domain.mjs';
import {checkedApplicationEdit} from '../../assets/js/xsus-web/workspace/application-edit-contract.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
const id='xs-program-1',otherId='xs-program-2',graph={title:'Quote',inputs:[{key:'units',label:'Units',domain:{kind:'integer',min:1,max:100}},{key:'rate',label:'Rate',domain:{kind:'decimal',min:0,max:50}}],outputs:[{key:'base',label:'Base',program:['$units','$rate','*']},{key:'total',label:'Total',program:['$base',5,'+']}]};
const changed=structuredClone(graph);changed.inputs[0].domain.max=50;changed.outputs[1].program=['$base',12,'+'];
const other={...graph,title:'Other'};
const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;'),block=(id,g)=>'<section data-xs-program="'+esc(JSON.stringify(g))+'" aria-labelledby="'+id+'"><h2 id="'+id+'">'+g.title+'</h2>'+g.outputs.map(o=>'<output data-xs-program-output="'+o.key+'"></output>').join('')+'</section>';
const html=(id,g,copy='Unchanged content')=>'<!doctype html><html lang="en"><head><title>QA</title></head><body><main><h1>QA</h1>'+block(id,g)+'<p>'+copy+'</p></main><script src="xs-program.js" defer></script></body></html>';
const before={'index.html':html(id,graph),'prices.html':html(otherId,other),'requests.html':'<html><title>Private requests</title><body>Private records</body></html>','design.css':'body{color:black}'+typedProgramCss,'xs-program.js':compileProgramArtifact([{id,graph},{id:otherId,graph:other}])};
const after={...before,'index.html':html(id,changed),'prices.html':html(otherId,other,'Revised quote notice'),'xs-program.js':compileProgramArtifact([{id,graph:changed},{id:otherId,graph:other}])};
const operations=[{kind:'program-formula',path:'index.html'},{kind:'program-range',path:'index.html'},{kind:'section-text',path:'prices.html'}];
const metadata={version:1,programOperationCount:2,programEdit:{version:1,targets:[{path:'index.html',id,title:'Quote',operations:2}]},pageEdit:{version:1,groups:[{step:1,operations:operations.slice(2)}],changedPages:['prices.html'],preservedPages:['index.html','requests.html'],sharedPaths:[]},changedPages:['index.html','prices.html'],preservedPages:['requests.html'],sharedPaths:['xs-program.js']};
test('mixed application transaction retains exact program validation and gives truthful combined review',()=>{
 const r=checkedApplicationEdit(metadata,before,after,operations);
 expect(r.programEdit.domainChanges).toEqual([{path:'index.html',title:'Quote',field:'Units',before:'1 … 100',after:'1 … 50'}]);
 expect(r.coordinatedEdit.changedPages).toEqual(['index.html','prices.html']);
 expect(r.coordinatedEdit.preservedPages).toEqual(['requests.html']);
 expect(r.coordinatedEdit.groups.flatMap(x=>x.operations)).toEqual(operations);
});
test('mixed edit cannot bypass program validation, forge scope or change another program',()=>{
 const invalid=(meta=metadata,files=after,ops=operations)=>expect(()=>checkedApplicationEdit(meta,before,files,ops)).toThrow('Invalid application edit proposal');
 invalid({...metadata,programOperationCount:1});invalid({...metadata,sharedPaths:[]});invalid({...metadata,preservedPages:[]});invalid({...metadata,pageEdit:{...metadata.pageEdit,changedPages:['index.html','prices.html']}});
 invalid(metadata,{...after,'requests.html':'Tampered private page'});invalid(metadata,{...after,'xs-program.js':after['xs-program.js']+'\nfetch("https://example.invalid")'});
 const altered=structuredClone(other);altered.outputs[1].program=['$base',99,'+'];invalid(metadata,{...after,'prices.html':html(otherId,altered,'Revised quote notice'),'xs-program.js':compileProgramArtifact([{id,graph:changed},{id:otherId,graph:altered}])});
 invalid(metadata,after,[...operations.slice(0,2),{kind:'program-formula',path:'prices.html'}]);
});
test('client refuses mixed proposals missing quality plan or backend cycle before it offers approval',async()=>{
 const result={reviewRequired:true,executable:false,contextualEditing:true,files:after,operations,applicationEdit:metadata,proposalId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
 const prepare=r=>createRegeneration({editor:createSourceEditor(before),propose:async()=>r}).prepare('In tool Quote, make a revision; On page Prices, revise copy');
 await expect(prepare(result)).rejects.toThrow('Program edit verification required');
 await expect(prepare({...result,qualityVerification:{version:1,required:true,sourceRevision:0,pages:['index.html','prices.html','requests.html'],staticPassed:true,issues:[],issueCount:0}})).rejects.toThrow('Proposal verification unavailable');
 await expect(prepare({...result,focus:{kind:'section',path:'index.html',name:'Quote'}})).rejects.toThrow('Invalid application edit proposal');
});
test('same-page formula and copy changes can be isolated without weakening the program proof',()=>{
 const candidate={...after,'index.html':html(id,changed,'Revised quote notice'),'prices.html':before['prices.html']};
 const ops=[...operations.slice(0,2),{kind:'section-text',path:'index.html'}];
 const report={...metadata,pageEdit:{version:1,groups:[{step:1,operations:ops.slice(2)}],changedPages:['index.html'],preservedPages:['prices.html','requests.html'],sharedPaths:[]},changedPages:['index.html'],preservedPages:['prices.html','requests.html']};
 expect(checkedApplicationEdit(report,before,candidate,ops).coordinatedEdit.changedPages).toEqual(['index.html']);
});

test('V18.6 accepts typed component and directory edits in one program transaction only within verified paths',()=>{
 const newOps=[...operations.slice(0,2),...['component-table-cell','component-faq-answer','filter-reorder-entry','filter-edit-description','component-configurator-base'].map(kind=>({kind,path:'prices.html'}))];
 const report={...metadata,pageEdit:{...metadata.pageEdit,groups:newOps.slice(2).map((o,i)=>({step:i+1,operations:[o]}))}};
 expect(checkedApplicationEdit(report,before,after,newOps).coordinatedEdit.groups.flatMap(x=>x.operations)).toEqual(newOps);
 const bad=[...newOps.slice(0,-1),{kind:'add-table-component',path:'prices.html'}];
 expect(()=>checkedApplicationEdit({...report,pageEdit:{...report.pageEdit,groups:bad.slice(2).map((o,i)=>({step:i+1,operations:[o]}))}},before,after,bad)).toThrow('Invalid application edit proposal');
 expect(()=>checkedApplicationEdit(report,before,{...after,'requests.html':'Tampered private page'},newOps)).toThrow('Invalid application edit proposal');
 expect(()=>checkedApplicationEdit(report,before,{...after,'xs-filter.js':'fetch("/data")'},newOps)).toThrow('Invalid application edit proposal');
});
