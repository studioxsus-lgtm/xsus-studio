// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {checkedSourceIntelligence,buildErrorIntelligence,renderErrorIntelligence} from '../../assets/js/xsus-web/workspace/error-intelligence-view.mjs';
import {checkedBehaviorMeasurement} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
const search={attempted:10,undefinedValues:0,receiverRejected:10,example:{field:'vlera',value:1010,domain:{kind:'decimal',min:0,max:1000}}};
const raw={version:1,sourceRevision:7,method:'saved-source-and-finite-transfer-search',complete:true,findingCount:2,truncated:false,findings:[{stage:'source',path:'xs-program.js',code:'invalid_script_syntax',line:2},{stage:'planning',path:'index.html',code:'transfer_no_valid_witness',component:'xs-program-1',target:'oferta.html',peer:'xs-program-2',search}]};
it('validates exact revision, bounded source location and numeric search evidence',()=>{
 expect(checkedSourceIntelligence(raw,7)).toEqual({version:1,sourceRevision:7,complete:true,findingCount:2,truncated:false,findings:raw.findings});
 expect(()=>checkedSourceIntelligence(raw,8)).toThrow();
 for(const x of [{...search,receiverRejected:9},{...search,example:{...search.example,value:5}},{...search,example:{...search.example,domain:{kind:'decimal',min:100,max:0}}}])expect(()=>checkedSourceIntelligence({...raw,findings:[raw.findings[0],{...raw.findings[1],search:x}]},7)).toThrow();
 expect(()=>checkedSourceIntelligence({...raw,findings:[{...raw.findings[0],line:0},raw.findings[1]]},7)).toThrow();
});
it('groups identical evidence by device and preserves exact failed component and unavailable cases',()=>{
 const source=checkedSourceIntelligence(raw,7),details=[{code:'source-click-or-fragment',reason:'link-missing',component:'xs-program-1',scenario:0},{code:'duplicate-fragment',reason:'prerequisite-missing',component:'xs-program-2',scenario:3}],rows=['mobile','desktop'].map(device=>({device,path:'index.html',status:'failed',issues:['cross_page_transfer_failed'],transferChecks:[{path:'oferta.html',failed:2,details,failures:details.map(d=>d.code)}]}));
 const report=buildErrorIntelligence({source,browser:{status:'complete',rows}});
 expect(report.findings.length).toBe(4);expect(report.findings.find(f=>f.reason==='link-missing').devices).toEqual(['mobile','desktop']);expect(report.findings.find(f=>f.reason==='prerequisite-missing').component).toBe('xs-program-2');
 const el=document.createElement('section');document.documentElement.lang='sq';renderErrorIntelligence(document,el,{source,browser:{status:'complete',rows}});
 expect(el.textContent).toContain('Inteligjenca e gabimeve');expect(el.textContent).toContain('vlera = 1010');expect(el.textContent).toContain('0 … 1000');expect(el.textContent).toContain('nuk u ekzekutua');
 document.documentElement.lang='fr';renderErrorIntelligence(document,el,{source,browser:{status:'complete',rows}});expect(el.textContent).toContain('Aucun transfert valide observé');
 const interruption=buildErrorIntelligence({browser:{status:'failed',rows:[],interruption:{path:'index.html',stage:'preview-contract'}}});expect(interruption.findings[0].stage).toBe('transport');
});
it('requires structured failed arithmetic-case evidence to refer to measured known components only',()=>{
 const expected={version:1,calculators:1,caseCount:4,sourceProblems:0,inconclusive:0},data={type:'xsus-behavior-v1',behaviorVersion:1,ready:true,caseCount:4,passed:3,failed:1,diagnosticCases:[{kind:'calculator',id:'xs-calculation-1',caseIndex:1,code:'calculator_output_mismatch'}]};
 expect(checkedBehaviorMeasurement(data,expected,new Set(['xs-calculation-1']))?.diagnosticCases).toEqual(data.diagnosticCases);
 expect(checkedBehaviorMeasurement(data,expected,new Set(['xs-calculation-2']))).toBeNull();expect(checkedBehaviorMeasurement({...data,diagnosticCases:[{...data.diagnosticCases[0],code:'<script>'}]},expected)).toBeNull();
 const r=buildErrorIntelligence({browser:{status:'complete',rows:[{path:'index.html',device:'mobile',issues:['calculator_behavior_failed'],behavior:{diagnosticCases:data.diagnosticCases}}]}});expect(r.findings.length).toBe(1);expect(r.findings[0].component).toBe('xs-calculation-1');
});
