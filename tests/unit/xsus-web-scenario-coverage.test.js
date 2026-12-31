// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {checkedScenarioCoverage,scenarioCoveragePanel} from '../../assets/js/xsus-web/workspace/scenario-coverage-view.mjs';
import {studioText} from '../../assets/js/xsus-web/workspace/studio-language.mjs';
const sources={'index.html':'<main>Home</main>','prices.html':'<main>Prices</main>'};
const scenarioStories=[{line:2,role:'visitor',kind:'capability',action:'quote',deny:false,rationale:'i can plan my budget'},{line:3,role:'visitor',kind:'component',title:'Quote',target:'Prices',component:'configurator'},{line:4,role:'visitor',kind:'capability',action:'order',deny:true}];
const origin={scenarioStories},analysis={features:{contact:true,booking:false,catalog:false},ordersAllowed:false,components:{components:[{path:'prices.html',kind:'configurator',title:'Quote'}]}};
const report={version:1,total:3,covered:3,complete:true,stories:scenarioStories.map((r,i)=>({...r,route:i===0?'index.html':i===1?'prices.html':null,covered:true})),configurationVerified:false,publicationAuthorized:false,paymentsEnabled:false};
describe('V16.1 saved scenario coverage',()=>{
 it('validates the exact role, artifact, count and original declaration',()=>{expect(checkedScenarioCoverage(report,origin,analysis,sources)).toEqual(report);expect(checkedScenarioCoverage(undefined,{},analysis,sources)).toBeNull()});
 for(const change of [r=>r.stories[0].role='owner',r=>r.stories[1].title='Other',r=>r.stories[1].route='unknown.html',r=>r.stories[2].covered=false,r=>r.covered=2,r=>r.publicationAuthorized=true,r=>r.configurationVerified=true,r=>r.paymentsEnabled=true]){
  it('rejects forged coverage',()=>{const r=structuredClone(report);change(r);expect(()=>checkedScenarioCoverage(r,origin,analysis,sources)).toThrow('Invalid scenario coverage')});
 }
 it('does not show an absent or differently named component as covered',()=>{expect(()=>checkedScenarioCoverage(report,origin,{...analysis,components:{components:[]}},sources)).toThrow();expect(()=>checkedScenarioCoverage(report,origin,{...analysis,features:{...analysis.features,contact:false}},sources)).toThrow()});
 for(const [language,label] of [['en','User story coverage'],['sq','Mbulimi i skenarëve të përdoruesve'],['fr','Couverture des scénarios utilisateurs']]){
  it('renders only text and explicit source scope '+language,()=>{document.documentElement.lang=language;const panel=scenarioCoveragePanel(document,report,key=>studioText(document,key));expect(panel.textContent).toContain(label+' · 3/3');expect(panel.textContent).toContain('Quote · Prices');expect(panel.querySelectorAll('li')).toHaveLength(3);expect(panel.querySelector('button')).toBeNull()});
 }
 it('shows missing coverage after a saved source change rather than calling it ready',()=>{const r=structuredClone(report);r.covered=2;r.complete=false;r.stories[1].covered=false;const checked=checkedScenarioCoverage(r,origin,{...analysis,components:{components:[]}},sources);document.documentElement.lang='en';expect(scenarioCoveragePanel(document,checked,k=>k).textContent).toContain('Some declared stories need review')});
});
it('verifies scoped placement instead of trusting a global capability flag',()=>{
 const declared={line:1,role:'visitor',kind:'capability',action:'quote',deny:false,target:'Estimates',expectedPath:'prices.html'};
 const o={scenarioStories:[declared]},a={features:{contact:true,booking:false,catalog:false},ordersAllowed:false};
 const result={version:1,total:1,covered:1,complete:true,configurationVerified:false,publicationAuthorized:false,paymentsEnabled:false,stories:[{...declared,route:'prices.html',covered:true}]};
 const valid={'index.html':'<body data-xs-flex><main>Home</main></body>','prices.html':'<body data-xs-flex><section data-xs-feature="contact">Estimate</section></body>'};
 expect(checkedScenarioCoverage(result,o,a,valid)).toEqual(result);
 const bad={'index.html':valid['prices.html'],'prices.html':valid['index.html']};
 expect(()=>checkedScenarioCoverage(result,o,a,bad)).toThrow();
 const failed={...result,covered:0,complete:false,stories:[{...declared,route:null,covered:false}]};
 expect(checkedScenarioCoverage(failed,o,a,bad)).toEqual(failed);
 expect(scenarioCoveragePanel(document,checkedScenarioCoverage(failed,o,a,bad),k=>k).textContent).toContain('Estimates');
});
