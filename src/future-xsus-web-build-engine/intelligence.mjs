import {resolveCreativeDirection} from './creative-direction.mjs';
import {normalizeProjectIdentity} from './project-identity.mjs';
import {generateCustomWebsite,compileCustomWebsite} from './universal.mjs';
import {createBrandTokens} from './brand.mjs';
import {resolveAdaptiveDesign} from './adaptive-design.mjs';
import {resolveAdvancedDesign} from './advanced-composition.mjs';
import {groundPageContent} from './content-grounding.mjs';
import {composePage,createDesignSystem} from './design.mjs';
import {resolveFlexiblePresentation} from './flexible-presentation.mjs';
import {parseFlexibleBrief,compileFlexibleBrief,flexiblePlanPages} from './flexible-brief.mjs';
import {parseStructuredBrief,declaredProjectName} from './structured-brief.mjs';
import {groundWebsiteSpecification} from './grounded-requirements.mjs';
export async function generateFromPrompt({prompt,name,language='en'},{interpret,plan}={}){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>12000||typeof name!=='string'||!name.trim()||name.length>120||!['en','sq','fr'].includes(language)||typeof interpret!=='function'||typeof plan!=='function')throw TypeError('Invalid generation request');
 const legacy=parseStructuredBrief(prompt,language),flex=parseFlexibleBrief(prompt,language);
 const useFlex=!!flex&&(!flex.standardNatural||flex.entries.some(e=>['event','support'].includes(e.role)))&&(!legacy||!legacy.culture||flex.mode==='pages'||flex.entries.length!==legacy.roles.length);
 const brief=useFlex?null:legacy;
 const request={contractVersion:'1.0.0',prompt:prompt.trim(),name:(brief||useFlex)&&declaredProjectName(prompt)||normalizeProjectIdentity(name,prompt,language),language,executionAllowed:false};
 const intent=await interpret(structuredClone(request));
 if(!intent||intent.contractVersion!=='1.0.0'||!['ready','clarification_required'].includes(intent.status))throw Error('Invalid interpretation');
 if(intent.status==='clarification_required'){
 if(!Array.isArray(intent.questions)||!intent.questions.length||intent.questions.length>10||intent.questions.some(q=>typeof q!=='string'||!q.trim()||q.length>1000))throw Error('Invalid clarification');
 return {status:'clarification_required',questions:[...intent.questions],executable:false,publicationAuthorized:false};
 }
 const strategy=await plan({contractVersion:'1.0.0',intent:structuredClone(intent),name:request.name,language,executionAllowed:false});
 if(!strategy||strategy.contractVersion!=='1.0.0'||strategy.reviewRequired!==true||strategy.executable!==false||!strategy.specification)throw Error('Invalid strategic plan');
 const reviewed=strategy.specification;
 createDesignSystem(reviewed.design);
 // Validate the reviewed structure and all source sections before modifying placeholder copy.
 compileCustomWebsite({name:request.name,language,pages:reviewed.pages,resources:reviewed.resources,capabilities:reviewed.capabilities,design:reviewed.design});
 for(const page of reviewed.pages)composePage({title:page.title,language,sections:page.sections,design:reviewed.design});
 const grounded=groundWebsiteSpecification(strategy.specification,request);
 const spec=groundPageContent(grounded.spec,{...request,name:grounded.name});
 const {structuredBrief:ignored,flexibleBrief:ignoredFlex,flexPresentation:ignoredStyle,creativeDirection:ignoredCreative,...reviewedDesign}=spec.design??{};
 const design=resolveAdvancedDesign(request.prompt,resolveAdaptiveDesign(request.prompt,reviewedDesign,{sectorDefaults:true}));
 const flexible=useFlex?compileFlexibleBrief(flex,grounded.name,legacy):null;
 const flexPresentation=flexible?resolveFlexiblePresentation(request.prompt,design,flexible):null;
 const creativeDirection=brief?null:resolveCreativeDirection(request.prompt,design,{flexible:!!flexible,theme:flexible?.theme??null});
 const result=generateCustomWebsite({name:grounded.name,language,pages:flexible?flexiblePlanPages(flexible):brief?.singlePage?spec.pages.filter(p=>p.path==='index.html'):spec.pages,resources:spec.resources,capabilities:spec.capabilities,design:{...design,...(brief?{structuredBrief:brief}:{}),...(flexible?{flexibleBrief:flexible,flexPresentation,...(flexPresentation.palette?{palette:flexPresentation.palette}:{}),motion:flexPresentation.motion}:{}),...(creativeDirection?{creativeDirection,...(creativeDirection.palette?{palette:creativeDirection.palette}:{}),...(!flexible&&!design.visualProfile&&!design.advancedStyle?{advancedStyle:'balanced'}:{})}:{})}});
 const brand=spec.brand===undefined?null:createBrandTokens(spec.brand);
 return {status:result.project.status,result,brand,brandApplied:false,reviewRequired:true,executable:false,publicationAuthorized:false};
}
