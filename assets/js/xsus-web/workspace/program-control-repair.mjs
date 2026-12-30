// V13.7: recover only derived numeric controls and result slots. The graph,
// surrounding markup and text are immutable. Never interpret custom scripts.
const numeric=/<input type="number" data-xs-program-input="([a-z][a-z0-9_]{0,23})" step="(?:1|any)" min="[^"]+" max="[^"]+">/g;
const output=/<output aria-live="polite" data-xs-program-output="([a-z][a-z0-9_]{0,23})">([^<>]*)<\/output>/g;
const number='-?(?:[0-9]{1,14})(?:\\.[0-9]{1,12})?';
export function recoverProgramControls(current,canonical,graph){
 if(typeof current!=='string'||typeof canonical!=='string'||current===canonical||!Array.isArray(graph?.inputs)||!Array.isArray(graph?.outputs))return null;
 const empty=/^<section\b[^>]*\bdata-xs-program-empty="([^"]*)"[^>]*>/.exec(canonical)?.[1];
 if(empty===undefined)return null;
 const slots=[...canonical.matchAll(numeric)].map(m=>({m,kind:'input'})).concat([...canonical.matchAll(output)].map(m=>({m,kind:'output'}))).sort((a,b)=>a.m.index-b.m.index);
 if(slots.length<1||slots.length>12)return null;
 let from=0,cursor=0;const changed=[];
 for(const {m,kind} of slots){
  const literal=canonical.slice(from,m.index);if(!current.startsWith(literal,cursor))return null;cursor+=literal.length;
  const key=m[1];let pattern;
  if(kind==='input'){
   const f=graph.inputs.find(f=>f.key===key);if(!f||f.domain?.kind==='choice')return null;
   const d=f.domain,expected='<input type="number" data-xs-program-input="'+key+'" step="'+(d?.kind==='integer'?'1':'any')+'" min="'+(d?.min??-1e12)+'" max="'+(d?.max??1e12)+'">';
   if(m[0]!==expected)return null;
   // Optional missing attributes or numeric drift only, with identical ID.
   pattern=new RegExp('^<input type="number" data-xs-program-input="'+key+'"(?: step="(?:any|'+number+')")?(?: min="'+number+'")?(?: max="'+number+'")?>');
  }else{
   if(!graph.outputs.some(o=>o.key===key)||m[2]!==empty)return null;
   pattern=new RegExp('^<output(?: aria-live="(?:polite|off|assertive)")? data-xs-program-output="'+key+'">([^<>]*)<\\/output>');
  }
  const remaining=current.slice(cursor),actual=pattern.exec(remaining);
  if(actual){
   if(kind==='output'&&actual[1]!==empty)return null;
   if(actual[0]!==m[0])changed.push(key);
   cursor+=actual[0].length;
  }else changed.push(key); // next exact literal must prove the slot is absent.
  from=m.index+m[0].length;
 }
 if(current.slice(cursor)!==canonical.slice(from)||!changed.length)return null;
 return {block:canonical};
}
