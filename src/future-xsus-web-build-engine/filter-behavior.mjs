import {createBusinessBehaviorPlan,browserBusinessProbe} from './business-quality.mjs';
import {componentState} from './component-synthesis.mjs';
import {filterSourceState} from './filter-synthesis.mjs';
import {createCalculationBehaviorPlan,privateCalculationScript,browserCalculationProbe} from './calculation-behavior.mjs';
const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
function filterCases(entries,pageSize){
 const keys=[...new Set(entries.map(e=>e.key))],title=entries[0].title;
 const raw=[['all',''],[keys[0],''],[keys[1],''],['all',title],[keys[0],title]];
 let miss='__xsus_no_matching_entry__';while(entries.some(e=>norm(e.title+e.category+e.body).includes(miss)))miss+='_';
 raw.push(['all',miss],['all','']);
 const matches=(key,query)=>entries.flatMap((e,i)=>(key==='all'||e.key===key)&&norm(e.title+e.category+e.body).includes(norm(query))?[i]:[]);
 if(!pageSize)return raw.map(([key,query])=>({key,query,visible:matches(key,query)}));
 const describe=(key,query,index,action)=>{const all=matches(key,query),pages=Math.ceil(all.length/pageSize),page=Math.max(0,Math.min(index,pages-1));return {key,query,action,visible:all.slice(page*pageSize,(page+1)*pageSize),matched:all.length,page:pages?page+1:0,pages}};
 const cases=raw.map(([key,query])=>describe(key,query,0,'filter'));
 const max=Math.ceil(entries.length/pageSize)-1;
 cases.push(describe('all','',0,'previous'),describe('all','',1,'next'),describe('all','',2,'next'),describe('all','',Math.max(0,Math.min(2,max)-1),'previous'),describe(keys[0],'',0,'filter'),describe('all',miss,0,'filter'),describe('all','',0,'reset'));
 return cases;
}
function sortingCases(rows,lang){
 const collator=new Intl.Collator(lang,{numeric:true,sensitivity:'base'});
 return rows[0].flatMap((_,col)=>{
  const vals=rows.map(r=>r[col].trim()),matches=vals.map(v=>/^(-?\d+(?:[.,]\d+)?)\s*([^\d]*)$/.exec(v));
  const numeric=matches.every(m=>m&&m[2].trim().toLowerCase()===matches[0][2].trim().toLowerCase());
  const compare=(i,j)=>numeric?Number(matches[i][1].replace(',','.'))-Number(matches[j][1].replace(',','.')):collator.compare(vals[i],vals[j]);
  return [true,false].map(asc=>({column:col,asc,indices:rows.map((_,i)=>i).sort((a,b)=>(asc?compare(a,b):-compare(a,b))||a-b)}))
 });
}
export function createInteractiveBehaviorPlan(files,path,release=null,liveCatalog=[]){
 const calc=createCalculationBehaviorPlan(files,path),filter=filterSourceState(files,path,{definitionOnly:true}),components=componentState(files,path);
 if(!filter.present&&!components.present)return calc;
 const records=filter.ok?filter.blocks.map(b=>({id:b.id,total:b.rows,...(b.pageSize?{pageSize:b.pageSize}:{}),cases:filterCases(b.entries,b.pageSize)})):[];
 const paginationCases=records.filter(r=>r.pageSize).length*7;
 const filters=filter.present?(filter.ok?filter.blocks.length:1):0;
 const sourceProblems=calc.summary.sourceProblems+(filter.ok&&(!filter.present||filter.runtimeLinked)?0:filters);
 if(!components.present)return {summary:{version:2,calculators:calc.summary.calculators,...(calc.summary.collectionForms?{collectionForms:calc.summary.collectionForms,collectionCases:calc.summary.collectionCases}:{}),...(calc.summary.programs?{programs:calc.summary.programs,programCases:calc.summary.programCases}:{}),...(calc.summary.ruleCases?{ruleCases:calc.summary.ruleCases}:{}),filters,...(paginationCases?{paginationCases}:{}),caseCount:calc.summary.caseCount+records.reduce((n,r)=>n+r.cases.length,0),sourceProblems,inconclusive:calc.summary.inconclusive},records:calc.records,filterRecords:records};
 const lang=/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files[path])?.[1]??'en';
 const componentRecords=components.ok?components.blocks.map(({kind,id,title,items,columns,rows,exclusive,sortable,steps,configuration})=>({kind,id,title,items,columns,rows,exclusive,sortable,steps,configuration,...(sortable?{sortCases:sortingCases(rows,lang)}:{})})):[];
 const sortCases=componentRecords.reduce((n,r)=>n+(r.sortCases?.length??0),0);
 const count=components.ok?componentRecords.length:1;
 const businessRecords=release?createBusinessBehaviorPlan(files,path,release,liveCatalog):[],businessCases=businessRecords.reduce((n,r)=>n+r.cases.length,0);
 return {summary:{version:3,calculators:calc.summary.calculators,...(calc.summary.collectionForms?{collectionForms:calc.summary.collectionForms,collectionCases:calc.summary.collectionCases}:{}),...(calc.summary.programs?{programs:calc.summary.programs,programCases:calc.summary.programCases}:{}),...(calc.summary.ruleCases?{ruleCases:calc.summary.ruleCases}:{}),filters,...(paginationCases?{paginationCases}:{}),components:count,...(sortCases?{sortCases}:{}),...(businessCases?{businessCases}:{}),caseCount:calc.summary.caseCount+records.reduce((n,r)=>n+r.cases.length,0)+componentRecords.length*4+sortCases+businessCases,sourceProblems:sourceProblems+(components.ok?0:count),inconclusive:calc.summary.inconclusive},records:calc.records,filterRecords:records,componentRecords,businessRecords};
}
// Runs only in the private quality iframe. It independently checks which
// individual cards remain visible, the live count and reset. No values or
// content are sent to the parent; only aggregate counts.
function browserFilterProbe(records){
 let passed=0,failed=0,measured=0;
 for(const r of records){
  const box=document.getElementById(r.id)?.closest('[data-xs-filter="1"]'),q=box?.querySelector('[data-xs-filter-query]'),category=box?.querySelector('[data-xs-filter-category]'),out=box?.querySelector('[data-xs-filter-count]'),rows=box?[...box.querySelectorAll('[data-xs-filter-key]')]:[];
  const usable=!!q&&!!category&&!!out&&rows.length===r.total,beforeQ=q?.value,beforeCategory=category?.value;
  const nav=r.pageSize?box?.querySelector('[data-xs-filter-page-size]'):null,status=nav?.querySelector('[data-xs-filter-page-status]'),prev=nav?.querySelector('[data-xs-filter-page-action="previous"]'),next=nav?.querySelector('[data-xs-filter-page-action="next"]'),reset=nav?.querySelector('[data-xs-filter-page-action="reset"]');
  for(const c of r.cases){measured++;if(!usable){failed++;continue}
   try{
    if(r.pageSize&&(!nav||Number(nav.getAttribute('data-xs-filter-page-size'))!==r.pageSize||!status||!prev||!next||!reset)){failed++;continue}
    // Verify the repaired visual affordances as well as result state. A
    // missing/overridden block cannot pass merely because its JS still runs.
    if(r.pageSize&&(getComputedStyle(nav).display!=='flex'||[prev,next,reset].some(b=>b.getBoundingClientRect().height<44))){failed++;continue}
    if(c.action==='next')next.click();else if(c.action==='previous')prev.click();else if(c.action==='reset')reset.click();else{category.value=c.key;category.dispatchEvent(new Event('change',{bubbles:true}));q.value=c.query;q.dispatchEvent(new Event('input',{bubbles:true}));}
    const visible=rows.flatMap((el,i)=>!el.hidden&&getComputedStyle(el).display!=='none'?[i]:[]);
    if(JSON.stringify(visible)===JSON.stringify(c.visible)&&out.textContent===(c.matched??c.visible.length)+' / '+r.total&&(!r.pageSize||status.textContent===c.page+' / '+c.pages&&prev.disabled===(c.page<=1)&&next.disabled===(c.page>=c.pages)&&q.value===c.query&&category.value===c.key))passed++;else failed++;
   }catch{failed++}
  }
  try{if(usable){category.value=beforeCategory;category.dispatchEvent(new Event('change',{bubbles:true}));q.value=beforeQ;q.dispatchEvent(new Event('input',{bubbles:true}))}}catch{}
 }
 return {passed,failed,measured};
}
function combinedProbe(plan,calcProbe,filterProbe){
 let sent=false;function run(){if(sent)return;sent=true;const c=calcProbe(plan.records),f=filterProbe(plan.filterRecords);
 parent.postMessage({type:'xsus-behavior-v2',behaviorVersion:2,caseCount:c.measured+f.measured,passed:c.passed+f.passed,failed:c.failed+f.failed,ready:true,...(c.diagnostics?.length?{diagnosticCases:c.diagnostics}:{})},'*')}
 if(document.readyState==='complete')run();else addEventListener('load',run,{once:true});
}
// Fixed self-contained native DOM probe, only in the private QA iframe.
// Four checks per component. No form is submitted and no content is returned.
export function browserComponentProbe(records){
 let passed=0,failed=0,measured=0,kind='',index=0;const failures=[];
 const codes={faq:['faq-content','faq-initial','faq-open','faq-close'],table:['table-caption','table-headers','table-rows','table-bounds'],choice:['choice-content','choice-initial','choice-switch','choice-reset'],wizard:['wizard-content','wizard-validation','wizard-summary','wizard-reset'],configurator:['configurator-content','configurator-initial','configurator-totals','configurator-reset'],contact:['contact-fields','contact-validation','contact-route','contact-disabled']};
 const check=fn=>{measured++;const code=codes[kind]?.[index++];let ok=false;try{ok=!!fn()}catch{}if(ok)passed++;else{failed++;if(code)failures.push(code)}};
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const r of records){
  kind=r.kind;index=0;
  const box=document.getElementById(r.id)?.closest('[data-xs-component]');
  if(r.kind==='faq'){
   const details=box?[...box.querySelectorAll(':scope > details')]:[];
   check(()=>box?.getAttribute('data-xs-component')==='faq'&&equal(details.map(d=>[d.querySelector('summary')?.textContent,d.querySelector('p')?.textContent]),r.items));
   check(()=>details.length===r.items.length&&details.every(d=>!d.open));
   check(()=>{const d=details[0];d.querySelector('summary').click();return d.open&&d.querySelector('p').textContent===r.items[0][1]});
   check(()=>{const d=details.at(-1),summary=d.querySelector('summary');if(!d.open)summary.click();const opened=d.open,modeOk=details.length<2||details[0].open===!r.exclusive;summary.click();const closed=!d.open;for(const item of details)item.open=false;return opened&&closed&&modeOk});
  }else if(r.kind==='table'){
   const table=box?.querySelector('table');
   check(()=>table?.querySelector('caption')?.textContent===r.title);
   check(()=>equal([...table.querySelectorAll('thead th[scope="col"]')].map(c=>c.textContent),r.columns));
   check(()=>equal([...table.querySelectorAll('tbody tr')].map(row=>[...row.querySelectorAll('td')].map(c=>c.textContent)),r.rows));
   // Collapsed table borders round clientWidth/scrollWidth differently on
   // fractional device widths. Check actual cell/table bounds and content
   // instead of comparing two differently rounded integer dimensions.
   // The quality iframe is scaled to fit the tablet dialog. Compare
   // layout-space quantities to each other (offset/client/scroll widths),
   // never a potentially transformed bounding rectangle to scrollWidth.
   // The independent document geometry check still detects page overflow.
   check(()=>{
    if(!table||table.offsetWidth<=0||![...table.querySelectorAll('th,td')].every(cell=>cell.clientWidth>0&&cell.scrollWidth<=cell.clientWidth+2))return false;
    if(table.offsetWidth<=box.clientWidth+2)return true;
    // V7.10: a wide native comparison table may intentionally scroll inside
    // its own section. Reject clipping or page overflow and actually move
    // the scroller to both ends, checking that the full table is reachable.
    const root=document.documentElement;
    if(r.columns.length<4||!root||root.clientWidth>760||root.scrollWidth>root.clientWidth+2||
       box.clientWidth<=0||box.offsetWidth>root.clientWidth+2||box.scrollWidth<table.offsetWidth||
       !['auto','scroll'].includes(getComputedStyle(box).overflowX))return false;
    const initial=box.scrollLeft,range=box.scrollWidth-box.clientWidth;
    if(range<=2)return false;
    try{
     box.scrollLeft=0;const start=box.getBoundingClientRect(),first=table.getBoundingClientRect(),atStart=box.scrollLeft;
     box.scrollLeft=range;const end=box.getBoundingClientRect(),last=table.getBoundingClientRect(),atEnd=box.scrollLeft;
     return atStart<=2&&atEnd>=range-2&&first.left>=start.left-2&&first.left<=start.right&&last.right<=end.right+2&&last.right>=end.left&&last.left<first.left;
    }finally{box.scrollLeft=initial}
   });
   if(r.sortable){const body=table?.querySelector('tbody'),original=body?[...body.rows]:[],buttons=table?[...table.querySelectorAll('thead button[data-xs-sort-column]')]:[];
    for(const c of r.sortCases??[]){measured++;let ok=false;try{const button=buttons[c.column];button.click();ok=body.rows.length===c.indices.length&&[...body.rows].every((row,i)=>row===original[c.indices[i]])&&button.closest('th').getAttribute('aria-sort')===(c.asc?'ascending':'descending')&&buttons.every((b,i)=>i===c.column||b.closest('th').getAttribute('aria-sort')==='none')}catch{}if(ok)passed++;else{failed++;failures.push('table-sort')}}
    try{body.replaceChildren(...original);buttons.forEach(b=>b.closest('th').setAttribute('aria-sort','none'))}catch{}
   }

  }else if(r.kind==='choice'){
   const choices=box?[...box.querySelectorAll('.xs-choice-option')]:[],radios=choices.map(c=>c.querySelector('input[type=radio]')),details=choices.map(c=>c.querySelector('.xs-choice-detail'));
   const state=i=>radios.every((radio,j)=>radio.checked===(i===j))&&details.every((d,j)=>(getComputedStyle(d).display!=='none')===(i===j));
   check(()=>equal(choices.map(c=>[c.querySelector('.xs-choice-title')?.textContent,c.querySelector('.xs-choice-detail')?.textContent]),r.items)&&radios.every(radio=>radio.name===radios[0].name));
   check(()=>state(0));
   check(()=>{let ok=true;for(let i=1;i<radios.length;i++){radios[i].click();ok=state(i)&&ok}return ok});
   check(()=>{radios[0].click();return state(0)&&choices.every(c=>c.scrollWidth<=c.clientWidth+2)});
  }else if(r.kind==='wizard'){
   const steps=box?[...box.querySelectorAll('[data-xs-wizard-step]')]:[],radio=steps.map(s=>[...s.querySelectorAll('input[type="radio"]')]),progress=box?.querySelector('[data-xs-wizard-progress]'),summary=box?.querySelector('[data-xs-wizard-summary]'),results=box?.querySelector('[data-xs-wizard-results]'),prev=box?.querySelector('[data-xs-wizard-nav="previous"]'),next=box?.querySelector('[data-xs-wizard-nav="next"]'),reset=box?.querySelector('[data-xs-wizard-nav="reset"]');
   const visible=e=>!!e&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility==='visible'&&getComputedStyle(e).opacity!=='0'&&(!e.checkVisibility||e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
   const shown=i=>steps.every((s,j)=>visible(s)===(i===j))&&progress?.textContent===String(Math.min(i+1,steps.length))&&visible(summary)===(i===steps.length)&&visible(reset)&&visible(prev)&&visible(next)===(i!==steps.length)&&(i===steps.length||radio[i].every(r=>visible(r.closest('label'))&&visible(r)));
   const initial=()=>shown(0)&&prev.disabled&&next.disabled&&radio.flat().every(r=>!r.checked)&&results.children.length===0;
   check(()=>equal(steps.map((s,i)=>({label:s.querySelector('h3')?.textContent,options:radio[i].map(r=>r.closest('label').querySelector('.xs-wizard-option-label').textContent)})),r.steps)&&new Set(radio.map(row=>row[0].name)).size===steps.length&&radio.every(row=>row.every(x=>x.name===row[0].name)));
   check(()=>{if(!initial())return false;next.click();if(!shown(0))return false;radio[0][1].click();if(next.disabled)return false;next.click();if(!shown(1)||prev.disabled||!next.disabled)return false;prev.click();return shown(0)&&radio[0][1].checked&&!next.disabled});
   check(()=>{let ok=shown(0);for(let i=0;i<steps.length;i++){radio[i][i%2].click();ok=ok&&!next.disabled;next.click();ok=ok&&shown(i+1)}
    const expected=r.steps.map((s,i)=>s.label+': '+s.options[i%2]);
    ok=ok&&next.hidden&&equal([...results.children].map(x=>x.textContent),expected);
    prev.click();const last=steps.length-1,change=(last%2+1)%2;radio[last][change].click();next.click();expected[last]=r.steps[last].label+': '+r.steps[last].options[change];
    return ok&&shown(steps.length)&&equal([...results.children].map(x=>x.textContent),expected)});
   check(()=>{reset.click();return initial()});
  }else if(r.kind==='configurator'){
   const cfg=r.configuration,panel=box?.querySelector('.xs-config-panel'),fields=box?[...box.querySelectorAll('input[data-xs-config-option]')]:[],count=box?.querySelector('[data-xs-config-count]'),total=box?.querySelector('[data-xs-config-total]'),reset=box?.querySelector('[data-xs-config-reset]');
   const state=indices=>{
    const sum=indices.reduce((v,i)=>v+cfg.options[i].price,cfg.base),expected=indices.length<cfg.min?panel.getAttribute('data-xs-config-incomplete'):(sum/100).toFixed(2)+' '+cfg.currency;
    return count.textContent===String(indices.length)&&total.textContent===expected&&fields.every((f,i)=>f.checked===indices.includes(i)&&f.disabled===(!f.checked&&indices.length===cfg.max));
   };
   check(()=>box?.getAttribute('data-xs-component')==='configurator'&&panel&&Number(panel.getAttribute('data-xs-config-base'))===cfg.base&&Number(panel.getAttribute('data-xs-config-min'))===cfg.min&&Number(panel.getAttribute('data-xs-config-max'))===cfg.max&&panel.getAttribute('data-xs-config-currency')===cfg.currency&&equal(fields.map(f=>({label:f.closest('label').querySelector('.xs-config-label').textContent,price:Number(f.value)})),cfg.options)&&fields.every(f=>f.type==='checkbox'));
   check(()=>state([]));
   check(()=>{let chosen=[],ok=true;for(let i=0;i<cfg.max;i++){fields[i].click();chosen.push(i);ok=state(chosen)&&ok}if(cfg.max<fields.length){fields[cfg.max].click();ok=state(chosen)&&ok}fields[0].click();chosen.shift();ok=state(chosen)&&ok;if(cfg.max<fields.length){fields[cfg.max].click();chosen.push(cfg.max);ok=state(chosen)&&ok}return ok});
   check(()=>{reset.click();return state([])&&fields.every(f=>f.closest('label').scrollWidth<=f.closest('label').clientWidth+2)});
  }else if(r.kind==='contact'){
   const form=box?.querySelector('form'),fields=form?[...form.querySelectorAll('input,textarea')]:[];
   check(()=>equal(fields.map(f=>f.name),['name','email','message']));
   check(()=>fields.length===3&&fields.every(f=>f.required&&f.closest('label'))&&fields[1].type==='email');
   check(()=>form?.getAttribute('method')==='post'&&form.getAttribute('action')==='#');
   check(()=>form?.querySelector('button[type="submit"]')?.disabled===true);
  }
 }
 return {passed,failed,measured,failures};
}
function componentCombinedProbe(plan,calcProbe,filterProbe,componentProbe,businessProbe){
 let sent=false;function run(){if(sent)return;sent=true;const c=calcProbe(plan.records),f=filterProbe(plan.filterRecords),n=componentProbe(plan.componentRecords),b=businessProbe&&plan.businessRecords?.length?businessProbe(plan.businessRecords):{measured:0,passed:0,failed:0,failures:[]};
 parent.postMessage({type:'xsus-behavior-v3',behaviorVersion:3,caseCount:c.measured+f.measured+n.measured+b.measured,passed:c.passed+f.passed+n.passed+b.passed,failed:c.failed+f.failed+n.failed+b.failed,componentFailures:[...n.failures,...b.failures],ready:true,...(c.diagnostics?.length?{diagnosticCases:c.diagnostics}:{})},'*')}
 // Load alone can precede the final viewport layout and font metrics in
 // a newly scaled QA iframe. Take one measurement after layout settles,
 // with a bounded timer fallback if animation frames are throttled.
 function schedule(){let scheduled=false;const settle=()=>{if(scheduled)return;scheduled=true;const fallback=setTimeout(run,180);requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(fallback);run()}))};
  const fontDeadline=setTimeout(settle,300);Promise.resolve(document.fonts?.ready).then(()=>{clearTimeout(fontDeadline);settle()},settle);
 }
 if(document.readyState==='complete')schedule();else addEventListener('load',schedule,{once:true});
}
export function privateInteractiveScript(plan){
 if(plan.summary.version===1)return privateCalculationScript(plan);
 if(plan.summary.version===3)return '('+componentCombinedProbe.toString()+')('+JSON.stringify({records:plan.records,filterRecords:plan.filterRecords,componentRecords:plan.componentRecords,businessRecords:plan.businessRecords}).replace(/</g,'\\u003c')+','+browserCalculationProbe.toString()+','+browserFilterProbe.toString()+','+browserComponentProbe.toString()+','+browserBusinessProbe.toString()+');';
 return '('+combinedProbe.toString()+')('+JSON.stringify({records:plan.records,filterRecords:plan.filterRecords}).replace(/</g,'\\u003c')+','+browserCalculationProbe.toString()+','+browserFilterProbe.toString()+');';
}
