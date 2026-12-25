// A compiled, finite-state visitor workflow. Exact user-supplied step and option
// labels; no network, payment, submission, storage or arbitrary JavaScript.
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>v.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const text=(v,max)=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=max&&!/[<>\u0000-\u001f]/u.test(v);
const unique=v=>new Set(v.map(fold)).size===v.length;
export const wizardName=String.raw`(?:step-by-step selector|step-by-step guide|multi-step selector|guided selector|udh[eë]zues(?:in)? me hapa|zgjedh[eë]s me hapa|assistant par [eé]tapes|s[eé]lecteur par [eé]tapes)`;
export const wizardQuestion={
 en:'Specify a title, an existing page and 2–5 steps, each with 2–5 options. Example: Add a step-by-step selector "Visit planner" on page "Visits": "Group" with options "Family", "School"; "Time" with options "Morning", "Afternoon". Nothing is submitted.',
 sq:'Jep titullin, faqen dhe 2–5 hapa me 2–5 opsione secili. Shembull: Shto një udhëzues me hapa "Planifiko vizitën" në faqen "Vizitat": "Grupi" me opsionet "Familje", "Shkollë"; "Koha" me opsionet "Mëngjes", "Pasdite". Asgjë nuk dërgohet.',
 fr:'Indiquez le titre, la page et 2–5 étapes avec 2–5 options chacune. Exemple : Ajoutez un assistant par étapes "Votre séjour" sur la page "Chambres": "Type" avec les options "Standard", "Vue mer"; "Durée" avec les options "Court", "Long". Rien n’est envoyé.'
};
const labels={
 en:{note:'Choose an option at each step. This is a local selection; no booking, order or payment is submitted.',step:'Step',of:'of',previous:'Previous',next:'Next',reset:'Start again',summary:'Your selection'},
 sq:{note:'Zgjidh një opsion në çdo hap. Kjo zgjedhje është lokale; nuk dërgohet rezervim, porosi apo pagesë.',step:'Hapi',of:'nga',previous:'Mbrapa',next:'Tjetri',reset:'Fillo nga e para',summary:'Zgjedhja jote'},
 fr:{note:'Choisissez une option à chaque étape. Cette sélection reste locale ; aucune réservation, commande ni aucun paiement ne sont envoyés.',step:'Étape',of:'sur',previous:'Précédent',next:'Suivant',reset:'Recommencer',summary:'Votre sélection'}
};
export const validWizardSteps=steps=>Array.isArray(steps)&&steps.length>=2&&steps.length<=5&&steps.every(s=>s&&Object.keys(s).length===2&&text(s.label,100)&&Array.isArray(s.options)&&s.options.length>=2&&s.options.length<=5&&s.options.every(x=>text(x,100))&&unique(s.options))&&unique(steps.map(s=>s.label));
const q=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»)`;
const unquote=v=>v.slice(1,-1).trim();
export function parseWizardSteps(raw){
 const step=new RegExp(String.raw`\s*(${q})\s+(?:with (?:the )?options|me opsionet|avec les options)\s+`,'iyu');
 const option=new RegExp(String.raw`\s*(${q})\s*`,'yu');
 const out=[];let offset=0;
 while(offset<raw.length){
  step.lastIndex=offset;const m=step.exec(raw);if(!m)return null;offset=step.lastIndex;
  const options=[];
  while(offset<raw.length){
   option.lastIndex=offset;const op=option.exec(raw);if(!op)return null;options.push(unquote(op[1]));offset=option.lastIndex;
   if(offset===raw.length||raw[offset]===';')break;
   const sep=/^(?:,\s*(?:(?:and|dhe|et)\s+)?|(?:and|dhe|et)\s+)/iu.exec(raw.slice(offset));if(!sep)return null;offset+=sep[0].length;
  }
  out.push({label:unquote(m[1]),options});
  if(offset<raw.length){if(raw[offset++]!==';'||offset>=raw.length)return null}
 }
 return validWizardSteps(out)?out:null;
}
export function renderWizard(steps,id,lang){
 if(!validWizardSteps(steps)||!labels[lang]||!/^xs-component-[1-9][0-9]?$/.test(id))throw TypeError('Invalid wizard');
 const w=labels[lang],n=id.slice('xs-component-'.length),group='xs-wizard-'+n;
 return '<p>'+esc(w.note)+'</p><p class="xs-wizard-progress" aria-live="polite">'+esc(w.step)+' <span data-xs-wizard-progress="1">1</span> '+esc(w.of)+' '+steps.length+'</p>'+
 steps.map((step,i)=>'<div class="xs-wizard-step" data-xs-wizard-step="'+(i+1)+'" aria-labelledby="'+id+'-step-'+(i+1)+'"'+(i?' hidden':'')+'><h3 id="'+id+'-step-'+(i+1)+'" class="xs-wizard-title">'+esc(step.label)+'</h3><div class="xs-wizard-options">'+step.options.map((label,j)=>'<label class="xs-wizard-option"><input type="radio" name="'+group+'-'+(i+1)+'" value="'+(j+1)+'" aria-label="'+esc(label)+'"><span class="xs-wizard-option-label">'+esc(label)+'</span></label>').join('')+'</div></div>').join('')+
 '<div class="xs-wizard-summary" data-xs-wizard-summary="1" hidden><h3>'+esc(w.summary)+'</h3><ul data-xs-wizard-results="1"></ul></div><div class="xs-wizard-controls"><button type="button" data-xs-wizard-nav="previous" disabled>'+esc(w.previous)+'</button><button type="button" data-xs-wizard-nav="next" disabled>'+esc(w.next)+'</button><button type="button" data-xs-wizard-nav="reset">'+esc(w.reset)+'</button></div>';
}
export function readWizardSteps(html){
 const pieces=[...html.matchAll(/<div class="xs-wizard-step" data-xs-wizard-step="\d+"[^>]*><h3 id="[^"]+" class="xs-wizard-title">([^<>]+)<\/h3><div class="xs-wizard-options">([\s\S]*?)<\/div><\/div>/g)];
 return pieces.map(m=>({label:decode(m[1]),options:[...m[2].matchAll(/<span class="xs-wizard-option-label">([^<>]+)<\/span>/g)].map(o=>decode(o[1]))}));
}
// Only these fixed bytes may run in previews or publication. They read the
// canonical labels and native radio state and update local DOM nodes.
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
export const wizardCss=String.raw`
/* XSUS generated visitor wizard */
.xs-component-wizard{min-width:0;max-width:100%;overflow-wrap:anywhere}
.xs-component-wizard [hidden]{display:none!important}
.xs-wizard-progress{font-weight:650;color:var(--fg)}
.xs-wizard-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.75rem}
.xs-wizard-option{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.65rem;min-height:44px;padding:.9rem;border:1px solid var(--accent);border-radius:.5rem;background:var(--surface);color:var(--fg);cursor:pointer;overflow-wrap:anywhere}
.xs-wizard-option input[type=radio]{appearance:auto;width:1.15rem;height:1.15rem;min-height:0;margin:0;accent-color:var(--accent)}
.xs-wizard-option:has(input:checked){outline:2px solid var(--accent);outline-offset:1px}
.xs-wizard-controls{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1.2rem}
.xs-wizard-controls button{min-width:44px;min-height:44px;max-width:100%;padding:.55rem .95rem;font:inherit;white-space:normal;overflow-wrap:anywhere;border:1px solid var(--accent);border-radius:.5rem;color:var(--fg);background:var(--surface);cursor:pointer}
.xs-wizard-controls button:disabled{opacity:.55;cursor:not-allowed}
.xs-wizard-controls button:focus-visible,.xs-wizard-option:focus-within{outline:2px dashed var(--fg);outline-offset:3px}
.xs-wizard-summary{padding:1rem;border:1px solid var(--accent);border-radius:.5rem;background:var(--surface)}
.xs-wizard-summary li{margin:.5rem 0}
`;
