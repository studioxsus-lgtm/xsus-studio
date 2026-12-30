// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountCollections,checkedCollections,checkedAdmissionProposal,verifyAdmissionSaved} from '../../assets/js/xsus-web/workspace/collections-view.mjs';
const schema={version:1,title:'Requests',access:'private',fields:[{key:'code',label:'Code',type:'text',required:true},{key:'quantity',label:'Quantity',type:'integer',required:true,min:1,max:50}],unique:['code'],limit:20},id='0123456789abcdef01234567',project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',rowId='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',proposalId='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const row={id:rowId,values:{code:'old',quantity:7},origin:'owner',status:'approved',createdAt:'2026-12-25T18:00:00Z',updatedAt:'2026-12-25T18:00:00Z'};
const base={version:1,revision:1,sourceRevision:1,publicAccess:false,admissionRuleVersion:1,collections:[{id,schema,path:'index.html',active:true,records:[row]}]};
const proposal={version:1,revision:1,sourceRevision:1,publicAccess:false,admissionRuleVersion:1,collectionId:id,status:'review',proposalId,expiresAt:'2026-12-31T12:05:00Z',change:{field:'quantity',before:{min:1,max:50},after:{min:1,max:5},existing:1,outside:1}};
const saved={...structuredClone(base),revision:2,replayed:false};saved.collections[0].admissionRules=[{field:'quantity',min:1,max:5}];
const tick=()=>new Promise(r=>setTimeout(r,0));
it('validates exact rule scope, counts and preservation; rejects changed historical rows and forged policies',()=>{
 expect(checkedAdmissionProposal(proposal,base,base.collections[0],1)).toEqual(proposal);expect(verifyAdmissionSaved(base,checkedCollections(saved,1),proposal)).toEqual(saved);
 for(const alteration of [p=>p.collectionId='111111111111111111111111',p=>p.revision=2,p=>p.change.outside=0,p=>p.change.before.max=5,p=>p.change.after.max=51,p=>p.change.after.min=2,p=>p.change.field='code',p=>p.proposalId='bad']){const p=structuredClone(proposal);alteration(p);expect(()=>checkedAdmissionProposal(p,base,base.collections[0],1)).toThrow()}
 for(const alteration of [s=>s.collections[0].admissionRules[0].max=6,s=>s.collections[0].records[0].values.quantity=5,s=>s.collections[0].records[0].status='pending',s=>s.collections[0].schema.limit=21,s=>s.collections[0].admissionRules[0].field='code']){const n=structuredClone(saved);alteration(n);expect(()=>verifyAdmissionSaved(base,checkedCollections(n,1),proposal)).toThrow()}
});
it('shows only authenticated owner rule controls, previews exact change and applies after explicit approval',async()=>{
 document.body.replaceChildren();document.documentElement.lang='sq';const host=document.createElement('div');document.body.append(host);let data=structuredClone(base),s={id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}},listener;
 const mutate=vi.fn(async(_,i)=>{if(i.action==='rule.propose')return structuredClone(proposal);if(i.action==='rule.apply'){data=structuredClone(saved);return data}throw Error('wrong action')});
 const app={workspace:{snapshot:()=>s,subscribe:fn=>{listener=fn;return ()=>{}}},collections:{get:async()=>data,mutate}};
 const view=mountCollections({document,container:host,app});await tick();const input=host.querySelector('.studio-rule-editor textarea');input.value='Për regjistrat e rinj, kërko "Quantity" maksimumi pesë.';input.dispatchEvent(new Event('input',{bubbles:true}));
 const button=label=>[...host.querySelectorAll('button')].find(x=>x.textContent===label);
 button('Propozo rregullin e tabelës').click();await tick();expect(mutate).toHaveBeenCalledTimes(1);expect(mutate.mock.calls[0][1]).toMatchObject({action:'rule.propose',collectionId:id,sourceRevision:1,expectedRevision:1,payload:{prompt:input.value}});
 expect(host.textContent).toContain('Kufijtë aktualë: 1–50');expect(host.textContent).toContain('Kufijtë e rinj: 1–5');expect(host.textContent).toContain('Regjistra ekzistues jashtë kufijve të rinj (ruhen): 1');
 button('Mirato rregullin e tabelës').click();await tick();expect(mutate.mock.calls[1][1]).toMatchObject({action:'rule.apply',expectedRevision:1,payload:{proposalId,approved:true}});expect(host.textContent).toContain('Rregulli u ruajt në server');expect(host.textContent).toContain('Quantity: 7');expect(host.textContent).toContain('Quantity 1–5');
 s={...s,id:null,source:null};listener();expect(host.querySelector('.studio-rule-editor')).toBeNull();view.dispose();
});
it('does not expose rule proposals for public schemas or legacy engines',async()=>{
 for(const data of [{...base,collections:[{...base.collections[0],schema:{...schema,access:'requests'}}]},{...base,admissionRuleVersion:undefined}]){
  document.body.replaceChildren();const host=document.createElement('div');document.body.append(host);const view=mountCollections({document,container:host,app:{workspace:{snapshot:()=>({id:project,revision:1,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:async()=>data,mutate:vi.fn()}}});await tick();expect(host.querySelector('.studio-rule-editor')).toBeNull();view.dispose()
 }
});
const conditionalSchema={...schema,fields:[...schema.fields,{key:'method',label:'Method',type:'choice',required:true,options:['Delivery','Pickup']},{key:'address',label:'Address',type:'text',required:false}]};
const conditionalBase={...structuredClone(base),admissionConditionVersion:1};conditionalBase.collections[0].schema=conditionalSchema;conditionalBase.collections[0].records[0].values={code:'old',quantity:7,method:'Delivery',address:null};conditionalBase.collections[0].admissionRules=[{field:'quantity',min:1,max:10}];
const condition={mode:'when',trigger:{mode:'all',predicates:[{kind:'choice',field:'method',compare:'==',value:'Delivery'}]},require:{mode:'all',predicates:[{kind:'present',field:'address'}]}};
const conditionalProposal={...proposal,admissionConditionVersion:1,change:{kind:'condition',condition,existing:1,outside:1}};
const conditionalSaved={...structuredClone(conditionalBase),revision:2,replayed:false};conditionalSaved.collections[0].admissionConditions=[condition];
it('validates typed conditional proposal and independently checks historic violations and exact preservation',()=>{
 const b=conditionalBase;
 expect(checkedAdmissionProposal(conditionalProposal,b,b.collections[0],1)).toEqual(conditionalProposal);
 expect(verifyAdmissionSaved(b,checkedCollections(conditionalSaved,1),conditionalProposal)).toEqual(conditionalSaved);
 for(const edit of [p=>p.change.outside=0,p=>p.change.condition.trigger.predicates[0].value='unknown',p=>p.change.condition.require.predicates[0].field='code',p=>p.change.condition.require.predicates[0].script='bad',p=>delete p.admissionConditionVersion]){const p=structuredClone(conditionalProposal);edit(p);expect(()=>checkedAdmissionProposal(p,b,b.collections[0],1)).toThrow()}
 for(const edit of [s=>delete s.collections[0].admissionRules,s=>s.collections[0].records[0].values.address='changed',s=>s.collections[0].admissionConditions[0].trigger.predicates[0].value='Pickup',s=>s.collections[0].admissionConditions.push(s.collections[0].admissionConditions[0])]){const s=structuredClone(conditionalSaved);edit(s);expect(()=>verifyAdmissionSaved(b,checkedCollections(s,1),conditionalProposal)).toThrow()}
});
it('reviews typed condition before saving, localized and gated by engine capability',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';const host=document.createElement('div');document.body.append(host);
 let data=structuredClone(conditionalBase);const mutate=vi.fn(async(_,i)=>i.action==='rule.propose'?structuredClone(conditionalProposal):(data=structuredClone(conditionalSaved)));
 const view=mountCollections({document,container:host,app:{workspace:{snapshot:()=>({id:project,revision:1,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:async()=>data,mutate}}});await tick();
 const input=host.querySelector('.studio-rule-editor textarea');input.value='For new records, require Address is provided when Method equals "Delivery".';input.dispatchEvent(new Event('input',{bubbles:true}));
 const button=label=>[...host.querySelectorAll('button')].find(x=>x.textContent===label);
 button('Propose table rule').click();await tick();expect(mutate.mock.calls[0][1].payload).toEqual({prompt:input.value,policyVersion:2});
 expect(host.textContent).toContain('When Method == «Delivery», required: Address must be provided');expect(host.textContent).toContain('Existing records not satisfying the new condition (retained): 1');expect(mutate).toHaveBeenCalledTimes(1);
 button('Approve table rule').click();await tick();expect(host.textContent).toContain('Rule saved on server');expect(host.textContent).toContain('Quantity: 7');expect(host.textContent).toContain('Quantity 1–10');view.dispose()
});
