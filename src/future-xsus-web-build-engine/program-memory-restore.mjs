import {programState,programOrder,recompileProgramSource} from './program-source.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {validateAssistantFocus} from './assistant-edits.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {assertFiltersPreserved} from './filter-synthesis.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const q='"([^"\\r\\n]+)"',v='\\s+(?:from version|nga versioni|de la version)\\s+([1-9]\\d{0,8})[.!]?$';
const all=new RegExp('^(?:restore (?:the )?input settings of (?:the )?tool|rikthe parametrat e mjetit|restaure(?:r|z)? les param[eè]tres de l[’\']outil)\\s+'+q+v,'iu');
const single=new RegExp('^(?:restore (?:the )?field|rikthe fush[eë]n|restaure(?:r|z)? le champ)\\s+'+q+'\\s+(?:in (?:the )?tool|n[eë] mjetin|dans l[’\']outil)\\s+'+q+v,'iu');
const prefix=/^(?:restore (?:the )?input settings|rikthe parametrat e mjetit|restaure(?:r|z)? les param[eè]tres de l[’']outil|restore (?:the )?field|rikthe fush[eë]n|restaure(?:r|z)? le champ)\b/iu;
const ask={en:'Choose a verified earlier input checkpoint in this project with the same tool and field identities, e.g. Restore input settings of tool "Rental estimate" from version 1. Current formulas and unrelated source stay unchanged.',sq:'Zgjidh një pikë të mëparshme të verifikuar të këtij projekti me të njëjtin mjet dhe fusha, p.sh. Rikthe parametrat e mjetit "Oferta" nga versioni 1. Formulat aktuale dhe kodi tjetër ruhen.',fr:'Choisissez un point de mémoire vérifié du même projet et outil, p. ex. Restaurez les paramètres de l’outil « Estimation » de la version 1. Les formules actuelles et le code non concerné restent inchangés.'};
const reject=lang=>{throw clarificationError([ask[lang]])};
export function parseProgramMemoryRequest(prompt,language){
 const value=String(prompt).trim().replace(/[“”«»]/g,'"');
 let m;if((m=all.exec(value)))return {title:m[1],revision:Number(m[2]),field:null};if((m=single.exec(value)))return {field:m[1],title:m[2],revision:Number(m[3])};
 // Avoid intercepting earlier unrelated historical editing grammar.
 if(prefix.test(value)&&/(?:from version|nga versioni|de la version)/iu.test(value))reject(language);
 return null;
}
export function prepareProgramMemoryRestore({request,current,checkpoint,language,revision}){
 try{
  if(!request||!checkpoint||checkpoint.revision!==request.revision||checkpoint.revision>=revision)throw Error();
  const states=Object.keys(current).filter(p=>p.endsWith('.html')).sort().map(path=>({path,...programState(current,path)}));if(states.some(s=>!s.ok))throw Error();
  const matches=states.flatMap(s=>s.records.map(r=>({...r,path:s.path}))).filter(r=>fold(r.graph.title)===fold(request.title));if(matches.length!==1)throw Error();
  const target=matches[0],prior=checkpoint.programs.filter(p=>p.id===target.id&&p.path===target.path&&fold(p.title)===fold(target.graph.title));if(prior.length!==1)throw Error();
  const graph=structuredClone(target.graph),typed=graph.inputs.filter(f=>f.domain),selected=request.field===null?typed:typed.filter(f=>fold(f.label)===fold(request.field)||f.key===fold(request.field));
  if(!selected.length||request.field!==null&&selected.length!==1||request.field===null&&selected.length!==prior[0].inputs.length)throw Error();
  const fieldKeys=[];
  for(const field of selected){const old=prior[0].inputs.filter(f=>f.key===field.key&&fold(f.label)===fold(field.label)&&f.domain.kind===field.domain.kind);if(old.length!==1)throw Error();if(JSON.stringify(field.domain)!==JSON.stringify(old[0].domain)){field.domain=structuredClone(old[0].domain);fieldKeys.push(field.key)}}
  if(!fieldKeys.length)throw Error();
  programOrder(graph);const files=recompileProgramSource(current,[{id:target.id,graph}]);
  assertCalculatorsPreserved(current,files,language,{programEditIds:[target.id]});assertFiltersPreserved(current,files,language);assertComponentsPreserved(current,files,language);
  if(Object.keys(current).length!==Object.keys(files).length||Object.keys(current).some(p=>![target.path,'xs-program.js'].includes(p)&&current[p]!==files[p]))throw Error();
  const focus=validateAssistantFocus(files,{kind:'section',path:target.path,name:graph.title});
  return {files,operations:[{kind:'program-memory-restore',path:target.path}],focus,programEdit:{version:1,targets:[{path:target.path,id:target.id,title:graph.title,operations:1}]},programRestore:{version:1,revision:request.revision,path:target.path,id:target.id,fieldKeys},restoredFrom:request.revision,baseRevision:revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
 }catch{return reject(language)}
}
