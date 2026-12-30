import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {programState,programOrder,programLayoutCss,compileProgramArtifact,recompileProgramSource} from '../program-source.mjs';
import {proveNaturalRanges} from '../natural-formula-intent.mjs';
import {cases,brief,transport} from './fixtures/v15-generative-code-fixtures.mjs';
const calc=(graph,input)=>{
 const values=Object.fromEntries(graph.inputs.map((f,i)=>[f.key,input[i]]));
 for(const n of programOrder(graph)){
  const stack=[];for(const t of n.program){if(typeof t==='number')stack.push(t);else if(t.startsWith('$'))stack.push(values[t.slice(1)]);else{const b=stack.pop(),a=stack.pop();stack.push(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b)}}
  values[n.key]=stack[0];
 }
 return graph.outputs.map(n=>Number(values[n.key].toPrecision(12)));
};
for(const [l,c] of Object.entries(cases)){
 test('V15.3 choice, grouped formula, generated layout and named architecture '+l,async()=>{
  const text=brief(l),outline=analyzeDeepPromptOutline(text,l);assert(!outline.questions,JSON.stringify(outline.questions));const {graph}=outline.logic.programs[0];
  assert.equal(graph.layout,c.layout);assert.equal(graph.inputs[1].domain.kind,'choice');assert.equal(graph.inputs[1].domain.options.length,3);assert.equal(graph.inputs[1].domain.options[1].value,c.vectors[0].input[1]);
  assert.deepEqual(graph.outputs.map(n=>n.key),c.outputs);assert.notEqual(programOrder(graph)[0].key,c.outputs[0]);proveNaturalRanges(graph);
  for(const v of c.vectors)assert.deepEqual(calc(graph,v.input),v.expected);
  const r=await generateFromPrompt({name:'QA V15.3',language:l,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
  const files=r.result.project.files;assert(verifyDeepPromptOutline(files,outline,l,'QA V15.3'));const state=programState(files,c.path);assert(state.ok);assert.deepEqual(state.records[0].graph,graph);
  assert.match(files[c.path],new RegExp('class="xs-program xs-program-'+c.layout+'"'));assert.match(files[c.path],/<select data-xs-program-input=/);assert(files['design.css'].includes(programLayoutCss));assert.equal(files['xs-program.js'],compileProgramArtifact(state.records));assert.equal(programState(files,'index.html').total,0);
  assert(!programState({...files,'design.css':files['design.css'].replace(programLayoutCss,'')},c.path).ok);
  assert(!programState({...files,'xs-program.js':files['xs-program.js']+'\n// untrusted edit'},c.path).ok);
  const changed=structuredClone(graph);changed.inputs[1].domain.options[1].value+=.25;const next=recompileProgramSource(files,[{id:state.records[0].id,graph:changed}]);assert.notEqual(next['xs-program.js'],files['xs-program.js']);assert(!verifyDeepPromptOutline(next,outline,l,'QA V15.3'));assert(programState(next,c.path).ok);assert.equal(programState(next,c.path).records[0].graph.layout,c.layout);
 });
}
const p=brief('en');
for(const [i,prompt] of [
 p.replace('Matte=2 | Gloss=3.5 | Fine art=5','Matte | Gloss=3.5'),
 p.replace('Gloss=3.5','Gloss=2'),p.replace('Gloss=3.5','Matte=3.5'),
 p.replace('Gloss=3.5','Gloss=unknown'),p.replace('Gloss=3.5','Gloss=99999999999'),
 p.replace('Fine art=5','Fine art=5 | A=6 | B=7 | C=8 | D=9'),
 p.replace('Gloss=3.5','<script>=3.5'),p.replace('Delivery) * 1.1','Delivery) * fetch()'),
 p.replace('Delivery) * 1.1','Delivery) * window.alert(1)'),
 p.replace('Delivery) * 1.1','Delivery) * Missing'),
 p.replace('Delivery) * 1.1','Delivery / (Delivery - 5))'),
 p.replace('Delivery) * 1.1','Delivery) * 1.1; alert(1)'),
 p.replace('Delivery) * 1.1','Delivery) ** 2'),
 p.replace('Quantity * (Finish + 2)','Quantity * (Finish + Total)'),
 p.replace('Quantity * (Finish + 2)','Quantity * 2'),
 p.replace('two-column layout','unknown layout'),
 p.replace('Use a two-column layout for the calculator.','Use a two-column layout for the calculator.\n- Use a compact layout for the calculator.'),
 p.replace('Show the calculator on the Prices page.','Show the calculator on the Missing page.'),
 p.replace('Quantity * (Finish + 2)','Quantity * (Finish + 1000000000000)'),
 p.replace('Matte=2 | Gloss=3.5 | Fine art=5','Matte=-1 | Gloss=0 | Fine art=5').replace('Quantity * (Finish + 2)','Quantity / Finish'),
 p.replace('Calculate Tax using the formula Total - Subtotal - Delivery.','If Finish is equal to four, set Tax to one, otherwise set it to zero.'),
 p.replace('Calculate Subtotal using the formula Quantity * (Finish + 2).','Calculate Subtotal using the formula 1 + 2.')
].entries())test('reject incomplete, unsafe or ambiguous code before upstream call '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',language:'en',prompt},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
test('new explicit formula accepts two inputs, preserves the existing minimum for old natural grammar',()=>{
 const p='Create a website for a studio.\nAdd a multi-variable calculator called Quote.\nVisitors enter Quantity as a whole number from one to ten.\nVisitors choose Finish from Standard=2 | Premium=4.\nCalculate Base using the formula Quantity * Finish.\nCalculate Total using the formula Base * 1.2.\nShow the calculator on the Home page.';
 const d=parseGenerationDeclarations(p,'en');assert(!d.questions);assert.deepEqual(calc(d.programs.plans[0].graph,[3,4]),[12,14.4]);
 assert(parseGenerationDeclarations(p.replace('Visitors choose Finish from Standard=2 | Premium=4.','Visitors enter Finish as a whole number from one to ten.').replace('Calculate Base using the formula Quantity * Finish.','Calculate Base by multiplying Quantity by Finish.').replace('Calculate Total using the formula Base * 1.2.','Calculate Total by multiplying Base by 1.2.'),'en').questions);
});
test('choice predicates use discrete values rather than accepting impossible matches',()=>{
 const d=analyzeDeepPromptOutline(p.replace('Calculate Tax using the formula Total - Subtotal - Delivery.','If Finish is equal to 3.5, set Tax to one, otherwise set it to zero.'),'en');
 assert(!d.questions,JSON.stringify(d.questions));
 // The explicit choice set does not include 4 even though it lies within the interval.
 assert(analyzeDeepPromptOutline(p.replace('Calculate Tax using the formula Total - Subtotal - Delivery.','If Finish is equal to four, set Tax to one, otherwise set it to zero.'),'en').questions);
});
test('literal content is not interpreted as custom code',()=>{
 const p='Create a website for a gallery.\nText: Visitors choose Finish from Matte=2 | Gloss=3.5.\nText: Calculate Total using the formula (Subtotal + Delivery) * 1.1.';
 const d=parseGenerationDeclarations(p,'en');assert(!d.questions);assert.equal(d.programs.plans.length,0);assert.equal(d.basePrompt,p);
});
for(const [l,c] of Object.entries(cases))test('explicit natural constants are compiled not evaluated as user code '+l,async()=>{
 const cfg={en:{prev:' * 1.1.',next:' * TaxFactor.',decl:'Use constant TaxFactor = 1.1.'},sq:{prev:' * 0,9.',next:' * Norma.',decl:'Përdor konstanten Norma = 0,9.'},fr:{prev:' * 1,05.',next:' * Coefficient.',decl:'Utilisez la constante Coefficient = 1,05.'}}[l];
 const text=brief(l).replace(cfg.prev,cfg.next).replace('## '+c.logic+'\n','## '+c.logic+'\n').replace('- '+c.clauses[1],'- '+cfg.decl+'\n- '+c.clauses[1]);
 const outline=analyzeDeepPromptOutline(text,l);assert(!outline.questions,JSON.stringify(outline.questions));
 const graph=outline.logic.programs[0].graph;assert.deepEqual(calc(graph,c.vectors[0].input),c.vectors[0].expected);assert(!JSON.stringify(graph).includes(cfg.next.split(' ')[2].slice(0,-1).toLowerCase()));
 const r=await generateFromPrompt({name:'QA V15.3 constants',language:l,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));
 assert.equal(programState(r.result.project.files,c.path).records[0].graph.outputs[0].program.at(-1),'*');
 assert(analyzeDeepPromptOutline(text.replace(cfg.next,cfg.prev),l).questions);
 assert(analyzeDeepPromptOutline(text.replace(cfg.decl,cfg.decl+'\n- '+cfg.decl),l).questions);
});
test('a compound choice-based output can transfer to proved numeric bounds but not a discrete receiver',()=>{
 const text='Create a website for a printing studio.\nAdd a multi-variable calculator called Quote.\nVisitors enter Quantity as a whole number from one to ten.\nVisitors choose Finish from Standard=2 | Premium=4.\nCalculate Base using the formula Quantity * Finish.\nCalculate Total using the formula Base + 2.\nShow the calculator on the Home page.\nAdd a multi-variable calculator called Summary.\nVisitors enter Amount as a decimal number from zero to fifty.\nVisitors enter Fee as a decimal number from zero to ten.\nCalculate Base using the formula Amount + Fee.\nCalculate Total using the formula Base * 1.1.\nShow the calculator on the Prices page.\nWhen visitors continue from Quote to Summary, carry Total into Amount.';
 const d=parseGenerationDeclarations(text,'en');assert(!d.questions,JSON.stringify(d.questions));assert.deepEqual(d.programs.plans[0].transfer,{target:'Summary',mapping:[{from:'Total',to:'Amount'}]});
 assert(parseGenerationDeclarations(text.replace('Visitors enter Amount as a decimal number from zero to fifty.','Visitors choose Amount from Low=4 | High=42.'),'en').questions);
 assert(parseGenerationDeclarations(text.replace('from zero to fifty','from zero to forty'),'en').questions);
});
