// Canonical wizard edits: exact named steps/options, an explicit guide or saved
// focus, and bounded operations. No arbitrary markup or runtime modification.
import {validWizardSteps} from './wizard-component.mjs';
import {wizardBusinessRoles} from './business-workflow.mjs';
import {pageWebsiteFeature} from './website-operations.mjs';
const q=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»)`;
const ref=String.raw`(?:${q}|[\p{L}\p{N}_./ -]{1,100}?)`;
const val=s=>s?.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const guide=String.raw`(?:step-by-step guide|step-by-step selector|multi-step selector|guided selector|guide|wizard|udh[eë]zues(?:in|it|i)?(?: me hapa)?|assistant(?: par [eé]tapes)?|s[eé]lecteur par [eé]tapes)`;
const relative=String.raw`(?:this guide|this wizard|this step-by-step guide|k[eë]t[eë] udh[eë]zues(?: me hapa)?|ce(?:t)? assistant(?: par [eé]tapes)?|ce guide)`;
const target=String.raw`(?:${guide}\s+(${ref})|${relative})`;
const page=String.raw`(?:\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\s+(${ref}))?`;
const step=String.raw`(?:step|hapin|hapi|hapit|[eé]tape|l.[eé]tape)`;
const option=String.raw`(?:option|opsionin|opsioni|l.option)`;
const inWord=String.raw`(?:in|into|to|n[eë]|te|dans|[aà])`;
const fromWord=String.raw`(?:from|in|nga|n[eë]|de|dans)`;
const to=String.raw`(?:to|n[eë]|en|[aà])`;
const inGuide=String.raw`\s+(?:in|of|to|from|n[eë]|te|t[eë]|i|e|nga|dans|de|du|[aà])\s+${target}${page}`;
const re=s=>new RegExp('^'+s+'[.!?]?$','iu');
const patterns=[
 [re(String.raw`(?:add|shto|ajoutez)\s+${option}\s+(${q})\s+${inWord}\s+${step}\s+(${q})${inGuide}`),'component-wizard-option-add',m=>({option:val(m[1]),step:val(m[2]),name:val(m[3]),page:val(m[4])})],
 [re(String.raw`(?:remove|delete|hiq|fshi|supprimez)\s+${option}\s+(${q})\s+${fromWord}\s+${step}\s+(${q})${inGuide}`),'component-wizard-option-remove',m=>({option:val(m[1]),step:val(m[2]),name:val(m[3]),page:val(m[4])})],
 [re(String.raw`(?:change|rename|ndrysho|riem[eë]rto|modifiez|renommez)\s+${option}\s+(${q})\s+${to}\s+(${q})\s+${inWord}\s+${step}\s+(${q})${inGuide}`),'component-wizard-option-rename',m=>({option:val(m[1]),value:val(m[2]),step:val(m[3]),name:val(m[4]),page:val(m[5])})],
 [re(String.raw`(?:add|shto|ajoutez)\s+${step}\s+(${q})\s+(?:with (?:the )?options|me opsionet|avec les options)\s+(${q}(?:\s*,\s*(?:(?:and|dhe|et)\s+)?${q}|\s+(?:and|dhe|et)\s+${q})+)${inGuide}`),'component-wizard-step-add',m=>({step:val(m[1]),options:[...m[2].matchAll(new RegExp(q,'gu'))].map(x=>val(x[0])),name:val(m[3]),page:val(m[4])})],
 [re(String.raw`(?:remove|delete|hiq|fshi|supprimez)\s+${step}\s+(${q})${inGuide}`),'component-wizard-step-remove',m=>({step:val(m[1]),name:val(m[2]),page:val(m[3])})],
 [re(String.raw`(?:rename|change|riem[eë]rto|ndrysho|renommez|modifiez)\s+${step}\s+(${q})\s+${to}\s+(${q})${inGuide}`),'component-wizard-step-rename',m=>({step:val(m[1]),value:val(m[2]),name:val(m[3]),page:val(m[4])})],
 [re(String.raw`(?:move|zhvendos|d[eé]placez)\s+${step}\s+(${q})\s+(before|after|para|pas|avant|apr[eè]s)\s+${step}\s+(${q})${inGuide}`),'component-wizard-step-move',m=>({step:val(m[1]),before:/^(before|para|avant)$/iu.test(m[2]),anchor:val(m[3]),name:val(m[4]),page:val(m[5])})]
];
export const wizardEditKinds=Object.freeze(patterns.map(x=>x[1]));
export const wizardEditMention=new RegExp(String.raw`(?<![\p{L}\p{N}_])(?:${guide}|${relative})(?![\p{L}\p{N}_])`,'iu');
export function parseWizardEdit(command){
 for(const [pattern,kind,extract] of patterns){const m=pattern.exec(command);if(m){const op=extract(m);return {kind,type:'wizard',...op,...(!op.name?{relative:true}:{})}}}
 return null;
}
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const find=(values,name)=>values.findIndex(v=>fold(v)===fold(name));
const countOption=v=>/^[1-9]\d{0,2}$/.test(v)&&Number(v)<=100;
// Keep the existing business binding(s) when editing a linked wizard. A label
// may be renamed to another supported synonym, but not silently repurposed or
// duplicated. Product values are checked against live stock on publication.
function preservesBindings(old,steps,source,language){
 const roles=wizardBusinessRoles[language];if(!roles)return false;
 const matches=(list,role)=>list.filter(s=>roles[role].some(x=>fold(x)===fold(s.label)));
 const active=[];
 if(pageWebsiteFeature(old.page,source,'booking'))active.push('guests');
 if(pageWebsiteFeature(old.page,source,'catalog'))active.push('item','count');
 for(const role of active){
  const before=matches(old.steps,role),after=matches(steps,role);
  if(after.length>1&&after.length>before.length||before.length===1&&after.length!==1)return false;
  if(role!=='item'&&after.length===1&&JSON.stringify(before[0]?.options)!==JSON.stringify(after[0].options)&&!after[0].options.every(countOption))return false;
 }
 return true;
}
export function editWizardDefinition(old,op,source,language){
 const steps=structuredClone(old.steps),index=find(steps.map(s=>s.label),op.step);
 if(op.kind==='component-wizard-step-add'){if(index!==-1)return null;steps.push({label:op.step,options:op.options})}
 else{
  if(index<0)return null;const item=steps[index];
  if(op.kind==='component-wizard-step-remove')steps.splice(index,1);
  else if(op.kind==='component-wizard-step-rename')item.label=op.value;
  else if(op.kind==='component-wizard-step-move'){
   if(fold(op.step)===fold(op.anchor)||find(steps.map(s=>s.label),op.anchor)<0)return null;
   steps.splice(index,1);const anchor=find(steps.map(s=>s.label),op.anchor);steps.splice(anchor+(op.before?0:1),0,item);
  }else{
   const i=find(item.options,op.option);
   if(op.kind==='component-wizard-option-add'){if(i!==-1)return null;item.options.push(op.option)}
   else {if(i<0)return null;if(op.kind==='component-wizard-option-remove')item.options.splice(i,1);else if(op.kind==='component-wizard-option-rename')item.options[i]=op.value;else return null}
  }
 }
 if(!validWizardSteps(steps)||!preservesBindings(old,steps,source,language)||JSON.stringify(steps)===JSON.stringify(old.steps))return null;
 return {steps};
}
