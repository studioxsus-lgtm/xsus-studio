// Independent bounded oracle for the real, reviewed publication workflow.
// Only approved public catalog offers and canonical generated steps enter it.
// No visitor text, private operation records, payment, submission or network.
import {componentState} from './component-synthesis.mjs';
import {wizardBusinessRoles} from './business-workflow.mjs';
import {pageWebsiteFeature} from './website-operations.mjs';
import {matchesOffer} from './order-contract.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/gu,' ');
const quantity=v=>typeof v==='string'&&/^[1-9]\d{0,2}$/.test(v)&&Number(v)<=100?Number(v):null;
export function createBusinessBehaviorPlan(files,path,release,liveCatalog=[]){
 if(!release?.pages?.[path])return [];
 const source=release.pages[path].html,lang=release.pages[path].lang,roles=wizardBusinessRoles[lang],state=componentState(files,path);
 if(!roles||!state.ok)return [];
 const enabled=k=>release.features[k]===true&&pageWebsiteFeature(path,source,k==='orders'?'catalog':k);
 const records=[];
 for(const b of state.blocks.filter(x=>x.kind==='wizard')){
  const cases=[],base=b.steps.map(s=>s.options[0]);
  const roleIndices=role=>b.steps.flatMap((s,i)=>roles[role].some(x=>fold(x)===fold(s.label))?[i]:[]);
  if(enabled('contact'))cases.push({code:'business-contact-copy',values:base,draft:b.title+':\n'+b.steps.map((s,i)=>s.label+': '+base[i]).join('\n')},{code:'business-contact-limit',values:base});
  if(enabled('contact')&&enabled('catalog')&&release.catalog.length){
   // Approved visible catalogue text, not private catalogue/visitor records.
   const name=release.catalog[0].name,prefix={en:'Product enquiry',sq:'Pyetje për artikullin',fr:'Demande concernant l’article'}[lang];
   cases.push({code:'business-catalog-inquiry',name,draft:prefix+': '+name});
  }
  const guest=roleIndices('guests');
  if(enabled('booking')&&guest.length){
   const values=[...base],valid=guest.length===1?b.steps[guest[0]].options.find(x=>quantity(x)!==null):null;
   if(valid!==null&&valid!==undefined)values[guest[0]]=valid;
   const expected=valid?quantity(valid):null;
   cases.push({code:'business-booking-quantity',values,expected},{code:'business-booking-preserve',values,expected});
  }
  const item=roleIndices('item'),count=roleIndices('count');
  if(enabled('orders')&&item.length&&count.length){
   const scenarios=[];
   if(item.length===1&&count.length===1){
    for(const name of b.steps[item[0]].options)for(const number of b.steps[count[0]].options){
     const n=quantity(number),matches=release.catalog.filter(c=>fold(c.name)===fold(name));
     const offer=matches.length===1?matches[0]:null,current=offer?liveCatalog.find(c=>c.id===offer.id):null;
     const max=matchesOffer(current,offer)?Math.min(100,current.stock):0;
     const values=[...base];values[item[0]]=name;values[count[0]]=number;
     const expected=offer&&n!==null&&n<=max?{id:offer.id,n,max,totalMinor:n*offer.priceMinor,currency:offer.currency}:null;
     scenarios.push({values,expected});
    }
   }else scenarios.push({values:base,expected:null});
   const success=scenarios.find(c=>c.expected),failure=scenarios.find(c=>!c.expected),first=success??failure;
   cases.push({code:'business-order-quantity',...first},{code:'business-order-preserve',...first});
   if(success&&failure)cases.push({code:'business-order-unavailable',...failure});
  }
  if(cases.length){cases.push({code:'business-private-safety'});records.push({id:b.id,steps:b.steps,cases});}
 }
 return records;
}
// Runs in a private, form-action none iframe. Execute actual event handlers,
// inspect actual values and restore the form/wizard after each case. The parent
// receives only fixed failure codes/counts. No request or customer data.
export function browserBusinessProbe(records){
 let passed=0,failed=0,measured=0;const failures=[],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const single=s=>{const a=document.querySelectorAll(s);return a.length===1?a[0]:null};
 const contact=single('form[data-xs-workflow-form="contact"] textarea[name="message"]');
 const booking=single('form[data-xs-workflow-form="booking"] input[name="quantity"]');
 const order=single('form[data-order]'),qty=order?[...order.querySelectorAll('input[data-price]')]:[],output=order?.querySelector('output');
 const set=(f,v)=>{f.value=String(v);f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}))};
 const original={message:contact?.value,people:booking?.value,quantities:qty.map(f=>f.value)};
 const restore=()=>{if(contact)set(contact,original.message);if(booking)set(booking,original.people);qty.forEach((f,i)=>set(f,original.quantities[i]));};
 const basket=()=>qty.map(f=>f.value);
 const check=(c,fn)=>{measured++;let ok=false;try{ok=!!fn()}catch{}if(ok)passed++;else{failed++;failures.push(c.code)}};
 for(const r of records){
  const root=document.getElementById(r.id)?.closest('[data-xs-component="wizard"]'),steps=root?[...root.querySelectorAll('[data-xs-wizard-step]')]:[],next=root?.querySelector('[data-xs-wizard-nav="next"]'),reset=root?.querySelector('[data-xs-wizard-nav="reset"]'),summary=root?.querySelector('[data-xs-wizard-summary]');
  const action=k=>{const buttons=summary?.querySelectorAll('button[data-xs-business-action="'+k+'"]');if(buttons?.length!==1||buttons[0].disabled||summary.hidden)throw Error('Missing workflow');buttons[0].click()};
  const choose=values=>{
   reset.click();if(values.length!==steps.length)throw Error('Wizard mismatch');
   for(const [i,v] of values.entries()){
    const radios=[...steps[i].querySelectorAll('input[type="radio"]')],matches=radios.filter(x=>x.closest('label')?.querySelector('.xs-wizard-option-label')?.textContent===v);
    if(matches.length!==1)throw Error('Selection mismatch');matches[0].click();if(next.disabled)throw Error('Blocked choice');next.click();
   }if(summary.hidden)throw Error('Incomplete wizard');
  };
  for(const c of r.cases)check(c,()=>{
   restore();if(c.values)choose(c.values);
   if(c.code==='business-contact-copy'){
    set(contact,'QA existing');action('contact-copy');const expected='QA existing\n\n'+c.draft;
    const ok=contact.value===expected;action('contact-copy');return ok&&contact.value===expected&&contact.value.length<=contact.maxLength;
   }
   if(c.code==='business-contact-limit'){
    const value='x'.repeat(contact.maxLength);set(contact,value);action('contact-copy');return contact.value===value;
   }
   if(c.code==='business-catalog-inquiry'){
    const card=[...document.querySelectorAll('[data-catalog-root] [data-catalog-card]')].find(x=>x.querySelector('h3')?.textContent===c.name);
    const button=card?.querySelector('button[data-xs-business-action="catalog-inquiry"]');if(!button||button.disabled)return false;
    set(contact,'QA existing');button.click();const expected='QA existing\n\n'+c.draft,ok=contact.value===expected;button.click();return ok&&contact.value===expected;
   }
   if(c.code==='business-booking-quantity'){
    set(booking,'');action('booking-quantity');return booking.value===(c.expected===null?'':String(c.expected));
   }
   if(c.code==='business-booking-preserve'){
    const existing=c.expected===1?'2':'1';set(booking,existing);action('booking-quantity');return booking.value===existing;
   }
   if(c.code.startsWith('business-order-')){
    qty.forEach(f=>set(f,0));const field=c.expected?qty.find(f=>f.name==='qty-'+c.expected.id):null;
    if(c.expected&&!field)return false;
    if(c.code==='business-order-preserve'&&field){const n=c.expected.n===1?Math.min(2,c.expected.max):1;set(field,n);const before=basket(),total=output.textContent;action('order-quantity');return same(before,basket())&&output.textContent===total;}
    const before=basket(),total=output?.textContent;action('order-quantity');
    if(!c.expected)return same(before,basket())&&output?.textContent===total;
    return field.value===String(c.expected.n)&&qty.every(f=>f===field||f.value==='0')&&output.textContent===new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:c.expected.currency}).format(c.expected.totalMinor/100);
   }
   if(c.code==='business-private-safety'){
    const forms=[...document.querySelectorAll('form[data-xs-workflow-form],form[data-order]')];
    return forms.length>0&&forms.every(f=>f.getAttribute('action')==='#'&&f.getAttribute('method')==='post'&&!f.querySelector('input[name="release"],input[name="requestId"]')&&[...f.querySelectorAll('button[type="submit"]')].every(b=>b.disabled));
   }
   return false;
  });
  try{reset.click();document.querySelectorAll('.xs-business-status').forEach(e=>e.textContent='');restore()}catch{}
 }
 return {passed,failed,measured,failures};
}
