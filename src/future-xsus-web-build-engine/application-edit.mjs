// V17.8: one reviewed transaction across generated programs and page content.
// Each existing compiler retains its own authorization and source checks.
import {prepareProgramEdit,isProgramEditRequest} from './program-edits.mjs';
import {prepareCoordinatedEdit,isCoordinatedEditRequest} from './coordinated-edit.mjs';
import {functionalComponentKinds} from './functional-component-edits.mjs';
import {filterEditKinds} from './filter-edits.mjs';
import {splitEditInstructions} from './compound-edit-intent.mjs';
import {extractPreservationRequest} from './natural-edit-request.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {collectionSourceState} from './collection-source.mjs';
import {compareSourceDependencies} from './source-dependencies.mjs';
import {compareFunctionalImpact} from './functional-impact.mjs';
import {clarificationError} from './requirements-intent.mjs';
const help={
 en:'Combine an explicitly named interactive tool edit with an explicitly named page edit, for example: In tool "Estimate", change formula of "Total" to "Base + 10"; On page "Prices", add a section "Notice": "Updated estimate". No changes have been saved.',
 sq:'Bashko një ndryshim të mjetit interaktiv me emër dhe një ndryshim të faqes me emër, p.sh. Në mjetin "Oferta", ndrysho formulën e "Totali" në "Baza + 10"; Në faqen "Çmimet", shto seksionin "Njoftim": "Oferta e përditësuar". Nuk u ruajt asnjë ndryshim.',
 fr:'Combinez la modification d’un outil nommé et d’une page nommée, par exemple : Dans le programme "Estimation", modifiez la formule de "Total" en "Base + 10"; Sur la page "Tarifs", ajoutez une section "Avis": "Devis actualisé". Aucune modification enregistrée.'
};
const allowedPage=new Set([...functionalComponentKinds,...filterEditKinds,'page-style','add-section','section-text','section-layout','link-button','button-label','headline','text','title','legacy-title','card-text','card-style','section-style','card-title','component-configurator-base','component-configurator-price','component-configurator-add','component-configurator-remove','component-configurator-rename','component-configurator-limits']);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function parts(prompt,language){return splitEditInstructions(extractPreservationRequest(prompt).command,language).commands}
export function isApplicationEditRequest(prompt,language){
 if(typeof prompt!=='string')return false;
 try{const p=parts(prompt,language);return p.some(c=>isProgramEditRequest(c,language))&&p.some(c=>isCoordinatedEditRequest(c,language))}catch{return false}
}
export function prepareApplicationEdit(original,prompt,language,{projectId,revision}={}){
 if(!isApplicationEditRequest(prompt,language))return null;
 try{
  const program=[],page=[];let active=false;
  for(const command of parts(prompt,language)){
   if(isCoordinatedEditRequest(command,language)){page.push(command);active=false}
   else if(isProgramEditRequest(command,language)){program.push(command);active=true}
   else if(active)program.push(command);
   else throw Error('Unscoped change');
  }
  // Programs compile together so cross-page links and dependency graphs are
  // validated as a complete candidate. The original source is never mutated.
  const technical=prepareProgramEdit(original,program.join('; '),language,{projectId,revision});
  if(!technical?.programEdit||!technical.operations.length)throw Error('Missing program edit');
  const content=prepareCoordinatedEdit(technical.files,page.join('; '),language);
  if(!content?.coordinatedEdit||!content.operations.length||content.operations.some(o=>!allowedPage.has(o.kind)))throw Error('Unsupported page edit');
  const operations=[...technical.operations,...content.operations];
  if(operations.length>8)throw Error('Too many changes');
  const candidate=content.files;
  // The page stage must not modify any of the newly compiled programs or
  // shared functional collection contracts. The first stage protects all
  // other programs and components independently.
  assertCalculatorsPreserved(technical.files,candidate,language);
  const schema=files=>{const state=collectionSourceState(files);if(!state.ok)throw Error('Invalid collection source');return state.records.map(({id,schema,path,block})=>({id,schema,path,block}))};
  const pages=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  if(!same(schema(original),schema(candidate))||!same(pages(original),pages(candidate))||!same(Object.keys(original).sort(),Object.keys(candidate).sort()))throw Error('Unrelated source changed');
  const impact=compareSourceDependencies(original,candidate);
  if(!impact.scanComplete||impact.newIssueCount||compareFunctionalImpact(original,candidate).newIssueCount)throw Error('Invalid candidate');
  const changed=Object.keys(original).filter(p=>original[p]!==candidate[p]).sort(),changedPages=changed.filter(p=>p.endsWith('.html')),preservedPages=pages(original).filter(p=>!changedPages.includes(p)),sharedPaths=changed.filter(p=>!p.endsWith('.html'));
  if(!same([...new Set(operations.map(o=>o.path))].sort(),changedPages))throw Error('Unexpected changed page');
  return {files:candidate,operations,applicationEdit:{version:1,programEdit:technical.programEdit,programOperationCount:technical.operations.length,pageEdit:content.coordinatedEdit,changedPages,preservedPages,sharedPaths}};
 }catch(e){if(e?.message==='Clarification required'&&Array.isArray(e.questions))throw e;throw clarificationError([help[language]])}
}
