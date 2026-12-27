import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {JSDOM,VirtualConsole} from 'jsdom';
import {orderForm,orderScript} from '../../order-form.mjs';
import {catalogScript} from '../../catalog-presentation.mjs';
import {basketCss} from '../../advanced-basket.mjs';
const catalog=[['QA <Chain>',800,'EUR',60,'Accessories'],['Helmet',1200,'EUR',80,'Equipment'],['Foreign',500,'USD',6,'Accessories'],['Unavailable',100,'EUR',0,'Accessories']].map(([name,priceMinor,currency,stock,category])=>({id:randomUUID(),name,description:'QA',priceMinor,currency,stock,category}));
const release={id:randomUUID(),release:randomUUID(),catalog};
function create(language,privateMode=false,items=catalog){
 let errors=[];const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',e=>errors.push(e));
 let html=orderForm({...release,catalog:items},language,items);
 if(privateMode)html=html.replace(/<input type="hidden" name="(?:release|requestId)" value="[^"]+">/g,'').replace(/action="[^"]+"/,'action="#"').replace('<button type="submit">','<button type="submit" disabled>');
 const dom=new JSDOM('<!doctype html><html lang="'+language+'"><head><style>'+basketCss+'</style></head><body>'+html+'<script>'+catalogScript+'</script><script>'+orderScript+'</script></body></html>',{runScripts:'dangerously',url:'https://example.invalid/',virtualConsole});
 const {document,Event}=dom.window,f=document.querySelector('form'),fields=[...f.querySelectorAll('input[data-price]')],submit=f.querySelector('button[type="submit"]'),out=f.querySelector('output');
 const change=(field,value)=>{field.value=String(value);field.dispatchEvent(new Event('input',{bubbles:true}))};
 return {dom,document,f,fields,submit,out,change,errors,Event};
}
for(const language of ['en','sq','fr'])test('advanced basket in '+language+' preserves filtering and guards submission',t=>{
 const {dom,document,f,fields,submit,out,change,errors,Event}=create(language);t.after(()=>dom.window.close());
 const [a,b,c]=fields,steps=document.querySelectorAll('[data-basket-step]'),rows=[...document.querySelectorAll('[data-basket-lines] li')];const currency=(n,c='EUR')=>new Intl.NumberFormat(language,{style:'currency',currency:c}).format(n);
 assert(submit.disabled);assert.equal(fields.length,3);assert.equal(rows.length,3);assert(rows.every(r=>r.hidden));
 steps[1].click();steps[1].click();change(b,1);assert.equal(a.value,'2');assert.equal(out.textContent,currency(28));assert.equal(submit.disabled,false);assert.equal(rows.filter(r=>!r.hidden).length,2);assert(rows[0].textContent.includes('QA <Chain> × 2'));assert.equal(rows[0].querySelector('chain'),null);
 const filter=document.querySelector('[data-catalog-filter]');filter.value=':Equipment';filter.dispatchEvent(new Event('change',{bubbles:true}));assert(a.closest('article').hidden);assert.equal(out.textContent,currency(28));
 rows[0].querySelector('button').click();assert.equal(a.value,'0');assert.equal(out.textContent,currency(12));assert(rows[0].hidden);
 change(c,1);assert(submit.disabled);assert.equal(f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true})),false);
 change(c,0);change(a,60);change(b,41);assert(submit.disabled);change(b,40);assert.equal(submit.disabled,false);change(a,61);assert(submit.disabled);change(a,'');assert(submit.disabled);change(a,1.5);assert(submit.disabled);change(a,'1e1');assert(submit.disabled);
 document.querySelector('[data-basket-clear]').click();assert(fields.every(x=>x.value==='0'));assert.equal(out.textContent,'0');assert(submit.disabled);
 assert(!errors.length,errors.map(e=>e.message).join(';'));
});
test('private preview remains locked after valid selected items, even on submit event',t=>{
 const {dom,f,change,fields,submit,Event,errors}=create('sq',true);t.after(()=>dom.window.close());change(fields[0],2);assert(submit.disabled);assert.equal(f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})),false);assert.equal(f.elements.namedItem('release'),null);assert.equal(f.elements.namedItem('requestId'),null);assert(!errors.length);
});
test('twenty-product limit does not silently remove quantities',t=>{
 const many=Array.from({length:21},(_,i)=>({...catalog[0],id:randomUUID(),name:'Product '+i}));
 const {dom,fields,change,submit,errors}=create('en',false,many);t.after(()=>dom.window.close());
 fields.forEach(x=>change(x,1));assert(submit.disabled);assert(fields.every(x=>x.value==='1'));change(fields[20],0);assert(!submit.disabled);assert(!errors.length);
});
