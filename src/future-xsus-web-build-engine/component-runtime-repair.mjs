// V15.9. Recover only missing, reviewed component executables/references and
// entire absent stylesheet blocks. No inference of prices, choices or content.
import {posix} from 'node:path';
import {componentState} from './component-synthesis.mjs';
import {wizardScript,wizardCss} from './wizard-component.mjs';
import {configuratorScript,configuratorCss} from './configurator-component.mjs';
import {balancedCss} from './quality-audit.mjs';
const types=[
 {kind:'wizard',file:'xs-wizard.js',script:wizardScript,css:wizardCss,marker:'.xs-component-wizard'},
 {kind:'configurator',file:'xs-configurator.js',script:configuratorScript,css:configuratorCss,marker:'.xs-component-configurator'}
];
export const componentRepairCodes=Object.freeze(types.flatMap(t=>['runtime','reference','style'].map(k=>'repair-'+t.kind+'-'+k)));
const states=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort().map(path=>({path,...componentState(files,path,{definitionOnly:true})}));
function link(path,file){return '<script src="'+posix.relative(posix.dirname(path),file)+'" defer></script>'}
export function diagnoseComponentRuntimes(files){
 const pages=states(files),findings=[];
 for(const t of types){
  const targets=pages.filter(s=>s.ok&&s.blocks.some(b=>b.kind===t.kind));if(!targets.length)continue;
  if(!Object.hasOwn(files,t.file))findings.push({path:t.file,code:t.kind+'_runtime_missing'});
  else if(files[t.file]!==t.script)findings.push({path:t.file,code:t.kind+'_runtime_modified'});
  if(!files['design.css']?.includes(t.css))findings.push({path:'design.css',code:t.kind+'_style_missing'});
  for(const s of targets)if(!files[s.path].includes(link(s.path,t.file)))findings.push({path:s.path,code:t.kind+'_reference_missing'});
 }
 return findings;
}
export function repairComponentRuntimes(original){
 const fail=()=>({files:{...original},changes:[]});
 const pages=states(original),files={...original},changes=[];
 if(pages.some(s=>!s.ok))return fail();
 for(const t of types){
  const targets=pages.filter(s=>s.blocks.some(b=>b.kind===t.kind));if(!targets.length)continue;
  if(Object.hasOwn(files,t.file)&&files[t.file]!==t.script)return fail();
  if(!Object.hasOwn(files,t.file)){files[t.file]=t.script;changes.push({path:t.file,code:'repair-'+t.kind+'-runtime'})}
  if(typeof files['design.css']!=='string'||!balancedCss(files['design.css']))return fail();
  if(!files['design.css'].includes(t.css)){
   // Partial/edited styles are not proof that the original engine block was deleted.
   if(files['design.css'].includes(t.marker))return fail();
   files['design.css']+=t.css;changes.push({path:'design.css',code:'repair-'+t.kind+'-style'});
  }
  for(const s of targets){
   const expected=link(s.path,t.file),html=files[s.path];
   if(html.includes(expected))continue;
   if(html.includes(t.file)||html.split('</body>').length!==2)return fail();
   files[s.path]=html.replace('</body>',()=>expected+'</body>');changes.push({path:s.path,code:'repair-'+t.kind+'-reference'});
  }
 }
 if(diagnoseComponentRuntimes(files).length||pages.some(s=>!componentState(files,s.path,{definitionOnly:true}).ok))return fail();
 return {files,changes};
}
