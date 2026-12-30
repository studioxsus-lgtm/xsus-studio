// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {checkedNamedArchitecture,namedArchitecturePanel,normalizeNamedArchitecture} from '../../assets/js/xsus-web/workspace/named-architecture-view.mjs';
import {checkedProjectMemory} from '../../assets/js/xsus-web/workspace/project-memory.mjs';
import {studioText} from '../../assets/js/xsus-web/workspace/studio-language.mjs';
const plan=normalizeNamedArchitecture({version:1,pages:[{path:'index.html',title:'Home'},{path:'prices.html',title:'Prices'},{path:'contact.html',title:'Contact'}],flows:[{title:'Quote',chains:[['index.html','prices.html','contact.html']]},{title:'Direct request',chains:[['index.html','contact.html']]}]});
const section=(id,title,href,label)=>'<section class="xs-journey xs-named-journey xs-named-journey-'+id+'"><h2>'+title+'</h2><ul><li><a class="xs-journey-link" href="'+href+'">'+label+'</a></li></ul></section>';
const files={'index.html':section(1,'Quote','prices.html','Prices')+section(2,'Direct request','contact.html','Contact'),'prices.html':section(1,'Quote','contact.html','Contact'),'contact.html':'<main>Contact</main>'};
const trusted={...plan,sourceMatches:true},origin={namedArchitecture:plan};
describe('V15.2 named architecture memory',()=>{
 it('checks original plan and the actual labelled source links',()=>{
  expect(checkedNamedArchitecture(trusted,origin,files)).toEqual(trusted);
  for(const bad of [{...files,'index.html':files['index.html'].replace('href="prices.html"','href="contact.html"')},{...files,'index.html':files['index.html'].replace('Quote','Wrong')},{...files,'index.html':files['index.html']+section(1,'Quote','prices.html','Prices')}])expect(()=>checkedNamedArchitecture(trusted,origin,bad)).toThrow('Invalid named architecture');
  expect(()=>checkedNamedArchitecture({...trusted,flows:trusted.flows.slice(0,1)},origin,files)).toThrow('Invalid named architecture');
  expect(()=>checkedNamedArchitecture(trusted,{},files)).toThrow('Invalid named architecture');
 });
 it('keeps an original changed architecture visible without claiming current success',()=>{
  const edited={...files,'prices.html':'<main>Removed</main>'};const result=checkedNamedArchitecture({...trusted,sourceMatches:false},origin,edited);expect(result.sourceMatches).toBe(false);
  expect(checkedNamedArchitecture(undefined,{},files)).toBeNull();
 });
 it('renders two independent journeys and localized status safely',()=>{
  for(const [lang,heading] of [['en','Named visitor journeys'],['sq','Rrugëtimet e emërtuara të vizitorëve'],['fr','Parcours nommés des visiteurs']]){
   document.documentElement.lang=lang;
   const panel=namedArchitecturePanel(document,trusted,k=>studioText(document,k));expect(panel.querySelector('summary').textContent).toContain(heading);expect(panel.querySelectorAll('h4')).toHaveLength(2);expect(panel.textContent).toContain('Home → Prices → Contact');
   const altered=namedArchitecturePanel(document,{...trusted,sourceMatches:false},k=>studioText(document,k));expect(altered.textContent).toContain(studioText(document,'Named journey source changed; review the original architecture.'));
  }
 });
 it('validates the optional contract in the main project-memory entry point',()=>{
  const id='11111111-1111-4111-8111-111111111111',raw={version:1,projectId:id,revision:1,publicAccess:false,focusManaged:false,focus:null,lastChange:null,origin:{language:'en',required:[],excluded:[],informationalOnly:[],conditions:[],declaredPages:plan.pages.map(p=>p.title),declaredCount:3,namedArchitecture:plan},analysis:{pageCount:3,sectionCount:3,cardCount:0,linkCount:3,issueCount:0,pages:plan.pages.map(p=>({...p,sectionCount:0,cardCount:0,linkCount:0,sections:[],cards:[],valid:true})),features:{contact:false,booking:false,catalog:false},community:{events:false,support:false},ordersAllowed:true,excluded:[],valid:true,truncated:false,namedArchitecture:trusted}};
  expect(checkedProjectMemory(raw,{id,revision:1,files}).analysis.namedArchitecture).toEqual(trusted);
  expect(()=>checkedProjectMemory({...raw,analysis:{...raw.analysis,namedArchitecture:{...trusted,flows:[]}}},{id,revision:1,files})).toThrow();
 });
});
