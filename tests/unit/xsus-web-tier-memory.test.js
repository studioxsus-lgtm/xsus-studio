// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {checkedDecisionMemory,decisionMemoryPanel,tierMatchesSummary} from '../../assets/js/xsus-web/workspace/decision-memory-view.mjs';
const plan=(rate)=>({language:'sq',mode:'progressive',currency:'EUR',bands:[{threshold:10,rate:3},{threshold:30,rate},{threshold:null,rate:1}]});
const program=(rate,recall)=>({id:'xs-program-1',path:'pricing.html',title:'Oferta',inputs:[{key:'hours',label:'Orët',domain:{kind:'integer',min:0,max:100}}],tierSchedule:plan(rate),tierRecallable:recall});
const entry=(r,rate,recall)=>({revision:r,kind:'manual',operations:[],changedPaths:[],restoredFrom:null,sourceRetained:r===2,recallable:recall,programs:[program(rate,recall)]});
const memory=()=>({version:1,limit:100,oldestRevision:1,truncated:false,entries:[entry(1,2,true),entry(2,4,false)]});
it('renders retained price decisions and exact multilingual recall commands, without HTML or extra records',()=>{
 const raw=memory();raw.entries[0].programs[0].secret='private';
 const checked=checkedDecisionMemory(raw,2,new Set());
 expect(checked.entries[0].programs[0]).not.toHaveProperty('secret');
 for(const [language,label] of [['sq','Rikthe tarifimin me nivele të mjetit "Oferta" nga versioni 1'],['en','Restore tier schedule of tool "Oferta" from version 1'],['fr','Restaurez le barème de l’outil "Oferta" de la version 1']]){
  const panel=decisionMemoryPanel(document,checked,x=>x,{},language);expect(panel.textContent).toContain(label);expect(panel.textContent).toContain('2 EUR');expect(panel.textContent).toContain('4 EUR');expect(panel.textContent).not.toContain('private');
 }
});
it('rejects invalid rate, threshold, checkpoint scope, and forged recall lineage',()=>{
 for(const patch of [m=>m.entries[0].programs[0].tierSchedule.bands[0].rate=-1,m=>m.entries[0].programs[0].tierSchedule.bands[1].threshold=9,m=>m.entries[1].programs[0].title='Other tool',m=>m.entries[1].programs[0].tierRecallable=true]){
  const m=memory();patch(m);expect(()=>checkedDecisionMemory(m,2,new Set())).toThrow('Invalid project decision memory');
 }
});
it('binds current prices to exact generated result labels, not just a reported schedule',()=>{
 const report=plan(4),p={outputs:[{key:'band1',label:'Niveli 1 · deri në 10 · 3 EUR/njësi'},{key:'band2',label:'Niveli 2 · mbi 10 – deri në 30 · 4 EUR/njësi'},{key:'band3',label:'Niveli 3 · mbi 30 · 1 EUR/njësi'}]};
 expect(tierMatchesSummary(report,p)).toBe(true);expect(tierMatchesSummary(plan(2),p)).toBe(false);
});
