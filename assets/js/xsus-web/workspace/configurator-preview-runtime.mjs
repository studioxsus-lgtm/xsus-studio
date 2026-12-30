// Fixed reviewed configurator runtime; byte-identical to the build engine.
export const configuratorScript=String.raw`(()=>{for(const root of document.querySelectorAll('[data-xs-component="configurator"]')){
 const box=root.querySelector('.xs-config-panel'),fields=box?[...box.querySelectorAll('input[type="checkbox"][data-xs-config-option]')]:[],count=box?.querySelector('[data-xs-config-count]'),total=box?.querySelector('[data-xs-config-total]'),reset=box?.querySelector('[data-xs-config-reset]');
 if(!box||!count||!total||!reset||fields.length<2||fields.length>8)continue;
 const base=Number(box.getAttribute('data-xs-config-base')),min=Number(box.getAttribute('data-xs-config-min')),max=Number(box.getAttribute('data-xs-config-max')),currency=box.getAttribute('data-xs-config-currency'),incomplete=box.getAttribute('data-xs-config-incomplete'),prices=fields.map(f=>Number(f.value));
 const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
 if(!amount(base)||prices.some(n=>!amount(n))||!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<0||max<1||min>max||max>fields.length||!['EUR','USD','GBP'].includes(currency)||!incomplete)continue;
 function update(){
  const selected=fields.map((f,i)=>f.checked?i:-1).filter(i=>i>=0);
  if(selected.length>max){for(const i of selected.slice(max))fields[i].checked=false;selected.length=max}
  count.textContent=String(selected.length);fields.forEach(f=>f.disabled=!f.checked&&selected.length>=max);
  const sum=selected.reduce((a,i)=>a+prices[i],base);total.textContent=selected.length<min?incomplete:(sum/100).toFixed(2)+' '+currency;
 }
 fields.forEach(f=>f.addEventListener('change',update));reset.addEventListener('click',()=>{fields.forEach(f=>f.checked=false);update();fields[0].focus()});update();
}})();`;
