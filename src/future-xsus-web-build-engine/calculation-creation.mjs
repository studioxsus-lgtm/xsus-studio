import {parseNaturalCreation,creationKind,naturalCreationQuestion} from './natural-creation.mjs';
import {extractPreservationRequest} from './natural-edit-request.mjs';
import {synthesizeCalculationSource} from './source-synthesis.mjs';
import {calculationImpactInventory} from './calculation-edits.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
import {assertFiltersPreserved} from './filter-synthesis.mjs';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {clarificationError} from './requirements-intent.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
export const isCalculatorCreationRequest=prompt=>creationKind(extractPreservationRequest(prompt).command)==='calculator';
export function prepareCalculatorAddition(files,prompt,language){
 if(!isCalculatorCreationRequest(prompt))return null;
 const parsed=parseNaturalCreation(extractPreservationRequest(prompt).command,language);
 const reject=()=>{throw clarificationError([naturalCreationQuestion[language]])};
 if(!parsed||parsed.invalid)reject();
 const plan=parsed.plan;let path;
 try{path=resolveAssistantPage(files,plan.path)}catch{reject()}
 const paths=Object.keys(files).filter(p=>p.endsWith('.html'));
 const previous=paths.map(p=>({path:p,...calculationImpactInventory(files,p)}));
 if(previous.some(p=>!p.complete||p.records.some(r=>!r.runtimeLinked))||previous.find(p=>p.path===path).records.some(r=>fold(r.title)===fold(plan.title)))reject();
 const next=synthesizeCalculationSource({status:'draft',files},[{...plan,path}],language);
 if(next.status!=='draft')reject();
 for(const old of previous){
  const current=calculationImpactInventory(next.files,old.path);
  if(!current.complete||current.records.length!==old.records.length+(old.path===path?1:0)||old.records.some(r=>!current.records.some(n=>JSON.stringify(n)===JSON.stringify(r))))reject();
 }
 if(Object.hasOwn(files,'xs-calculation.js')&&files['xs-calculation.js']!==next.files['xs-calculation.js'])reject();
 assertComponentsPreserved(files,next.files,language);assertFiltersPreserved(files,next.files,language);
 const focus={kind:'section',path,name:plan.title};try{validateAssistantFocus(next.files,focus)}catch{reject()}
 return {files:next.files,operations:[{kind:'add-calculator',path}],focus};
}
