// V9.4: explicit, multilingual edits of already-declared numeric contracts.
// Names must resolve uniquely in the saved graph. No invented price, range,
// code, or partial application when a compound instruction is invalid.
import {parseBusinessNumber} from './business-number.mjs';
import {validProgramDomain} from './program-input-domain.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const q='"([^"\\r\\n]+)"';
const rangeStart='(?:change (?:the )?(?:range|bounds) of|set (?:the )?(?:range|bounds) of|ndrysho kufijt[eë] e|vendos kufijt[eë] e|modifie(?:r|z)? les limites de|d[eé]fini(?:r|ssez) les limites de)(?: (?:the field|fush[eë]s|du champ|le champ))?';
const valueStart='(?:change (?:the )?value of (?:the )?option|set (?:the )?value of (?:the )?option|ndrysho vler[eë]n e opsionit|vendos vler[eë]n e opsionit|modifie(?:r|z)? la valeur de l[’\']option)';
const addStart='(?:add (?:the |an )?option|shto opsionin|ajoute(?:r|z)? l[’\']option|ajoute(?:r|z)? une option)';
const removeStart='(?:remove (?:the )?option|hiq opsionin|supprime(?:r|z)? l[’\']option)';
const renameStart='(?:rename (?:the )?option|riem[eë]rto opsionin|renomme(?:r|z)? l[’\']option)';
const field='\\s+(?:in (?:the )?(?:field )?|of (?:the )?(?:field )?|t[eë] fush[eë]s|n[eë] fush[eë]n|du champ|dans le champ)\\s*'+q;
const to='\\s+(?:to|n[eë]|en|à)\\s+';
const pattern=(s)=>new RegExp('^'+s+'[.!]?$','iu');
const range=pattern(rangeStart+'\\s+'+q+to+'(.+?)\\s*(?:\\.\\.|\\s+(?:to|through|deri(?: n[eë])?|à)\\s+)\\s*(.+?)');
const value=pattern(valueStart+'\\s+'+q+field+to+'(.+?)');
const add=pattern(addStart+'\\s+'+q+field+'\\s+(?:with (?:the )?value|me vler[eë](?:n)?|avec la valeur)\\s+(.+?)');
const remove=pattern(removeStart+'\\s+'+q+field);
const rename=pattern(renameStart+'\\s+'+q+field+to+q);
const starts=new RegExp('^(?:'+[rangeStart,valueStart,addStart,removeStart,renameStart].join('|')+')\\b','iu');
export const domainEditKinds=Object.freeze(['program-range','program-option-value','program-option-add','program-option-remove','program-option-rename']);
export const isDomainEditStart=s=>starts.test(s);
function numeric(raw){
 const n=parseBusinessNumber(raw);
 if(!Number.isFinite(n)||Math.abs(n)>1e9||Object.is(n,-0))throw Error('Explicit numeric value required');
 return n;
}
export function parseDomainEdit(text){
 let m;
 if((m=range.exec(text)))return {kind:'program-range',name:m[1].trim(),min:numeric(m[2]),max:numeric(m[3])};
 if((m=value.exec(text)))return {kind:'program-option-value',option:m[1].trim(),name:m[2].trim(),value:numeric(m[3])};
 if((m=add.exec(text)))return {kind:'program-option-add',option:m[1].trim(),name:m[2].trim(),value:numeric(m[3])};
 if((m=remove.exec(text)))return {kind:'program-option-remove',option:m[1].trim(),name:m[2].trim()};
 if((m=rename.exec(text)))return {kind:'program-option-rename',option:m[1].trim(),name:m[2].trim(),value:m[3].trim()};
 if(isDomainEditStart(text))throw Error('Specify exact input, option and numeric value');
 return null;
}
export function applyDomainEdit(target,op,once){
 const domain=target.domain;if(!validProgramDomain(domain))throw Error('Existing typed input required');
 if(op.kind==='program-range'){
  const token='domain:'+target.key;
  if(domain.kind==='choice'||once.has(token))throw Error('Conflicting range');
  const next={...domain,min:op.min,max:op.max};
  if(JSON.stringify(next)===JSON.stringify(domain)||!validProgramDomain(next))throw Error('Invalid or unchanged range');
  target.domain=next;once.add(token);return;
 }
 if(domain.kind!=='choice')throw Error('Choice field required');
 const options=domain.options,match=options.filter(o=>fold(o.label)===fold(op.option)),existing=match[0],token='option:'+target.key+':'+fold(op.option);
 if(once.has(token)||match.length>1)throw Error('Conflicting option edit');
 if(op.kind==='program-option-add'){
  if(existing)throw Error('Option exists');options.push({label:op.option,value:op.value});
 }else{
  if(!existing)throw Error('Unknown option');
  if(op.kind==='program-option-value'){if(existing.value===op.value)throw Error('Unchanged option');existing.value=op.value}
  else if(op.kind==='program-option-remove')options.splice(options.indexOf(existing),1);
  else if(op.kind==='program-option-rename'){
   const nextToken='option:'+target.key+':'+fold(op.value);
   if(existing.label===op.value||nextToken!==token&&once.has(nextToken))throw Error('Conflicting rename');
   existing.label=op.value;once.add(nextToken);
  }else throw Error('Unsupported option edit');
 }
 if(!validProgramDomain(domain))throw Error('Invalid choice domain');
 once.add(token);
}
