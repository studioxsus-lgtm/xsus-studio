import {lowerComplexManagement} from './complex-management-intent.mjs';
import {parseScopedAnimation,applyScopedAnimation,verifyScopedAnimation,scopedAnimationQuestion} from './scoped-animation.mjs';
import {parseScopedMedia,scopedMediaCandidates,verifyScopedMedia,scopedMediaQuestion} from './scoped-media.mjs';
import {parseWorkbench,applyWorkbench,verifyWorkbench,workbenchCss} from './adaptive-workbench.mjs';
import {parseGeneratedDashboards,compileGeneratedDashboards,generatedDashboardAnalysis,dashboardClarification} from './generated-dashboards.mjs';
import {parseGeneratedApis,compileGeneratedApis,generatedApiAnalysis,apiClarification} from './generated-apis.mjs';
import {parseOutcomeJourneys,compileOutcomeArchitecture,outcomeClarification} from './outcome-architecture.mjs';
import {verifyNamedArchitecture} from './named-architecture.mjs';
import {parseEditorialMosaic,applyEditorialMosaic,verifyEditorialMosaic,editorialMosaicCss} from './editorial-mosaic.mjs';
import {parseScenarioStories,preflightScenarioStories,scenarioAnalysis,scenarioQuestion,scenarioFeatureBindings,scenarioArchitectureQuestion,bindScenarioArchitecture,applyScopedScenarioRequirements} from './scenario-intelligence.mjs';
import {parseVisualRhythm,applyVisualRhythm,verifyVisualRhythm} from './creative-rhythm.mjs';
import {namedArchitectureRenderPlan,namedArchitectureClarification} from './named-architecture.mjs';
import {analyzeDeepPromptOutline,verifyDeepPromptOutline,outlineClarification} from './deep-prompt-outline.mjs';
import {parseExperience,applyPremiumExperience} from './premium-experience.mjs';
import {parseDynamicContent,composeDynamicContent,composeDynamicFlexible} from './dynamic-content.mjs';
import {createEngineeringPlan,executeEngineeringPlan,completeEngineeringPlan,planningClarification} from './engineering-plan.mjs';
import {parseBusinessGoals,applyBusinessGoals,validateBusinessGoals,businessGoalAnalysis,businessReviewPrompt} from './business-intelligence.mjs';
import {applyOriginalVisualComposition,originalCompositionEnabled} from './original-visual-composition.mjs';
import {parseBrandPreference,resolveBrandIdentity,applyBrandIdentity} from './brand-identity.mjs';
import {applyResponsiveIntelligence} from './responsive-intelligence.mjs';
import {parseDepthPreference,resolveDepthPlan,applyDepthIntelligence} from './depth-intelligence.mjs';
import {parseAnimationPreference,resolveAnimationPlan,applyAnimationIntelligence} from './animation-intelligence.mjs';
import {parseComponentDesignPreference,resolveComponentVisualPlan,applyComponentIntelligence} from './component-intelligence.mjs';
import {resolveImageIntelligence,applyImageIntelligence,stockImagePlan} from './image-intelligence.mjs';
import {resolveTypographyIntelligence,applyTypographyIntelligence} from './typography-intelligence.mjs';
import {resolveColorIntelligence} from './color-intelligence.mjs';
import {applyDynamicLayout} from './dynamic-layout.mjs';
import {synthesizeCollections} from './collection-source.mjs';
import {synthesizeProgramSource} from './program-source.mjs';
import {parseGenerationDeclarations} from './natural-program-intent.mjs';
import {parseBusinessIntent,compileBusinessIntent,validateBusinessIntentRequirements} from './business-intent.mjs';
import {parseComponents,synthesizeComponents} from './component-synthesis.mjs';
import {parseFilterLists,synthesizeFilterSource} from './filter-synthesis.mjs';
import {parseCalculations,synthesizeCalculationSource} from './source-synthesis.mjs';
import {analyzeWebsiteIntent,clarificationQuestions} from './requirements-intent.mjs';
import {applyRequirementPolicy,reconcileDeclaredPages} from './requirement-policy.mjs';
import {planOriginalComposition} from './original-composition.mjs';
import {planSiteArchitecture} from './site-architecture.mjs';
import {parseCreativeCanvasPreference,applyCreativeCanvas,verifyCreativeCanvas} from './creative-canvas.mjs';
import {parseDynamicArchitecture,preflightDynamicArchitecture,compileDynamicArchitecture,verifyDynamicArchitecture} from './dynamic-architecture.mjs';
import {diversityKeys,diversityFamily,validVisualAxes} from './design-diversity.mjs';
import {resolveCreativeDirection} from './creative-direction.mjs';
import {analyzeVisualBusiness} from './visual-intelligence.mjs';
import {restaurantVisualDirections} from './visual-intelligence-css.mjs';
import {normalizeProjectIdentity} from './project-identity.mjs';
import {generateCustomWebsite,compileCustomWebsite} from './universal.mjs';
import {createBrandTokens} from './brand.mjs';
import {resolveAdaptiveDesign} from './adaptive-design.mjs';
import {resolveAdvancedDesign} from './advanced-composition.mjs';
import {groundPageContent} from './content-grounding.mjs';
import {composeCreativeContent,composeCreativeFlexible,recognizeCreativeBusiness,travelPageRole} from './creative-content.mjs';
import {pageRole} from './content-grounding.mjs';
import {completeFlexiblePages,completeReviewedPages,isCompletionBrief,completionSector} from './page-completion.mjs';
import {inferFirstDraftPlan} from './first-draft-plan.mjs';
import {applyFirstDraftVisual} from './first-draft-visual.mjs';
import {composePage,createDesignSystem,parseInlineTheme,validInlineTheme} from './design.mjs';
import {resolveFlexiblePresentation} from './flexible-presentation.mjs';
import {parseFlexibleBrief,compileFlexibleBrief,flexiblePlanPages} from './flexible-brief.mjs';
import {parseStructuredBrief,declaredProjectName} from './structured-brief.mjs';
import {groundWebsiteSpecification} from './grounded-requirements.mjs';
export async function generateFromPrompt({prompt,name,language='en',selectVisualVariant,colorSeed,typographySeed,imageSeed,componentSeed,animationSeed,depthSeed,brandSeed},{interpret,plan}={}){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>12000||typeof name!=='string'||!name.trim()||name.length>120||!['en','sq','fr'].includes(language)||typeof interpret!=='function'||typeof plan!=='function')throw TypeError('Invalid generation request');
 const firstDraftCandidate=inferFirstDraftPlan(prompt,language,{fallbackName:name});
 const management=lowerComplexManagement(prompt,language);if(management.questions)return management;prompt=management.prompt;
 const scopedAnimation=parseScopedAnimation(prompt,language);if(scopedAnimation.questions)return scopedAnimation;prompt=scopedAnimation.prompt;
 const scopedMedia=parseScopedMedia(prompt,language);if(scopedMedia.questions)return scopedMedia;prompt=scopedMedia.prompt;
 const dashboardSpec=parseGeneratedDashboards(prompt,language);if(dashboardSpec.questions)return dashboardSpec;prompt=dashboardSpec.prompt;
 const apiSpec=parseGeneratedApis(prompt,language);if(apiSpec.questions)return apiSpec;prompt=apiSpec.prompt;
 const outcomes=parseOutcomeJourneys(prompt,language);if(outcomes.questions)return outcomes;prompt=outcomes.prompt;
 const scenarios=parseScenarioStories(prompt,language);if(scenarios.questions)return {status:'clarification_required',questions:scenarios.questions,executable:false,publicationAuthorized:false};prompt=scenarios.prompt;
 const workbenchPreference=parseWorkbench(prompt,language);if(workbenchPreference.questions)return {status:'clarification_required',questions:workbenchPreference.questions,executable:false,publicationAuthorized:false};prompt=workbenchPreference.prompt;
 const mosaicPreference=parseEditorialMosaic(prompt,language);if(mosaicPreference.questions)return {status:'clarification_required',questions:mosaicPreference.questions,executable:false,publicationAuthorized:false};prompt=mosaicPreference.prompt;
 const rhythmPreference=parseVisualRhythm(prompt,language);if(rhythmPreference.questions)return {status:'clarification_required',questions:rhythmPreference.questions,executable:false,publicationAuthorized:false};prompt=rhythmPreference.prompt;
 const bindings=scenarioFeatureBindings(scenarios.stories),scoped=Object.keys(bindings).length>0;const outline=analyzeDeepPromptOutline(prompt,language,bindings,scenarios.stories);if(outline.questions)return {status:'clarification_required',questions:outline.questions,executable:false,publicationAuthorized:false};prompt=outline.prompt;
 const canvasPreference=parseCreativeCanvasPreference(prompt,language);
 if(canvasPreference.questions)return {status:'clarification_required',questions:canvasPreference.questions,executable:false,publicationAuthorized:false};
 prompt=canvasPreference.prompt;
 const architecture=parseDynamicArchitecture(prompt,language);
 if(architecture.questions)return {status:'clarification_required',questions:architecture.questions,executable:false,publicationAuthorized:false};
 prompt=architecture.prompt;
 const experience=parseExperience(prompt,language);
 if(experience.status==='clarification_required')return {...experience,executable:false,publicationAuthorized:false};
 prompt=experience.prompt;
 const dynamicContent=parseDynamicContent(prompt,language);
 if(dynamicContent.status==='clarification_required')return {...dynamicContent,executable:false,publicationAuthorized:false};
 prompt=dynamicContent.prompt;
 const businessGoals=parseBusinessGoals(prompt,language);
 if(businessGoals.questions)return {status:'clarification_required',questions:businessGoals.questions,executable:false,publicationAuthorized:false};
 prompt=businessGoals.basePrompt;
 const componentPreference=parseComponentDesignPreference(prompt,language);
 if(componentPreference.status==='clarification_required')return {...componentPreference,executable:false,publicationAuthorized:false};
 prompt=componentPreference.prompt;
 const motionPreference=parseAnimationPreference(prompt,language);
 if(motionPreference.status==='clarification_required')return {...motionPreference,executable:false,publicationAuthorized:false};
 if(scopedAnimation.requests.length&&motionPreference.explicit&&motionPreference.style!=='auto')return scopedAnimationQuestion(language);
 prompt=motionPreference.prompt;
 const depthPreference=parseDepthPreference(prompt,language);
 if(depthPreference.status==='clarification_required')return {...depthPreference,executable:false,publicationAuthorized:false};
 prompt=depthPreference.prompt;
 const brandPreference=parseBrandPreference(prompt,language);
 if(brandPreference.status==='clarification_required')return {...brandPreference,executable:false,publicationAuthorized:false};
 prompt=brandPreference.prompt;
 let declarations=parseGenerationDeclarations(prompt,language);
 if(declarations.questions)return {status:'clarification_required',questions:declarations.questions,executable:false,publicationAuthorized:false};
 if(outline.active&&outline.logic){if(declarations.collections.plans.length||declarations.programs.plans.length)return outlineClarification(language);declarations={...declarations,collections:{...declarations.collections,plans:outline.logic.collections},programs:{...declarations.programs,plans:outline.logic.programs},hasNatural:true}}
 const {collections,programs}=declarations;prompt=declarations.basePrompt;
 const apis=compileGeneratedApis(apiSpec.defs,collections.plans,language);if(apis.questions)return apis;
 const dashboards=compileGeneratedDashboards(dashboardSpec.defs,collections.plans,apis,language);if(dashboards.questions)return dashboards;
 const businessIntent=parseBusinessIntent(prompt,language);
 if(businessIntent.questions)return {status:'clarification_required',questions:businessIntent.questions,executable:false,publicationAuthorized:false};
 prompt=businessIntent.basePrompt;
 let components=parseComponents(prompt,language);if(components.status==='clarification_required')return {...components,executable:false,publicationAuthorized:false};
 if(outline.active&&outline.componentPlans){if(components.plans.length)return outlineClarification(language);components={...components,plans:outline.componentPlans}}
 if(components.plans.length){if(!components.basePrompt)return {status:'clarification_required',questions:[{en:'Describe the website and its pages as well as the components.',sq:'Përshkruaj website-in dhe faqet e tij, krahas komponentëve.',fr:'Décrivez aussi le site et ses pages, en plus des composants.'}[language]],executable:false,publicationAuthorized:false};prompt=components.basePrompt}
 const scenarioConflict=preflightScenarioStories(scenarios.stories,{programs:programs.plans,components:components.plans,collections:collections.plans},language);if(scenarioConflict)return {status:'clarification_required',questions:scenarioConflict.questions,executable:false,publicationAuthorized:false};
 const filters=parseFilterLists(prompt,language);if(filters.status==='clarification_required')return {...filters,executable:false,publicationAuthorized:false};
 if(filters.plans.length){if(!filters.basePrompt)return {status:'clarification_required',questions:[{en:'Describe the website and its pages as well as the filter list.',sq:'Përshkruaj edhe website-in dhe faqet e tij, krahas listës me filtra.',fr:'Décrivez aussi le site et ses pages, en plus de la liste filtrable.'}[language]],executable:false,publicationAuthorized:false};prompt=filters.basePrompt}
 const synthesis=parseCalculations(prompt,language);
 if(synthesis.status==='clarification_required')return {...synthesis,executable:false,publicationAuthorized:false};
 if(synthesis.basePrompt!==undefined){
  if(!synthesis.basePrompt)return {status:'clarification_required',questions:[{en:'Describe the website and its pages as well as the calculator.',sq:'Përshkruaj edhe website-in dhe faqet e tij, krahas kalkulatorit.',fr:'Décrivez aussi le site et ses pages, en plus du calculateur.'}[language]],executable:false,publicationAuthorized:false};
  prompt=synthesis.basePrompt;
 }
 const requirements=applyScopedScenarioRequirements(applyBusinessGoals(analyzeWebsiteIntent(prompt,language),businessGoals.goals,language,{orderedActions:businessIntent.steps.map(s=>s.action)}),scenarios.stories,language);
 const inlineTheme=requirements.pageList?parseInlineTheme(prompt):null;
 if(inlineTheme&&!validInlineTheme(inlineTheme)){
  const question={en:'Please choose three colors in background, text and accent order with sufficient contrast.',sq:'Zgjidh tri ngjyra sipas radhës: sfondi, teksti dhe theksi, me kontrast të mjaftueshëm.',fr:'Choisissez trois couleurs dans l’ordre fond, texte et accent, avec un contraste suffisant.'}[language];
  return {status:'clarification_required',questions:[question],executable:false,publicationAuthorized:false};
 }
 if(requirements.questions.length)return {status:'clarification_required',questions:requirements.questions,executable:false,publicationAuthorized:false};
 const architectureConflict=preflightDynamicArchitecture(architecture,requirements.pageList,language);if(architectureConflict)return {status:'clarification_required',questions:architectureConflict.questions,executable:false,publicationAuthorized:false};
 const flowConflict=validateBusinessIntentRequirements(businessIntent,requirements,language);if(flowConflict)return {status:'clarification_required',questions:flowConflict.questions,executable:false,publicationAuthorized:false};
 const legacy=parseStructuredBrief(prompt,language);let flex=parseFlexibleBrief(prompt,language);
 const firstDraft=!legacy&&!flex&&!outline.active&&!scoped&&!requirements.pageList&&!requirements.required.length&&!requirements.disabled.length&&!requirements.unknownNegation&&!businessIntent.steps.length&&!architecture.routes.length&&!outcomes.flows.length&&!scenarios.stories.length&&!collections.plans.length&&!programs.plans.length&&!components.plans.length&&!filters.plans.length&&!synthesis.plans.length&&!scopedMedia.requests.length&&!scopedAnimation.requests.length&&dynamicContent.status!=='ready'?firstDraftCandidate:null;
 if(firstDraft)flex=firstDraft.flex;
 let useFlex=!!flex&&(requirements.pageList||requirements.disabled.length>0||requirements.required.some(k=>['contact','booking','catalog','orders'].includes(k))||(!flex.standardNatural||flex.entries.some(e=>['event','support'].includes(e.role)))&&(!legacy||!legacy.culture||flex.mode==='pages'||flex.entries.length!==legacy.roles.length));
 if(firstDraft)useFlex=true;
 if(scoped&&(!flex||flex.mode!=='pages'))return {status:'clarification_required',...scenarioArchitectureQuestion(language),executable:false,publicationAuthorized:false};
 if(scoped){flex.featureBindings=bindings;flex.required=requirements.required;flex.excluded=[...new Set([...requirements.excluded,...requirements.disabled])];useFlex=true;}
 if(outline.active){if(!flex)return outlineClarification(language);flex.required=requirements.required;flex.excluded=[...new Set([...requirements.excluded,...requirements.disabled])];useFlex=true}
 if(scoped){try{compileFlexibleBrief(flex,'XSUS architecture preflight',legacy)}catch{return {status:'clarification_required',...scenarioArchitectureQuestion(language),executable:false,publicationAuthorized:false}}}
 let outcomePlan=null;
 if(outcomes.flows.length){
  if(outline.namedArchitecture||architecture.routes.length||businessIntent.steps.length||!useFlex||flex.mode!=='pages')return outcomeClarification(language);
  try{const model=outline.active?outline.model:compileFlexibleBrief(flex,'XSUS outcome preflight',legacy);outcomePlan=compileOutcomeArchitecture(outcomes.flows,scenarios.stories,model.pages,language)}catch{return outcomeClarification(language)}
  if(outcomePlan?.questions)return outcomePlan;
 }

 let brief=useFlex?null:legacy;
 const request={contractVersion:'1.0.0',prompt:prompt.trim(),name:firstDraft?.name||(brief||useFlex)&&declaredProjectName(prompt)||normalizeProjectIdentity(name,prompt,language),language,executionAllowed:false};
 const coreRequest={...request,prompt:businessReviewPrompt(request.prompt,businessGoals.goals,language)};
 if(coreRequest.prompt.length>12000)return {status:'clarification_required',questions:[{en:'Please shorten the business brief.',sq:'Shkurto përshkrimin e biznesit.',fr:'Raccourcissez la description de l’entreprise.'}[language]],executable:false,publicationAuthorized:false};
 const intent=await interpret(structuredClone(coreRequest));
 if(!intent||intent.contractVersion!=='1.0.0'||!['ready','clarification_required'].includes(intent.status))throw Error('Invalid interpretation');
 if(intent.status==='clarification_required'){
 return {status:'clarification_required',questions:clarificationQuestions(intent),executable:false,publicationAuthorized:false};
 }
 const strategy=await plan({contractVersion:'1.0.0',intent:structuredClone(intent),name:request.name,language,executionAllowed:false});
 if(!strategy||strategy.contractVersion!=='1.0.0'||strategy.reviewRequired!==true||strategy.executable!==false||!strategy.specification)throw Error('Invalid strategic plan');
 const reviewed=strategy.specification;
 createDesignSystem(reviewed.design);
 // Validate the reviewed structure and all source sections before modifying placeholder copy.
 compileCustomWebsite({name:request.name,language,pages:reviewed.pages,resources:reviewed.resources,capabilities:reviewed.capabilities,design:reviewed.design});
 for(const page of reviewed.pages)composePage({title:page.title,language,sections:page.sections,design:reviewed.design});
 const grounded=groundWebsiteSpecification(strategy.specification,{...request,intent:requirements});
 const dynamicEditorial=composeDynamicContent(grounded.spec,dynamicContent,{...request,name:grounded.name});
 const editorial=composeCreativeContent(dynamicEditorial.spec,{...request,name:grounded.name});
 const groundedBase=groundPageContent(editorial,{...request,name:grounded.name,intent:requirements});
 const dynamicFallback=composeDynamicContent(groundedBase,dynamicContent,{...request,name:grounded.name,fallbackOnly:true});
 const groundedSpec=dynamicFallback.spec;
 const reviewedMatch=!outcomePlan&&!outline.active&&requirements.pageList&&!requirements.required.some(k=>['contact','booking','catalog','orders'].includes(k))?reconcileDeclaredPages(groundedSpec.pages,requirements.pageList):null;
 if(reviewedMatch){useFlex=false;brief=null}
 let spec=applyRequirementPolicy(reviewedMatch?{...groundedSpec,pages:reviewedMatch}:groundedSpec,requirements,language,{flexible:useFlex||!!reviewedMatch});
 const implicitPageList=!!requirements.pageList||flex?.mode==='pages'&&flex.explicit===false;
 const completePages=isCompletionBrief(request.prompt)&&!outline.active&&!scoped&&!brief&&!flex?.explicit&&!businessIntent.steps.length&&!architecture.routes.length&&!outcomes.flows.length&&!scenarios.stories.length&&!collections.plans.length&&!programs.plans.length&&!components.plans.length&&!filters.plans.length&&!synthesis.plans.length&&!scopedMedia.requests.length&&!scopedAnimation.requests.length&&dynamicContent.status!=='ready'&&(implicitPageList||completionSector(request.prompt)!=='generic');
 if(completePages&&!useFlex)spec=completeReviewedPages(spec,{...request,name:grounded.name,allowExtra:implicitPageList});
 const {structuredBrief:ignored,flexibleBrief:ignoredFlex,flexPresentation:ignoredStyle,creativeDirection:ignoredCreative,requirementPolicy:ignoredPolicy,originalComposition:ignoredOriginal,siteArchitecture:ignoredArchitecture,inlineTheme:ignoredInlineTheme,colorTheme:ignoredColorTheme,...reviewedDesign}=spec.design??{};
 const design=resolveAdvancedDesign(request.prompt,resolveAdaptiveDesign(request.prompt,reviewedDesign,{sectorDefaults:true}));
 let compiledFlex;try{compiledFlex=useFlex?compileFlexibleBrief(flex,grounded.name,legacy):null}catch(e){if(scoped)return {status:'clarification_required',...scenarioArchitectureQuestion(language),executable:false,publicationAuthorized:false};throw e}
 const dynamicFlex=useFlex?composeDynamicFlexible(compiledFlex,dynamicContent,{...request,implicitHeadings:flex.strict===true}):null;
 const nicheEditorial=['bike-shop','bike','auto','cleaning','travel'].includes(recognizeCreativeBusiness(request.prompt)?.id);
 const creativeFlex=dynamicFlex?composeCreativeFlexible(dynamicFlex.model,{...request,implicitHeadings:flex.strict===true||nicheEditorial&&!flex.explicit&&!outline.active}):null;
 const flexible=completePages&&creativeFlex?completeFlexiblePages(creativeFlex,{...request,name:grounded.name,allowExtra:implicitPageList,sourceModel:dynamicFlex.model,inferred:!!firstDraft}):creativeFlex;
 const flexPresentation=flexible?resolveFlexiblePresentation(request.prompt,design,flexible):null;
 const creativeDirection=brief?null:resolveCreativeDirection(request.prompt,{...design,motion:flexPresentation?.motion??design.motion},{flexible:!!flexible,theme:flexible?.theme??null,diversityEligibility:typeof selectVisualVariant==='function'});
 if(creativeDirection?.diversityEligible){
  const axes=await selectVisualVariant(diversityFamily(creativeDirection.id),{...creativeDirection});
  if(!validVisualAxes(axes))throw Error('Invalid visual diversity selection');
  for(let i=0;i<diversityKeys.length;i++)creativeDirection[diversityKeys[i]]=axes[i];
 }
 const visualBusiness=analyzeVisualBusiness(request.prompt);
 const color=resolveColorIntelligence(request.prompt,{positioning:creativeDirection?.id??visualBusiness.positioning,profile:design.visualProfile,seed:colorSeed,explicitTheme:inlineTheme??flexible?.theme??brief?.theme??null});
 if(color.status==='clarification_required'){
  const text=color.reason==='contrast'?{en:'The requested colors do not provide readable contrast. Please choose a contrasting background, text and accent, or specify just the brand accent.',sq:'Ngjyrat e kërkuara nuk kanë kontrast të lexueshëm. Zgjidh sfond, tekst dhe theks me kontrast ose përcakto vetëm ngjyrën e markës.',fr:'Les couleurs demandées ne sont pas suffisamment contrastées. Choisissez un fond, un texte et un accent contrastés, ou indiquez seulement la couleur de marque.'}:{en:'Specify the intended background, text and accent colors, or one brand color.',sq:'Përcakto ngjyrën e sfondit, tekstit dhe theksit ose vetëm ngjyrën e markës.',fr:'Précisez le fond, le texte et l’accent ou une seule couleur de marque.'};
  return {status:'clarification_required',questions:[text[language]],executable:false,publicationAuthorized:false};
 }
 const typography=resolveTypographyIntelligence(request.prompt,{positioning:creativeDirection?.id??visualBusiness.positioning,profile:design.visualProfile,creativeType:creativeDirection?.type,seed:typographySeed});
 if(typography.status==='clarification_required'){
  const message={en:'Choose a supported font (serif, sans-serif, rounded, monospace, Lora, Playfair Display, Inter, Nunito, Space Grotesk, DM Sans, DM Mono, Georgia or Arial) for the headings and/or body text.',sq:'Zgjidh një font të mbështetur (serif, sans-serif, rounded, monospace, Lora, Playfair Display, Inter, Nunito, Space Grotesk, DM Sans, DM Mono, Georgia ose Arial) për titujt dhe/ose tekstin.',fr:'Choisissez une police prise en charge (serif, sans-serif, arrondie, monospace, Lora, Playfair Display, Inter, Nunito, Space Grotesk, DM Sans, DM Mono, Georgia ou Arial) pour les titres et/ou le texte.'};
  return {status:'clarification_required',questions:[message[language]],executable:false,publicationAuthorized:false};
 }
 const pages=flexible?flexiblePlanPages(flexible):brief?.singlePage?spec.pages.filter(p=>p.path==='index.html'):spec.pages;
 const bound=bindScenarioArchitecture(scenarios.stories,pages,language);if(bound.questions)return {status:'clarification_required',questions:bound.questions,executable:false,publicationAuthorized:false};
 const originalComposition=brief?null:planOriginalComposition(request.prompt,pages,{...design,visualHeroLocked:!!creativeDirection&&(restaurantVisualDirections.includes(creativeDirection.id)||creativeDirection.diversityEligible||creativeDirection.concept)&&creativeDirection.hero!=='inherit',visualCardsLocked:creativeDirection?.diversityEligible===true||!!creativeDirection?.concept},flexible);
 // Use the reviewed route set and compiled content; no model-provided plan is trusted.
 if(outline.namedArchitecture&&(architecture.routes.length||businessIntent.steps.length))return namedArchitectureClarification(language,'graph');
 const namedPlan=outcomePlan??outline.namedArchitecture;
 const siteArchitecture=namedPlan?namedArchitectureRenderPlan(namedPlan):architecture.routes.length?compileDynamicArchitecture(architecture,pages,language):brief?null:planSiteArchitecture(request.prompt,pages,language);
 if(siteArchitecture?.questions)return {status:'clarification_required',questions:siteArchitecture.questions,executable:false,publicationAuthorized:false};

 let engineering;try{engineering=createEngineeringPlan({language,pages,calculators:synthesis.plans,filters:filters.plans,components:components.plans,journey:businessIntent.steps,programs:programs.plans,collections:collections.plans,operations:businessGoals.goals,resources:spec.resources??[],capabilities:spec.capabilities??[]})}catch{return planningClarification(language)}
 let result;
 const executed=executeEngineeringPlan(engineering,{
   site:()=>{result=generateCustomWebsite({name:grounded.name,language,pages,resources:spec.resources,capabilities:spec.capabilities,design:{...design,...(inlineTheme?{inlineTheme}:{}),...(color.status==='generated'?{colorTheme:color.palette}:{}),...(originalComposition&&Object.keys(originalComposition.pages).length?{originalComposition}:{}),...(siteArchitecture&&Object.keys(siteArchitecture.pages).length?{siteArchitecture}:{}),...(requirements.disabled.length?{requirementPolicy:requirements.disabled}:{}),...(brief?{structuredBrief:brief}:{}),...(flexible?{flexibleBrief:flexible,flexPresentation,...(flexPresentation.palette?{palette:flexPresentation.palette}:{}),motion:flexPresentation.motion}:{}),...(creativeDirection?{creativeDirection,...(creativeDirection.palette?{palette:creativeDirection.palette}:{}),...(!flexible&&!design.visualProfile&&!design.advancedStyle?{advancedStyle:'balanced'}:{})}:{})}});return result.project},
   calculators:project=>synthesizeCalculationSource(project,synthesis.plans,language),
   filters:project=>synthesizeFilterSource(project,filters.plans,language),
   components:project=>synthesizeComponents(project,components.plans,language),
   journey:project=>compileBusinessIntent(project,businessIntent,requirements,language,{strictStructure:!!flexible||!!brief}),
   programs:project=>synthesizeProgramSource(project,programs.plans,language),
   collections:project=>synthesizeCollections(project,engineering.collectionOrder.map(i=>collections.plans[i]),language),
   operations:project=>validateBusinessGoals(project.files,businessGoals.goals,language,requirements)??project
  });
 if(executed.project.questions)return {status:'clarification_required',questions:executed.project.questions,executable:false,publicationAuthorized:false};
 if(executed.project.status!=='draft')return {status:executed.project.status,result:{...result,project:executed.project},reviewRequired:true,executable:false,publicationAuthorized:false};
 result.project=executed.project;
 const dynamic=applyDynamicLayout(result.project,request.prompt);result.project=dynamic.project;
 const animationPlan=scopedAnimation.requests.length?{status:'retain',reason:'scoped-motion'}:resolveAnimationPlan(motionPreference,{seed:animationSeed,positioning:creativeDirection?.id??visualBusiness.positioning,sector:visualBusiness.sector});
 const motion=applyAnimationIntelligence(result.project,animationPlan);result.project=motion.project;
 if(motionPreference.explicit&&!motion.applied&&animationPlan.status==='selected')return {status:'clarification_required',questions:[{en:'The requested motion could not be safely applied. Please simplify the website structure.',sq:'Animacionet e kërkuara nuk mund të zbatoheshin në mënyrë të sigurt. Thjeshto strukturën e website-it.',fr:'Les animations demandées ne peuvent pas être appliquées en toute sécurité. Simplifiez la structure du site.'}[language]],executable:false,publicationAuthorized:false};
 const typed=applyTypographyIntelligence(result.project,typography),typographyApplied=typed!==result.project;result.project=typed;
 let image=scopedMedia.requests.length?{status:'retain',reason:'scoped-media'}:resolveImageIntelligence(request.prompt,{visualBusiness,positioning:creativeDirection?.id,seed:imageSeed,language,originalComposition:originalCompositionEnabled(creativeDirection),premiumComposition:!!creativeDirection?.concept});
 const beforeContextImages=result.project;
 let imaged=applyImageIntelligence(result.project,image);result.project=imaged.project;
 if(!imaged.placement&&image.status==='selected'&&['fitness-studio','photography-studio','fashion-boutique','electronics-showroom'].includes(image.id)){
  const compact={...stockImagePlan(image.id,language,'compact'),selection:image.selection};
  const retry=applyImageIntelligence(beforeContextImages,compact);if(retry.placement){image=compact;imaged=retry;result.project=retry.project;}
 }
 // Add a distinct, bounded illustrative landscape on the existing destination
 // page. Explicit media instructions, owner images and disabled images win.
 if(imaged.placement&&image.id==='travel-coast'&&image.selection==='contextual'&&!outline.active){
  const paths=Object.keys(result.project.files).filter(p=>p.endsWith('.html')&&travelPageRole(p)==='destinations');
  if(paths.length===1){const extra=applyImageIntelligence(result.project,stockImagePlan('travel-mountains',language,'compact'),{path:paths[0],scoped:true,forceEditorial:true});result.project=extra.project}
 }
 // A gallery/room page may use one distinct vetted contextual illustration.
 // Do not substitute a fictional photo for owner photos, explicit media choices,
 // or a request that disables images. Keep the existing source-size gate.
 if(completePages&&implicitPageList&&imaged.placement&&image.selection!=='explicit-subject'&&!image.id.startsWith('travel-')){
  const alternates={'architecture-exterior':'architecture-interior','architecture-interior':'architecture-exterior',museum:'museum-gallery','museum-gallery':'museum',hotel:'hotel-room','hotel-room':'hotel',bakery:'bakery-bread','bakery-bread':'bakery',shop:'shop-homegoods','shop-homegoods':'shop'};
  const alt=alternates[image.id],matches=pages.filter(page=>page.path!=='index.html'&&['gallery','rooms'].includes(pageRole(page))&&Object.hasOwn(result.project.files,page.path));
  if(alt&&matches.length){
   const gallery=matches.find(p=>pageRole(p)==='gallery')??matches[0],alternatePlan=stockImagePlan(alt,language,'compact');
   const extra=applyImageIntelligence(result.project,alternatePlan,{path:gallery.path,scoped:true,forceEditorial:true});
   result.project=extra.project;
   // If the original architecture hero consumes the source budget, use
   // two verified compact derivatives rather than leaving the gallery blank.
   if(!extra.placement&&image.id==='architecture-exterior'){
    const compactImage={...stockImagePlan(image.id,language,'compact'),selection:'contextual'};
    const compactHome=applyImageIntelligence(beforeContextImages,compactImage);
    if(compactHome.placement){
     const compactGallery=applyImageIntelligence(compactHome.project,alternatePlan,{path:gallery.path,scoped:true,forceEditorial:true});
     if(compactGallery.placement){image=compactImage;imaged=compactHome;result.project=compactGallery.project;}
    }
   }
  }
 }
 const candidates=scopedMediaCandidates(result.project,scopedMedia,pages,language,{visualBusiness,positioning:creativeDirection?.id,seed:imageSeed,originalComposition:originalCompositionEnabled(creativeDirection)});
 // Retry the real visual pipeline on a fresh draft only when a higher
 // resolution candidate cannot satisfy every explicit requirement.
 const finishVisual=(scopedImages,result)=>{
 const componentPlan=resolveComponentVisualPlan(componentPreference,{seed:componentSeed,positioning:creativeDirection?.id??visualBusiness.positioning,sector:visualBusiness.sector,direction:creativeDirection?.cards});
 const componentVisual=applyComponentIntelligence(result.project,componentPlan);result.project=componentVisual.project;
 const responsive=applyResponsiveIntelligence(result.project);result.project=responsive.project;
 const imageLed=!!imaged.placement&&image.presentation==='immersive'&&/\b(?:cinematic(?: [a-z-]+){0,3} (?:imagery|images?|photography|photos?)|imazhe? kinematografike|images? cinematographiques)\b/i.test(request.prompt);
 // The new service imagery is already a strong focal point. Do not
 // add an unrelated abstract scene unless the brief explicitly asks for 3D.
 const nicheImageLed=!!imaged.placement&&['fitness-studio','photography-studio','fashion-boutique','electronics-showroom','architecture-exterior','architecture-interior','bicycle-workshop','automotive-workshop','cleaning-service','travel-coast','travel-mountains'].includes(image.id);
 const depthPlan=(originalCompositionEnabled(creativeDirection)||rhythmPreference.mode==='adaptive'||imageLed||nicheImageLed)&&!depthPreference.explicit?{status:'retain',reason:'contextual-visual-composition'}:resolveDepthPlan(depthPreference,{seed:depthSeed,positioning:creativeDirection?.id??visualBusiness.positioning,sector:visualBusiness.sector,confidence:visualBusiness.confidence});
 const depth=applyDepthIntelligence(result.project,depthPlan,language);result.project=depth.project;
 if(depthPreference.explicit&&depthPlan.status==='selected'&&!depth.applied)return {status:'clarification_required',questions:[{en:'The abstract 3D scene could not be safely added. Simplify the website or select 3D style: none.',sq:'Skena abstrakte 3D nuk mund të shtohej në mënyrë të sigurt. Thjeshto website-in ose zgjidh stilin 3D: asnjë.',fr:'La scène 3D abstraite ne peut pas être ajoutée en toute sécurité. Simplifiez le site ou choisissez style 3D : aucun.'}[language]],executable:false,publicationAuthorized:false};
 const brandPlan=resolveBrandIdentity(brandPreference,{name:grounded.name,seed:brandSeed,positioning:creativeDirection?.id??visualBusiness.positioning,sector:visualBusiness.sector});
 const identity=applyBrandIdentity(result.project,brandPlan);result.project=identity.project;
 if(brandPreference.explicit&&brandPlan.status==='selected'&&!identity.applied)return {status:'clarification_required',questions:[{en:'The requested brand identity could not safely be applied to every page. Simplify the website or select brand identity: none.',sq:'Identiteti i kërkuar nuk mund të zbatohej në mënyrë të sigurt në çdo faqe. Thjeshto website-in ose zgjidh identiteti i markës: asnjë.',fr:'L’identité demandée ne peut pas être appliquée en toute sécurité à toutes les pages. Simplifiez le site ou choisissez identité de marque : aucun.'}[language]],executable:false,publicationAuthorized:false};
 const canvas=applyCreativeCanvas(result.project,canvasPreference,language);
 if(canvas.questions)return {status:'clarification_required',questions:canvas.questions,executable:false,publicationAuthorized:false};
 result.project=canvas.project;
 const originalVisual=applyOriginalVisualComposition(result.project,creativeDirection,{language,prompt:request.prompt,adaptSignature:rhythmPreference.mode!=='adaptive'&&mosaicPreference.mode!=='adaptive'&&canvasPreference.mode!=='adaptive',reserveBytes:(mosaicPreference.mode==='adaptive'?Buffer.byteLength(editorialMosaicCss)+1000:0)+(workbenchPreference.mode==='adaptive'?Buffer.byteLength(workbenchCss)+1000:0)});result.project=originalVisual.project;
 // A requested V19 signature must be actually rendered, not silently reported
 // as success when the source budget forced a legacy layout.
 if(creativeDirection?.concept?.startsWith('signature-')&&!originalVisual.applied)return {status:'clarification_required',questions:[{en:'The requested signature design could not be safely applied. Simplify the website or choose a simpler style.',sq:'Dizajni i personalizuar nuk mund të zbatohej në mënyrë të sigurt. Thjeshto website-in ose zgjidh një stil më të thjeshtë.',fr:'Le design signature demandé ne peut pas être appliqué en toute sécurité. Simplifiez le site ou choisissez un style plus simple.'}[language]],executable:false,publicationAuthorized:false};
 const draftVisual=firstDraft?applyFirstDraftVisual(result.project,firstDraft.sector,{originalApplied:originalVisual.applied}):{project:result.project,applied:false};result.project=draftVisual.project;
 const interaction=applyPremiumExperience(result.project,experience,language);result.project=interaction.project;
 if(interaction.questions)return {status:'clarification_required',questions:interaction.questions,executable:false,publicationAuthorized:false};
 const rhythm=applyVisualRhythm(result.project,rhythmPreference,language,pages);if(rhythm.questions)return {status:'clarification_required',questions:rhythm.questions,executable:false,publicationAuthorized:false};result.project=rhythm.project;
 const mosaic=applyEditorialMosaic(result.project,mosaicPreference,language,pages);if(mosaic.questions)return {status:'clarification_required',questions:mosaic.questions,executable:false,publicationAuthorized:false};result.project=mosaic.project;
 const workbench=applyWorkbench(result.project,workbenchPreference,language);if(workbench.questions)return {status:'clarification_required',questions:workbench.questions,executable:false,publicationAuthorized:false};result.project=workbench.project;
 const scopedMotion=applyScopedAnimation(result.project,scopedAnimation,pages,language);if(scopedMotion.questions)return scopedMotion;result.project=scopedMotion.project;
 const businessGoalConflict=validateBusinessGoals(result.project.files,businessGoals.goals,language,requirements);
 if(businessGoalConflict)return {status:'clarification_required',questions:businessGoalConflict.questions,executable:false,publicationAuthorized:false};
 const brand=spec.brand===undefined?null:createBrandTokens(spec.brand);
 const visualIntelligence={...visualBusiness,...(firstDraft?{firstDraftVisual:{applied:draftVisual.applied,...(draftVisual.applied?{mode:draftVisual.mode,pages:draftVisual.pages,compactHero:draftVisual.compactHero}:{reason:draftVisual.reason??'not-applicable'})}}:{}),...(workbench.groups.length?{adaptiveWorkbench:{groups:workbench.groups}}:{}),...(mosaic.groups.length?{editorialMosaic:{groups:mosaic.groups}}:{}),...(rhythm.groups.length?{creativeRhythm:{groups:rhythm.groups}}:{}),...(canvas.groups.length?{adaptiveCanvas:{groups:canvas.groups}}:{}),...(experience.mode?{interactiveExperience:{mode:experience.mode,applied:interaction.applied,pages:interaction.pages,mediaPages:interaction.mediaPages}}:{}),...(creativeDirection?.concept?{creativeConcept:{id:creativeDirection.concept,applied:originalVisual.applied,...(originalVisual.reason?{reason:originalVisual.reason}:{})}}:{}),...(originalVisual.signatureGroups?.length?{signatureComposition:{mode:creativeDirection.hero,groups:originalVisual.signatureGroups}}:{}),originalVisualComposition:{applied:originalVisual.applied,...(originalVisual.reason?{reason:originalVisual.reason}:{})},brandIdentity:{...brandPlan,applied:identity.applied,pages:identity.pages??[]},responsiveIntelligence:{applied:responsive.applied,...responsive.plan},depthIntelligence:{...depthPlan,applied:depth.applied,solids:depth.solids??0},animationIntelligence:{...animationPlan,applied:motion.applied||scopedMotion.report.length>0},...(scopedMotion.report.length?{scopedAnimation:scopedMotion.report}:{}),colorIntelligence:color,typographyIntelligence:{...typography,applied:typographyApplied},imageIntelligence:{...image,applied:!!imaged.placement,placement:imaged.placement},...(scopedImages.report.length?{scopedMedia:scopedImages.report}:{}),componentIntelligence:{...componentPlan,applied:componentVisual.components.length>0,components:componentVisual.components},appliedDirection:creativeDirection?.id??null,dynamicLayoutGroups:dynamic.groups.filter(g=>!mosaic.groups.some(m=>m.path===g.path)),appliedAxes:creativeDirection?Object.fromEntries(['hero','type','cards','nav','motif','palette'].map(k=>[k,originalVisual.fallbackAxes?.[k]??creativeDirection[k]])):null};
 if(scopedAnimation.requests.length&&!verifyScopedAnimation(result.project.files,scopedAnimation,pages,scopedMotion.report))return scopedAnimationQuestion(language);
 if(scopedMedia.requests.length&&!verifyScopedMedia(result.project.files,scopedMedia,pages,language,scopedImages.report))return scopedMediaQuestion(language);
 if(workbench.groups.length&&!verifyWorkbench(result.project.files,workbench.groups))return planningClarification(language);
 if(mosaic.groups.length&&!verifyEditorialMosaic(result.project.files,mosaic.groups,mosaicPreference,pages))return planningClarification(language);
 if(rhythm.groups.length&&!verifyVisualRhythm(result.project.files,rhythm.groups,rhythmPreference,pages))return planningClarification(language);
 if(canvas.groups.length&&!verifyCreativeCanvas(result.project.files,canvas.groups))return planningClarification(language);
 if(architecture.routes.length&&!verifyDynamicArchitecture(result.project.files,siteArchitecture))return planningClarification(language);
 if(outcomePlan&&!verifyNamedArchitecture(result.project.files,outcomePlan))return outcomeClarification(language);
 if(!verifyDeepPromptOutline(result.project.files,outline,language,grounded.name))return outlineClarification(language);
 if(dashboards.length&&!generatedDashboardAnalysis(result.project.files,dashboards,apis).every(a=>a.active))return dashboardClarification(language);
 if(apis.length&&!generatedApiAnalysis(result.project.files,apis).every(a=>a.active))return apiClarification(language);
 const scenarioCoverage=scenarios.stories.length?scenarioAnalysis(result.project.files,bound.stories):null;if(scenarioCoverage&&!scenarioCoverage.complete)return {status:'clarification_required',questions:scenarioQuestion(language,'source').questions,executable:false,publicationAuthorized:false};
 let engineeringPlan;try{engineeringPlan=completeEngineeringPlan(engineering,executed.completed,result.project.files)}catch{return planningClarification(language)}
 return {status:result.project.status,result,engineeringPlan,visualIntelligence,...(apis.length?{generatedApis:apis}:{}),...(dashboards.length?{generatedDashboards:dashboards}:{}),...(scenarioCoverage?{scenarioCoverage}:{}),...(dynamicContent.status==='ready'?{contentIntelligence:{mode:'grounded-local',source:dynamicContent.source,tone:dynamicContent.tone,appliedPages:brief?[]:dynamicFlex?.applied??[...new Set([...dynamicEditorial.applied,...dynamicFallback.applied])]}}:{}),...(businessGoals.goals.length?{businessIntelligence:businessGoalAnalysis(result.project.files,businessGoals.goals)}:{}),brand,brandApplied:false,reviewRequired:true,executable:false,publicationAuthorized:false};
 };
 let firstFailure=null;
 for(const candidate of candidates){
  const finished=finishVisual(candidate,{...result,project:candidate.project});
  if(finished.status==='draft'){
   if(!scopedMedia.requests.length||Buffer.byteLength(JSON.stringify({files:finished.result.project.files,expectedRevision:0}))<=248000)return finished;
   firstFailure??=scopedMediaQuestion(language);
  }else if(!scopedMedia.requests.length)return finished;
  else firstFailure??=finished;
 }
 return firstFailure??scopedMediaQuestion(language);
}
