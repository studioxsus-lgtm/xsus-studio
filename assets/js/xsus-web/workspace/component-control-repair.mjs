// V17.9: reconstruct only mechanically derived control attributes in known
// generated configurators and guides. No price, label, step, selection bound,
// executable, extra attribute, or user content is inferred or discarded.
const opening=/^<section class="xs-synth-component xs-component-(configurator|wizard|table|faq)" data-xs-component="\1" aria-labelledby="(xs-component-[1-9][0-9]?)"><h2 id="\2">[^<>]+<\/h2>/;
function replaceOne(source,re,canonical){let n=0;const next=source.replace(re,()=>{n++;return canonical});return n===1?next:null}
function configurator(block){
 let i=0;
 let next=block.replace(/<label class="xs-config-option"><input(?: type="(?:checkbox|radio|text)")?(?: data-xs-config-option="[0-9]{1,2}")? value="((?:0|[1-9][0-9]{0,8}))">(?=<span class="xs-config-label">)/g,(_,price)=>'<label class="xs-config-option"><input type="checkbox" data-xs-config-option="'+i+++'" value="'+price+'">');
 if(i<2||i>8)return null;
 next=replaceOne(next,/<span(?: data-xs-config-count="[0-9]{1,2}")?>0<\/span>/g,'<span data-xs-config-count="1">0</span>');if(!next)return null;
 next=replaceOne(next,/<output(?: aria-live="(?:off|polite|assertive)")?(?: data-xs-config-total="[0-9]{1,2}")?>/g,'<output aria-live="polite" data-xs-config-total="1">');if(!next)return null;
 return replaceOne(next,/<button(?: type="(?:button|submit|reset)")?(?: data-xs-config-reset="[0-9]{1,2}")?>/g,'<button type="button" data-xs-config-reset="1">');
}
function wizard(block,id){
 let steps=0,invalid=false;
 let next=block.replace(/(<div class="xs-wizard-step" data-xs-wizard-step="([1-5])"[^<>]*><h3 id="[^"]+" class="xs-wizard-title">[^<>]+<\/h3><div class="xs-wizard-options">)([\s\S]*?)(<\/div><\/div>)/g,(_,start,step,options,end)=>{
  steps++;if(Number(step)!==steps){invalid=true;return start+options+end}
  let choice=0;
  const fixed=options.replace(/<label class="xs-wizard-option"><input(?: type="(?:radio|checkbox|text)")?(?: name="xs-wizard-[0-9]{1,2}-[0-9]{1,2}")?(?: value="[0-9]{1,2}")?(?: aria-label="[^"<>]*")?><span class="xs-wizard-option-label">([^<>]+)<\/span><\/label>/g,(_,label)=>'<label class="xs-wizard-option"><input type="radio" name="xs-wizard-'+id.slice('xs-component-'.length)+'-'+step+'" value="'+ ++choice+'" aria-label="'+label+'"><span class="xs-wizard-option-label">'+label+'</span></label>');
  if(choice<2||choice>5||fixed.replace(/<label class="xs-wizard-option">[\s\S]*?<\/label>/g,'')!=='')invalid=true;
  return start+fixed+end;
 });
 if(invalid||steps<2||steps>5)return null;
 next=replaceOne(next,/<p class="xs-wizard-progress"(?: aria-live="(?:off|polite|assertive)")?>/g,'<p class="xs-wizard-progress" aria-live="polite">');if(!next)return null;
 for(const role of ['previous','next','reset']){
  next=replaceOne(next,new RegExp('<button(?: type="(?:button|submit|reset)")? data-xs-wizard-nav="'+role+'"'+(role==='reset'?'':'(?: disabled)?')+'>','g'),'<button type="button" data-xs-wizard-nav="'+role+'"'+(role==='reset'?'':' disabled')+'>');
  if(!next)return null;
 }
 return next;
}
// V18.7: sorting is evidenced by the marker or complete button headers;
// accordion behavior requires at least one intact group marker. Only derived
// attributes are repaired: labels, questions, answers and rows stay byte-identical.
function table(block){
 const m=/<table(?: data-xs-sortable="[01]")?><caption>[^<>]+<\/caption><thead><tr>([\s\S]*?)<\/tr><\/thead><tbody>/.exec(block);
 if(!m)return null;
 const header=m[1],pattern=/<th(?: scope="col")?(?: aria-sort="(?:none|ascending|descending|other)")?><button(?: type="(?:button|submit|reset)")?(?: data-xs-sort-column="[0-9]{1,2}")?>([^<>]+)<\/button><\/th>/g;
 const columns=[...header.matchAll(pattern)];
 if(columns.length<2||columns.length>5||columns.map(c=>c[0]).join('')!==header)return null;
 if(!m[0].startsWith('<table data-xs-sortable="1">')&&!columns.some(c=>c[0].includes('data-xs-sort-column=')))return null;
 const fixed=m[0].replace(/^<table(?: data-xs-sortable="[01]")?>/,'<table data-xs-sortable="1">').replace(header,()=>columns.map((c,index)=>'<th scope="col" aria-sort="none"><button type="button" data-xs-sort-column="'+index+'">'+c[1]+'</button></th>').join(''));
 return block.slice(0,m.index)+fixed+block.slice(m.index+m[0].length);
}
function faq(block,id){
 const start=opening.exec(block)?.[0];if(!start)return null;
 const inner=block.slice(start.length,-'</section>'.length),pairs=[...inner.matchAll(/<details(?: name="(xs-component-[1-9][0-9]?)")?><summary>[^<>]+<\/summary><p>[^<>]+<\/p><\/details>/g)];
 if(pairs.length<2||pairs.length>12||pairs.map(p=>p[0]).join('')!==inner||!pairs.some(p=>p[1]===id))return null;
 return start+pairs.map(p=>p[0].replace(/^<details(?: name="xs-component-[1-9][0-9]?")?>/,'<details name="'+id+'">')).join('')+'</section>';
}
export function recoverComponentControls(block){
 if(typeof block!=='string'||block.length>100000||/[\u0000-\u001f]/u.test(block)||!block.endsWith('</section>'))return null;
 const match=opening.exec(block);if(!match)return null;
 const [,kind,id]=match,canonical=kind==='configurator'?configurator(block):kind==='wizard'?wizard(block,id):kind==='table'?table(block):faq(block,id);
 if(!canonical||canonical===block)return null;
 return {kind,id,block:canonical};
}
