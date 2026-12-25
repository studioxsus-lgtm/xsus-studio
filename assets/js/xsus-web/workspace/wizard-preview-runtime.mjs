// Fixed reviewed wizard runtime; byte-identical to the build engine.
export const wizardScript=String.raw`(()=>{for(const root of document.querySelectorAll('[data-xs-component="wizard"]')){
 const steps=[...root.querySelectorAll('[data-xs-wizard-step]')],summary=root.querySelector('[data-xs-wizard-summary]'),results=root.querySelector('[data-xs-wizard-results]'),progress=root.querySelector('[data-xs-wizard-progress]'),previous=root.querySelector('[data-xs-wizard-nav="previous"]'),next=root.querySelector('[data-xs-wizard-nav="next"]'),reset=root.querySelector('[data-xs-wizard-nav="reset"]');
 if(steps.length<2||steps.length>5||!summary||!results||!progress||!previous||!next||!reset)continue;
 const fields=steps.map(s=>[...s.querySelectorAll('input[type="radio"]')]);if(fields.some(f=>f.length<2||f.length>5))continue;
 let index=0;
 const selected=i=>fields[i]?.find(r=>r.checked);
 function render(){
  const done=index===steps.length;
  steps.forEach((s,i)=>s.hidden=done||i!==index);
  summary.hidden=!done;progress.textContent=String(Math.min(index+1,steps.length));previous.disabled=index===0;next.hidden=done;next.disabled=done||!selected(index);
  results.replaceChildren();
  if(done){for(let i=0;i<steps.length;i++){const choice=selected(i);if(!choice)continue;const row=document.createElement('li');row.textContent=steps[i].querySelector('h3').textContent+': '+choice.closest('label').querySelector('.xs-wizard-option-label').textContent;results.append(row)}}
 }
 function focusStep(){if(index===steps.length)previous.focus();else (selected(index)||fields[index][0]).focus()}
 fields.flat().forEach(r=>r.addEventListener('change',render));
 next.addEventListener('click',()=>{if(index<steps.length&&selected(index)){index++;render();focusStep()}});
 previous.addEventListener('click',()=>{if(index>0){index--;render();focusStep()}});
 reset.addEventListener('click',()=>{fields.flat().forEach(r=>r.checked=false);index=0;render();focusStep()});
 render();
}})();`;
