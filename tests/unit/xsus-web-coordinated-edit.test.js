import {test,expect} from 'vitest';
import {checkedCoordinatedEdit,coordinatedEditLines} from '../../assets/js/xsus-web/workspace/coordinated-edit.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {calculationRuleScript,calculationMultiRuleScript} from '../../assets/js/xsus-web/workspace/calculation-preview-runtime.mjs';
const before={'index.html':'<html><title>Home</title><body>Home</body></html>','visits.html':'<html><title>Visits</title><body>Visits</body></html>','contact.html':'<html><title>Contact</title><body>Contact</body></html>','design.css':'body{}','xs-calculation.js':calculationRuleScript};
const after={...before,'index.html':before['index.html'].replace('<body>','<body class="xs-assistant-page-elegant">'),'visits.html':before['visits.html'].replace('<body>','<body class="xs-assistant-page-elegant">'),'design.css':before['design.css']+'body.xs-assistant-page-elegant{color:white}','xs-calculation.js':calculationMultiRuleScript};
const operations=[{kind:'page-style',path:'index.html'},{kind:'page-style',path:'visits.html'},{kind:'calculation-rule',path:'index.html'}];
const report={version:1,groups:[{step:1,operations:operations.slice(0,2)},{step:2,operations:operations.slice(2)}],changedPages:['index.html','visits.html'],preservedPages:['contact.html'],sharedPaths:['design.css','xs-calculation.js']};
test('validated group shows all actions, preserved source, and shared runtime before atomic approval',async()=>{
 const editor=createSourceEditor(before),reg=createRegeneration({editor,propose:async()=>({files:after,reviewRequired:true,executable:false,contextualEditing:true,operations,coordinatedEdit:report})});
 const candidate=await reg.prepare('Group style and rule');expect(candidate.coordinatedEdit).toEqual(report);
 const text=coordinatedEditLines(candidate.coordinatedEdit,x=>x,{'page-style':'Style page','calculation-rule':'Change rule'}).join('\n');
 expect(text).toContain('Step 1: Style page (index.html) · Style page (visits.html)');expect(text).toContain('Page source preserved: contact.html');
 expect(editor.snapshot().files).toEqual(before);expect(reg.accept(0).snapshot().files).toEqual(after);
});
test('rejects forged scope, hidden source changes, unexpected shared runtime, and duplicate/out-of-order groups',()=>{
 const mutations=[r=>r.groups[0].step=2,r=>r.groups[0].operations[0].path='contact.html',r=>r.groups[1].operations[0].kind='style',r=>r.preservedPages=[],r=>r.sharedPaths=['design.css'],r=>r.changedPages=['contact.html','index.html','visits.html']];
 for(const change of mutations){const r=structuredClone(report);change(r);expect(()=>checkedCoordinatedEdit(r,before,after,operations)).toThrow('Invalid coordinated edit proposal')}
 expect(()=>checkedCoordinatedEdit(report,before,{...after,'contact.html':'Modified'},operations)).toThrow('Invalid coordinated edit proposal');
 expect(()=>checkedCoordinatedEdit(report,before,{...after,'xs-calculation.js':'unsafe()'},operations)).toThrow('Invalid coordinated edit proposal');
 expect(()=>checkedCoordinatedEdit(report,before,{...after,'design.css':'unscoped replacement'},operations)).toThrow('Invalid coordinated edit proposal');
});
test('group plus content additions is reviewed together with function changes; old unsupported mixed payload stays blocked',async()=>{
 const ops=[{kind:'add-section',path:'index.html'},{kind:'add-section',path:'visits.html'},{kind:'calculation-rule',path:'index.html'}];
 const f={...after,'design.css':before['design.css']},r={...report,groups:[{step:1,operations:ops.slice(0,2)},{step:2,operations:ops.slice(2)}],sharedPaths:['xs-calculation.js']};
 const make=coordinatedEdit=>createRegeneration({editor:createSourceEditor(before),propose:async()=>({files:f,reviewRequired:true,executable:false,contextualEditing:true,operations:ops,...(coordinatedEdit?{coordinatedEdit}:{})})});
 expect((await make(r).prepare('group content and rule')).operations).toEqual(ops);
 await expect(make(null).prepare('no coordinated contract')).rejects.toThrow('Invalid calculation rule proposal');
});
test('wizard batch receipt accepts only the edited pages and byte-identical guide runtime',async()=>{
 const source={...before,'xs-wizard.js':'trusted existing runtime'};
 const candidate={...source,'index.html':source['index.html'].replace('Home</body>','Updated home</body>'),'visits.html':source['visits.html'].replace('Visits</body>','Updated visits</body>')};
 const ops=[{kind:'component-wizard-option-add',path:'index.html'},{kind:'component-wizard-option-add',path:'visits.html'}],group={version:1,groups:[{step:1,operations:ops}],changedPages:['index.html','visits.html'],preservedPages:['contact.html'],sharedPaths:[]};
 const make=(files=candidate,coordinatedEdit=group)=>createRegeneration({editor:createSourceEditor(source),propose:async()=>({files,reviewRequired:true,executable:false,contextualEditing:true,operations:ops,coordinatedEdit})});
 expect((await make().prepare('Add a shared guide option')).coordinatedEdit).toEqual(group);
 await expect(make({...candidate,'xs-wizard.js':'tampered'}).prepare('Add a shared guide option')).rejects.toThrow('Invalid coordinated edit proposal');
 await expect(make({...candidate,'contact.html':'<html><title>Contact</title><body>Unrelated</body></html>'}).prepare('Add a shared guide option')).rejects.toThrow('Invalid coordinated edit proposal');
});
test('single wizard edit and server focus are accepted; unexpected shared scripts rejected',async()=>{
 const source={...before,'xs-wizard.js':'trusted existing runtime'},candidate={...source,'index.html':source['index.html'].replace('Home</body>','Updated home</body>')};
 const operations=[{kind:'component-wizard-step-move',path:'index.html'}],focus={kind:'wizard',path:'index.html',name:'Visit'};
 const make=files=>createRegeneration({editor:createSourceEditor(source),propose:async()=>({files,reviewRequired:true,executable:false,contextualEditing:true,operations,focus})});
 expect((await make(candidate).prepare('Move step')).focus).toEqual(focus);
 await expect(make({...candidate,'xs-wizard.js':'tampered'}).prepare('Move step')).rejects.toThrow('Invalid functional component proposal');
});
test('verifies a scoped paragraph addition without allowing unrelated source changes',async()=>{
 const candidate={...before,'visits.html':before['visits.html'].replace('</body>','<p>New paragraph.</p></body>')};
 const operations=[{kind:'add-paragraph',path:'visits.html'}],group={version:1,groups:[{step:1,operations}],changedPages:['visits.html'],preservedPages:['contact.html','index.html'],sharedPaths:[]};
 const editor=createSourceEditor(before),reg=createRegeneration({editor,propose:async()=>({files:candidate,reviewRequired:true,executable:false,contextualEditing:true,operations,coordinatedEdit:group})});
 expect((await reg.prepare('On page Visits add paragraph to section "Notice": "New paragraph."')).coordinatedEdit).toEqual(group);
 expect(editor.snapshot().files).toEqual(before);expect(reg.accept(0).snapshot().files).toEqual(candidate);
 expect(()=>checkedCoordinatedEdit(group,before,{...candidate,'contact.html':'Unrelated'},operations)).toThrow('Invalid coordinated edit proposal');
});
