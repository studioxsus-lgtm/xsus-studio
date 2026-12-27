import {describe,it,expect} from 'vitest';
import {JSDOM} from 'jsdom';
import {checkedEngineeringPlan,engineeringPlanPanel} from '../../assets/js/xsus-web/workspace/engineering-plan-view.mjs';
import {studioText} from '../../assets/js/xsus-web/workspace/studio-language.mjs';
const a='a'.repeat(24),b='b'.repeat(24);
const plan={version:1,stages:[{id:'site',count:2,dependsOn:[]},{id:'programs',count:2,dependsOn:['site']},{id:'collections',count:2,dependsOn:['programs']}],plannedPages:['index.html','quote.html'],collections:[{id:a,title:'Customers',target:'Home',dependsOn:[],path:'index.html'},{id:b,title:'Quotes',target:'Quote',dependsOn:[a],path:'quote.html'}],programs:[{id:'tool-1',title:'Calculate',target:'Home',dependsOn:[],outputOrder:['base','total'],path:'index.html'},{id:'tool-2',title:'Review',target:'Quote',dependsOn:['tool-1'],outputOrder:['net','final'],path:'quote.html'}],deferredResources:1,deferredCapabilities:1,actualPages:['index.html','quote.html']};
const files={'index.html':'<html/>','quote.html':'<html/>'};
describe('autonomous engineering plan',()=>{
 it('validates the original saved structure and shows only verified source plan claims',()=>{
  const checked=checkedEngineeringPlan({...plan,sourceMatches:true},{engineeringPlan:plan},files);
  const dom=new JSDOM('<html lang="en"><body></body></html>');const panel=engineeringPlanPanel(dom.window.document,checked,x=>x);
  expect(panel.textContent).toContain('Quotes (quote.html) ← Customers');expect(panel.textContent).toContain('Review (quote.html) ← Calculate');expect(panel.textContent).toContain('not verified integrations');expect(panel.textContent).toContain('Source plan only.');dom.window.close();
 });
 it('keeps old projects compatible and never treats a changed source as a new verified plan',()=>{
  expect(checkedEngineeringPlan(undefined,{},files)).toBeNull();
  const checked=checkedEngineeringPlan({...plan,sourceMatches:false},{engineeringPlan:plan},{'index.html':'<html/>'});const dom=new JSDOM();expect(engineeringPlanPanel(dom.window.document,checked,x=>x).textContent).toContain('Source changed since this original plan');dom.window.close();
  expect(()=>checkedEngineeringPlan({...plan,sourceMatches:true},{engineeringPlan:plan},{'index.html':'<html/>'})).toThrow('Invalid engineering plan');
 });
 it('rejects forged dependencies or mismatched origin',()=>{
  const forged=structuredClone(plan);forged.collections.reverse();expect(()=>checkedEngineeringPlan({...forged,sourceMatches:true},{engineeringPlan:forged},files)).toThrow();
  expect(()=>checkedEngineeringPlan({...plan,sourceMatches:true,deferredResources:0},{engineeringPlan:plan},files)).toThrow();
 });
 it('has real translated panel headings and no HTML interpolation',()=>{
  const dom=new JSDOM('<html lang="sq"><body></body></html>');const t=x=>studioText(dom.window.document,x);const checked=checkedEngineeringPlan({...plan,sourceMatches:true},{engineeringPlan:plan},files);
  expect(engineeringPlanPanel(dom.window.document,checked,t).textContent).toContain('Plani autonom i zhvillimit');dom.window.close();
 });
});
