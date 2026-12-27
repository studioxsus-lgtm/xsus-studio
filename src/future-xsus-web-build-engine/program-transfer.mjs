// Reviewed, explicit visitor-to-visitor-page numeric handoffs. No storage,
// network request, private data, automatic submission or trusted price.
import {posix} from 'node:path';
import {randomUUID} from 'node:crypto';
import {domainsOverlap} from './typed-transfer-runtime.mjs';
const key=/^[a-z][a-z0-9_]{0,23}$/;
const programId=/^xs-program-[1-9][0-9]*$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const local=/^(?:\.\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/;
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const words={
 en:{go:'Continue with these values',wait:'Complete every transferred value to continue.',received:'Values copied from the preceding tool. Review them; they are editable estimates.',invalid:'No valid transferred values. Enter the values yourself.',preview:'Cross-page transfer works in the published website or exported files. Private preview does not leave the current page.',note:'Only the listed numeric values travel in the link. No data are submitted.'},
 sq:{go:'Vazhdo me këto vlera',wait:'Plotëso çdo vlerë të transferuar për të vazhduar.',received:'Vlerat u morën nga mjeti paraprak. Kontrolloji; janë vlera të ndryshueshme orientuese.',invalid:'Nuk ka vlera të vlefshme nga faqja tjetër. Plotësoji vetë.',preview:'Kalimi ndërmjet faqeve funksionon në website-in e publikuar ose skedarët e eksportuar. Parapamja private nuk largohet nga faqja aktuale.',note:'Vetëm vlerat numerike të listuara kalojnë në lidhje. Asnjë e dhënë nuk dërgohet.'},
 fr:{go:'Continuer avec ces valeurs',wait:'Complétez toutes les valeurs transférées pour continuer.',received:'Valeurs reprises de l’outil précédent. Vérifiez-les : ces estimations sont modifiables.',invalid:'Aucune valeur transférée valide. Saisissez les valeurs vous-même.',preview:'Le transfert entre pages fonctionne sur le site publié ou dans les fichiers exportés. L’aperçu privé ne quitte pas la page actuelle.',note:'Seules les valeurs numériques indiquées passent dans le lien. Aucune donnée n’est envoyée.'}
};
export const transferHeader=/^(?:transfer to|lidh mjetin me|transférer vers|transferer vers)\s*:\s*(.+)$/iu;
export function parseTransfer(value){
 const [target,...pairs]=value.split(';').map(x=>x.trim());
 if(!target||target.length>100||pairs.length<1||pairs.length>4)throw Error('Invalid transfer');
 return {target,mapping:pairs.map(p=>{const m=/^([^=]+)=([^=]+)$/.exec(p);if(!m||!m[1].trim()||!m[2].trim())throw Error('Invalid mapping');return {from:m[1].trim(),to:m[2].trim()}})};
}
export function validTransfer(graph){
 const l=graph.link;if(l===undefined)return true;
 if(!l||!['send','receive'].includes(l.direction)||!uuid.test(l.binding)||!programId.test(l.peer)||Object.keys(l).length!==(l.direction==='send'?5:4)||l.direction==='send'&&!local.test(l.path)||l.direction==='receive'&&Object.hasOwn(l,'path')||!Array.isArray(l.mapping)||l.mapping.length<1||l.mapping.length>4)return false;
 const seen=new Set(),nodes=l.direction==='send'?[...graph.inputs,...graph.outputs]:graph.inputs;
 return l.mapping.every(m=>m&&Object.keys(m).length===2&&key.test(m.from)&&key.test(m.to)&&!seen.has(m.to)&&seen.add(m.to)&&nodes.some(n=>n.key===m[l.direction==='send'?'from':'to']));
}
function nodeKey(nodes,name){
 const found=nodes.filter(n=>fold(n.label)===fold(name)||n.key===name);
 if(found.length!==1)throw Error('Unknown or ambiguous transfer field');return found[0].key;
}
// Allocated IDs and resolved real page paths are supplied by the compiler.
export function bindTransfers(records){
 for(const source of records.filter(r=>r.transfer)){
  const matches=records.filter(r=>fold(r.graph.title)===fold(source.transfer.target));
  if(matches.length!==1)throw Error('Unknown or ambiguous tool');
  const target=matches[0];
  if(source.path===target.path||source.graph.link||target.graph.link||target.transfer)throw Error('Transfer needs two distinct pages and independent tools');
  const mapping=source.transfer.mapping.map(m=>({from:nodeKey([...source.graph.inputs,...source.graph.outputs],m.from),to:nodeKey(target.graph.inputs,m.to)}));
  const binding=randomUUID();
  source.graph={...source.graph,link:{direction:'send',binding,peer:target.id,path:posix.relative(posix.dirname(source.path),target.path),mapping}};
  target.graph={...target.graph,link:{direction:'receive',binding,peer:source.id,mapping}};
 }
 verifyTransfers(records);
}
export function verifyTransfers(records){
 const ids=new Map(records.map(r=>[r.id,r]));
 const bindings=new Map();
 for(const r of records){
  if(!validTransfer(r.graph))throw Error('Invalid transfer definition');
  const l=r.graph.link;if(!l)continue;
  const peer=ids.get(l.peer),p=peer?.graph.link;
  if(!peer||peer.path===r.path||!p||l.direction===p.direction||p.peer!==r.id||p.binding!==l.binding||JSON.stringify(l.mapping)!==JSON.stringify(p.mapping))throw Error('Unpaired transfer');
  if(l.direction==='send'){
   if(posix.relative(posix.dirname(r.path),peer.path)!==l.path)throw Error('Wrong transfer destination');
   for(const m of l.mapping){const a=r.graph.inputs.find(f=>f.key===m.from),b=peer.graph.inputs.find(f=>f.key===m.to);if(!domainsOverlap(a?.domain,b?.domain))throw Error('Incompatible numeric domains')}
  }
  bindings.set(l.binding,(bindings.get(l.binding)??0)+1);
 }
 if([...bindings.values()].some(n=>n!==2))throw Error('Duplicate binding');
}
export function transferMarkup(graph,lang){
 const l=graph.link;if(!l)return '';
 const w=words[lang];
 const names=l.mapping.map(m=>(l.direction==='send'?[...graph.inputs,...graph.outputs]:graph.inputs).find(n=>n.key===m[l.direction==='send'?'from':'to']).label).join(', ');
 return '<div class="xs-program-transfer"><p>'+escape(w.note)+' '+escape(names)+'</p>'+(l.direction==='send'?'<a class="xs-program-transfer-go" href="'+escape(l.path)+'" hidden>'+escape(w.go)+'</a>':'')+'<p class="xs-program-transfer-status" aria-live="polite">'+escape(l.direction==='send'?w.wait:w.invalid)+'</p></div>';
}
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

// Private browser QA invokes the exact reviewed interpreter with a synthetic
// fragment, never a public navigation. Preserve the published script bytes.
export const legacyTransferQA='(preview)=>('+runTransfers.toString()+')('+JSON.stringify(words)+',preview)';
