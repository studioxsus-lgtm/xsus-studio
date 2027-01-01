import {checkedTransferPlan,checkedTransferResult,measureTransferEdge} from './transfer-quality.mjs?v=125';
import {checkedAccessibility,checkedPerformance} from './performance-accessibility-contract.mjs?v=109';
import {checkedDesignMeasurement,checkedHitMeasurement,hitFields,checkedReachability} from './design-quality-score.mjs?v=173';
import {fullPreviewGeometry} from './full-preview-view.mjs?v=158';
export const qualityDevices=Object.freeze([{name:'mobile',width:390},{name:'tablet',width:768},{name:'desktop',width:1280}]);
const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
const visualCounts=['contrastChecked','contrastIssues','contrastUncertain','clippedText','targetsChecked','smallTargets','navigationChecks','navigationFailures'];
export function checkedVisualMeasurement(raw){if(!raw||raw.version!==1||typeof raw.truncated!=='boolean'||visualCounts.some(k=>!integer(raw[k]))||raw.contrastChecked+raw.contrastUncertain>2000||raw.contrastIssues>raw.contrastChecked||raw.clippedText>2000||raw.smallTargets>raw.targetsChecked||raw.navigationFailures>raw.navigationChecks)return null;if(raw.disabledTextExcluded!==undefined&&(!integer(raw.disabledTextExcluded)||raw.disabledTextExcluded+raw.contrastChecked+raw.contrastUncertain>2000))return null;const hit=checkedHitMeasurement(raw);if(hitFields.some(k=>Object.hasOwn(raw,k))&&!hit)return null;return {version:1,...Object.fromEntries(visualCounts.map(k=>[k,raw[k]])),...(hit??{}),truncated:raw.truncated,...(raw.disabledTextExcluded!==undefined?{disabledTextExcluded:raw.disabledTextExcluded}:{})}}
const counts=['width','scrollWidth','errors','images','brokenImages','pendingImages','fields','unlabelledFields','controls','smallControls','mainCount','headingCount'];
export function checkedQualityMeasurement(data,width){
 if(!data||data.type!=='xsus-layout-v1'||data.qualityVersion!==1||typeof data.ready!=='boolean'||counts.some(k=>!integer(data[k]))||data.width<width-40||data.width>width||data.width<1||data.scrollWidth<data.width||data.errors>1000||data.brokenImages+data.pendingImages>data.images||data.unlabelledFields>data.fields||data.smallControls>data.controls)return null;
 const visual=data.visual===undefined?null:checkedVisualMeasurement(data.visual);if(data.visual!==undefined&&!visual)return null;
 const design=data.design===undefined?null:checkedDesignMeasurement(data.design);if(data.design!==undefined&&(!design||!visual))return null;
 const reachability=data.reachability===undefined?null:checkedReachability(data.reachability);if(data.reachability!==undefined&&!reachability)return null;
 const accessibility=data.accessibility===undefined?null:checkedAccessibility(data.accessibility),performance=data.performance===undefined?null:checkedPerformance(data.performance);
 if(data.accessibility!==undefined&&!accessibility||data.performance!==undefined&&!performance)return null;
 return {...Object.fromEntries([...counts,'ready'].map(k=>[k,data[k]])),...(visual?{visual}:{}),...(design?{design}:{}),...(accessibility?{accessibility}:{}),...(performance?{performance}:{}),...(reachability?{reachability}:{})};
}
export function checkedBehaviorPlan(raw){
 if(!raw||![1,2,3].includes(raw.version)||!['calculators','caseCount','sourceProblems','inconclusive'].every(k=>integer(raw[k]))||raw.calculators>6||raw.inconclusive>raw.calculators+(raw.programs??0))return null;
 const filters=raw.version>=2?raw.filters:0,components=raw.version===3?raw.components:0,sortCases=raw.sortCases??0,paginationCases=raw.paginationCases??0,ruleCases=raw.ruleCases??0,businessCases=raw.businessCases??0,programs=raw.programs??0,programCases=raw.programCases??0,collectionForms=raw.collectionForms??0,collectionCases=raw.collectionCases??0;
 if(!integer(paginationCases)||paginationCases%7||paginationCases>filters*7||raw.paginationCases!==undefined&&(raw.version<2||paginationCases===0)||!integer(collectionForms)||collectionForms>4||!integer(collectionCases)||collectionCases!==collectionForms*4||raw.collectionForms===undefined&&raw.collectionCases!==undefined||!integer(programs)||programs>4||!integer(programCases)||programCases%8||programCases>programs*8||programCases<Math.max(0,programs-raw.sourceProblems)*8||raw.programs===undefined&&raw.programCases!==undefined||!integer(businessCases)||businessCases>components*9||raw.businessCases!==undefined&&(raw.version!==3||businessCases<1)||!integer(ruleCases)||ruleCases>raw.calculators*6||!integer(sortCases)||sortCases%2||sortCases>components*10||sortCases>0&&sortCases<4||raw.version!==3&&raw.sortCases!==undefined||!integer(filters)||filters>4||!integer(components)||components>6||raw.version===3&&components<1||raw.version===2&&filters<1||raw.version===1&&raw.filters!==undefined||raw.version!==3&&raw.components!==undefined||raw.sourceProblems>raw.calculators+filters+components+programs||raw.caseCount>raw.calculators*4+ruleCases+filters*7+paginationCases+components*4+sortCases+businessCases+programCases+collectionCases||raw.caseCount<Math.max(0,raw.calculators-raw.sourceProblems-raw.inconclusive)*4+Math.max(0,filters-raw.sourceProblems)*7+paginationCases+Math.max(0,components-raw.sourceProblems)*4+sortCases+ruleCases+businessCases+programCases+collectionCases)return null;
 return {version:raw.version,calculators:raw.calculators,...(raw.version>=2?{filters}:{}),...(raw.version===3?{components}:{}),...(collectionForms?{collectionForms,collectionCases}:{}),...(programs?{programs,programCases}:{}),...(sortCases?{sortCases}:{}),...(paginationCases?{paginationCases}:{}),...(ruleCases?{ruleCases}:{}),...(businessCases?{businessCases}:{}),caseCount:raw.caseCount,sourceProblems:raw.sourceProblems,inconclusive:raw.inconclusive};
}
export function checkedBehaviorMeasurement(data,expected,knownIds=null){
 if(!expected||!data||data.type!=='xsus-behavior-v'+expected.version||data.behaviorVersion!==expected.version||data.ready!==true||!['caseCount','passed','failed'].every(k=>integer(data[k]))||data.caseCount!==expected.caseCount||data.passed+data.failed!==data.caseCount)return null;
 const allowed=new Set(['faq-content','faq-initial','faq-open','faq-close','table-caption','table-headers','table-rows','table-bounds','table-sort','contact-fields','contact-validation','contact-route','contact-disabled','choice-content','choice-initial','choice-switch','choice-reset','wizard-content','wizard-validation','wizard-summary','wizard-reset','configurator-content','configurator-initial','configurator-totals','configurator-reset','business-contact-copy','business-contact-limit','business-catalog-inquiry','business-booking-quantity','business-booking-preserve','business-order-quantity','business-order-preserve','business-order-unavailable','business-private-safety']);
 const failures=data.componentFailures;
 if(failures!==undefined&&(expected.version!==3||!Array.isArray(failures)||failures.length>Math.min(data.failed,expected.components*4+(expected.sortCases??0)+(expected.businessCases??0))||failures.some(code=>!allowed.has(code))||failures.filter(code=>code.startsWith('business-')).length>(expected.businessCases??0)))return null;
 const diagnostics=data.diagnosticCases,diagnosticCodes={program:['program_controls_missing','program_input_validation','program_output_mismatch','probe_exception'],calculator:['calculator_controls_missing','calculator_input_validation','calculator_output_mismatch','calculator_visibility_mismatch','probe_exception'],collection:['collection_structure','collection_invalid_acceptance','collection_valid_rejection','collection_private_safety']};
 if(diagnostics!==undefined&&(!Array.isArray(diagnostics)||diagnostics.length>Math.min(data.failed,80)||diagnostics.some(d=>!d||!Object.hasOwn(diagnosticCodes,d.kind)||!diagnosticCodes[d.kind].includes(d.code)||typeof d.id!=='string'||! /^xs-(?:program|calculation|collection)-[a-zA-Z0-9_-]{1,60}$/.test(d.id)||knownIds&&!knownIds.has(d.id)||!integer(d.caseIndex)||d.caseIndex>=80||d.field!==undefined&&! /^[a-z][a-z0-9_]{0,23}$/.test(d.field))||new Set(diagnostics.map(d=>d.id+'|'+d.caseIndex)).size!==diagnostics.length))return null;
 return {caseCount:data.caseCount,passed:data.passed,failed:data.failed,...(failures?{componentFailures:[...failures]}:{}),...(diagnostics?.length?{diagnosticCases:diagnostics.map(({kind,id,caseIndex,code,field})=>({kind,id,caseIndex,code,...(field?{field}:{})}))}:{})};
}
export function qualityOutcome(evidence,behaviorExpected=null,behaviorMeasurement=null){
 if(!evidence||!evidence.ready||evidence.pendingImages)return {status:'unavailable',issues:['measurement_unavailable'],warnings:[]};
 const issues=[],warnings=[];
 if(behaviorExpected&&!behaviorMeasurement)return {status:'unavailable',issues:['behavior_unavailable'],warnings:[],evidence};
 const behavior=behaviorExpected?{...behaviorExpected,...behaviorMeasurement}:null;
 if(behavior?.failed)issues.push(behavior.version>=2?'interactive_behavior_failed':'calculator_behavior_failed');
 if(behavior?.sourceProblems)issues.push(behavior.version>=2?'interactive_source_problem':'calculator_source_problem');
 if(behavior?.inconclusive)issues.push('calculator_behavior_inconclusive');
 if(evidence.scrollWidth>evidence.width+1)issues.push('horizontal_overflow');
 if(evidence.errors)issues.push('browser_errors');
 if(evidence.brokenImages)issues.push('broken_images');
 if(evidence.unlabelledFields)issues.push('unlabelled_fields');
 if(evidence.mainCount!==1||evidence.headingCount!==1)issues.push('semantic_structure');
 if(evidence.design&&['scopedMediaHidden','scopedMediaCaption','scopedMediaCrop','scopedMediaOverlap'].some(k=>evidence.design[k]>0))issues.push('scoped_media_integrity');
 if(evidence.design?.scopedMediaLimited)issues.push('scoped_media_limited');
 if(evidence.reachability?.blocked)issues.push('deep_blocked_target');
 if(evidence.reachability?.limited)warnings.push('deep_scan_limited');
 if(evidence.reachability?.uncertain)warnings.push('deep_unmeasured');
 if(evidence.visual){
  if(evidence.visual.clippedText)issues.push('clipped_text');
  if(evidence.visual.navigationFailures)issues.push('navigation_failure');
  if(evidence.visual.hitBlocked)issues.push('blocked_target');
  if(evidence.visual.hitScanLimited)warnings.push('hit_scan_limited');
  if(evidence.visual.smallTargets)warnings.push('small_controls');
  if(evidence.visual.contrastIssues)warnings.push('low_contrast');
  if(evidence.visual.truncated)warnings.push('visual_scan_limited');
 }else if(evidence.smallControls)warnings.push('small_controls');
 return {status:issues.length?'failed':'passed',issues,warnings,evidence,...(behavior?{behavior}:{})};
}
const abortError=()=>Object.assign(Error('Quality check cancelled'),{name:'AbortError'});
const safeHtml=html=>typeof html==='string'&&html.length<=2000000&&html.startsWith('<!doctype html>')&&html.includes('http-equiv="Content-Security-Policy"')&&html.includes("form-action 'none'");
// Ignore CSS selectors and script source when inspecting actual HTML markers.
// The positive functional contracts are still mandatory for actual elements.
export function checkQualityBatch(result,id,input,paths){
 if(input.smartPublicationId&&(result?.smartPublicationId!==input.smartPublicationId||result.smartPreviewReceipt!==undefined&&(typeof result.smartPreviewReceipt!=='string'||! /^[a-f0-9-]{36}$/.test(result.smartPreviewReceipt))))throw Error('Invalid smart publication preview');
 if(input.proposalId&&(result?.verificationMode!=='proposal'||result.proposalId!==input.proposalId||result.qualityReceipt!==undefined&&(typeof result.qualityReceipt!=='string'||! /^[a-f0-9-]{36}$/.test(result.qualityReceipt))))throw Error('Invalid proposal quality preview');
 if(result?.projectId!==id||result.publicAccess!==false||result.submissionsEnabled!==false||result.sourceRevision!==input.sourceRevision||result.operationsRevision!==input.operationsRevision||result.expectedRelease!==input.expectedRelease||!['includeCatalog','includeOrders','indexable'].every(k=>result.options?.[k]===input[k])||!Array.isArray(result.pages)||result.pages.length!==paths.length||result.pages.some((p,i)=>p.path!==paths[i]||!safeHtml(p.html)))throw Error('Invalid quality preview');
 return result.pages.map(({path,html,behavior,transfer})=>{const checked=behavior===undefined?null:checkedBehaviorPlan(behavior);const markup=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<!--[^]*?-->/g,'');if(behavior!==undefined&&!checked||markup.includes('data-xs-calculator="1"')&&!(checked?.calculators>0)||markup.includes('data-xs-filter="1"')&&!(checked?.version>=2&&checked.filters>0)||markup.includes('data-xs-component="')&&!(checked?.version===3&&checked.components>0))throw Error('Missing functional quality contract');const collectionMarkers=[...markup.matchAll(/<meta name="xsus-collection-cases" content="(\d+)">/g)],collectionBoxes=[...markup.matchAll(/<section\b[^>]*\bdata-xs-collection="/g)].length;if(collectionBoxes!==(checked?.collectionForms??0)||collectionMarkers.length>1||Number(collectionMarkers[0]?.[1]??0)!==(checked?.collectionCases??0))throw Error('Missing generated collection quality contract');const programMarkers=[...markup.matchAll(/<meta name="xsus-program-cases" content="(\d+)">/g)],programBoxes=[...markup.matchAll(/<section\b[^>]*\bdata-xs-program="/g)].length;if(programBoxes!==(checked?.programs??0)||programMarkers.length>1||Number(programMarkers[0]?.[1]??0)!==(checked?.programCases??0))throw Error('Missing generated program quality contract');const businessMarkers=[...markup.matchAll(/<meta name="xsus-business-cases" content="(\d+)">/g)];if(businessMarkers.length>1||Number(businessMarkers[0]?.[1]??0)!==(checked?.businessCases??0))throw Error('Missing business workflow quality contract');const paginationMarkers=[...markup.matchAll(/<div class="xs-filter-pagination" data-xs-filter-page-size="(?:[1-9]|1[0-2])"/g)].length;if(paginationMarkers*7!==(checked?.paginationCases??0))throw Error('Missing pagination quality contract');const sortMarkers=[...markup.matchAll(/data-xs-sort-column="[0-4]"/g)].length;if(sortMarkers*2!==(checked?.sortCases??0))throw Error('Missing sorting quality contract');const transferPlan=checkedTransferPlan(transfer,markup,path);return {path,html,...(checked?{behavior:checked}:{}),...(transferPlan?{transfer:transferPlan}:{})}});
}
// Mount the exact private rendering directly at the selected viewport. Only
// a verified opaque-frame message is evidence; never infer pass from load.
export function measurePrivatePage({document,stage,surface,html,device,signal,behavior=null,timeoutMs=5000,settleMs=300}){
 const win=document.defaultView,knownIds=new Set([...html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').matchAll(/\bid="(xs-(?:program|calculation|collection)-[a-zA-Z0-9_-]{1,60})"/g)].map(m=>m[1]));
 const markup=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<!--[^]*?-->/g,'');
 const expectedReachability=markup.includes('<meta name="xsus-viewport-reachability" content="1">');
 const expectedMedia=[...markup.matchAll(/<figure\b[^>]*\bclass="([^"]*)"[^>]*>/gi)].filter(m=>{const tokens=m[1].split(/\s+/);return tokens.includes('xs-ai-stock')&&tokens.includes('xs-v193-scoped')}).length;
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(abortError());return}
  const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.title='Private quality preview';
  frame.style.border='0';frame.style.width=device.width+'px';frame.style.height='800px';
  let closed=false,timer=null,settle=null,evidence=null,functional=null;
  function fit(){
   const width=surface.clientWidth||device.width,height=surface.clientHeight||720,g=fullPreviewGeometry(device.name,width,height);
   const scale=g?g.scale:Math.min(1,width/device.width);stage.style.width=Math.floor(device.width*scale)+'px';stage.style.height=Math.floor(800*scale)+'px';frame.style.transformOrigin='top left';frame.style.transform='scale('+scale+')';
  }
  function finish(result,error){if(closed)return;closed=true;win.clearTimeout(timer);win.clearTimeout(settle);win.removeEventListener('message',message);win.removeEventListener('resize',fit);signal.removeEventListener('abort',cancel);frame.remove();if(error)reject(error);else resolve(result)}
  function cancel(){finish(null,abortError())}
  function message(e){
   if(e.source!==frame.contentWindow||e.origin!=='null')return;
   if(['xsus-behavior-v1','xsus-behavior-v2','xsus-behavior-v3'].includes(e.data?.type)){const checked=checkedBehaviorMeasurement(e.data,behavior,knownIds);if(!checked)return;functional=checked}else{const checked=checkedQualityMeasurement(e.data,device.width);if(!checked||expectedReachability&&!checked.reachability||expectedMedia&&checked.design?.scopedMediaChecked!==Math.min(expectedMedia,12))return;evidence=checked}
   win.clearTimeout(settle);if(evidence?.ready&&!evidence.pendingImages&&(!behavior||functional))settle=win.setTimeout(()=>finish(qualityOutcome(evidence,behavior,functional)),settleMs);
  }
  win.addEventListener('message',message);win.addEventListener('resize',fit);signal.addEventListener('abort',cancel,{once:true});
  timer=win.setTimeout(()=>finish(behavior&&!functional&&evidence?.ready&&!evidence.pendingImages?qualityOutcome(evidence,behavior,null):qualityOutcome(null)),timeoutMs);
  frame.srcdoc=html;stage.replaceChildren(frame);fit();
 });
}
const labels={
 'Proposal quality check':['Verifikimi i propozimit','Vérification de la proposition'],
 'Full website quality check':['Kontrolli i plotë i cilësisë','Contrôle qualité complet du site'],
 'Check all pages on 3 devices':['Kontrollo të gjitha faqet në 3 pajisje','Vérifier toutes les pages sur 3 appareils'],
 'Close quality check':['Mbyll kontrollin','Fermer le contrôle'],
 'Checking real private previews…':['Po kontrollohen parapamjet reale private…','Vérification des aperçus privés réels…'],
 'No public website is created. Forms remain disabled.':['Nuk krijohet website publik. Formularët mbeten të çaktivizuar.','Aucun site public n’est créé. Les formulaires restent désactivés.'],
 'Quality check completed':['Kontrolli i cilësisë përfundoi','Contrôle qualité terminé'],
 'Quality check interrupted':['Kontrolli i cilësisë u ndërpre','Contrôle qualité interrompu'],
 'mobile':['Telefon','Téléphone'],'tablet':['Tablet','Tablette'],'desktop':['Kompjuter','Ordinateur']
};
export function mountQualityAudit({document,fetchBatch,onUpdate=()=>{},measure=measurePrivatePage,measureTransfer=measureTransferEdge,titleKey='Full website quality check'}){
 const win=document.defaultView,t=k=>labels[k]?.[document.documentElement.lang==='sq'?0:document.documentElement.lang==='fr'?1:-1]??k;
 const make=(tag,copy)=>{const el=document.createElement(tag);if(copy){el.dataset.qualityCopy=copy;el.textContent=t(copy)}return el};
 const dialog=make('dialog');dialog.className='xsus-full-preview xsus-quality-audit';
 const title=make('h2',titleKey),header=make('header'),close=make('button','Close quality check'),note=make('p','No public website is created. Forms remain disabled.'),status=make('p'),surface=make('div'),stage=make('div');
 header.className='xsus-full-preview-header';close.type='button';status.setAttribute('role','status');status.className='xsus-full-preview-status';surface.className='xsus-full-preview-surface';stage.className='xsus-full-preview-stage';surface.append(stage);header.append(title,close);dialog.append(header,note,status,surface);document.body.append(dialog);
 let active=null,disposed=false,snapshot=null;
 function emit(next){snapshot=next;onUpdate(structuredClone(next))}
 function stop(notify=true){const task=active;if(!task)return;active=null;task.controller.abort();stage.replaceChildren();if(notify&&snapshot?.status==='running'){emit({...snapshot,status:'cancelled',passed:false});status.textContent=t('Quality check interrupted')}}
 function reset(){stop(false);snapshot=null;if(dialog.open)dialog.close();stage.replaceChildren()}
 function closeDialog(){stop(true);if(dialog.open)dialog.close()}
 async function run(task){
  const {id,input,pages,controller,compareBaseline}=task;let stageName='preview-batch',activePath=null;
  try{
   let qualityReceipt=null,smartReceipt=null;const peers=new Map();
   const rememberSmart=payload=>{if(input.smartPublicationId&&payload.smartPreviewReceipt){if(smartReceipt&&smartReceipt!==payload.smartPreviewReceipt)throw Error('Invalid smart publication preview');smartReceipt=payload.smartPreviewReceipt}};
   const batchSize=compareBaseline?2:4;for(let i=0;i<pages.length;i+=batchSize){
    if(active!==task||controller.signal.aborted)throw abortError();
    stageName='preview-batch';const requested=pages.slice(i,i+batchSize);activePath=requested[0];const payload=await fetchBatch(id,{...input,paths:requested});
    if(active!==task||controller.signal.aborted)throw abortError();
    stageName='preview-contract';const batch=checkQualityBatch(payload,id,input,requested);rememberSmart(payload);for(const page of batch)if(page.transfer)peers.set(page.path,page);
    if(compareBaseline&&(payload.comparison!=='saved-source'||!Array.isArray(payload.baseline)))throw Error('Missing design comparison');
    if(!compareBaseline&&(payload.comparison!==undefined||payload.baseline!==undefined))throw Error('Unexpected design comparison');
    const baseline=compareBaseline?checkQualityBatch({...payload,pages:payload.baseline},id,input,requested):null;
    if(input.proposalId&&payload.qualityReceipt){if(qualityReceipt&&qualityReceipt!==payload.qualityReceipt)throw Error('Invalid proposal quality preview');qualityReceipt=payload.qualityReceipt}
    for(const page of batch)for(const device of qualityDevices){
     activePath=page.path;stageName='browser-measurement';
     if(active!==task||controller.signal.aborted)throw abortError();
     status.textContent=t('Checking real private previews…')+' '+page.path+' · '+t(device.name)+' ('+snapshot.rows.length+'/'+snapshot.total+')';
     let before; if(baseline){const original=baseline.find(p=>p.path===page.path);if(!original)throw Error('Missing baseline page');before=await measure({document,stage,surface,html:original.html,device,behavior:original.behavior,signal:controller.signal});if(active!==task||controller.signal.aborted)throw abortError()}
     let measurement=await measure({document,stage,surface,html:page.html,device,behavior:page.behavior,signal:controller.signal});
     if(active!==task||controller.signal.aborted)throw abortError();
     if(page.behavior&&!measurement.behavior&&measurement.status==='passed')measurement={status:'unavailable',issues:['behavior_unavailable'],warnings:[]};
     if(page.transfer?.edges.length){
      const transferChecks=[];
      for(const edge of page.transfer.edges){
       if(!pages.includes(edge.path))throw Error('Unknown transfer peer page');
       let peer=peers.get(edge.path);
       if(!peer){
        const extra=await fetchBatch(id,{...input,paths:[edge.path]});
        if(active!==task||controller.signal.aborted)throw abortError();
        if(input.proposalId&&extra.qualityReceipt){if(qualityReceipt&&qualityReceipt!==extra.qualityReceipt)throw Error('Invalid proposal quality preview');qualityReceipt=extra.qualityReceipt}
        peer=checkQualityBatch(extra,id,input,[edge.path])[0];rememberSmart(extra);peers.set(edge.path,peer);
       }
       stageName='cross-page-measurement';const result=await measureTransfer({document,stage,surface,device,signal:controller.signal},page,edge,peer);
       if(active!==task||controller.signal.aborted)throw abortError();
       if(!checkedTransferResult(result,edge))throw Error('Invalid cross-page measurement');transferChecks.push(result);
      }
      const failed=transferChecks.some(c=>c.failed||c.caseCount!==c.passed);
      measurement={...measurement,transferChecks,...(failed?{status:'failed',issues:[...measurement.issues,'cross_page_transfer_failed']}:{} )};
     }
     emit({...snapshot,rows:[...snapshot.rows,{path:page.path,device:device.name,width:device.width,...measurement,...(before?{baseline:before}:{})}]});
    }
   }
   if(active===task){active=null;const passed=snapshot.rows.length===snapshot.total&&snapshot.rows.every(r=>r.status==='passed')&&(!input.proposalId||!!qualityReceipt)&&(!input.smartPublicationId||!!smartReceipt);emit({...snapshot,status:'complete',passed,...(input.proposalId&&qualityReceipt?{qualityReceipt}:{}),...(input.smartPublicationId&&smartReceipt?{smartPreviewReceipt:smartReceipt}:{})});status.textContent=t('Quality check completed')+' · '+snapshot.rows.filter(r=>r.status==='passed').length+'/'+snapshot.total;stage.replaceChildren();if(dialog.open)dialog.close()}
  }catch{if(active===task){active=null;controller.abort();stage.replaceChildren();emit({...snapshot,status:'failed',passed:false,interruption:{stage:stageName,path:activePath}});status.textContent=t('Quality check interrupted');if(dialog.open)dialog.close()}}
 }
 close.addEventListener('click',closeDialog);dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog()});dialog.addEventListener('close',()=>{if(!dialog.open)stop(true)});
 return Object.freeze({start({id,input,pages,compareBaseline=false}){
  if(disposed||active||!Array.isArray(pages)||!pages.includes('index.html')||pages.length>100||new Set(pages).size!==pages.length||typeof dialog.showModal!=='function')throw Error('Quality check unavailable');
  const controller=new win.AbortController(),task={id,input:{...input},pages:[...pages],controller,compareBaseline:compareBaseline===true};
  active=task;try{dialog.showModal();close.focus();emit({id,signature:JSON.stringify(input),status:'running',passed:false,rows:[],total:pages.length*qualityDevices.length});void run(task)}catch(e){reset();throw e}
 },reset,translate(){for(const el of dialog.querySelectorAll('[data-quality-copy]'))el.textContent=t(el.dataset.qualityCopy)},dispose(){if(disposed)return;disposed=true;reset();dialog.remove()}});
}
