import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {catalogControls,catalogCard,catalogScript,readOnlyCatalog} from '../catalog-presentation.mjs';
test('catalog controls and card text are localized and escaped; no named filtering input is submitted',()=>{
 const items=[{name:'Pizza <QA>',description:'<img onerror=alert(1)>',category:'Pije "QA"',priceMinor:550,currency:'EUR',stock:4}];
 for(const [lang,label] of [['en','Search products'],['sq','Kërko produkte'],['fr','Rechercher des produits']]){
  const markup=readOnlyCatalog(items,lang,'Menu','Stock','Empty');
  assert.match(markup,new RegExp(label));assert.match(markup,/Pizza &lt;QA&gt;/);assert.match(markup,/&lt;img onerror=alert\(1\)&gt;/);assert.match(markup,/Pije &quot;QA&quot;/);assert.doesNotMatch(markup,/<img onerror/);assert.doesNotMatch(catalogControls(items,lang),/name="/);
 }
 assert.throws(()=>catalogCard({...items[0],photo:{data:'https://bad.invalid/x.jpg',alt:'QA',width:1,height:1}},'en'),/Invalid catalog image/);
});
test('category and text filters preserve quantities even when an ordered card is hidden',()=>{
 function control(value){return {value,events:{},addEventListener(key,fn){this.events[key]=fn}}}
 const q=control(''),c=control('*'),empty={hidden:true},quantity=control('2');
 const cards=[{dataset:{catalogCategory:'Pizza'},textContent:'Pizza extra',hidden:false,quantity},{dataset:{catalogCategory:'Drinks'},textContent:'Soda',hidden:false}];
 const root={querySelector:s=>({'[data-catalog-search]':q,'[data-catalog-filter]':c,'[data-catalog-empty]':empty}[s]),querySelectorAll:s=>s==='[data-catalog-card]'?cards:[]};
 runInNewContext(catalogScript,{document:{querySelectorAll:()=>[root]}});
 c.value=':Drinks';c.events.change();assert.equal(cards[0].hidden,true);assert.equal(cards[1].hidden,false);assert.equal(quantity.value,'2');
 c.value='*';q.value='PIZZA';q.events.input();assert.equal(cards[0].hidden,false);assert.equal(cards[1].hidden,true);
 q.value='missing';q.events.input();assert.equal(empty.hidden,false);assert.equal(quantity.value,'2');
});
