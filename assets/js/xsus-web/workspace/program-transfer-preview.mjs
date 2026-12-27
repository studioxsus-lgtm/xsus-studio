import {validProgramValue,validProgramInput} from './program-input-domain.mjs?v=120';
import {domainsOverlap} from './typed-transfer-runtime.mjs?v=124';
const words={
 en:{go:'Continue with these values',wait:'Complete every transferred value to continue.',received:'Values copied from the preceding tool. Review them; they are editable estimates.',invalid:'No valid transferred values. Enter the values yourself.',preview:'Cross-page transfer works in the published website or exported files. Private preview does not leave the current page.',note:'Only the listed numeric values travel in the link. No data are submitted.'},
 sq:{go:'Vazhdo me këto vlera',wait:'Plotëso çdo vlerë të transferuar për të vazhduar.',received:'Vlerat u morën nga mjeti paraprak. Kontrolloji; janë vlera të ndryshueshme orientuese.',invalid:'Nuk ka vlera të vlefshme nga faqja tjetër. Plotësoji vetë.',preview:'Kalimi ndërmjet faqeve funksionon në website-in e publikuar ose skedarët e eksportuar. Parapamja private nuk largohet nga faqja aktuale.',note:'Vetëm vlerat numerike të listuara kalojnë në lidhje. Asnjë e dhënë nuk dërgohet.'},
 fr:{go:'Continuer avec ces valeurs',wait:'Complétez toutes les valeurs transférées pour continuer.',received:'Valeurs reprises de l’outil précédent. Vérifiez-les : ces estimations sont modifiables.',invalid:'Aucune valeur transférée valide. Saisissez les valeurs vous-même.',preview:'Le transfert entre pages fonctionne sur le site publié ou dans les fichiers exportés. L’aperçu privé ne quitte pas la page actuelle.',note:'Seules les valeurs numériques indiquées passent dans le lien. Aucune donnée n’est envoyée.'}
};
function runTransfers(copies,preview){
 const w=copies[document.documentElement.lang];if(!w)return;
 const number=s=>typeof s==='string'&&/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(Number(s))&&Math.abs(Number(s))<=1e12;
 for(const box of document.querySelectorAll('section[data-xs-program]')){
  let graph;try{graph=JSON.parse(box.getAttribute('data-xs-program'))}catch{continue}
  const link=graph.link;if(!link)continue;
  const status=box.querySelector('.xs-program-transfer-status');
  if(!status)continue;
  const inputs=[...box.querySelectorAll('input[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];
  if(link.direction==='receive'){
   const receive=()=>{
    const hash=preview?preview.hash:location.hash;
    if(hash.length>400||!hash.startsWith('#xsus-transfer=')){status.textContent=w.invalid;return}
    const p=new URLSearchParams(hash.slice(1)),keys=['xsus-transfer',...link.mapping.map(m=>m.to)];
    if(p.size!==keys.length||keys.some(k=>p.getAll(k).length!==1)||p.get('xsus-transfer')!==link.binding){status.textContent=w.invalid;return}
    const values=link.mapping.map(m=>[inputs.find(i=>i.getAttribute('data-xs-program-input')===m.to),p.get(m.to)]);
    if(values.some(([el,v])=>!el||!number(v))){status.textContent=w.invalid;return}
    for(const [el,v] of values)el.value=String(Number(v));
    for(const [el] of values)el.dispatchEvent(new Event('input',{bubbles:true}));
    status.textContent=w.received;
   };
   receive();continue;
  }
  const go=box.querySelector('a.xs-program-transfer-go'),href=go?.getAttribute('href');
  if(!go||!href&&!preview)continue;
  if(href==='#'&&!preview){status.textContent=w.preview;continue}
  const recompute=()=>{
   const p=new URLSearchParams();p.set('xsus-transfer',link.binding);
   for(const m of link.mapping){
    const i=inputs.find(i=>i.getAttribute('data-xs-program-input')===m.from),o=outputs.find(o=>o.getAttribute('data-xs-program-output')===m.from),v=i?i.value:o?.textContent;
    if(!number(v)){go.hidden=true;go.setAttribute('href',preview?'#':href);status.textContent=w.wait;return false}
    p.set(m.to,String(Number(v)));
   }
   go.setAttribute('href',(preview?'':href)+'#'+p.toString());go.hidden=false;status.textContent='';return true;
  };
  inputs.forEach(i=>i.addEventListener('input',recompute));go.addEventListener('click',e=>{if(!recompute()){e.preventDefault();return}if(preview){e.preventDefault();parent.postMessage({type:'xsus-program-transfer-v1',channel:preview.channel,hash:go.getAttribute('href')},'*')}});recompute();
 }
}
export const transferScript='('+runTransfers.toString()+')('+JSON.stringify(words)+');';

export function previewTransferScript(channel,hash){
 return '('+runTransfers.toString()+')('+JSON.stringify(words)+','+JSON.stringify({channel,hash})+');';
}
// Select solely from checked project pages and reciprocal numeric bindings.
// No URL from a frame is ever visited, persisted or sent to a server.
export function previewTransferRoute(document,files,current,hash){
 if(typeof hash!=='string'||hash.length>400||!hash.startsWith('#xsus-transfer='))return null;
 const params=new URLSearchParams(hash.slice(1)),binding=params.get('xsus-transfer');
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(binding??''))return null;
 const parser=new document.defaultView.DOMParser(),records=[];
 try{
  for(const path of Object.keys(files).filter(p=>/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p))){
   const parsed=parser.parseFromString(files[path],'text/html');
   for(const box of parsed.querySelectorAll('section[data-xs-program]')){
    const graph=JSON.parse(box.getAttribute('data-xs-program'));if(graph.link?.binding===binding)records.push({path,graph,id:box.getAttribute('aria-labelledby')});
   }
  }
  if(records.length!==2)return null;
  const a=records.find(r=>r.path===current&&r.graph.link.direction==='send'),b=records.find(r=>r.graph.link.direction==='receive');
  if(!a||!b||a.path===b.path||a.graph.link.peer!==b.id||b.graph.link.peer!==a.id||JSON.stringify(a.graph.link.mapping)!==JSON.stringify(b.graph.link.mapping))return null;
  const m=a.graph.link.mapping;if(!Array.isArray(m)||!m.length||m.length>4)return null;
  const keys=['xsus-transfer',...m.map(x=>x.to)];
  if(new Set(keys).size!==keys.length||params.size!==keys.length||keys.some(k=>params.getAll(k).length!==1))return null;
  for(const x of m){const v=params.get(x.to);if(!/^[a-z][a-z0-9_]{0,23}$/.test(x.to)||!b.graph.inputs.some(n=>n.key===x.to)||![...a.graph.inputs,...a.graph.outputs].some(n=>n.key===x.from)||typeof v!=='string'||! /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)||!Number.isFinite(Number(v))||Math.abs(Number(v))>1e12||!validProgramValue(b.graph.inputs.find(n=>n.key===x.to),Number(v))||a.graph.inputs.some(n=>n.key===x.from&&!validProgramValue(n,Number(v))))return null}
  return {path:b.path,hash};
 }catch{return null}
}

// The preview can validate the receiving domain before navigation too. Only
// use canonical, reciprocal in-project graphs; never use a frame-supplied URL.
export function previewTypedTargets(document,files,current){
 const parser=new document.defaultView.DOMParser(),records=[];
 try{
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort())for(const box of parser.parseFromString(files[path],'text/html').querySelectorAll('section[data-xs-program]')){
   const graph=JSON.parse(box.getAttribute('data-xs-program'));if(graph.link){if(!Array.isArray(graph.inputs)||graph.inputs.some(f=>!validProgramInput(f)))return {};records.push({path,graph,id:box.getAttribute('aria-labelledby')})}
  }
  const targets=Object.create(null);
  for(const a of records.filter(r=>r.path===current&&r.graph.link.direction==='send')){
   const l=a.graph.link,m=l.mapping,b=records.find(r=>r.id===l.peer&&r.graph.link.direction==='receive'&&r.graph.link.peer===a.id&&r.graph.link.binding===l.binding&&JSON.stringify(r.graph.link.mapping)===JSON.stringify(m));
   if(!b||a.path===b.path||!Array.isArray(m)||!m.length||m.length>4)continue;
   if(!a.graph.inputs.some(f=>f.domain)&&!b.graph.inputs.some(f=>f.domain))continue;
   const dest=Object.create(null);
   for(const x of m){const f=b.graph.inputs.find(n=>n.key===x.to);if(f?.domain&&domainsOverlap(a.graph.inputs.find(n=>n.key===x.from)?.domain,f.domain))dest[x.to]=f.domain}
   targets[l.binding]=dest;
  }return targets;
 }catch{return {}}
}
