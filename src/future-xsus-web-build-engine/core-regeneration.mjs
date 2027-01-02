import {prepareProfessionalMenuEdit} from './professional-menu-edit.mjs';
import {prepareSmartButtonEdit} from './smart-button-edit.mjs';
import {prepareBookingActivation} from './booking-activation.mjs';
import {prepareApplicationEdit} from './application-edit.mjs';
import {prepareProgramEdit} from './program-edits.mjs';
import {prepareVisualRepair} from './visual-repair.mjs';
import {prepareCreativeRedesign} from './creative-redesign.mjs';
import {prepareCoordinatedEdit} from './coordinated-edit.mjs';
import {prepareCalculatorAddition} from './calculation-creation.mjs';
import {prepareComponentEdit} from './combined-component-edits.mjs';
import {assertComponentsPreserved,isRichComponentBlockRequest,prepareComponentAddition} from './component-synthesis.mjs';
import {parseFilterLists,synthesizeFilterSource,assertFiltersPreserved} from './filter-synthesis.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {isRepairRequest,prepareRepairProposal,assertRepairCalculationsPreserved,assertRepairComponentsPreserved} from './automatic-repair.mjs';
import {clarificationError,clarificationQuestions} from './requirements-intent.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {generateFromPrompt} from './intelligence.mjs';
import {editWebsiteContextually,isExplicitReplacement} from './contextual-edit.mjs';
export function createCoreRegeneration({transport,name,language='en'}={}){
 if(!transport||typeof transport.interpret!=='function'||typeof transport.plan!=='function'||typeof name!=='string'||!name.trim()||name.length>120||!['en','sq','fr'].includes(language))throw TypeError('Invalid regeneration configuration');
 return async function propose(input){
 if(!input||input.executionAllowed!==false||!Number.isSafeInteger(input.revision)||input.revision<0||typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>12000)throw TypeError('Invalid regeneration request');
 const original=createSourceEditor(input.files).snapshot().files;
 const menu=prepareProfessionalMenuEdit(original,input.prompt,language);
 if(menu)return {...menu,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 const smartButton=prepareSmartButtonEdit(original,input.prompt,language);
 if(smartButton)return {...smartButton,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 const booking=prepareBookingActivation(original,input.prompt,language);
 if(booking)return {...booking,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 // The explicit rich-data block is an addition; literal cell and FAQ copy
 // must not be interpreted by unrelated conversational edit/repair engines.
 if(isRichComponentBlockRequest(input.prompt)){
  const component=prepareComponentAddition(original,input.prompt,language);
  if(!component)throw TypeError('Invalid rich component addition');
  assertCalculatorsPreserved(original,component.files,language);assertFiltersPreserved(original,component.files,language);
  return {...component,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 }
 if(!isExplicitReplacement(input.prompt)){
  const application=prepareApplicationEdit(original,input.prompt,language,{projectId:input.projectId,revision:input.revision});
  if(application)return {...application,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
  const program=prepareProgramEdit(original,input.prompt,language,{focus:input.focus,projectId:input.projectId,revision:input.revision});
  if(program)return {...program,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
  const visual=prepareVisualRepair(original,input.prompt,language);
  if(visual)return {...visual,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
  const redesign=prepareCreativeRedesign(original,input.prompt,language,{focus:input.focus});
  if(redesign)return {...redesign,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
  const coordinated=prepareCoordinatedEdit(original,input.prompt,language);
  if(coordinated)return {...coordinated,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
  const calculator=prepareCalculatorAddition(original,input.prompt,language);
  if(calculator)return {...calculator,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
  const component=prepareComponentEdit(original,input.prompt,language,{focus:input.focus});
  if(component){if(!component.operations.some(o=>o.kind.startsWith('calculation-')))assertCalculatorsPreserved(original,component.files,language);if(!component.operations.some(o=>o.kind.startsWith('filter-')))assertFiltersPreserved(original,component.files,language);return {...component,baseRevision:input.revision,removedPaths:Object.keys(original).filter(p=>!Object.hasOwn(component.files,p)),mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false}}
 }
 const filterRequest=parseFilterLists(input.prompt,language);
 if(filterRequest.status==='clarification_required')throw clarificationError(filterRequest.questions);
 if(filterRequest.plans.length&&!isExplicitReplacement(input.prompt)){
  if(filterRequest.basePrompt&&!/^(?:add (?:a )?filter list|shto list[eë]n me filtra|ajoutez une liste filtrable)[.!]?$/iu.test(filterRequest.basePrompt))throw clarificationError([{en:'Add the filter list separately from other edits.',sq:'Shto listën me filtra veçmas nga ndryshimet e tjera.',fr:'Ajoutez la liste filtrable séparément des autres modifications.'}[language]]);
  const generated=synthesizeFilterSource({status:'draft',files:original},filterRequest.plans,language);
  if(generated.status==='clarification_required')throw clarificationError(generated.questions);
  if(generated.status!=='draft')throw Error('Draft unavailable');
  assertCalculatorsPreserved(original,generated.files,language);
  assertFiltersPreserved(original,generated.files,language,{allowAdd:true});assertComponentsPreserved(original,generated.files,language);
  return {files:generated.files,operations:generated.filterOperations,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 }

 if(isRepairRequest(input.prompt)){
 const history=input.repairHistory?.revision===input.revision-1?input.repairHistory:undefined;
 const result=prepareRepairProposal(original,language,input.focus,history);
 assertRepairCalculationsPreserved(original,result.files,language,history,result.repairReport);
 assertFiltersPreserved(original,result.files,language,{repairRuntime:result.operations.some(o=>o.kind==='repair-filter-runtime')});assertRepairComponentsPreserved(original,result.files,language,result.repairReport,result.operations);
 return {...result,baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 }
 if(!isExplicitReplacement(input.prompt)){
 const {files,operations,focus}=editWebsiteContextually(input.prompt.trim(),original,language,{focus:input.focus});
 assertComponentsPreserved(original,files,language);
 return {files,operations,...(focus?{focus}:{}),baseRevision:input.revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 }
 const result=await generateFromPrompt({prompt:input.prompt,name,language},transport);
 const questions=clarificationQuestions(result);if(questions)throw clarificationError(questions);
 if(result.status!=='draft'||result.reviewRequired!==true||result.executable!==false||result.publicationAuthorized!==false)throw Error('Draft unavailable');
 const files=createSourceEditor(result.result.project.files).snapshot().files;
 const changes=Object.keys(original).filter(path=>!Object.hasOwn(files,path));
 return {files,baseRevision:input.revision,removedPaths:changes,mode:'replacement-draft',contextualEditing:false,reviewRequired:true,executable:false,publicationAuthorized:false};
 };
}
