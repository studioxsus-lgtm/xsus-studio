import {isVisualBatchRequest,visualBatchScopes} from './visual-batch-request.mjs?v=171';
import {verifiedScopedIllustrationChange} from './scoped-illustration-contract.mjs?v=168';
import {checkedApplicationEdit} from './application-edit-contract.mjs?v=166';
import {configuratorScript} from './configurator-preview-runtime.mjs?v=152';
import {checkedDevelopmentCycle} from './development-cycle-view.mjs?v=161';
import {checkedRepairCycle} from './self-repair-cycle-view.mjs?v=142';
import {checkedCollectionRepairVerification} from './collection-repair-qa.mjs?v=161';
import {checkedGeneratedRepair,generatedRepairCodes} from './generated-repair-contract.mjs?v=167';
import {checkedProgramEdit,programEditKinds} from './program-edit-contract.mjs?v=163';
import {wizardScript} from './wizard-preview-runtime.mjs?v=82';
import {checkedCoordinatedEdit} from './coordinated-edit.mjs?v=187';
import {checkedProposalPlan} from './proposal-quality.mjs?v=173';
import {checkedFunctionalImpact} from './functional-impact.mjs?v=159';
import {tableSortScript} from './table-sort-preview-runtime.mjs?v=62';
import {expectedFilterScript,filterPaginationSharedChange,filterPaginationStyleRestored,filterScriptV2} from './filter-preview-runtime.mjs?v=159';
import {calculationScript,calculationRuleScript,calculationMultiRuleScript,calculationRuntimeUpgrade} from './calculation-preview-runtime.mjs?v=80';
import {checkedDependencyImpact} from './source-dependencies.mjs?v=50';
import {createSourceEditor} from './source-editor.mjs';
export function createRegeneration({editor,propose}={}){
 if(!editor||typeof editor.snapshot!=='function'||typeof propose!=='function')throw TypeError('Invalid regeneration configuration');
 let pending=null,busy=false;
 return Object.freeze({
 async prepare(prompt,focus){
 if(busy)throw Error('Regeneration in progress');
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>12000)throw TypeError('Invalid prompt');
 busy=true;pending=null;
 try{
 const base=editor.snapshot();
 const result=await propose({prompt:prompt.trim(),files:structuredClone(base.files),revision:base.revision,executionAllowed:false,...(focus?{focus:structuredClone(focus)}:{})});
 if(result?.reviewRequired!==true||result.executable!==false)throw Error('Invalid proposal contract');
 const candidate=createSourceEditor(result.files).snapshot().files;
 const changes=[];
 for(const path of new Set([...Object.keys(base.files),...Object.keys(candidate)])){
 if(base.files[path]!==candidate[path])changes.push({path,operation:!Object.hasOwn(base.files,path)?'add':!Object.hasOwn(candidate,path)?'remove':'update'});
 }
 if(editor.snapshot().revision!==base.revision)throw Error('Revision conflict');
 if(!changes.length)throw Error('No changes');
 const known=new Set([...programEditKinds,'add-calculator','calculation-formula','calculation-rule','calculation-input-label','calculation-add-input','calculation-remove-input','calculation-result-label','palette','accent','gallery','add-page','headline','text','title','legacy-title','card-text','card-title','card-style','add-card','section-text','section-style','add-section','rename-page','rename-section','move-section','section-layout','style','move-page','link-button','button-label','add-button','style-button','move-button','remove-button','menu-group','menu-rename','menu-ungroup','menu-compact','page-style','creative-redesign','visual-repair','replace-copy','move-card','remove-card','duplicate-card','add-paragraph','remove-section','repair-metadata','repair-link','repair-resource','repair-accessibility','repair-calculation-runtime','repair-calculation-program','repair-generated-code','repair-filter-runtime','repair-table-sort-runtime','add-filter-list','component-faq-mode','component-table-sort','component-table-add-row','component-table-remove-row','component-table-cell','component-faq-add','component-faq-answer','component-faq-remove','component-choice-add','component-choice-detail','component-choice-remove','component-wizard-option-add','component-wizard-option-remove','component-wizard-option-rename','component-wizard-step-add','component-wizard-step-remove','component-wizard-step-rename','component-wizard-step-move','component-configurator-base','component-configurator-price','component-configurator-add','component-configurator-remove','component-configurator-rename','component-configurator-limits','add-faq-component','add-table-component','add-contact-component','add-choice-component','add-wizard-component','add-configurator-component','filter-add-entry','filter-remove-entry','filter-edit-title','filter-edit-category','filter-edit-description','filter-rename-category','filter-pagination','filter-reorder-entry']);
 const operations=result.operations===undefined?undefined:result.operations;
 if(operations!==undefined&&(!Array.isArray(operations)||operations.length>8||operations.some(o=>!o||!known.has(o.kind)||o.path!==undefined&&(typeof o.path!=='string'||!Object.hasOwn(candidate,o.path)))))throw Error('Invalid proposal operations');
 const checkedOperations=operations?.map(({kind,path})=>({kind,...(path?{path}:{})}));
 const menu=checkedOperations?.find(o=>['menu-group','menu-rename','menu-ungroup','menu-compact'].includes(o.kind));
 if(menu){const strip=s=>s.replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi,'');if(checkedOperations.length!==1||result.contextualEditing!==true||menu.path!==undefined||result.focus!==undefined&&result.focus!==null||!changes.some(c=>c.path.endsWith('.html'))||changes.some(c=>c.operation!=='update'||!(c.path==='design.css'&&candidate[c.path].startsWith(base.files[c.path])||c.path.endsWith('.html')&&strip(candidate[c.path])===strip(base.files[c.path]))))throw Error('Invalid professional menu proposal');}
 const smartButton=checkedOperations?.find(o=>['add-button','style-button','move-button','remove-button'].includes(o.kind));
 if(smartButton&&(checkedOperations.length!==1||result.contextualEditing!==true||!smartButton.path?.endsWith('.html')||result.focus?.kind!=='page'||result.focus?.path!==smartButton.path||!changes.some(c=>c.path===smartButton.path)||changes.some(c=>c.operation!=='update'||c.path!==smartButton.path&&(c.path!=='design.css'||!candidate[c.path].startsWith(base.files[c.path])||!['add-button','style-button'].includes(smartButton.kind)))))throw Error('Invalid smart button proposal');
 const visualRepair=result.visualRepair,repairVisual=checkedOperations?.some(o=>o.kind==='visual-repair')===true;
 if(repairVisual!==!!visualRepair)throw Error('Invalid visual repair proposal');
 if(repairVisual){
  const op=checkedOperations[0],strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
  const targets=visualRepair.targets;
  if(checkedOperations.length!==1||result.contextualEditing!==true||![1,2].includes(visualRepair.version)||!Array.isArray(targets)||!targets.length||targets.length>100||new Set(targets.map(t=>t?.path)).size!==targets.length||targets.some(t=>!t||typeof t.path!=='string'||!t.path.endsWith('.html')||!Object.hasOwn(base.files,t.path)||!Array.isArray(t.kinds)||!t.kinds.length||t.kinds.length>(visualRepair.version===2?11:4)||new Set(t.kinds).size!==t.kinds.length||t.kinds.some(k=>!(visualRepair.version===2?['overflow','clipping','targets','navigation','heading','small-text','line-height','long-lines','overlap','contrast','pointer']:['overflow','clipping','targets','navigation']).includes(k)))||op.path!==(targets.length===1?targets[0].path:'design.css')||targets.length===1&&(result.focus?.kind!=='page'||result.focus?.path!==op.path)||targets.length>1&&result.focus!==undefined||changes.some(c=>c.operation!=='update'||!(c.path==='design.css'&&candidate[c.path].startsWith(base.files[c.path])||targets.some(t=>t.path===c.path)&&strip(candidate[c.path])===strip(base.files[c.path])))||targets.some(t=>!changes.some(c=>c.path===t.path)))throw Error('Invalid visual repair proposal');
  if(visualRepair.version===2){
   const classes=html=>{const tags=[...html.matchAll(/<body\b[^>]*>/gi)];if(tags.length!==1)return null;return (/\bclass="([^"]*)"/i.exec(tags[0][0])?.[1]??'').split(/\s+/).filter(Boolean)};
   if(targets.some(t=>t.kinds.some(k=>k!=='pointer'))&&!candidate['design.css']?.includes('/* XSUS measured design repair v2 */')||targets.some(t=>t.kinds.includes('pointer'))&&!candidate['design.css']?.includes('/* XSUS V12.7 verified pointer repair */')||targets.some(t=>{const a=classes(base.files[t.path]),b=classes(candidate[t.path]);if(!a||!b)return true;const added=t.kinds.map(k=>'xs-vrepair-'+k).filter(c=>!a.includes(c));return !added.length||JSON.stringify([...a,...added])!==JSON.stringify(b)}))throw Error('Invalid visual repair proposal');
  }
 }
 const redesign=checkedOperations?.some(o=>o.kind==='creative-redesign')===true;
 if(isVisualBatchRequest(prompt)&&!redesign)throw Error('Invalid creative redesign proposal');
 if(redesign&&isVisualBatchRequest(prompt)){
  const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
  let scopes;try{scopes=visualBatchScopes(base.files,prompt)}catch{throw Error('Invalid creative redesign proposal')}
  const paths=scopes?.map(s=>s.path);
  if(!paths||result.contextualEditing!==true||result.focus!==undefined||checkedOperations.length!==paths.length||
     checkedOperations.some((o,i)=>o.kind!=='creative-redesign'||o.path!==paths[i])||
     changes.some(c=>c.operation!=='update'||!(c.path==='design.css'&&candidate[c.path].startsWith(base.files[c.path])||paths.includes(c.path)))||
     paths.some(path=>!changes.some(c=>c.path===path)))throw Error('Invalid creative redesign proposal');
  for(const scope of scopes){
   const before=base.files[scope.path],after=candidate[scope.path];
   const classes=html=>{const tags=[...html.matchAll(/<body\b[^>]*>/gi)];return tags.length===1?(/\bclass="([^"]*)"/i.exec(tags[0][0])?.[1]??'').split(/\s+/).filter(Boolean):null};
   const a=classes(before),b=classes(after);
   const permitted=t=>scope.axes.includes('motion')&&/^(?:xs-v196-motion|xs-motion-(?:minimal|subtle|cinematic|lively|none)|xs-redesign-motion-(?:on|off))$/u.test(t)||scope.axes.includes('media')&&/^xs-v195-media-(?:framed|editorial|cinematic)$/u.test(t);
   if(!a||!b||JSON.stringify(a.filter(t=>!permitted(t)))!==JSON.stringify(b.filter(t=>!permitted(t)))||
      !(strip(before)===strip(after)||scope.axes.includes('image')&&await verifiedScopedIllustrationChange(before,after,scope.lines.join('\n'))))throw Error('Invalid creative redesign proposal');
  }
 }else if(redesign){
  const op=checkedOperations[0],strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
  const illustrationAllowed=op.path?.endsWith('.html')&&Object.hasOwn(base.files,op.path)&&Object.hasOwn(candidate,op.path)&&await verifiedScopedIllustrationChange(base.files[op.path],candidate[op.path],prompt);
  if(checkedOperations.length!==1||result.contextualEditing!==true||!op.path||op.path!=='design.css'&&!op.path.endsWith('.html')||
    changes.some(c=>c.operation!=='update'||!(c.path==='design.css'&&candidate[c.path].startsWith(base.files[c.path])||c.path.endsWith('.html')&&(op.path==='design.css'||op.path===c.path)&&(strip(candidate[c.path])===strip(base.files[c.path])||illustrationAllowed&&op.path===c.path)))||
    !changes.some(c=>c.path.endsWith('.html'))||op.path==='design.css'&&result.focus!==undefined||op.path!=='design.css'&&(result.focus?.kind!=='page'||result.focus?.path!==op.path))throw Error('Invalid creative redesign proposal');
 }
 const applicationEdit=checkedApplicationEdit(result.applicationEdit,base.files,candidate,checkedOperations);
 if(applicationEdit&&(result.programEdit!==undefined||result.coordinatedEdit!==undefined||result.focus!==undefined||result.programRestore!==undefined||result.restoredFrom!==undefined||result.contextualEditing!==true))throw Error('Invalid application edit proposal');
 const programEdit=applicationEdit?.programEdit??checkedProgramEdit(result.programEdit,base.files,candidate,checkedOperations,result.focus,result.programRestore);
 if(programEdit&&result.contextualEditing!==true)throw Error('Invalid program edit proposal');
 const coordinatedEdit=applicationEdit?.coordinatedEdit??checkedCoordinatedEdit(result.coordinatedEdit,base.files,candidate,checkedOperations);
 if(coordinatedEdit&&(result.contextualEditing!==true||result.focus!==undefined))throw Error('Invalid coordinated edit proposal');
 // Mixed edits are limited to explicit page-local operations and scoped page
 // styles. The server independently replays the full request; the client
 // also rejects unexpected paths, additions, removals and changed runtimes.
 const addingCalculator=checkedOperations?.some(o=>o.kind==='add-calculator')===true;
 if(addingCalculator&&(!checkedOperations.every(o=>o.kind==='add-calculator'&&o.path?.endsWith('.html'))||changes.some(c=>!(c.operation==='update'&&(checkedOperations.some(o=>o.path===c.path)||c.path==='design.css'&&candidate[c.path].startsWith(base.files[c.path]))||c.operation==='add'&&c.path==='xs-calculation.js'&&[calculationScript,calculationRuleScript,calculationMultiRuleScript].includes(candidate[c.path])))))throw Error('Invalid calculator addition proposal');
 const listEdit=checkedOperations?.some(o=>o.kind.startsWith('filter-'))===true;
 const mixedKinds=new Set(['headline','text','title','legacy-title','card-text','section-text','page-style','calculation-formula','calculation-rule','calculation-input-label','calculation-add-input','calculation-remove-input','calculation-result-label']);
 const componentKinds=new Set(['add-faq-component','add-table-component','add-contact-component','add-choice-component','add-wizard-component','add-configurator-component']);
 const addingComponents=checkedOperations?.some(o=>componentKinds.has(o.kind))===true;
 // V18.5: generation can add a sortable table directly. The only newly
 // permitted script is the pinned sorter, linked on the declared target page
 // with a new sortable table. Other runtime additions remain forbidden.
 const sortableAddition=checkedOperations?.some(o=>o.kind==='add-table-component'&&o.path?.endsWith('.html')&&
  (candidate[o.path]?.match(/<table data-xs-sortable="1">/g)??[]).length>(base.files[o.path]?.match(/<table data-xs-sortable="1">/g)??[]).length&&
  /<script src="(?:\.\.\/)*xs-table-sort\.js" defer><\/script>/u.test(candidate[o.path]))===true;

 if(addingComponents&&(!checkedOperations.every(o=>componentKinds.has(o.kind)&&o.path?.endsWith('.html'))||changes.some(c=>!(sortableAddition&&c.operation==='add'&&c.path==='xs-table-sort.js'&&candidate[c.path]===tableSortScript)&&!(checkedOperations.some(o=>o.kind==='add-wizard-component')&&c.operation==='add'&&c.path==='xs-wizard.js'&&candidate[c.path]===wizardScript)&&!(checkedOperations.some(o=>o.kind==='add-configurator-component')&&c.operation==='add'&&c.path==='xs-configurator.js'&&candidate[c.path]===configuratorScript)&& (c.operation!=='update'||!(checkedOperations.some(o=>o.path===c.path)||c.path==='design.css'&&candidate[c.path].startsWith(base.files[c.path]))))))throw Error('Invalid component edit proposal');
 const functionalKinds=new Set(['component-faq-mode','component-table-sort','component-table-add-row','component-table-remove-row','component-table-cell','component-faq-add','component-faq-answer','component-faq-remove','component-choice-add','component-choice-detail','component-choice-remove','component-wizard-option-add','component-wizard-option-remove','component-wizard-option-rename','component-wizard-step-add','component-wizard-step-remove','component-wizard-step-rename','component-wizard-step-move','component-configurator-base','component-configurator-price','component-configurator-add','component-configurator-remove','component-configurator-rename','component-configurator-limits']);
 const functional=checkedOperations?.some(o=>functionalKinds.has(o.kind))===true;
 const conditional=checkedOperations?.some(o=>o.kind==='calculation-rule')===true;
 if(!coordinatedEdit&&(listEdit||functional||conditional)){
  const pagination=checkedOperations.some(o=>o.kind==='filter-pagination');
  const sorter=checkedOperations.some(o=>o.kind==='component-table-sort');
  const scopedStyle=checkedOperations.some(o=>o.kind==='page-style');
  const runtime=c=>sorter&&c.path==='xs-table-sort.js'&&(c.operation==='add'&&candidate[c.path]===tableSortScript||c.operation==='remove'&&base.files[c.path]===tableSortScript);
  const ruleRuntime=c=>conditional&&c.path==='xs-calculation.js'&&c.operation==='update'&&calculationRuntimeUpgrade(base.files[c.path],candidate[c.path]);
  const allowed=o=>(functionalKinds.has(o.kind)||o.kind.startsWith('filter-')||mixedKinds.has(o.kind))&&o.path?.endsWith('.html');
  if(!checkedOperations.every(allowed)||changes.some(c=>!runtime(c)&&!ruleRuntime(c)&&!(pagination&&filterPaginationSharedChange(base.files,candidate,c.path))&&!(c.operation==='update'&&(checkedOperations.some(o=>o.path===c.path)||(sorter||scopedStyle)&&c.path==='design.css'&&candidate[c.path].startsWith(base.files[c.path])))))throw Error(functional?'Invalid functional component proposal':conditional?'Invalid calculation rule proposal':'Invalid filter edit proposal');
 }
 const report=result.repairReport;
 const repairCodes=new Set([...generatedRepairCodes,'MISSING_CHARSET','MISSING_VIEWPORT','invalid_viewport','MISSING_TITLE','MISSING_LANGUAGE','repair-link','repair-resource','repair-accessibility','repair-calculation-runtime','repair-calculation-program','repair-filter-runtime','repair-table-sort-runtime']);
 const repairKinds=new Set(['repair-generated-code','repair-metadata','repair-link','repair-resource','repair-accessibility','repair-calculation-runtime','repair-calculation-program','repair-filter-runtime','repair-table-sort-runtime']);
 const repairing=checkedOperations?.some(o=>repairKinds.has(o.kind))===true;
 const generatedRecovery=checkedGeneratedRepair(report,base.files,candidate);
 if(generatedRecovery!==(checkedOperations?.some(o=>o.kind==='repair-generated-code')===true))throw Error('Invalid generated repair evidence');
 // V16.9: the stylesheet may be restored at its original historical
 // position or appended. No other byte changes are permitted.
 const exactFilterStyle=filterPaginationStyleRestored(base.files,candidate);
 const paginationStyleFix=report?.fixes?.some?.(f=>f?.code==='repair-filter-runtime'&&f.path==='design.css')===true;
 const validRuntimeFix=f=>generatedRecovery&&['repair-program-runtime','repair-program-style','repair-wizard-runtime','repair-wizard-style','repair-configurator-runtime','repair-configurator-style'].includes(f.code)||f.code==='repair-calculation-runtime'&&f.path==='xs-calculation.js'&&(!Object.hasOwn(base.files,f.path)&&[calculationScript,calculationRuleScript,calculationMultiRuleScript].includes(candidate[f.path])||report.runtimeUpgraded===true&&calculationRuntimeUpgrade(base.files[f.path],candidate[f.path]))||f.code==='repair-filter-runtime'&&f.path==='design.css'&&exactFilterStyle||f.code==='repair-filter-runtime'&&f.path==='xs-filter.js'&&candidate[f.path]===expectedFilterScript(candidate)||f.code==='repair-table-sort-runtime'&&f.path==='xs-table-sort.js'&&!Object.hasOwn(base.files,f.path)&&candidate[f.path]===tableSortScript;
 const runtimeAddition=c=>c.operation==='add'&&report.fixes.some(f=>f.path===c.path&&validRuntimeFix(f));

 if(repairing!==!!report||report&&(!report||report.method!=='static'||!Number.isSafeInteger(report.beforeCount)||report.beforeCount<1||report.beforeCount>10000||report.afterCount!==0||typeof report.truncated!=='boolean'||!Array.isArray(report.fixes)||!report.fixes.length||report.fixes.length>100||report.fixes.some(f=>!f||!repairCodes.has(f.code)||typeof f.path!=='string'||(!f.path.endsWith('.html')&&!validRuntimeFix(f))||!changes.some(c=>c.path===f.path&&(c.operation==='update'||runtimeAddition(c))))||changes.some(c=>c.operation!=='update'&&!runtimeAddition(c)||!report.truncated&&!report.fixes.some(f=>f.path===c.path))||checkedOperations.some(o=>!repairKinds.has(o.kind))))throw Error('Invalid repair report');
 const historyFixes=report?.fixes.filter(f=>f.code==='repair-calculation-program'||['repair-program-definition','repair-collection-definition','repair-collection-identity'].includes(f.code)||f.code==='repair-program-runtime'&&Object.hasOwn(base.files,f.path))??[];
 if(report&&(historyFixes.length>0&&!Object.hasOwn(report,'historyRevision')||Object.hasOwn(report,'historyRevision')&&(!historyFixes.length&&!paginationStyleFix||!Number.isSafeInteger(report.historyRevision)||report.historyRevision<1)||report.runtimeUpgraded!==undefined&&report.runtimeUpgraded!==true||(report.runtimeUpgraded===true)!==calculationRuntimeUpgrade(base.files['xs-calculation.js'],candidate['xs-calculation.js'])||report.fixes.some(f=>f.code==='repair-calculation-program'?typeof f.componentId!=='string'||!/^xs-calculation-[1-9][0-9]*$/.test(f.componentId)||!base.files[f.path]?.includes('id="'+f.componentId+'"')||!candidate[f.path]?.includes('id="'+f.componentId+'"'):generatedRecovery&&['repair-program-definition','repair-program-transfer-link','repair-program-controls','repair-collection-definition','repair-collection-identity','repair-configurator-controls','repair-wizard-controls','repair-table-controls','repair-faq-controls'].includes(f.code)?false:f.componentId!==undefined)))throw Error('Invalid repair report');
 const checkedReport=report?{method:'static',beforeCount:report.beforeCount,afterCount:0,truncated:report.truncated,fixes:report.fixes.map(({path,code,componentId})=>({path,code,...(componentId?{componentId}:{})})),...(report.historyRevision?{historyRevision:report.historyRevision}:{}),...(report.runtimeUpgraded?{runtimeUpgraded:true}:{}),...(generatedRecovery?{generatedRecovery:true}:{})}:null;
 const nextFocus=result.focus;
 if(nextFocus!==undefined&&(!result.contextualEditing||!nextFocus||typeof nextFocus!=='object'||Array.isArray(nextFocus)||Object.keys(nextFocus).length!==3||!['section','card','page','filter','faq','table','contact','choice','wizard','configurator'].includes(nextFocus.kind)||typeof nextFocus.path!=='string'||!nextFocus.path.endsWith('.html')||!Object.hasOwn(candidate,nextFocus.path)||typeof nextFocus.name!=='string'||!nextFocus.name.trim()||nextFocus.name.length>200||/[\u0000-\u001f]/u.test(nextFocus.name)))throw Error('Invalid proposal context');
 if(result.proposalId!==undefined&&(typeof result.proposalId!=='string'||! /^[a-f0-9-]{36}$/.test(result.proposalId)))throw Error('Invalid proposal receipt');
 const designRestore=result.designRestore;
 if(designRestore!==undefined){
  const stripBody=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\s*class="[^"]*"/i,''));
  const stripPalette=s=>s.replace(/:root\s*\{([^{}]*)\}/gi,m=>m.replace(/--(bg|fg|accent|surface)(\s*:\s*)#[0-9a-f]{6}/gi,(_,k,sep)=>'--'+k+sep+'#000000'));
  const op=checkedOperations?.[0];
  if(!designRestore||designRestore.version!==1||!['palette','page'].includes(designRestore.kind)||!Number.isSafeInteger(designRestore.revision)||designRestore.revision<1||result.restoredFrom!==designRestore.revision||result.contextualEditing!==true||checkedOperations?.length!==1||op?.kind!==(designRestore.kind==='palette'?'palette':'page-style')||
   changes.some(c=>c.operation!=='update'||!(designRestore.kind==='palette'?(c.path==='design.css'?stripPalette(candidate[c.path])===stripPalette(base.files[c.path]):c.path.endsWith('.html')&&stripBody(candidate[c.path])===stripBody(base.files[c.path])):c.path===op.path&&c.path.endsWith('.html')&&stripBody(candidate[c.path])===stripBody(base.files[c.path]))))throw Error('Invalid design memory proposal');
 }
 const qualityVerification=checkedProposalPlan(result.qualityVerification,candidate,result.proposalId);
 if(designRestore&&(!qualityVerification?.required||qualityVerification.sourceRevision<=designRestore.revision))throw Error('Design memory verification required');
 if(programEdit&&!qualityVerification?.required)throw Error('Program edit verification required');
 const programRestore=result.programRestore;
 const tierRecallRevision=programEdit?.tierChanges&&result.restoredFrom!==undefined&&result.restoredFrom!==null?result.restoredFrom:null;
 if(tierRecallRevision!==null&&(!Number.isSafeInteger(tierRecallRevision)||tierRecallRevision<1||!qualityVerification?.required||qualityVerification.sourceRevision<=tierRecallRevision||result.baseRevision!==qualityVerification.sourceRevision))throw Error('Invalid tier memory proposal');
 if(programRestore&&(!qualityVerification?.required||qualityVerification.sourceRevision<=programRestore.revision||result.restoredFrom!==programRestore.revision))throw Error('Invalid program memory proposal');
 if(repairVisual&&(!qualityVerification?.required||(visualRepair.version===2)!==(qualityVerification.comparison==='saved-source')))throw Error('Visual repair verification required');
 if(redesign&&!qualityVerification?.required)throw Error('Creative redesign verification required');
 if(checkedReport&&(checkedReport.historyRevision||checkedReport.runtimeUpgraded||checkedReport.generatedRecovery)&&(!qualityVerification?.required||checkedReport.historyRevision&&qualityVerification.sourceRevision!==checkedReport.historyRevision+1))throw Error('Invalid repair history verification');
 const repairCycle=await checkedRepairCycle(result.repairCycle,base.files,candidate,checkedReport,qualityVerification);
 if(checkedReport?.fixes.some(f=>['repair-program-transfer-link','repair-program-controls','repair-configurator-controls','repair-wizard-controls','repair-table-controls','repair-faq-controls'].includes(f.code))&&!repairCycle)throw Error('Autonomous repair evidence required');
 const collectionRepairVerification=result.collectionRepairVerification===undefined?null:checkedCollectionRepairVerification(result.collectionRepairVerification,result.collectionRepairVerification.before?.projectId,qualityVerification?.sourceRevision);
 if(collectionRepairVerification&&(!checkedReport||!qualityVerification?.required))throw Error('Invalid collection repair verification');
 const developmentCycle=await checkedDevelopmentCycle(result.developmentCycle,base.files,candidate,qualityVerification,repairCycle);
 if(applicationEdit&&!developmentCycle||checkedReport?.fixes.some(f=>['repair-table-controls','repair-faq-controls'].includes(f.code))&&!developmentCycle?.readyForBrowser)throw Error('Proposal verification unavailable');
 if(checkedOperations?.some(o=>o.kind==='repair-filter-runtime')&&expectedFilterScript(candidate)===filterScriptV2&&(!qualityVerification?.required||!repairCycle||!developmentCycle?.readyForBrowser))throw Error('Pagination repair verification required');
 const dependencyImpact=checkedDependencyImpact(result.dependencyImpact,base.files,candidate);
 const functionalImpact=checkedFunctionalImpact(result.functionalImpact,base.files,candidate);
 pending={...(tierRecallRevision!==null?{tierRecallRevision}:{}),...(developmentCycle?{developmentCycle}:{}),...(repairCycle?{repairCycle}:{}),...(programRestore?{programRestore:{version:1,revision:programRestore.revision,path:programRestore.path,id:programRestore.id,fieldKeys:[...programRestore.fieldKeys]}}:{}),...(designRestore?{designRestore:{version:1,kind:designRestore.kind,revision:designRestore.revision}}:{}),...(collectionRepairVerification?{collectionRepairVerification}:{}),...(repairVisual?{visualRepair:{version:visualRepair.version,targets:visualRepair.targets.map(t=>({path:t.path,kinds:[...t.kinds]}))}}:{}),...(programEdit?{programEdit}:{}),...(coordinatedEdit?{coordinatedEdit}:{}),...(qualityVerification?{qualityVerification}:{}),...(functionalImpact?{functionalImpact}:{}),...(dependencyImpact?{dependencyImpact}:{}),...(checkedReport?{repairReport:checkedReport}:{}),...(result.proposalId?{proposalId:result.proposalId}:{}),...(nextFocus?{focus:{kind:nextFocus.kind,path:nextFocus.path,name:nextFocus.name}}:{}),baseRevision:base.revision,files:candidate,changes,...(checkedOperations?.length?{operations:checkedOperations}:{}),contextualEditing:result.contextualEditing===true,reviewRequired:true,publicationAuthorized:false};
 return structuredClone(pending);
 }finally{busy=false}
 },
 reject(){pending=null},
 accept(expected){
 if(!pending||expected!==pending.baseRevision||editor.snapshot().revision!==expected)throw Error('Revision conflict or missing proposal');
 const result=createSourceEditor(pending.files);pending=null;return result;
 },
 snapshot:()=>pending?structuredClone(pending):null
 });
}
