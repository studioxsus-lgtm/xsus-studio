// V9.6 typed handoffs. Legacy numeric transfer and calculator bytes remain
// unchanged. These are editable estimates transported in a local fragment,
// never authoritative business prices, stored records or automatic requests.
export const hasTypedTransfer=records=>records.some(r=>r.graph.link&&r.graph.inputs.some(f=>f.domain));
export function domainsOverlap(a,b){
 if(!a||!b)return true;
 const allows=(d,n)=>d.kind==='choice'?d.options.some(o=>o.value===n):n>=d.min&&n<=d.max&&(d.kind!=='integer'||Number.isSafeInteger(n));
 if(a.kind==='choice')return a.options.some(o=>allows(b,o.value));
 if(b.kind==='choice')return b.options.some(o=>allows(a,o.value));
 const low=Math.max(a.min,b.min),high=Math.min(a.max,b.max);
 return low<=high&&(a.kind!=='integer'&&b.kind!=='integer'||Math.ceil(low)<=Math.floor(high));
}
const messages={
 en:{wait:'Complete every transferred value to continue.',received:'Values copied from the preceding tool. Review them; they are editable estimates.',invalid:'No valid transferred values. Enter the values yourself.',preview:'Cross-page transfer works in the published website or exported files. Private preview does not leave the current page.',range:'Transferred values must fit the receiving field limits.'},
 sq:{wait:'Plotëso çdo vlerë të transferuar për të vazhduar.',received:'Vlerat u morën nga mjeti paraprak. Kontrolloji; janë vlera të ndryshueshme orientuese.',invalid:'Nuk ka vlera të vlefshme nga faqja tjetër. Plotësoji vetë.',preview:'Kalimi ndërmjet faqeve funksionon në website-in e publikuar ose skedarët e eksportuar. Parapamja private nuk largohet nga faqja aktuale.',range:'Vlerat e transferuara duhet të respektojnë kufijtë e fushave pritëse.'},
 fr:{wait:'Complétez toutes les valeurs transférées pour continuer.',received:'Valeurs reprises de l’outil précédent. Vérifiez-les : ces estimations sont modifiables.',invalid:'Aucune valeur transférée valide. Saisissez les valeurs vous-même.',preview:'Le transfert entre pages fonctionne sur le site publié ou dans les fichiers exportés. L’aperçu privé ne quitte pas la page actuelle.',range:'Les valeurs transférées doivent respecter les limites des champs destinataires.'}
};
export function runTypedTransfers(copies,preview){
 const w=copies[document.documentElement.lang];if(!w)return;
 const number=s=>typeof s==='string'&&/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(Number(s))&&Math.abs(Number(s))<=1e12;
 const allowed=(d,n)=>!d||d.kind==='choice'&&Array.isArray(d.options)&&d.options.some(o=>o.value===n)||['integer','decimal'].includes(d.kind)&&Number.isFinite(d.min)&&Number.isFinite(d.max)&&n>=d.min&&n<=d.max&&(d.kind==='decimal'||Number.isSafeInteger(n));
 const valid=(field,el,v)=>!!field&&!!el&&number(v)&&allowed(field.domain,Number(v))&&(field.domain?.kind==='choice'?el.tagName==='SELECT'&&[...el.options].some(o=>o.value===String(Number(v))):el.tagName==='INPUT'&&el.type==='number');
 for(const box of document.querySelectorAll('section[data-xs-program]')){
  let graph;try{graph=JSON.parse(box.getAttribute('data-xs-program'))}catch{continue}
  const link=graph.link;if(!link||!Array.isArray(link.mapping)||!Array.isArray(graph.inputs)||!Array.isArray(graph.outputs))continue;
  const status=box.querySelector('.xs-program-transfer-status');if(!status)continue;
  const inputs=[...box.querySelectorAll('input[data-xs-program-input],select[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];
  const fieldFor=k=>graph.inputs.find(f=>f.key===k),inputFor=k=>inputs.find(i=>i.getAttribute('data-xs-program-input')===k);
  if(link.direction==='receive'){
   const hash=preview?preview.hash:location.hash;
   if(hash.length>400||!hash.startsWith('#xsus-transfer=')){status.textContent=w.invalid;continue}
   const params=new URLSearchParams(hash.slice(1)),keys=['xsus-transfer',...link.mapping.map(m=>m.to)];
   if(new Set(keys).size!==keys.length||params.size!==keys.length||keys.some(k=>params.getAll(k).length!==1)||params.get('xsus-transfer')!==link.binding){status.textContent=w.invalid;continue}
   const values=link.mapping.map(m=>({field:fieldFor(m.to),el:inputFor(m.to),value:params.get(m.to)}));
   // Validate every mapped value and receiving control before mutating any.
   // If a control refuses the assignment, restore all prior inputs.
   if(values.some(({field,el,value})=>!valid(field,el,value))){status.textContent=w.invalid;continue}
   const before=values.map(({el})=>el.value);
   for(const {el,value} of values)el.value=String(Number(value));
   if(values.some(({el,value})=>el.value!==String(Number(value)))){values.forEach(({el},i)=>el.value=before[i]);status.textContent=w.invalid;continue}
   for(const {el} of values)el.dispatchEvent(new Event('input',{bubbles:true}));
   status.textContent=w.received;continue;
  }
  if(link.direction!=='send')continue;
  const go=box.querySelector('a.xs-program-transfer-go'),href=go?.getAttribute('href');if(!go||!href&&!preview)continue;
  if(href==='#'&&!preview){status.textContent=w.preview;continue}
  const block=message=>{go.hidden=true;go.setAttribute('href',preview?'#':href);status.textContent=message;return false};
  const recompute=()=>{
   // A typed source must have all its inputs valid; an invalid choice or
   // bound can never create a transfer from stale arithmetic.
   if(graph.inputs.some(f=>f.domain)&&graph.inputs.some(f=>!valid(f,inputFor(f.key),inputFor(f.key)?.value)))return block(w.wait);
   const p=new URLSearchParams();p.set('xsus-transfer',link.binding);
   for(const m of link.mapping){
    const i=inputFor(m.from),o=outputs.find(o=>o.getAttribute('data-xs-program-output')===m.from),v=i?i.value:o?.textContent;
    if(i?!valid(fieldFor(m.from),i,v):!number(v))return block(w.wait);
    const target=preview?.targets?.[link.binding]?.[m.to];
    if(target&&!allowed(target,Number(v)))return block(w.range);
    p.set(m.to,String(Number(v)));
   }
   go.setAttribute('href',(preview?'':href)+'#'+p.toString());go.hidden=false;status.textContent='';return true;
  };
  inputs.forEach(i=>{i.addEventListener('input',recompute);if(i.tagName==='SELECT')i.addEventListener('change',recompute)});
  go.addEventListener('click',e=>{if(!recompute()){e.preventDefault();return}if(preview){e.preventDefault();parent.postMessage({type:'xsus-program-transfer-v1',channel:preview.channel,hash:go.getAttribute('href')},'*')}});recompute();
 }
}
export const transferScriptV2='('+runTypedTransfers.toString()+')('+JSON.stringify(messages)+');';
export const previewTypedTransferScript=(channel,hash,targets)=>'('+runTypedTransfers.toString()+')('+JSON.stringify(messages)+','+JSON.stringify({channel,hash,targets}).replace(/</g,'\\u003c')+');';

// Browser-side independent definition check. The engine also checks the
// reciprocal mapping, actual relative page path and compatible domains.
export function validTransferDefinitions(records){
 try{
  const byId=new Map(records.map(r=>[r.id,r])),bindings=new Map(),key=/^[a-z][a-z0-9_]{0,23}$/;
  if(byId.size!==records.length)return false;
  const relative=(source,target)=>{const a=source.split('/').slice(0,-1),b=target.split('/');while(a.length&&b.length&&a[0]===b[0]){a.shift();b.shift()}return '../'.repeat(a.length)+b.join('/')};
  for(const a of records){
   const l=a.graph.link;if(l===undefined)continue;
   if(!l||!['send','receive'].includes(l.direction)||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(l.binding)||Object.keys(l).length!==(l.direction==='send'?5:4)||!Array.isArray(l.mapping)||l.mapping.length<1||l.mapping.length>4||new Set(l.mapping.map(m=>m.to)).size!==l.mapping.length)return false;
   const b=byId.get(l.peer),p=b?.graph.link;
   if(!b||a.path===b.path||!p||p.direction===l.direction||p.peer!==a.id||p.binding!==l.binding||JSON.stringify(l.mapping)!==JSON.stringify(p.mapping))return false;
   if(l.direction==='send'){
    if(relative(a.path,b.path)!==l.path)return false;
    for(const m of l.mapping){const from=[...a.graph.inputs,...a.graph.outputs].find(n=>n.key===m.from),to=b.graph.inputs.find(n=>n.key===m.to);if(!m||Object.keys(m).length!==2||!key.test(m.from)||!key.test(m.to)||!from||!to||!domainsOverlap(from.domain,to.domain))return false}
   }
   bindings.set(l.binding,(bindings.get(l.binding)??0)+1);
  }
  return [...bindings.values()].every(n=>n===2);
 }catch{return false}
}

// QA adapter only; the public and export scripts remain byte-identical.
export const typedTransferQA='(preview)=>('+runTypedTransfers.toString()+')('+JSON.stringify(messages)+',preview)';
