import {mountContentReadiness} from './content-readiness.mjs?v=196';
import {mountPromptHints} from './prompt-hints.mjs?v=181';
import {mountGenerationProgress} from './generation-progress.mjs?v=178';
import {mountStudioJourney} from './studio-journey.mjs?v=170';
import {scenarioCoveragePanel} from './scenario-coverage-view.mjs?v=155';
import {namedArchitecturePanel} from './named-architecture-view.mjs?v=147';
import {mountMonitoringView} from './monitoring-view.mjs?v=138';
import {mountBackupView} from './backup-view.mjs?v=174';
import {galleryPresets} from './gallery-presets.mjs?v=176';
import {renderDevelopmentCycle,savedDevelopmentPanel} from './development-cycle-view.mjs?v=161';
import {renderRepairCycle} from './self-repair-cycle-view.mjs?v=142';
import {renderErrorIntelligence} from './error-intelligence-view.mjs?v=164';
import {integrationMemoryPanel} from './integration-memory-view.mjs?v=123';
import {decisionMemoryPanel} from './decision-memory-view.mjs?v=143';
import {engineeringPlanPanel} from './engineering-plan-view.mjs?v=119';
import {businessIntelligencePanel} from './business-intelligence-view.mjs?v=110';
import {compareDesignRepair} from './design-repair-verification.mjs?v=173';
import {repairComparisonText} from './design-quality-view.mjs?v=173';
import {designQualityText} from './design-quality-view.mjs?v=173';
import {visualSimilarityPanel} from './visual-similarity-view.mjs?v=169';
import {designMemoryPanel} from './design-memory-view.mjs?v=109';
import {collectionRepairLines} from './collection-repair-qa.mjs?v=161';
import {mountCollections} from './collections-view.mjs?v=162';
import {coordinatedEditLines} from './coordinated-edit.mjs?v=187';
import {mountQualityAudit} from './quality-audit-view.mjs?v=173';
import {qualityInput,proposalQualityPassed} from './proposal-quality.mjs?v=173';
import {functionalImpactLines} from './functional-impact.mjs?v=159';
import {studioText,localizeStudio} from './studio-language.mjs?v=199';
import {mountWebsiteOperations} from './operations-view.mjs?v=193';
import {catalogCommandExamples} from './business-editor-view.mjs?v=193';
import {isBusinessCommand} from './business-command-routing.mjs?v=189';
import {mountPublication} from './publication-view.mjs?v=173';
import {mountSeoView} from './seo-view.mjs?v=138';
import {mountVisualEditor} from './visual-editor-view.mjs?v=158';
import {mountVisualIdentity} from './visual-identity-view.mjs?v=195';
import {mountMediaLibrary} from './media-library-view.mjs?v=197';
import {mountPromptPhoto} from './prompt-photo-view.mjs?v=197';
import {isProductEditCommand} from './catalog-product-edit.mjs?v=193';
import {createBrowserPreview} from './browser-preview.mjs?v=158';
import {verifiedArchive} from './archive-export.mjs';
import {modelCopy} from './catalog-models.mjs?v=192';
import {mountWorkspaceView} from './workspace-view.mjs?v=194';
import {websitePresets,presetCopy} from './prompt-presets.mjs?v=177';
import {inferWebsiteLanguage,suggestWebsiteName} from './prompt-language.mjs?v=182';
export function mountUnifiedView({document,container,app,preferences,promptDrafts,navigation,logoClient}={}){
 let initialProject=null,pendingPreview=null;
 try{const id=new URL(document.defaultView.location.href).searchParams.get('project');if(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id??''))initialProject=id}catch{}

 if(!document||!container||!app?.workspace)throw TypeError('Invalid view');
 const t=key=>studioText(document,key);
 const generationProgress=mountGenerationProgress({document});
 const make=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e};
 const root=make('section'),name=make('input'),prompt=make('textarea'),language=make('select'),projects=make('select'),status=make('p'),changes=make('pre'),editor=make('div');
 const promptHints=mountPromptHints({document,prompt});
 let statusKey=null;const setActionStatus=key=>{statusKey=key;status.textContent=t(key)};status.className='studio-action-status';status.tabIndex=-1;name.dataset.hint='Project name (required)';name.maxLength=120;prompt.dataset.hint='Describe your website';prompt.maxLength=12000;root.className='xsus-web-unified';status.setAttribute('role','status');
 for(const [e,label] of [[name,'Project name'],[prompt,'Website instructions'],[language,'Language'],[projects,'Existing project']])e.dataset.labelKey=label;
 for(const l of ['en','sq','fr']){const o=make('option',l);o.value=l;language.append(o)}
 const buttons={};for(const label of ['Generate','Refresh projects','Open project','Save current project','Move project to trash','Restore project','Propose changes','Accept proposal','Reject proposal','Download current ZIP']){const b=make('button',label);b.type='button';b.dataset.copy=label;buttons[label]=b}
 const nav=make('nav'),projectPanel=make('section'),intelligence=make('section');
 const panes=[['Projects',projectPanel],['Intelligence',intelligence],['Workspace',editor]];
 root.classList.add('studio-v2');nav.className='studio-tabs';nav.dataset.labelKey='Studio panels';
 function selectPanel(active){for(const [label,panel] of panes){
   panel.dataset.active=String(active===label);
   nav.querySelector('[data-tab="'+label+'"]').setAttribute('aria-pressed',String(active===label));
 }}
 for(const [label,panel] of panes){
   panel.className='studio-panel';panel.dataset.labelKey=label;
   const heading=make('h2',label);heading.dataset.copy=label;panel.append(heading);
   const tab=make('button',label);tab.type='button';tab.dataset.copy=label;tab.dataset.tab=label;
   tab.addEventListener('click',()=>selectPanel(label));nav.append(tab);
 }
 const projectOptions=make('details'),projectSearch=make('input'),projectCount=make('p'),projectTitle=make('summary','My projects'),trashPanel=make('details'),trashTitle=make('summary','Trash'),trashProjects=make('select'),emptyTrash=make('p','No projects in trash.');
 projectOptions.className='studio-project-options';projectSearch.type='search';projectSearch.className='studio-project-search';projectSearch.dataset.labelKey='Search saved projects';projectSearch.dataset.hint='Search saved projects';projectSearch.maxLength=120;projectCount.className='studio-project-count';projectCount.setAttribute('role','status');projectTitle.dataset.copy='My projects';trashPanel.className='studio-project-trash';trashTitle.dataset.copy='Trash';trashProjects.dataset.labelKey='Deleted project';emptyTrash.dataset.copy='No projects in trash.';
 buttons['Save current project'].className='studio-project-save';buttons['Move project to trash'].className='studio-project-delete';
 trashPanel.append(trashTitle,trashProjects,buttons['Restore project'],emptyTrash);
 projectOptions.append(projectTitle,projectSearch,projectCount,projects,buttons['Open project'],buttons['Save current project'],buttons['Move project to trash'],buttons['Refresh projects'],trashPanel);projectPanel.append(projectOptions);
 const archivePanel=make('details'),archiveTitle=make('summary','Project archive storage'),archiveHelp=make('p','Lossless compression keeps the original ZIP, projects, versions and trash. Up to 16 archives per step.'),archiveUsage=make('p'),archiveCheck=make('button','Check archive storage'),archiveOptimize=make('button','Optimize archives');
 archivePanel.className='studio-project-trash';archiveTitle.dataset.copy='Project archive storage';archiveHelp.dataset.copy=archiveHelp.textContent;archiveCheck.dataset.copy='Check archive storage';archiveCheck.type=archiveOptimize.type='button';archiveUsage.setAttribute('role','status');
 archivePanel.append(archiveTitle,archiveHelp,archiveCheck,archiveUsage,archiveOptimize);archivePanel.hidden=typeof app.storageUsage!=='function'||typeof app.optimizeStorage!=='function';projectOptions.append(archivePanel);
 let archiveState=null,archiveCursor=null;
 function checkedStorage(result,optimization=false){
  if(!result||!['usedBytes','limitBytes','fileCount',...(optimization?['beforeBytes','savedBytes','optimized','scanned','failed','skipped','remaining']:[])].every(k=>Number.isSafeInteger(result[k])&&result[k]>=0)||result.limitBytes<1||optimization&&(result.optimized+result.skipped+result.failed!==result.scanned||result.scanned>16||result.savedBytes!==result.beforeBytes-result.usedBytes||result.remaining>0&&!/^[a-f0-9-]{36}$/.test(result.next??'')||result.remaining===0&&result.next!==null))throw Error('Invalid storage response');
  return result
 }
 function renderArchive(){
  archiveOptimize.textContent=t(archiveCursor?'Continue optimization':'Optimize archives');
  archiveOptimize.disabled=archiveCheck.disabled=busy||app.workspace.snapshot().busy;
  if(!archiveState)return;
  const n=bytes=>(bytes/1000000).toFixed(2)+' MB',r=archiveState;
  archiveUsage.textContent=t('Archive usage')+': '+n(r.usedBytes)+' / '+n(r.limitBytes)+' · '+t('Available account archive space')+': '+n(Math.max(0,r.limitBytes-r.usedBytes))+(r.scanned===undefined?'':' · '+t('Saved this step')+': '+n(r.savedBytes)+' · '+t('Archives optimized')+': '+r.optimized+' · '+t('Unchanged or skipped')+': '+r.skipped+' · '+t('Archives that could not be optimized')+': '+r.failed+' · '+t('Remaining in this pass')+': '+r.remaining);
 }
 archiveCheck.addEventListener('click',()=>run(async()=>{archiveState=checkedStorage(await app.storageUsage());if(!disposed)renderArchive()}));
 archiveOptimize.addEventListener('click',()=>run(async()=>{const r=checkedStorage(await app.optimizeStorage(archiveCursor),true);if(disposed)return;archiveState=r;archiveCursor=r.next;renderArchive()}));
 if(!app.manageProject){buttons['Save current project'].hidden=buttons['Move project to trash'].hidden=trashPanel.hidden=true}
 const advanced=make('details');advanced.className='studio-advanced';
 const advancedTitle=make('summary','More options');advancedTitle.dataset.copy='More options';
 const lastRequest=make('details'),lastRequestTitle=make('summary','Last successful instruction'),lastRequestText=make('pre');
 lastRequest.className='studio-last-request';lastRequest.hidden=true;lastRequestTitle.dataset.copy='Last successful instruction';lastRequest.append(lastRequestTitle,lastRequestText);
 const startingIdea=make('details'),startingIdeaTitle=make('summary','Unsubmitted starting idea'),startingIdeaText=make('pre');
 startingIdea.className='studio-last-request';startingIdea.hidden=true;startingIdeaTitle.dataset.copy='Unsubmitted starting idea';startingIdea.append(startingIdeaTitle,startingIdeaText);
 const projectDrafts=promptDrafts??new Map(),submittedRequests=new Map();let submittedProposal=null;
 prompt.value=projectDrafts.get(null)??'';
 const draftNotice=make('small');draftNotice.className='studio-draft-notice';draftNotice.setAttribute('role','status');draftNotice.hidden=true;
 const rememberDraft=(id,value)=>{if(value.trim())projectDrafts.set(id,value);else projectDrafts.delete(id)};
 const renderDraftNotice=(id)=>{const pendingText=projectDrafts.isPersisted?.(id)&&prompt.value===projectDrafts.get(id);draftNotice.hidden=!pendingText;draftNotice.textContent=pendingText?t('Instruction draft kept in this tab. It is not applied to the saved project.'):''};

 const review=make('section'),reviewHeading=make('h3','Review proposed changes'),reviewNotice=make('p','Current website is unchanged until you accept.'),proposalPages=make('select'),proposalSurface=make('div');review.className='studio-proposal-review';review.hidden=true;reviewHeading.dataset.copy='Review proposed changes';reviewNotice.dataset.copy='Current website is unchanged until you accept.';proposalPages.dataset.labelKey='Proposal preview';proposalSurface.className='studio-proposal-preview';const developmentPanel=make('section');developmentPanel.className='studio-pub-stage';developmentPanel.hidden=true;const repairCyclePanel=make('section');repairCyclePanel.className='studio-pub-stage';repairCyclePanel.hidden=true;const proposalErrorPanel=make('section');proposalErrorPanel.className='studio-pub-stage';proposalErrorPanel.hidden=true;const proposalQualityStatus=make('p'),proposalQualityRetry=make('button','Retry proposal verification');proposalQualityStatus.setAttribute('role','status');proposalQualityStatus.hidden=true;proposalQualityRetry.type='button';proposalQualityRetry.dataset.copy='Retry proposal verification';proposalQualityRetry.hidden=true;review.append(reviewHeading,reviewNotice,changes,proposalQualityStatus,developmentPanel,repairCyclePanel,proposalErrorPanel,proposalQualityRetry,proposalPages,proposalSurface,buttons['Accept proposal'],buttons['Reject proposal']);
 const history=make('details'),historyTitle=make('summary','Version history'),savedVersions=make('select'),restore=make('button','Restore selected version');history.className='studio-version-history';historyTitle.dataset.copy='Version history';savedVersions.dataset.labelKey='Saved version';restore.type='button';restore.dataset.copy='Restore selected version';history.append(historyTitle,savedVersions,restore);advanced.append(advancedTitle,lastRequest,startingIdea,history);
 buttons['Propose changes'].className='studio-edit-button';buttons['Propose changes'].hidden=true;
 const assistantHelp=make('details'),assistantTitle=make('summary','Examples of changes'),assistantIntro=make('p','Use the exact page, section or card name and write the text you want. Review before accepting.');
 assistantHelp.className='studio-assistant-help';assistantHelp.hidden=true;assistantTitle.dataset.copy='Examples of changes';assistantIntro.dataset.copy='Use the exact page, section or card name and write the text you want. Review before accepting.';
 const exampleList=make('ul');for(const key of ['Visual changes on multiple pages:\nMotion on page "Home": none\nMotion on page "Contact": lively','Add a calculator "Ticket cost" on page "Home" with fields "Number of tickets" and "Price per ticket", multiply them and show result "Total".','Add a table "Tickets" on page "Home" with columns "Type" and "Price" and rows "Adult" with "12 EUR", "Child" with "5 EUR".','Add FAQ "Visitor questions" on page "Home" with question "Where are tickets?" and answer "At reception".','Add a contact form "Ask us" on page "Home".','Add a package selector "Packages" on page "Home" with options "Basic" with "20 EUR" and "Plus" with "35 EUR".','Change the details of option "Plus" in package selector "Packages" to "40 EUR".','Add option "Friends" to step "Group" in guide "Visit planner" on page "Visits".','On pages "Home" and "Visits", add option "Friends" to step "Group" in guide "Visit planner".','Change the heading on page Home to "Welcome"','Add a section "Information" on page Home: "Your text"','Rename page "Contact" to "Contact us"','Change the text of the card "Card name" on page Home to "Your text"','Make text larger; round the buttons','Change design style to minimalist','Redesign only page "Home" with cinematic style, panoramic layout, serif typography and centered navigation.','Redesign the whole website with minimalist style, dark theme and no animations.','Redesign this page with image on the left and spacious spacing.','Make the website more elegant','Move section "About" before section "Services"','Rename section "About" to "Our story"','Change the text of section "About" to "Your text"','Add card "New service" in section "Services": "Your text"','Add page "Visits": "Your text"','Add there a section "Information": "Your text"','Move page "Visits" before page "Contact"','Link button "Discover more" on page Home to page "Visits"','Add button "Book now" on page "Home", in section "Welcome", linking to page "Reservations"','Make button "Book now" on page "Home" outline','Move button "Book now" on page "Home" to section "Welcome" below the heading','Remove button "Book now" from page "Home"','Create submenu "Studio" with pages "About", "Services"','Rename submenu "Studio" to "Our studio"','Remove submenu "Our studio" keeping the pages','Use compact menu','Use expanded menu','Change its text to "New text"','Make it more elegant','Make it two columns','Enable subtle animations','Set section "Items" on page Home to two columns','Replace "Old text" with "New text" on page Home','Move card "Second" before card "First" on page Home','Duplicate card "First" as "New card"','Remove card "New card"','Add paragraph to section "About": "Your text"','Remove section "About" on page Home','Edit program "Quote" on page "Home": Change formula of "Tax" to "Subtotal times 10%"; Set layout to one column.','In tool "Quote", change formula of "Total" to "Base + 12"; On page "Prices", add a section "Notice": "Updated estimate".','Change the formula of calculator "Estimate" to "hours * rate + materials"','Change its formula to "hours * rate + materials + 10"','Increase the total of calculator Estimate by 10%','Reduce its total by 5%','Apply a ten percent discount in calculator Estimate when hours are at least five hours','Replace the rule with a 10% discount in calculator Estimate when hours are at least five hours and rate is at least twenty','Apply a surcharge of 5 EUR in calculator Estimate when hours are below five or rate is at least twenty','On pages "Home" and "Visits", add a section "Notice": "Please check opening hours."; Make pages "Home" and "Visits" more elegant.','On all pages except "Contact", make them more minimalist.','Change its threshold to seven point five hours','Change its condition to eight hours or less','Change its discount to fifteen percent','Apply a 10% discount in calculator Estimate when hours are at least 5','Replace the rule with a 10% discount in calculator Estimate when hours are at least 5','Change the threshold of calculator Estimate to 6','Change its discount to 15%','Add a surcharge of 5 EUR to calculator Estimate when hours are below 3','Add field "delivery" with label "Delivery" to calculator "Estimate" and formula "hours * rate + materials + delivery"','Remove field "delivery" from calculator "Estimate" and formula "hours * rate + materials"','Add entry Maps with category History and description Old maps to list Exhibitions','Add entry "Maps" with category "History" and description "Old maps" to list "Exhibitions"','Change the description of entry "Maps" in this list to "Maps and plans"','Rename category "History" in list "Exhibitions" to "Heritage"','Change page size in list "Exhibitions" to 3','Move entry "Coins" before entry "Paintings" in this list','Disable pagination in this list','Remove entry "Maps" from list "Exhibitions"','FAQ component: Visitor questions\nQuestion: Are reservations required? | Contact the owner.\nComponent page: Home','Comparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nComponent page: Home','Contact component: Ask us\nComponent page: Home','Enable sorting in table Tickets','Make FAQ Visitor questions open only one question at a time','Change cell "Price" in row "Adult" of table Tickets to "12 EUR"','Check and repair website errors','Repair visual issues on page "Home": overflow, clipping, targets, navigation.']){const item=make('li',key);item.dataset.copy=key;if(key.includes('\n'))item.style.whiteSpace='pre-line';exampleList.append(item)}
 const inlineExampleItems=catalogCommandExamples('en').map(()=>make('li'));exampleList.prepend(...inlineExampleItems);
 const contextHelp=make('p','Follow-up changes remember the last accepted page, section or card on this device.');contextHelp.dataset.copy='Follow-up changes remember the last accepted page, section or card on this device.';assistantHelp.append(assistantTitle,assistantIntro,contextHelp,exampleList);
 const memoryPanel=make('details'),memoryTitle=make('summary','Project analysis and memory'),memoryBody=make('div');memoryPanel.className='studio-project-memory';memoryPanel.hidden=true;memoryTitle.dataset.copy='Project analysis and memory';memoryPanel.append(memoryTitle,memoryBody);advanced.append(memoryPanel);
 const repairButton=make('button','Check and propose repairs');repairButton.type='button';repairButton.dataset.copy='Check and propose repairs';repairButton.hidden=true;advanced.append(repairButton);
 const clarification=make('div'),clarificationHeading=make('strong','Clarification needed'),clarificationList=make('ul');clarification.className='studio-clarification';clarification.hidden=true;clarification.setAttribute('role','status');clarificationHeading.dataset.copy='Clarification needed';clarification.append(clarificationHeading,clarificationList);
 const contextRow=make('aside'),contextLabel=make('small'),clearContext=make('button','Clear context');contextRow.className='studio-edit-context';contextRow.hidden=true;clearContext.type='button';clearContext.dataset.copy='Clear context';contextRow.append(contextLabel,clearContext);
 const operationLabels={'program-natural-decision':'Change conditional business rule','program-natural-formula':'Change business formula','program-natural-threshold':'Change condition threshold','program-tier-rate':'Change tier rate','program-tier-threshold':'Change tier threshold','program-memory-restore':'Recall saved program settings','program-range':'Change input range','program-option-value':'Change option value','program-option-add':'Add program option','program-option-remove':'Remove program option','program-option-rename':'Rename program option','program-percent':'Change program percentage','program-relative':'Scale existing result','program-link-create':'Connect programs across pages','program-link-map':'Change cross-page field mapping','program-link-peer':'Update linked program','program-unlink':'Remove cross-page transfer','program-formula':'Change program formula','program-add-output':'Add program result','program-add-input':'Add program input','program-remove-output':'Remove program result','program-remove-input':'Remove program input','program-rename-output':'Rename program result','program-rename-input':'Rename program input','program-move-output':'Reorder program result','program-title':'Rename program','program-layout':'Change program layout','add-calculator':'Add calculator','component-faq-mode':'Change FAQ behavior','component-table-sort':'Change table sorting','component-table-add-row':'Add table row','component-table-remove-row':'Remove table row','component-table-cell':'Change table cell','component-faq-add':'Add FAQ question','component-faq-answer':'Change FAQ answer','component-faq-remove':'Remove FAQ question','add-faq-component':'Add FAQ component','add-table-component':'Add comparison table','add-contact-component':'Add contact component','add-choice-component':'Add option selector','add-wizard-component':'Add step-by-step guide','add-configurator-component':'Add package configurator','component-choice-add':'Add selector option','component-choice-detail':'Change selector details','component-choice-remove':'Remove selector option','component-wizard-option-add':'Add guide option','component-wizard-option-remove':'Remove guide option','component-wizard-option-rename':'Rename guide option','component-wizard-step-add':'Add guide step','component-wizard-step-remove':'Remove guide step','component-wizard-step-rename':'Rename guide step','component-configurator-base':'Change configurator base price','component-configurator-price':'Change configurator option price','component-configurator-add':'Add configurator option','component-configurator-remove':'Remove configurator option','component-configurator-rename':'Rename configurator option','component-configurator-limits':'Change configurator selection limits','component-wizard-step-move':'Reorder guide step','filter-add-entry':'Add filter entry','filter-remove-entry':'Remove filter entry','filter-edit-title':'Rename filter entry','filter-edit-category':'Change filter entry category','filter-edit-description':'Change filter entry description','filter-rename-category':'Rename filter category','filter-pagination':'Change list pagination','filter-reorder-entry':'Reorder list entry','add-filter-list':'Add interactive filter list','calculation-formula':'Change calculator formula','calculation-rule':'Change calculation rule','calculation-input-label':'Rename calculator input','calculation-add-input':'Add calculator input','calculation-remove-input':'Remove calculator input','calculation-result-label':'Change calculator result label',palette:'Change palette',accent:'Change accent',gallery:'Add gallery', 'add-page':'Add page',headline:'Change heading',text:'Change text',title:'Change title','legacy-title':'Change title','card-text':'Edit card text','card-title':'Rename card','card-style':'Change card design','section-style':'Change section design','add-card':'Add content card','section-text':'Edit section text','add-section':'Add section','rename-page':'Rename page','move-page':'Reorder page navigation','link-button':'Change button destination','button-label':'Change button label','add-button':'Add navigation button','style-button':'Style navigation button','move-button':'Move navigation button','remove-button':'Remove navigation button','menu-group':'Create submenu','menu-rename':'Rename submenu','menu-ungroup':'Remove submenu, keep pages','menu-compact':'Change menu layout','page-style':'Change page design','creative-redesign':'Creative redesign','visual-repair':'Visual repair','rename-section':'Rename section','move-section':'Move section','section-layout':'Change section layout','replace-copy':'Replace paragraph text','move-card':'Reorder content card','remove-card':'Remove content card','duplicate-card':'Duplicate content card','add-paragraph':'Add paragraph','remove-section':'Remove section','repair-metadata':'Repair page metadata','repair-link':'Repair internal links','repair-resource':'Reconnect existing resources','repair-accessibility':'Repair accessibility references','repair-calculation-runtime':'Restore known calculator runtime','repair-calculation-program':'Restore verified calculator formula','repair-generated-code':'Repair generated code','repair-filter-runtime':'Restore known filter runtime','repair-table-sort-runtime':'Restore known table sorting runtime',style:'Change design'};
 const promptSettings=make('details');promptSettings.className='studio-prompt-settings';const settingsTitle=make('summary','Project settings');settingsTitle.dataset.copy='Project settings';promptSettings.append(settingsTitle,name,language);

 const presetGroup=make('div'),presetTitle=make('p'),presetList=make('div');
 presetGroup.className='studio-presets';presetGroup.setAttribute('role','group');presetList.className='studio-preset-list';presetGroup.append(presetTitle,presetList);
 let lastPreset=null,lastPresetText='';
 const uiLocale=()=>Object.hasOwn(presetCopy,document.documentElement.lang)?document.documentElement.lang:'en';
 function selectPreset(preset){
   if(buttons.Generate.disabled||app.workspace.snapshot().id)return;
   if(prompt.value.trim()&&prompt.value!==lastPresetText&&!document.defaultView.confirm(presetCopy[uiLocale()].replace))return;
   const locale=languageExplicit?language.value:uiLocale();const selected=Object.hasOwn(preset.prompt,locale)?locale:uiLocale();
   prompt.value=preset.prompt[selected];lastPreset=preset.id;lastPresetText=prompt.value;language.value=selected;
   prompt.dispatchEvent(new document.defaultView.Event('input',{bubbles:true}));prompt.focus();render();
 }
 const presetButtons=websitePresets.map(preset=>{
  const button=make('button'),label=make('span'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
  button.type='button';button.className='studio-preset';button.dataset.preset=preset.id;button.setAttribute('aria-pressed','false');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',preset.icon);svg.append(path);button.append(svg,label);presetList.append(button);
  button.addEventListener('click',()=>{
   if(button.disabled||app.workspace.snapshot().id)return;
   selectPreset(preset);
  });
  return {preset,button,label};
 });
 const gallery=document.getElementById('studio-gallery');
 const galleryBindings=[...(gallery?.querySelectorAll('[data-gallery-preset]')??[])].flatMap(link=>{
  const model=galleryPresets.find(x=>x.id===link.dataset.galleryPreset);if(!model)return [];
  const fallback=link.getAttribute('href');
  const use=e=>{e.preventDefault();selectPreset(model)};
  link.setAttribute('href','#xsus-ai-workspace');link.addEventListener('click',use);
  return [{link,model,fallback,use}];
 });
 function renderGallery(s){
  if(gallery)gallery.hidden=!!s.id;
  for(const {link} of galleryBindings)link.setAttribute('aria-disabled',String(buttons.Generate.disabled||!!s.id));
 }
 function disposeGallery(){if(gallery)gallery.hidden=false;for(const {link,fallback,use} of galleryBindings){link.removeEventListener('click',use);link.removeAttribute('aria-disabled');if(fallback===null)link.removeAttribute('href');else link.setAttribute('href',fallback)}}
 // Only refresh an untouched quick-start example; never replace typed edits or gallery prompts.
 function exactQuickPreset(){return websitePresets.find(p=>Object.values(p.prompt).includes(prompt.value))}
 function refreshQuickPresetLanguage(locale){
  const preset=exactQuickPreset();if(!preset||!Object.hasOwn(preset.prompt,locale)||app.workspace.snapshot().id||buttons.Generate.disabled)return;
  language.value=locale;lastPreset=preset.id;lastPresetText=preset.prompt[locale];if(prompt.value!==lastPresetText){prompt.value=lastPresetText;prompt.dispatchEvent(new document.defaultView.Event('input',{bubbles:true}))}
 }
 function translatePresets(){const lang=uiLocale();presetTitle.textContent=presetCopy[lang].heading;presetGroup.setAttribute('aria-label',presetCopy[lang].heading);for(const {preset,label} of presetButtons)label.textContent=preset.label[lang]}
 prompt.addEventListener('input',()=>{rememberDraft(app.workspace.snapshot().id,prompt.value);renderDraftNotice(app.workspace.snapshot().id);for(const {preset,button} of presetButtons)button.setAttribute('aria-pressed',String(lastPreset===preset.id&&prompt.value===lastPresetText))});
 intelligence.append(prompt,draftNotice,promptSettings,buttons.Generate,generationProgress.root,buttons['Propose changes'],presetGroup,clarification,contextRow,assistantHelp,review,advanced);
 const editorOptions=make('details');editorOptions.className='studio-editor-options';const exportTitle=make('summary','Export website');exportTitle.dataset.copy='Export website';editorOptions.append(exportTitle,buttons['Download current ZIP']);editor.append(editorOptions);
 intelligence.classList.add('studio-intelligence');editor.classList.add('studio-editor');projectPanel.classList.add('studio-projects');root.append(nav,status,intelligence,projectPanel,editor);container.append(root);selectPanel('Intelligence');
 let catalog=new Map(),trashedCatalog=new Map(),publication=null,backupView=null,monitoringView=null;
 let draft=false,mediaBusy=false,photoBusy=false,visualBusy=false,visualDraft=false,visualEditorBusy=false,seoBusy=false,busy=false,disposed=false,proposalView=null,proposalKey=null,historyKey=null;
 const view=mountWorkspaceView({document,container:editor,workspace:app.workspace,app,onDraftChange(value){draft=value;render()},onPreviewPageChange(id,path){if(!disposed&&app.workspace.snapshot().id===id)navigation?.remember(id,path)},onCatalogModels({id,revision,prompt:text}){const s=app.workspace.snapshot();if(disposed||s.id!==id||s.revision!==revision||s.dirty||s.busy||s.proposal||busy||draft||mediaBusy||photoBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy)return;
 if(prompt.value.trim()&&prompt.value!==text&&!document.defaultView.confirm((modelCopy[uiLocale()]??modelCopy.en).replace))return;
 prompt.value=text;prompt.dispatchEvent(new document.defaultView.Event('input',{bubbles:true}));selectPanel('Intelligence');focusControl(prompt);
 }});
 const collections=mountCollections({document,container:editor,app,onOpenPage:path=>{if(!draft&&!visualDraft&&!busy){selectPanel('Workspace');view.previewPath(path)}}});
 const inlineBusiness=make('div');inlineBusiness.className='studio-inline-business';inlineBusiness.hidden=true;intelligence.insertBefore(inlineBusiness,assistantHelp);
 const operations=mountWebsiteOperations({document,container:editor,app,inlineContainer:inlineBusiness,onMutation:()=>{publication.refresh?.();void view.refreshCatalog()},
  isInlineBlocked:()=>busy||draft||mediaBusy||photoBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy||photo?.hasAttachment()===true||app.workspace.snapshot().busy||app.workspace.snapshot().dirty||!!app.workspace.snapshot().proposal,
  runInlineApply:fn=>run(fn),onInlineSaved({id,prompt:request}){if(disposed||app.workspace.snapshot().id!==id)return;submittedRequests.set(id,request);if(prompt.value===request){projectDrafts.delete(id);prompt.value=''}render()}
 });
 prompt.addEventListener('input',()=>operations.clearInline());
 publication=mountPublication({document,container:editor,app,hasDraft:()=>draft||visualDraft,isBlocked:()=>busy||mediaBusy||photoBusy||visualBusy||visualEditorBusy||seoBusy,onVisualRepair:command=>{prompt.value=command;void run(()=>app.workspace.prepare(command))}});
 backupView=mountBackupView({document,container:editor,app,hasDraft:()=>draft||visualDraft,isBlocked:()=>busy||mediaBusy||photoBusy||visualBusy||visualEditorBusy||seoBusy});
 monitoringView=mountMonitoringView({document,container:editor,app,isBlocked:()=>busy||mediaBusy||photoBusy||visualBusy||visualEditorBusy||seoBusy});
 let visual=null,visualEditor=null,seo=null,media=null,photo=null;
 const updateSourceLock=()=>view.setLocked(busy||mediaBusy||photoBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy);
 visual=mountVisualIdentity({document,container:editor,workspace:app.workspace,isBlocked:()=>draft||busy||mediaBusy||photoBusy||visualDraft||visualEditorBusy||seoBusy,onBusy(value){visualBusy=value;updateSourceLock();render()}});

 media=mountMediaLibrary({document,container:editor,app,logoClient,isBlocked:()=>draft||busy||photoBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy,onBusy(value){mediaBusy=value;updateSourceLock();render()}});
 photo=mountPromptPhoto({document,container:intelligence,prompt,app,isBlocked:()=>draft||busy||mediaBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy,onBusy(value){photoBusy=value;updateSourceLock();render()},onChanged(){render()},onApplied(path,request,id,kind){
  if(disposed||app.workspace.snapshot().id!==id)return;
  submittedRequests.set(id,request);if(prompt.value===request){projectDrafts.delete(id);prompt.value=''}
  view.previewPath(path);navigation?.remember(id,view.currentPreviewPath());render();media.invalidate?.();if(kind==='product'){operations.refreshAfterExternalMutation?.();publication.refresh?.();void view.refreshCatalog()}
 }});
 visualEditor=mountVisualEditor({document,container:editor,workspace:app.workspace,isBlocked:()=>draft||busy||mediaBusy||photoBusy||visualBusy||seoBusy,onDraftChange(value){visualDraft=value;updateSourceLock();render()},onBusy(value){visualEditorBusy=value;updateSourceLock();render()}});
 seo=mountSeoView({document,container:editor,workspace:app.workspace,intelligence:app.seoIntelligence,isBlocked:()=>draft||busy||mediaBusy||photoBusy||visualBusy||visualDraft||visualEditorBusy,onBusy(value){seoBusy=value;updateSourceLock();render()}});
 // Move the existing preview, not a second preview instance, above the advanced panels.
 const previewRoot=editor.querySelector('.xsus-web-workspace');
 editor.insertBefore(previewRoot,editorOptions);
 previewRoot.classList.add('studio-primary-preview');previewRoot.tabIndex=-1;
 const publicationRoot=editor.querySelector('.studio-publication');
 const contentReview=mountContentReadiness({document,container:editor,onRealCheck:()=>{if(publicationRoot&&!publicationRoot.hidden){publicationRoot.open=true;focusControl(publicationRoot.querySelector('summary'))}},onOpen:path=>{if(!draft&&!visualDraft&&!busy){selectPanel('Workspace');if(view.previewPath(path))focusControl(previewRoot)}}});
 editor.insertBefore(contentReview.root,publicationRoot);
 const focusControl=element=>{if(!element||element.hidden)return;try{element.focus({preventScroll:true})}catch{element.focus?.()}element.scrollIntoView?.({block:'start',behavior:'auto'})};
 reviewHeading.tabIndex=-1;
 const journey=mountStudioJourney({document,t,onEdit(){focusControl(prompt)},onReview(){focusControl(reviewHeading)},onPreview(){selectPanel('Workspace');focusControl(previewRoot)},onPublish(){if(publicationRoot&&!publicationRoot.hidden){publicationRoot.open=true;focusControl(publicationRoot.querySelector('summary'))}},onProjects(){projectOptions.open=true;focusControl(projectSearch)}});
 journey.root.tabIndex=-1;root.insertBefore(journey.root,status);
 const quotaAction=make('button','Find my projects');quotaAction.type='button';quotaAction.dataset.copy='Find my projects';quotaAction.className='studio-quota-action';quotaAction.hidden=true;let quotaBlocked=false;
 quotaAction.addEventListener('click',()=>{projectOptions.open=true;if(!archivePanel.hidden){archivePanel.open=true;focusControl(archiveCheck)}else focusControl(projectSearch)});
 root.insertBefore(quotaAction,intelligence);

 // Name filtering is local to the authenticated catalog. No fuzzy matching
 // may select a destructive-action target that is not visibly selected.
 const foldProject=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
 function filterProjects(preferred=[]){
  const query=foldProject(projectSearch.value),matches=Array.from(catalog).filter(([,item])=>foldProject(item.name).includes(query));
  const previous=projects.value;
  projects.replaceChildren(...matches.map(([id,item])=>{const o=make('option',item.name);o.value=id;return o}));
  for(const id of [...preferred,previous])if(matches.some(([key])=>key===id)){projects.value=id;break}
  projectCount.textContent=matches.length?t('Saved projects found')+': '+matches.length+'/'+catalog.size:t(query?'No matching saved projects.':'No saved projects yet.');
 }
 projectSearch.addEventListener('input',()=>{filterProjects();render()});
 function renderProposal(s){
  review.hidden=!s.proposal;
  if(!s.proposal){proposalView?.dispose();proposalView=null;proposalKey=null;proposalPages.replaceChildren();return}
  const key=JSON.stringify([s.id,s.revision,s.proposal.files]);if(key===proposalKey)return;
  proposalView?.dispose();proposalView=null;proposalKey=key;proposalPages.replaceChildren();proposalSurface.replaceChildren();
  try{const pages=Object.keys(s.proposal.files).filter(p=>/\.html$/.test(p)).sort();
   const changedPaths=new Set(s.proposal.changes.filter(c=>c.operation!=='remove').map(c=>c.path));
   const first=s.proposal.operations?.find(o=>pages.includes(o.path)&&changedPaths.has(o.path))?.path??s.proposal.changes.find(c=>c.operation==='add'&&c.path.endsWith('.html'))?.path??s.proposal.changes.find(c=>c.operation==='update'&&c.path.endsWith('.html'))?.path??'index.html';
   proposalView=createBrowserPreview({document,container:proposalSurface,files:s.proposal.files,onNavigate(path){proposalPages.value=path},initialPage:first,initialDevice:document.defaultView.matchMedia?.('(max-width:640px)').matches?'mobile':'desktop',calculatorPreview:!!s.proposal.qualityVerification||s.proposal.operations?.some(o=>(o.kind==='add-calculator'||o.kind.startsWith('calculation-')||o.kind==='repair-calculation-runtime'))===true,filterPreview:!!s.proposal.qualityVerification||s.proposal.operations?.some(o=>o.kind==='add-filter-list'||o.kind==='repair-filter-runtime'||o.kind.startsWith('filter-'))===true,componentPreview:!!s.proposal.qualityVerification||s.proposal.operations?.some(o=>(o.kind.startsWith('component-')||o.kind==='add-wizard-component'||o.kind==='add-configurator-component'||o.kind==='repair-table-sort-runtime'))===true});
   proposalPages.replaceChildren(...proposalView.initial.pages.map(p=>{const o=make('option',p);o.value=p;return o}));proposalPages.value=first;proposalSurface.querySelector('iframe').title=t('Proposal preview');
  }catch{proposalSurface.textContent=t('Preview unavailable')}
 }
 proposalPages.addEventListener('change',()=>proposalView?.select(proposalPages.value));
 async function refreshHistory(){const s=app.workspace.snapshot();if(!s.id||typeof app.workspace.history!=='function')return;const versions=await app.workspace.history();if(disposed)return;const now=app.workspace.snapshot();if(now.id!==s.id||now.revision!==s.revision)return;savedVersions.replaceChildren(...versions.map(n=>{const o=make('option',t('Saved · Version')+' '+n);o.value=String(n);o.disabled=n===s.revision;return o}));savedVersions.value=String(versions.find(n=>n<s.revision)??'');historyKey=s.id+':'+s.revision;}
 const memoryFeatureNames={contact:'Contact forms',booking:'Reservations',catalog:'Catalog',orders:'Order requests',payments:'Online payments',gallery:'Gallery',announcements:'Announcements',ticketSales:'Ticket sales',pasta:'Pasta',pizza:'Pizza',desserts:'Desserts'};
 function renderMemory(s){
  const m=s.memory;memoryPanel.hidden=!m||!s.id;if(!m){memoryBody.replaceChildren();return}
  const a=m.analysis,summary=make('p',t('Saved version')+' '+m.revision+' · '+a.pageCount+' '+t('Pages')+' · '+a.sectionCount+' '+t('Sections')+' · '+a.cardCount+' '+t('Cards')+' · '+a.linkCount+' '+t('Internal links'));
  const check=make('p',t(a.valid?'Saved structure passed static checks':'Saved structure needs review')+' · '+a.issueCount+' '+t('Issues'));const list=make('ul');
  for(const p of a.pages){list.append(make('li',p.title+' ('+p.path+') · '+p.sectionCount+' '+t('Sections')+' · '+p.cardCount+' '+t('Cards')+(p.sections.length?' — '+p.sections.join(', '):'')))}
  const available=[...Object.entries(a.features).filter(([,v])=>v).map(([k])=>t(memoryFeatureNames[k])),...Object.entries(a.community).filter(([,v])=>v).map(([k])=>t(k==='events'?'Events':'Support'))];
  const features=make('p',t('Website functions in saved source')+': '+(available.join(' · ')||t('None')));
  const excluded=make('p',t('Excluded functions')+': '+(a.excluded.map(k=>t(memoryFeatureNames[k]??k)).join(' · ')||t('None')));
  const change=m.lastChange,changeLabel={generated:'Website generated',manual:'Manual source save','targeted-edit':'Accepted AI changes','replacement-draft':'Accepted website replacement',restore:'Restored version'}[change?.kind];
  const last=make('p',t('Last saved change')+': '+(changeLabel?t(changeLabel)+(change?.restoredFrom?' '+change.restoredFrom:'')+(change?.operations.length?' · '+change.operations.map(o=>t(operationLabels[o.kind]??'Proposed change')).join(', '):''):t('No recorded change')));
  const nodes=[summary,check,features,excluded,last,list];const integration=integrationMemoryPanel(document,a.integrations,t);if(integration)nodes.splice(2,0,integration);const decisions=decisionMemoryPanel(document,m.decisionMemory,t,operationLabels,document.documentElement.lang);if(decisions)nodes.splice(2,0,decisions);const design=designMemoryPanel(document,a.designMemory,m.revision);if(design)nodes.splice(2,0,design);const similarity=visualSimilarityPanel(document,a.visualSimilarity);if(similarity)nodes.splice(3,0,similarity);
  const named=namedArchitecturePanel(document,a.namedArchitecture,t);if(named)nodes.splice(2,0,named);
  const engineering=engineeringPlanPanel(document,a.engineeringPlan,t);if(engineering)nodes.splice(2,0,engineering);
  const scenario=scenarioCoveragePanel(document,a.scenarioCoverage,t);if(scenario)nodes.splice(2,0,scenario);
  const business=businessIntelligencePanel(document,a.businessIntelligence,t);if(business)nodes.splice(2,0,business);
  const flow=a.businessFlow;
  if(flow){const panel=make('details'),rows=make('ol');panel.append(make('summary',t('Business journey')+' · '+flow.steps.length+' '+t('Steps')),make('p',t(flow.complete?'Ordered routes and source functions connected':'Business journey needs review')),make('p',t('Source architecture only. Publication and business configuration are separate.')));
   const actions={services:'View services',catalogue:'Review catalogue',booking:'Request reservation',contact:'Send contact message',order:'Submit order request',gallery:'View gallery'};
   const effects={information:'Information only','catalogue-review':'Owner-managed catalogue','owner-confirmation':'Owner confirmation required','owner-inbox':'Owner inbox after publication','stock-reservation':'Server stock validation; no online payment'};
   for(const r of flow.steps)rows.append(make('li',t(actions[r.action])+' ('+r.path+') · '+t(effects[r.effect])+(r.next?' → '+r.next:'')+(!r.available?' · '+t('Needs review'):'')));
   panel.append(rows);nodes.push(panel);
  }
  const programs=a.programs;if(programs?.total){const panel=make('details');panel.append(make('summary',t('Generated interactive programs')+' · '+programs.total),make('p',t('Computed results follow the declared dependency graph. No data is sent.')));
   for(const row of programs.programs){const list=make('ul');for(const o of row.outputs)list.append(make('li',o.label+' ('+o.key+') ← '+o.dependsOn.join(', ')));panel.append(make('h4',row.title+' ('+row.path+')'),...(row.layout?[make('p',t('Program layout')+': '+t({stack:'One column',columns:'Two columns',compact:'Compact'}[row.layout]))]:[]),make('p',row.inputs.map(i=>i.label+' ('+i.key+')'+(i.domain?(i.domain.kind==='choice'?' · '+i.domain.options.map(o=>o.label+' = '+o.value).join(' | '):' · '+i.domain.min+'–'+i.domain.max+(i.domain.kind==='integer'?' ('+t('Whole number')+')':'')):'')).join(' · ')),list)}
   if(!programs.complete)panel.append(make('p',t('Needs review')));nodes.push(panel)
  }
  const calc=a.calculations;if(calc?.total){const panel=make('details');panel.append(make('summary',t('Editable calculators')),make('p',t('Use the exact calculator name and field identifiers in your request.')));for(const row of calc.calculators){const list=make('ul');for(const f of row.fields)list.append(make('li',f.key+' = '+f.label));panel.append(make('h4',row.title+' ('+row.path+')'),list,make('p',t('Formula')+': '+row.formula),...(row.visibilityTarget?[make('p',t('Show component when condition is true')+': '+row.visibilityTarget.title)]:[]),make('p',t('Result label')+': '+row.result),make('p',t(row.runtimeLinked?'Trusted calculator script connected':'Calculator script needs review')))}if(!calc.complete)panel.append(make('p',t('Some calculator definitions need review.')));nodes.push(panel)}
  const components=a.components;
  if(components&&(components.total||!components.complete)){
   const panel=make('details'),rows=make('ul');panel.append(make('summary',t('Editable components')+' · '+components.total),make('p',t('Use the exact component name first, then refer to this table, this FAQ or this selector.')));
   for(const row of components.components){
    const type=t({table:'Comparison table',faq:'FAQ',contact:'Contact component',choice:'Option selector',wizard:'Step-by-step guide',configurator:'Package configurator'}[row.kind]);
    const info=row.kind==='table'?row.rows+' '+t('Rows')+' · '+row.columns+' '+t('Columns')+' · '+t(row.sortable?'Sorting enabled':'Sorting disabled'):row.kind==='faq'?row.questions+' '+t('Questions')+' · '+t(row.exclusive?'One question at a time':'Multiple questions open'):row.kind==='choice'?row.options+' '+t('Options'):row.kind==='wizard'?row.steps+' '+t('Steps'):row.kind==='configurator'?row.options+' '+t('Options')+' · '+t('Selection limits')+' '+row.min+'–'+row.max+' · '+row.currency:'';
    rows.append(make('li',type+' · '+row.title+' ('+row.path+')'+(info?' · '+info:'')));
   }
   panel.append(rows);if(!components.complete)panel.append(make('p',t('Some component definitions need review.')));nodes.push(panel)
  }
  const deps=a.dependencies;if(deps){const panel=make('details'),head=make('summary',t('Source dependencies'));panel.append(head,make('p',deps.fileCount+' '+t('Source files')+' · '+deps.edgeCount+' '+t('Literal references')+' · '+deps.missingCount+' '+t('Broken dependencies')),make('p',t('Static literal analysis only; dynamic references are not proven.')+' · '+deps.dynamicCount+' '+t('Unresolved or dynamic references')));const rows=make('ul');for(const row of deps.files){const bits=[row.path+' · '+t('References')+': '+row.referenceCount];if(row.references.length)bits.push(row.references.join(', '));if(row.usedByPages.length)bits.push(t('Used by pages')+': '+row.usedByPages.join(', '));if(row.linkedBy.length)bits.push(t('Linked from pages')+': '+row.linkedBy.join(', '));rows.append(make('li',bits.join(' — ')))}panel.append(rows);for(const issue of deps.issues)panel.append(make('p',t(issue.code==='missing-file'?'Missing file':'Missing anchor')+': '+issue.from+' → '+issue.to+(issue.fragment?'#'+issue.fragment:'')));if(deps.truncated)panel.append(make('p',t('Some dependency details are abbreviated.')));if(!deps.scanComplete)panel.append(make('p',t('Dependency scan limit reached.')));nodes.push(panel)}
  if(m.origin){const row=make('p',t('Original requested pages')+': '+(m.origin.declaredPages.join(' · ')||t('Not explicitly listed')));const req=make('p',t('Original requirements')+': '+(m.origin.required.map(k=>t(memoryFeatureNames[k]??k)).join(' · ')||t('None')));const ex=make('p',t('Original exclusions')+': '+(m.origin.excluded.map(k=>t(memoryFeatureNames[k]??k)).join(' · ')||t('None')));nodes.push(row,req,ex)}
  if(s.dirty)nodes.unshift(make('p',t('Analysis refers to the saved version, not unsaved changes.')));
  const development=savedDevelopmentPanel(document,m.lastChange?.development,s.revision);if(development)nodes.push(development);memoryBody.replaceChildren(...nodes)
 }
 // The exact unsaved candidate is rendered in a separate sandbox, using only
 // server-declared test data. A stale/cancelled measurement cannot approve a
 // different proposal or a different project.
 let proposalQualityKey=null,proposalQualityResult=null,proposalQualityStarted=false;
 const candidateAudit=app.proposalQuality?.preview?mountQualityAudit({document,titleKey:'Proposal quality check',fetchBatch:(id,input)=>app.proposalQuality.preview(id,input),onUpdate(result){const current=app.workspace.snapshot();if(disposed||!current.proposal?.qualityVerification||result.id!==current.id||result.signature!==JSON.stringify(qualityInput(current.proposal,current.revision)))return;proposalQualityResult=result;render()}}):null;
 function renderCandidateQuality(s){
  const plan=s.proposal?.qualityVerification,key=plan?s.id+':'+s.proposal.proposalId:null;
  if(key!==proposalQualityKey){candidateAudit?.reset();proposalQualityKey=key;proposalQualityResult=null;proposalQualityStarted=false}
  proposalQualityStatus.hidden=!plan;proposalQualityRetry.hidden=true;
  renderErrorIntelligence(document,proposalErrorPanel,{source:plan?.errorIntelligence,browser:proposalQualityResult});renderRepairCycle(document,repairCyclePanel,s.proposal?.repairCycle,proposalQualityResult,!!plan&&proposalQualityPassed(s.proposal,s.id,s.revision,proposalQualityResult));
  renderDevelopmentCycle(document,developmentPanel,s.proposal?.developmentCycle,proposalQualityResult,!!plan&&proposalQualityPassed(s.proposal,s.id,s.revision,proposalQualityResult));
  if(!plan)return;
  // This guard is also enforced in the controller before issuing a save.
  buttons['Accept proposal'].disabled||=!proposalQualityPassed(s.proposal,s.id,s.revision,proposalQualityResult);
  if(!plan.staticPassed){
   proposalQualityStatus.textContent=[t(s.proposal.developmentCycle?.sourcePassed?'Proposal backend verification failed. No changes were saved.':'Proposal failed static verification. No changes were saved.'),...plan.issues.map(r=>(r.path?r.path+': ':'')+r.code),...(plan.suggestedRepairs??[]).map(r=>t('Suggested known repair')+': '+r.path+' · '+r.code),t('Reject the proposal and revise the request or use Check and propose repairs.')].join(' · ');
   return;
  }
  if(!candidateAudit){proposalQualityStatus.textContent=t('Proposal verification unavailable. No changes were saved.');return}
  const result=proposalQualityResult,comparison=s.proposal.visualRepair?.version===2?compareDesignRepair(result,s.proposal.visualRepair.targets):null;
  if(proposalQualityPassed(s.proposal,s.id,s.revision,result)){
   const checked=result.rows.reduce((n,r)=>n+(r.behavior?.caseCount??0)+(r.transferChecks??[]).reduce((a,c)=>a+c.caseCount,0),0),passed=result.rows.reduce((n,r)=>n+(r.behavior?.passed??0)+(r.transferChecks??[]).reduce((a,c)=>a+c.passed,0),0);
   proposalQualityStatus.textContent=t('Proposal browser check passed')+' · '+result.rows.length+'/'+result.total+' '+t('Device views')+' · '+passed+'/'+checked+' '+t('Functional tests')+' · '+t('Tested with empty business data; no requests were submitted.');const rating=designQualityText(document,result);if(rating)proposalQualityStatus.textContent+=' · '+rating;if(comparison)proposalQualityStatus.textContent+=' · '+repairComparisonText(document,comparison);
  }else if(result&&result.status!=='running'){
   proposalQualityStatus.textContent=[t('Proposal verification failed or interrupted. No changes were saved.'),...result.rows.filter(r=>r.status!=='passed').slice(0,8).map(r=>r.path+' · '+r.device+' · '+(r.issues??[]).join(', ')),t(s.proposal.visualRepair?'The targeted visual issues must be resolved on every device before saving.':'Reject the proposal and revise the request or use Check and propose repairs.')].join(' · ');
   if(s.proposal.visualRepair?.version===2)proposalQualityStatus.textContent+=' · '+repairComparisonText(document,comparison);
   proposalQualityRetry.hidden=false;proposalQualityRetry.disabled=busy||s.busy;
  }else{
   proposalQualityStatus.textContent=t('Automatically checking the unsaved proposal…')+' '+(result?.rows.length??0)+'/'+plan.pages.length*3;
   if(!proposalQualityStarted&&!busy&&!s.busy){
    proposalQualityStarted=true;
    queueMicrotask(()=>{const now=app.workspace.snapshot();if(disposed||proposalQualityKey!==key||!now.proposal||now.proposal.proposalId!==s.proposal.proposalId)return;
     try{candidateAudit.start({id:s.id,input:qualityInput(s.proposal,s.revision),pages:plan.pages,compareBaseline:s.proposal.visualRepair?.version===2})}catch{proposalQualityResult={id:s.id,signature:JSON.stringify(qualityInput(s.proposal,s.revision)),status:'failed',passed:false,rows:[],total:plan.pages.length*3};render()}
    });
   }
  }
 }
 proposalQualityRetry.addEventListener('click',()=>{if(proposalQualityRetry.disabled||!candidateAudit)return;candidateAudit.reset();proposalQualityResult=null;proposalQualityStarted=false;render()});
 function render(){if(disposed)return;const s=app.workspace.snapshot();root.classList.toggle('studio-has-source',Object.keys(s.source?.files??{}).length>0);for(const b of Object.values(buttons))b.disabled=busy||mediaBusy||photoBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy||s.busy||draft;
 for(const k of ['Generate','Open project','Propose changes'])buttons[k].disabled||=s.dirty||!!s.proposal;
 quotaAction.hidden=!quotaBlocked||!!s.id;
 renderDraftNotice(s.id);
 // Avoid assigning a newly typed instruction to the wrong project while a
 // generation/open/save request is switching the workspace identity.
 prompt.disabled=busy||mediaBusy||photoBusy||s.busy;name.disabled=language.disabled=busy||s.busy;
 const last=s.id?submittedRequests.get(s.id):null;lastRequest.hidden=!last;lastRequestText.textContent=last??'';if(!last)lastRequest.open=false;
 const idea=s.id?projectDrafts.get(null):null;startingIdea.hidden=!idea;startingIdeaText.textContent=idea??'';if(!idea)startingIdea.open=false;
 presetGroup.hidden=!!s.id;for(const {button} of presetButtons)button.disabled=buttons.Generate.disabled||!!s.id;renderGallery(s);
 buttons['Generate'].dataset.copy=s.id?'Generate new website':'Generate';buttons['Generate'].textContent=t(buttons['Generate'].dataset.copy);
 buttons['Propose changes'].hidden=!s.id;assistantHelp.hidden=!s.id;
 // The current project's edit action is primary; creating another project
 // remains available, visibly separate. Do not move nodes repeatedly.
 if(s.id&&buttons['Propose changes'].nextElementSibling!==buttons.Generate)intelligence.insertBefore(buttons['Propose changes'],buttons.Generate);
 if(!s.id&&buttons.Generate.nextElementSibling!==buttons['Propose changes'])intelligence.insertBefore(buttons.Generate,buttons['Propose changes']);
 contextRow.hidden=!s.focus;contextLabel.textContent=s.focus?(s.memory?.focusManaged?t('Saved context on server')+' · ':'')+t('Continue editing')+': '+t(s.focus.kind==='page'?'Page':s.focus.kind==='card'?'Card':s.focus.kind==='filter'?'Filter list':s.focus.kind==='table'?'Comparison table':s.focus.kind==='faq'?'FAQ':s.focus.kind==='contact'?'Contact component':s.focus.kind==='choice'?'Option selector':s.focus.kind==='wizard'?'Step-by-step guide':s.focus.kind==='configurator'?'Package configurator':'Section')+' · '+s.focus.name+' ('+s.focus.path+')':'';clearContext.disabled=busy||s.busy||!!s.proposal||s.dirty;if(!s.id){assistantHelp.open=false;memoryPanel.open=false}renderMemory(s);
 buttons['Generate'].disabled||=photo?.hasAttachment()===true;
 buttons['Propose changes'].disabled||=!s.id||s.dirty;
 repairButton.hidden=!s.id;repairButton.disabled=buttons['Propose changes'].disabled||!!s.proposal;
 buttons['Download current ZIP'].disabled||=!s.id;
 prompt.dataset.hint=s.id?'Describe a change, e.g. make the website more elegant or move a section.':'Describe your website';promptHints.update({landing:!s.id,locale:uiLocale(),base:t(prompt.dataset.hint)});
 history.hidden=!s.id;restore.disabled=busy||mediaBusy||photoBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy||s.busy||draft||s.dirty||!!s.proposal||!savedVersions.value||Number(savedVersions.value)>=s.revision;
 if(historyKey!==s.id+':'+s.revision){savedVersions.replaceChildren();restore.disabled=true;historyKey=null}
 for(const k of ['Accept proposal','Reject proposal'])buttons[k].disabled||=!s.proposal;
 for(const k of ['Accept proposal','Reject proposal'])buttons[k].hidden=!s.proposal;
 buttons['Open project'].disabled||=!projects.value;
 const managementBlocked=!app.manageProject||s.dirty||!!s.proposal;
 buttons['Save current project'].disabled||=managementBlocked||!s.id||!s.revision||!Number.isSafeInteger(catalog.get(s.id)?.revision);
 buttons['Move project to trash'].disabled||=managementBlocked||!Number.isSafeInteger(catalog.get(projects.value)?.revision);
 buttons['Restore project'].disabled||=managementBlocked||!Number.isSafeInteger(trashedCatalog.get(trashProjects.value)?.revision);
 renderArchive();
 emptyTrash.hidden=trashedCatalog.size>0;trashProjects.hidden=buttons['Restore project'].hidden=trashedCatalog.size===0;
 
 const repair=s.proposal?.repairReport,fixLabels={'repair-table-controls':'Restore verified table sorting controls','repair-faq-controls':'Restore verified accordion controls','repair-configurator-controls':'Restore verified configurator controls','repair-wizard-controls':'Restore verified guide controls','repair-wizard-runtime':'Restore reviewed guide runtime','repair-wizard-reference':'Restore guide script reference','repair-wizard-style':'Restore reviewed guide styles','repair-configurator-runtime':'Restore reviewed configurator runtime','repair-configurator-reference':'Restore configurator script reference','repair-configurator-style':'Restore reviewed configurator styles','repair-program-controls':'Restore verified inputs and results','repair-program-transfer-link':'Restore generated transfer link','repair-program-definition':'Restore verified program declaration','repair-program-runtime':'Recompile verified program JavaScript','repair-program-reference':'Restore program script reference','repair-program-style-reference':'Restore program stylesheet link','repair-program-style':'Restore known program styles','repair-collection-definition':'Restore verified collection schema','repair-collection-identity':'Restore exact collection identity',MISSING_CHARSET:'Restore UTF-8 encoding',MISSING_VIEWPORT:'Restore mobile viewport',invalid_viewport:'Correct mobile viewport',MISSING_TITLE:'Restore page title',MISSING_LANGUAGE:'Restore page language','repair-link':'Repair internal link','repair-resource':'Reconnect existing resource','repair-accessibility':'Repair accessibility reference','repair-calculation-runtime':'Restore known calculator runtime','repair-calculation-program':'Restore verified calculator formula','repair-filter-runtime':'Restore known filter runtime','repair-table-sort-runtime':'Restore known table sorting runtime'};
 const impact=s.proposal?.dependencyImpact;
 changes.textContent=s.proposal?[...(s.proposal.programRestore||s.proposal.tierRecallRevision?[t('Recalled from version')+' '+(s.proposal.programRestore?.revision??s.proposal.tierRecallRevision),'']:[]),...(s.proposal.designRestore?[t('Saved design preferences recalled')+' · '+t('Saved version')+' '+s.proposal.designRestore.revision,'']:[]),...(s.proposal.programEdit?[t('Generated program edit')+': '+s.proposal.programEdit.targets.map(r=>r.title+' ('+r.path+') · '+r.operations).join(' · '),t('Unrelated source and private collections are not changed.'),...(s.proposal.programEdit.domainChanges??[]).map(c=>c.title+' ('+c.path+') · '+c.field+': '+c.before+' → '+c.after),...(s.proposal.programEdit.tierChanges??[]).map(c=>c.title+' ('+c.path+') · '+c.before+' → '+c.after),...(s.proposal.programEdit.businessRuleChanges??[]).map(c=>c.title+' ('+c.path+') · '+c.field+': '+c.before+' → '+c.after),'']:[]),...coordinatedEditLines(s.proposal.coordinatedEdit,t,operationLabels),...(impact?[t('Dependency impact before approval')+': '+impact.changedCount+' '+t('Source files'),t('Directly changed pages')+': '+(impact.directPages.join(', ')||t('None')),t('Pages using changed resources')+': '+(impact.dependentPages.join(', ')||t('None')),t('Pages linking to changed pages')+': '+(impact.linkedPages.join(', ')||t('None')),t('New broken dependencies')+': '+impact.newIssueCount,...(impact.truncated?[t('Some dependency details are abbreviated.')]:[]),'']:[]),...functionalImpactLines(s.proposal.functionalImpact,t),'',...collectionRepairLines(s.proposal.collectionRepairVerification,t),...(repair?[t('Static findings before repair')+': '+repair.beforeCount,t('Static findings after repair')+': '+repair.afterCount,...(repair.historyRevision?[t(repair.generatedRecovery?'Generated contract recovered from saved version':repair.fixes.some(f=>f.code==='repair-filter-runtime'&&f.path==='design.css')?'Pagination styles recovered from saved version':'Formula recovered from saved version')+': '+repair.historyRevision]:[]),...(repair.generatedRecovery?[t('Generated code repaired using verified definitions. Private records remain unchanged.')]:[]),...(repair.runtimeUpgraded?[t('Calculator interpreter updated to match saved rules')]:[]),t('Review the repaired preview before accepting.'),...repair.fixes.map(f=>t(f.code==='repair-filter-runtime'&&f.path==='design.css'?'Restore reviewed pagination styles':fixLabels[f.code])+': '+f.path+(f.componentId?' · '+f.componentId:'')),...(repair.truncated?[t('Additional repairs omitted from this list.')]:[]),'']:[]),...(s.proposal.operations?.some(o=>(o.kind==='add-calculator'||o.kind.startsWith('calculation-')||o.kind==='repair-calculation-runtime'))?[t('Try calculator changes in the proposal preview before saving. No values are sent.'),'']:[]),...(s.proposal.operations?.some(o=>o.kind==='add-filter-list'||o.kind==='repair-filter-runtime'||o.kind.startsWith('filter-'))?[t('Try search and category filters in the proposal preview before saving. No values are sent.'),'']:[]),...(s.proposal.operations??[]).map(o=>t(operationLabels[o.kind]??'Proposed change')+(o.path?': '+o.path:'')),...(s.proposal.operations?.length?['']:[]),...s.proposal.changes.map(c=>t({add:'Add file',update:'Update file',remove:'Remove file'}[c.operation]??c.operation)+': '+c.path)].join('\n'):'';
 operations.redrawInline();contentReview.render(s,{locale:uiLocale(),blocked:draft||visualDraft||busy||mediaBusy||photoBusy||visualBusy||visualEditorBusy||seoBusy});publication?.render?.();journey.render(s,{projectName:catalog.get(s.id)?.name,working:busy||mediaBusy||photoBusy||visualBusy||visualEditorBusy||seoBusy,draft:draft||visualDraft,canPreview:!!s.source,canPublish:!!publicationRoot&&!publicationRoot.hidden});backupView?.render();monitoringView?.render();visual?.render();media?.render();photo?.render();visualEditor?.render();seo?.render();renderProposal(s);if(s.proposal&&!proposalView)buttons['Accept proposal'].disabled=true;renderCandidateQuality(s);
 }
 async function run(fn){if(busy||mediaBusy||photoBusy||visualBusy||visualDraft||visualEditorBusy||seoBusy||disposed)return;busy=true;quotaBlocked=false;status.dataset.tone='working';clarification.hidden=true;clarificationList.replaceChildren();updateSourceLock();render();setActionStatus('Working…');try{const notice=await fn();if(!disposed){status.dataset.tone='success';setActionStatus(typeof notice==='string'?notice:'Ready')}}catch(error){if(!disposed){status.dataset.tone='error';quotaBlocked=error?.code==='Quota exceeded'}if(!disposed&&error?.code==='Clarification required'&&Array.isArray(error.questions)&&error.questions.length&&error.questions.length<=10&&error.questions.every(q=>typeof q==='string'&&q.trim()&&q.length<=1000)){
 clarificationList.replaceChildren(...error.questions.map(q=>make('li',q)));clarification.hidden=false;setActionStatus('Clarification needed');
 }else if(!disposed)setActionStatus(({ 'New broken source dependencies':'The change introduces broken dependencies. No changes were saved.','New invalid functional dependencies':'The change introduces invalid functional dependencies. No changes were saved.','Proposal expired':'The proposal expired. Request a new proposal.','Proposal verification required':'Proposal verification required. No changes were saved.','Proposal verification unavailable':'Proposal verification unavailable. No changes were saved.','Collection testing busy':'Service busy. Try again.','Invalid collection repair verification':'Proposal verification unavailable. No changes were saved.','Proposal quality blocked':'Proposal failed static verification. No changes were saved.','Proposal mismatch':'The proposal no longer matches the saved changes. Request a new proposal.','Unsupported contextual edit':'Unsupported change. Open Examples of changes for supported commands.','Invalid contextual target':'Page, section or card not found, or its name is ambiguous. Use the exact name.','Contextual reference needs a target':'Name the page, section or card first, then refer to it in follow-up changes.','Invalid application edit proposal':'The coordinated application change could not be verified. No changes were saved.','Invalid contextual result':'The change could not be verified. No changes were saved.','Page already exists':'Page already exists.','Color contrast too low':'Color contrast is too low.','No changes':'No changes were made.','No repair needed':'No blocking static issues detected.',"Registry capacity exceeded":"Project storage capacity reached. Existing projects are safe; contact support.","Attempt history capacity exceeded":"Generation history capacity reached. Contact support.","Generation capacity exceeded":"All generation slots are occupied. Wait briefly, then try again.","Rate limit exceeded":"Request limit reached. Wait one minute and try again.","Rate capacity exceeded":"Request limit reached. Wait one minute and try again.","Service capacity exceeded":"The engine is temporarily at capacity. Wait briefly and try again.","Disk availability unknown":"Storage is temporarily unavailable. No new project was created.","Insufficient disk space":"Storage is nearly full. Existing projects are preserved; contact support.","Quota exceeded":"Storage quota reached. Open or export a saved project. Creating projects or saving new versions may require more space.","Generation timeout":"Generation timed out. Your instructions are retained; try again.",'Unpublish project first':'Unpublish this website before moving it to trash.','Disconnect domain first':'Disconnect its domain before moving it to trash.','Disconnect subdomain first':'Release its managed subdomain before moving it to trash.','Resolve active requests first':'Resolve active orders or reservations before moving this project to trash.' })[error?.code]||{422:'Unsupported change. Open Examples of changes for supported commands.',400:'Invalid project details.',401:'Please sign in again.',403:'Website origin not authorized.',409:'Project revision conflict.',429:'Service busy. Try again.',503:'Build service unavailable.'}[error?.status]||'Operation failed. Check project details and connection.')}finally{busy=false;if(!disposed){updateSourceLock();render();const savedPreview=pendingPreview;pendingPreview=null;if(savedPreview&&app.workspace.snapshot().id===savedPreview.id&&!view.previewPath(savedPreview.path))navigation?.remember(savedPreview.id,view.currentPreviewPath());if(!clarification.hidden||statusKey==='Invalid project details.'&&!prompt.value.trim())prompt.focus()}}}
 let languageExplicit=false,nameExplicit=false;name.addEventListener('input',()=>{nameExplicit=true});language.addEventListener('change',()=>{languageExplicit=true;refreshQuickPresetLanguage(language.value);render()});
 if(exactQuickPreset()){language.value=inferWebsiteLanguage(prompt.value,uiLocale());lastPreset=exactQuickPreset().id;lastPresetText=prompt.value;}
 const details=()=>({name:name.value,language:languageExplicit?language.value:inferWebsiteLanguage(prompt.value,language.value||'en')});
 async function refresh(){
   const list=await app.list();if(disposed)return;
   const stored=preferences?.read()??{};
   const previous=projects.value;
   const named=(p,index)=>{const known=stored.projects?.[p.id];return [p.id,{name:p.name||known?.name||('Website '+(index+1)),language:p.language||known?.language||'en',revision:p.revision}]};
   catalog=new Map(list.filter(p=>p.status==='completed').map(named));
   const previousTrash=trashProjects.value;
   trashedCatalog=new Map(list.filter(p=>p.status==='trashed').map(named));
   trashProjects.replaceChildren(...Array.from(trashedCatalog,([id,item])=>{const o=make('option',item.name);o.value=id;return o}));
   if(trashedCatalog.has(previousTrash))trashProjects.value=previousTrash;
   filterProjects([app.workspace.snapshot().id,previous,stored.active]);
   if(initialProject){
    const id=initialProject;initialProject=null;
    if(!catalog.has(id)){navigation?.clear();return 'Linked project unavailable.';}
    if(!app.workspace.snapshot().id&&!app.workspace.snapshot().dirty){projectSearch.value='';filterProjects([id]);projects.value=id;await openProject(id)}
   }
 }
 const on=(k,fn)=>buttons[k].addEventListener('click',()=>run(fn));
 on('Generate',async()=>{if(!prompt.value.trim()){prompt.focus();return Promise.reject({status:400})}if(!nameExplicit||!name.value.trim())name.value=suggestWebsiteName(prompt.value,details().language);const info=details(),submitted=prompt.value,previous=app.workspace.snapshot().id;language.value=info.language;generationProgress.begin();try{const result=await app.generate({...info,prompt:submitted},{onProgress:stage=>generationProgress.advance(stage)});if(disposed)return;generationProgress.advance('studio');navigation?.remember(result.id,view.currentPreviewPath());submittedRequests.set(result.id,submitted);if(prompt.value===submitted){projectDrafts.delete(previous);prompt.value=''}else{rememberDraft(previous,prompt.value);prompt.value=projectDrafts.get(result.id)??'';}preferences?.remember(result.id,info);nameExplicit=false;projectSearch.value='';selectPanel('Workspace');await refresh();if(history.open)await refreshHistory();focusControl(journey.root)}finally{generationProgress.finish()}});
 on('Refresh projects',refresh);
 projects.addEventListener('change',render);trashProjects.addEventListener('change',render);
 on('Save current project',async()=>{
  const s=app.workspace.snapshot(),item=catalog.get(s.id);if(!item||!app.manageProject||s.dirty||s.proposal||!s.revision)return;
  const title=name.value.trim()||item.name;
  const result=await app.manageProject(s.id,{action:'save',expectedRevision:item.revision,name:title,language:item.language,sourceRevision:s.revision});
  if(disposed)return;name.value=result.name;nameExplicit=false;preferences?.remember(s.id,{name:result.name,language:result.language});await refresh();return 'Project saved.';
 });
 buttons['Move project to trash'].addEventListener('click',()=>{
  const id=projects.value,item=catalog.get(id);if(busy||!item||buttons['Move project to trash'].disabled)return;
  if(!document.defaultView.confirm(item.name+'\n\n'+t('Move this project to trash? You can restore its source, versions and records later.')))return;
  void run(async()=>{await app.manageProject(id,{action:'trash',expectedRevision:item.revision,approved:true});if(disposed)return;projectDrafts.delete(id);submittedRequests.delete(id);
   if(!app.workspace.snapshot().id){navigation?.clear();prompt.value=projectDrafts.get(null)??'';name.value='';nameExplicit=false;languageExplicit=false;selectPanel('Intelligence')}
   await refresh();return 'Project moved to trash.';
  });
 });
 on('Restore project',async()=>{const id=trashProjects.value,item=trashedCatalog.get(id);if(!item||!app.manageProject)return;
  await app.manageProject(id,{action:'restore',expectedRevision:item.revision,approved:true});if(disposed)return;projectSearch.value='';await refresh();projects.value=id;return 'Project restored.';
 });
 async function openProject(id){const info=catalog.get(id),previous=app.workspace.snapshot().id;if(!info)throw Error('Project unavailable');await app.open(id,info);if(disposed)return;if(previous!==id){rememberDraft(previous,prompt.value);prompt.value=projectDrafts.get(id)??'';lastPreset=null;lastPresetText='';submittedProposal=null}preferences?.remember(id,info);name.value=info.name;nameExplicit=false;language.value=info.language;const current=app.workspace.snapshot(),savedFocus=preferences?.focusFor?.(id,current.revision),linkedPage=navigation?.read();if(savedFocus&&!current.memory?.focusManaged&&typeof app.workspace.restoreFocus==='function')app.workspace.restoreFocus(savedFocus,current.revision);languageExplicit=true;selectPanel('Workspace');const restorePage=linkedPage?.id===id&&linkedPage.page&&Object.hasOwn(current.source?.files??{},linkedPage.page)?linkedPage.page:null;pendingPreview=restorePage?{id,path:restorePage}:null;navigation?.remember(id,restorePage??view.currentPreviewPath());if(history.open)await refreshHistory();render();focusControl(journey.root)}
 on('Open project',()=>openProject(projects.value));
 clearContext.addEventListener('click',()=>{if(!clearContext.disabled&&typeof app.workspace.clearFocus==='function')void run(async()=>{const current=await app.workspace.clearFocus();preferences?.rememberFocus?.(current.id,current.revision,null)})});
 on('Propose changes',async()=>{if(photo?.hasAttachment()||isProductEditCommand(prompt.value)){operations.clearInline();await photo.propose();return}const before=app.workspace.snapshot(),request=prompt.value;submittedProposal=null;operations.clearInline();if(isBusinessCommand(request)){await operations.proposeInline(request);return}await app.workspace.prepare(request);if(app.workspace.snapshot().proposal)submittedProposal={id:before.id,revision:before.revision,request}});
 repairButton.addEventListener('click',()=>{if(!repairButton.disabled)void run(()=>{operations.clearInline();return app.workspace.prepare('Check and repair website errors')})});
 on('Accept proposal',async()=>{const current=await app.workspace.acceptAndSave(app.workspace.snapshot().proposal.baseRevision,proposalQualityResult);if(submittedProposal?.id===current.id&&submittedProposal.revision<current.revision){submittedRequests.set(current.id,submittedProposal.request);if(prompt.value===submittedProposal.request){projectDrafts.delete(current.id);prompt.value=''}else rememberDraft(current.id,prompt.value)}submittedProposal=null;navigation?.remember(current.id,view.currentPreviewPath());preferences?.rememberFocus?.(current.id,current.revision,current.focus);if(history.open)await refreshHistory()});
 on('Reject proposal',()=>{submittedProposal=null;return app.workspace.reject()});
 on('Download current ZIP',async()=>{const blob=await verifiedArchive(app.workspace.snapshot().source.files);if(disposed)return;const url=URL.createObjectURL(blob);try{const a=make('a');a.href=url;a.download='website.zip';a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}});
 history.addEventListener('toggle',()=>{if(history.open&&app.workspace.snapshot().id&&typeof app.workspace.history==='function')void run(refreshHistory)});
 savedVersions.addEventListener('change',render);
 restore.addEventListener('click',()=>run(async()=>{await app.workspace.restoreSavedVersion(Number(savedVersions.value));await refreshHistory()}));
 const languagePicker=document.getElementById('language');
 let previousUiLocale=uiLocale();
 function translate(){const locale=uiLocale();if(locale!==previousUiLocale){previousUiLocale=locale;if(!languageExplicit)refreshQuickPresetLanguage(locale)}localizeStudio(document,root);catalogCommandExamples(locale).forEach((value,i)=>inlineExampleItems[i].textContent=value);generationProgress.translate();renderArchive();if(statusKey)setActionStatus(statusKey);filterProjects();translatePresets();view.translate();operations.translate();collections.translate();publication.translate();backupView?.translate();monitoringView?.translate();visual.translate();media.translate();photo.translate();visualEditor.translate();seo.translate();candidateAudit?.translate();render()}
 translate();languagePicker?.addEventListener('change',translate);
 // The portal may set its language after the workspace's change handler.
 const localeObserver=typeof document.defaultView.MutationObserver==='function'?new document.defaultView.MutationObserver(()=>{if(!disposed)translate()}):null;
 localeObserver?.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const off=app.workspace.subscribe(render);render();
 return Object.freeze({refresh:()=>run(refresh),dispose(){disposed=true;localeObserver?.disconnect();languagePicker?.removeEventListener('change',translate);off();disposeGallery();promptHints.dispose();generationProgress.dispose();candidateAudit?.dispose();proposalView?.dispose();operations.dispose();collections.dispose();contentReview.dispose();publication.dispose();backupView?.dispose();monitoringView?.dispose();visual.dispose();media.dispose();photo.dispose();visualEditor.dispose();seo.dispose();view.dispose();root.remove()}});
}
