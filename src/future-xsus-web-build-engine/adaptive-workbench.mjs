// V17.7: functional visual composition inferred from verified program graphs.
// The HTML of each tool and its executable artifact remain byte-identical.
import {createHash} from 'node:crypto';
import {programState} from './program-source.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const marker='xs-v177-workbench';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const question={
 en:'Choose Application design: adaptive or off. Adaptive design requires at least one generated interactive tool without a fixed tool layout.',
 sq:'Zgjidh Dizajni i aplikacionit: adaptiv ose jo. Dizajni adaptiv kërkon të paktën një mjet interaktiv të gjeneruar pa kompozim të fiksuar.',
 fr:'Choisissez Design de l’application : adaptatif ou désactivé. Le design adaptatif nécessite au moins un outil interactif généré sans mise en page imposée.'
};
export const workbenchQuestion=language=>({questions:[question[language]]});
export function parseWorkbench(prompt,language='en'){
 if(typeof prompt!=='string'||!Object.hasOwn(question,language))throw TypeError('Invalid workbench request');
 const modes=[],lines=[];
 for(const raw of prompt.split(/\r?\n/)){
  const m=/^\s*(?:Application design|Dizajni i aplikacionit|Design de l['’]application)\s*:\s*(.*?)\s*$/iu.exec(raw);
  if(!m){const sentence=fold(raw).replace(/[.!]$/,'');if(/^(?:use adaptive application design|perdor dizajn adaptiv te aplikacionit|utilisez un design adaptatif pour l[’']application)$/.test(sentence)){modes.push('adaptive');continue}lines.push(raw);continue}
  const v=fold(m[1]),mode=/^(adaptive|adaptiv[ei]?|adaptatif|adaptative)$/.test(v)?'adaptive':/^(off|jo|non|desactivee?)$/.test(v)?'off':null;
  if(!mode)return workbenchQuestion(language);modes.push(mode);
 }
 if(modes.length>1||modes.length&&!lines.join('\n').trim())return workbenchQuestion(language);
 return {mode:modes[0]??'off',prompt:modes.length?lines.join('\n'):prompt};
}
// Selectors derive the live geometry from the canonical DOM (including after a
// permitted edit), not from stale numeric classes or untrusted CSS values.
const root='body.'+marker+':not([class*="xs-assistant-page-"],[class*="xs-redesign-layout-"],[class*="xs-redesign-cards-"])';
const tool=root+' main>section.xs-program[data-xs-program]:not(.xs-program-stack,.xs-program-columns,.xs-program-compact,[hidden],[class*="xs-ve-"],[class*="xs-assistant-scoped"])';
const input=tool+'>.xs-program-inputs',result=tool+'>.xs-program-results';
const many=tool+':has(>.xs-program-inputs>label:nth-child(3))';
const pair=tool+':not(:has(>.xs-program-results>article:nth-child(3)))';
const rule=(s,css)=>s+'{'+css+'}\n';
export const workbenchCss='\n/* XSUS V17.7 adaptive application workbench */\n'+
 rule(tool,'box-sizing:border-box!important;display:grid!important;grid-template-columns:minmax(0,1fr)!important;align-items:start;gap:clamp(.65rem,2vw,1.4rem)!important;width:100%!important;max-width:100%!important;text-align:start!important;padding:clamp(.8rem,3vw,2.4rem)!important;border:1px solid var(--accent)!important;border-radius:clamp(.5rem,1.6vw,1.35rem)!important;background:var(--surface)!important;color:var(--fg)!important')+
 rule(tool+'>*','min-width:0!important;grid-column:1/-1;grid-row:auto!important;margin:0!important;overflow-wrap:anywhere')+
 rule(tool+'>h2','font-size:clamp(1.45rem,3.8vw,2.9rem)!important;line-height:1.15!important;padding-block-end:.8rem;border-bottom:1px solid var(--accent);max-width:100%!important;text-align:start!important')+
 rule(input,'display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:.8rem!important;align-items:start;padding:clamp(.65rem,2vw,1.2rem);background:var(--bg);border:1px solid var(--accent);border-radius:.7rem;box-sizing:border-box')+
 rule(input+'>label','display:grid!important;min-width:0;gap:.45rem;overflow-wrap:anywhere')+
 rule(input+' :is(input,select)','box-sizing:border-box;min-height:44px;width:100%;max-width:100%;min-width:0')+
 rule(result,'display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:.65rem!important;align-items:stretch')+
 rule(result+'>article','box-sizing:border-box;min-width:0!important;max-width:100%;margin:0!important;padding:clamp(.8rem,2vw,1.4rem)!important;background:var(--bg)!important;color:var(--fg)!important;border:1px solid var(--accent)!important;border-inline-start:4px solid var(--accent)!important;border-radius:.65rem!important;box-shadow:none!important;text-align:start!important')+
 rule(result+' output','display:block!important;font-size:clamp(1.1rem,2.2vw,1.65rem)!important;font-variant-numeric:tabular-nums;line-height:1.16;overflow-wrap:anywhere;max-width:100%')+
 rule(pair+'>.xs-program-results output','font-size:clamp(1.35rem,3vw,2.2rem)!important')+
 rule(tool+':has(.xs-program-inputs :is(input,select):invalid)>.xs-program-results output','font-size:1rem!important;font-weight:600!important')+
 '@media(min-width:700px){'+rule(input,'grid-template-columns:repeat(2,minmax(0,1fr))!important')+rule(result,'grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr))!important')+'}\n'+
 '@media(min-width:1024px){'+
 rule(tool,'grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important')+
 rule(many,'grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)!important')+
 rule(input,'grid-column:1!important;grid-row:2!important;align-self:start')+
 rule(result,'grid-column:2!important;grid-row:2!important;grid-template-columns:minmax(0,1fr)!important;align-self:stretch')+
 rule(tool+':not(:has(>.xs-program-inputs>label:nth-child(3)))>.xs-program-inputs','grid-template-columns:minmax(0,1fr)!important')+
 rule(many+'>.xs-program-inputs','grid-template-columns:repeat(2,minmax(0,1fr))!important')+
 rule(tool+'>:not(h2,.xs-program-inputs,.xs-program-results)','grid-column:1/-1!important')+'}\n';
function plan(files){
 const groups=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const state=programState(files,path);if(!state.ok)return null;
  const html=files[path],body=/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i.exec(html);
  if(state.records.some(r=>!r.graph.layout)&&(!body||/xs-assistant-page-|xs-redesign-(?:layout|cards)-/.test(body[1])))return null;
  for(const {id,graph} of state.records)if(!graph.layout)groups.push({path,id,inputs:graph.inputs.length,outputs:graph.outputs.length,composition:graph.inputs.length>=3?'workbench':'calculator',resultEmphasis:graph.outputs.length===2?'pair':'dense'});
 }
 return groups;
}
const addMarker=html=>html.replace(/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i,(tag,classes)=>tag.replace('class="'+classes+'"','class="'+classes+' '+marker+'"'));
const countMarker=html=>[...html.matchAll(/\bclass="([^"]*)"/g)].flatMap(m=>m[1].split(/\s+/)).filter(c=>c===marker).length;
export function applyWorkbench(project,pref,lang){
 if(pref.mode!=='adaptive')return {project,groups:[]};
 const files={...project.files},groups=plan(files);
 if(project.status!=='draft'||!groups?.length||typeof files['design.css']!=='string'||files['design.css'].includes(workbenchCss))return workbenchQuestion(lang);
 for(const path of new Set(groups.map(r=>r.path))){
  if(countMarker(files[path]))return workbenchQuestion(lang);
  files[path]=addMarker(files[path]);
 }
 files['design.css']+=workbenchCss;
 const validation=validateProject(files),technical=auditGeneratedWebsite(files);
 if(!validation.valid||!technical.valid||Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000||!verifyWorkbench(files,groups))return workbenchQuestion(lang);
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical}},groups};
}
export function verifyWorkbench(files,groups){
 if(!Array.isArray(groups)||!groups.length||typeof files?.['design.css']!=='string'||files['design.css'].split(workbenchCss).length!==2)return false;
 const expected=plan(files);if(!expected||JSON.stringify(expected)!==JSON.stringify(groups))return false;
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const n=groups.some(r=>r.path===path)?1:0,body=/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i.exec(files[path]);
  if(countMarker(files[path])!==n||Number(!!body?.[1].split(/\s+/).includes(marker))!==n)return false;
 }
 return true;
}
