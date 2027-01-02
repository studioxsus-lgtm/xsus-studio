// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {isBusinessCommand} from '../../assets/js/xsus-web/workspace/business-command-routing.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',pid='33333333-3333-4333-8333-333333333333',sku='44444444-4444-4444-8444-444444444444';
const product={name:'Biçikletë urbane',description:'Biçikletë për përdorim në qytet',priceMinor:35000,currency:'EUR',stock:8,category:'Biçikleta'};
const command='Shto produktin "Biçikletë urbane", përshkrim "Biçikletë për përdorim në qytet", çmim 350 EUR, stok 8 copë, kategori "Biçikleta".';
const tick=()=>new Promise(r=>setTimeout(r,15));
function fixture({clarification=false,fail=false}={}){
 document.body.innerHTML='<section id="xsus-ai-workspace"></section>';document.documentElement.lang='sq';
 const container=document.querySelector('#xsus-ai-workspace'),files={'index.html':'<html><title>QA</title><body>QA</body></html>','katalogu.html':'<html><title>Katalogu</title><body>QA</body></html>'},listeners=new Set();
 let state={id:a,source:{files},revision:5,dirty:false,busy:false},saved={sourceRevision:5,revision:0,publicAccess:false,businessEditorVersion:1,features:{contact:false,booking:false,catalog:true},capacity:null,contacts:[],reservations:[],catalog:[],orders:[],inventory:{version:1,products:[],movements:[],omitted:0},automation:{version:1,rules:[],active:[],history:[],historyOmitted:0,backlog:0,lastEvaluatedAt:null}};
 const change=p=>{state={...state,...p};listeners.forEach(f=>f(state))};
 const prepare=vi.fn(async()=>{}),workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},prepare};
 const get=vi.fn(async()=>saved),mutate=vi.fn(async(id,i)=>{
  if(i.action==='business.propose')return {version:1,projectId:id,sourceRevision:state.revision,operationsRevision:saved.revision,publicAccess:false,...(clarification?{status:'clarification',reason:'unsupported_request'}:{status:'review',proposalId:pid,expiresAt:new Date(Date.now()+300000).toISOString(),change:{kind:'catalog-batch',targetId:null,targetLabel:null,before:null,after:[{id:null,before:null,after:product}],ruleEnabled:null}})};
  if(fail)throw Object.assign(Error('stale'),{status:409});
  saved={...saved,revision:1,catalog:[{...product,id:sku}],inventory:{...saved.inventory,products:[{id:sku,available:8,reserved:0,onHand:8,threshold:null,low:false}]}};
  return saved
 });
 const view=mountUnifiedView({document,container,app:{workspace,list:async()=>[],operations:{get,mutate},media:{get:async()=>({projectId:a,revision:0,items:[],publicAccess:false})}}});
 const field=container.querySelector('.studio-intelligence>textarea'),inline=container.querySelector('.studio-inline-business'),submit=container.querySelector('[data-copy="Propose changes"]'),fill=s=>{field.value=s;field.dispatchEvent(new Event('input',{bubbles:true}))},button=()=>[...inline.querySelectorAll('button')].find(x=>x.textContent==='Zbato ndryshimin e miratuar'),agree=()=>{const c=inline.querySelector('input[type=checkbox]');c.checked=true;c.dispatchEvent(new Event('change'))};
 return {view,container,change,prepare,get,mutate,field,inline,submit,fill,button,agree,workspace,saved:()=>saved};
}
it('recognizes explicit supported commands SQ EN FR and leaves normal page/calculator edits alone',()=>{
 for(const s of [command,'Set price of "City bicycle" to 320 EUR and stock to 6 units.','Modifie le prix de "Vélo urbain" à 320 EUR et le stock à 6 unités.','Vendos kapacitetin e rezervimeve në 12 persona për orë.','Set low-stock threshold for "item" to 3 units.','Active l’automatisation pour stock faible.',command+'\nMake the website more elegant'])expect(isBusinessCommand(s)).toBe(true);
 for(const s of ['Make the website more elegant','Add a product section on page Home','Change the formula of calculator Estimate','Change the details of option "Plus" in package selector "Packages" to "40 EUR".','Change the heading on page Home to "Add product city bike"'])expect(isBusinessCommand(s)).toBe(false);
});
it('main Propozo ndryshime supports exact user command with private review and approved save, no source modification',async()=>{
 const f=fixture();try{f.fill(command);f.submit.click();await tick();
 expect(f.prepare).not.toHaveBeenCalled();expect(f.get).toHaveBeenCalledWith(a);expect(f.mutate).toHaveBeenCalledWith(a,expect.objectContaining({action:'business.propose',payload:{prompt:command},expectedRevision:0,sourceRevision:5}));expect(f.inline.textContent).toContain('350.00 EUR');expect(f.inline.textContent).toContain('Stoku i disponueshëm: 8');expect(f.saved().catalog).toHaveLength(0);expect(f.button().disabled).toBe(true);
 f.agree();expect(f.button().disabled).toBe(false);f.button().click();await tick();expect(f.mutate).toHaveBeenLastCalledWith(a,expect.objectContaining({action:'business.apply',expectedRevision:0,sourceRevision:5,payload:{proposalId:pid,approved:true}}));expect(f.saved().catalog[0].stock).toBe(8);expect(f.field.value).toBe('');expect(f.inline.textContent).toContain('Të dhënat e biznesit u ruajtën në server');expect(f.workspace.snapshot().revision).toBe(5);expect(f.prepare).not.toHaveBeenCalled();
 }finally{f.view.dispose()}
});
it('editing the prompt, changing project or dirty source disables prior approval; ordinary page edits still use source route',async()=>{
 const f=fixture();try{f.fill(command);f.submit.click();await tick();f.agree();f.fill('Make the website more elegant');expect(f.button()).toBeUndefined();f.submit.click();await tick();expect(f.prepare).toHaveBeenCalledWith('Make the website more elegant');expect(f.mutate).toHaveBeenCalledTimes(1);
 f.fill(command);f.submit.click();await tick();f.agree();f.change({dirty:true});expect(f.button().disabled).toBe(true);f.change({id:b,dirty:false});expect(f.button()).toBeUndefined();expect(f.mutate).toHaveBeenCalledTimes(2)
 }finally{f.view.dispose()}
});
it('mixed unsupported request remains intact and shows clarification rather than silently editing source',async()=>{
 const f=fixture({clarification:true});try{const mixed=command+'\nMake the website more elegant';f.fill(mixed);f.submit.click();await tick();expect(f.mutate).toHaveBeenCalledWith(a,expect.objectContaining({action:'business.propose',payload:{prompt:mixed}}));expect(f.prepare).not.toHaveBeenCalled();expect(f.button()).toBeUndefined();expect(f.inline.textContent).toContain('Kjo kërkesë nuk mbështetet');expect(f.field.value).toBe(mixed);
 }finally{f.view.dispose()}
});
it('failed approval keeps the command and reports unconfirmed save',async()=>{
 const f=fixture({fail:true});try{f.fill(command);f.submit.click();await tick();f.agree();f.button().click();await tick();expect(f.field.value).toBe(command);expect(f.saved().catalog).toHaveLength(0);expect(f.inline.textContent).toContain('Ruajtja nuk u konfirmua');expect(f.button()).toBeUndefined()
 }finally{f.view.dispose()}
});
