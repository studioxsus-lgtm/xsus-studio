import {filterSourceState} from './filter-synthesis.mjs';
import {createCalculationBehaviorPlan,privateCalculationScript,browserCalculationProbe} from './calculation-behavior.mjs';
const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
function filterCases(entries){
 const keys=[...new Set(entries.map(e=>e.key))],title=entries[0].title;
 const raw=[['all',''],[keys[0],''],[keys[1],''],['all',title],[keys[0],title]];
 let miss='__xsus_no_matching_entry__';while(entries.some(e=>norm(e.title+e.category+e.body).includes(miss)))miss+='_';
 raw.push(['all',miss],['all','']);
 return raw.map(([key,query])=>({key,query,visible:entries.flatMap((e,i)=>(key==='all'||e.key===key)&&norm(e.title+e.category+e.body).includes(norm(query))?[i]:[])}));
}
export function createInteractiveBehaviorPlan(files,path){
 const calc=createCalculationBehaviorPlan(files,path),filter=filterSourceState(files,path,{definitionOnly:true});
 if(!filter.present)return calc;
 const records=filter.ok?filter.blocks.map(b=>({id:b.id,total:b.rows,cases:filterCases(b.entries)})):[];
 const filters=filter.ok?filter.blocks.length:1;
 return {summary:{version:2,calculators:calc.summary.calculators,filters,caseCount:calc.summary.caseCount+records.reduce((n,r)=>n+r.cases.length,0),sourceProblems:calc.summary.sourceProblems+(filter.ok&&filter.runtimeLinked?0:filters),inconclusive:calc.summary.inconclusive},records:calc.records,filterRecords:records};
}
// Runs only in the private quality iframe. It independently checks which
// individual cards remain visible, the live count and reset. No values or
// content are sent to the parent; only aggregate counts.
function browserFilterProbe(records){
 let passed=0,failed=0,measured=0;
 for(const r of records){
  const box=document.getElementById(r.id)?.closest('[data-xs-filter="1"]'),q=box?.querySelector('[data-xs-filter-query]'),category=box?.querySelector('[data-xs-filter-category]'),out=box?.querySelector('[data-xs-filter-count]'),rows=box?[...box.querySelectorAll('[data-xs-filter-key]')]:[];
  const usable=!!q&&!!category&&!!out&&rows.length===r.total,beforeQ=q?.value,beforeCategory=category?.value;
  for(const c of r.cases){measured++;if(!usable){failed++;continue}
   try{category.value=c.key;category.dispatchEvent(new Event('change',{bubbles:true}));q.value=c.query;q.dispatchEvent(new Event('input',{bubbles:true}));
    const visible=rows.flatMap((el,i)=>!el.hidden&&getComputedStyle(el).display!=='none'?[i]:[]);
    if(JSON.stringify(visible)===JSON.stringify(c.visible)&&out.textContent===c.visible.length+' / '+r.total)passed++;else failed++;
   }catch{failed++}
  }
  try{if(usable){category.value=beforeCategory;category.dispatchEvent(new Event('change',{bubbles:true}));q.value=beforeQ;q.dispatchEvent(new Event('input',{bubbles:true}))}}catch{}
 }
 return {passed,failed,measured};
}
function combinedProbe(plan,calcProbe,filterProbe){
 let sent=false;function run(){if(sent)return;sent=true;const c=calcProbe(plan.records),f=filterProbe(plan.filterRecords);
 parent.postMessage({type:'xsus-behavior-v2',behaviorVersion:2,caseCount:c.measured+f.measured,passed:c.passed+f.passed,failed:c.failed+f.failed,ready:true},'*')}
 if(document.readyState==='complete')run();else addEventListener('load',run,{once:true});
}
export function privateInteractiveScript(plan){
 if(plan.summary.version===1)return privateCalculationScript(plan);
 return '('+combinedProbe.toString()+')('+JSON.stringify({records:plan.records,filterRecords:plan.filterRecords}).replace(/</g,'\\u003c')+','+browserCalculationProbe.toString()+','+browserFilterProbe.toString()+');';
}
