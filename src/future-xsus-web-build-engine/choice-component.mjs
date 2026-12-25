// A data-grounded single-choice component. Browser-native radio groups and CSS
// provide real selection and detail visibility without scripts, forms or APIs.
export const choiceCss='\n/* XSUS native choice */ .xs-choice-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.8rem;margin-top:1rem;align-items:start}.xs-choice-option{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:.65rem;min-height:44px;padding:1rem;border:1px solid var(--accent);border-radius:.7rem;background:var(--surface);color:var(--fg);cursor:pointer;overflow-wrap:anywhere}.xs-choice-option input[type=radio]{appearance:auto;width:1.2rem;height:1.2rem;min-height:0;margin:.15rem 0 0;accent-color:var(--accent)}.xs-choice-title{font-weight:700}.xs-choice-detail{display:none;grid-column:2;white-space:normal}.xs-choice-option input:checked~.xs-choice-detail{display:block}.xs-choice-option:has(input:checked){outline:2px solid var(--accent);outline-offset:1px}.xs-choice-option:focus-within{outline:2px dashed var(--fg);outline-offset:3px}';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const text=(s,n)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=n&&!/[<>\u0000-\u001f]/u.test(s);
export const choiceName=String.raw`(?:option selector|package selector|zgjedh[eë]s opsionesh|zgjedh[eë]s paketash|s[eé]lecteur d[’']options|s[eé]lecteur de forfaits)`;
export const choiceQuestion={en:'Name the option selector and provide 2–6 distinct choices with exact details, e.g. Add an option selector "Packages" on page Home with options "Basic" with "20 EUR" and "Plus" with "35 EUR". No purchase is made.',sq:'Jep titullin dhe 2–6 opsione me detaje të sakta, p.sh. Shto një zgjedhës paketash "Paketat" në faqen Kreu me opsionet "Bazë" me "20 EUR" dhe "Plus" me "35 EUR". Nuk kryhet blerje.',fr:'Indiquez le titre et 2–6 choix distincts avec leurs détails exacts, par exemple Ajoutez un sélecteur de forfaits "Forfaits" sur la page Accueil avec les options "Base" avec "20 EUR" et "Plus" avec "35 EUR". Aucun achat.'};
export const validChoices=items=>Array.isArray(items)&&items.length>=2&&items.length<=6&&items.every(r=>Array.isArray(r)&&r.length===2&&text(r[0],100)&&text(r[1],500))&&new Set(items.map(r=>fold(r[0]))).size===items.length;
export function parseChoiceItems(raw){
 const q=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»)`;
 const pair=new RegExp(String.raw`\s*(${q})\s+(?:with|me|avec)\s+(${q})\s*`,'iyu');
 const items=[];let offset=0;
 const unquote=s=>s.slice(1,-1).trim();
 while(offset<raw.length){pair.lastIndex=offset;const m=pair.exec(raw);if(!m)return null;items.push([unquote(m[1]),unquote(m[2])]);offset=pair.lastIndex;if(offset===raw.length)break;const sep=/^(?:,\s*(?:(?:and|dhe|et)\s+)?|(?:and|dhe|et)\s+)/iu.exec(raw.slice(offset));if(!sep||offset+sep[0].length>=raw.length)return null;offset+=sep[0].length}
 return validChoices(items)?items:null;
}
export function renderChoices(items,id){
 const group=id.replace('xs-component-','xs-choice-');
 return '<div class="xs-choice-options">'+items.map(([name,detail],i)=>'<label class="xs-choice-option"><input type="radio" name="'+group+'" value="'+(i+1)+'" aria-label="'+esc(name)+'"'+(i===0?' checked':'')+'><span class="xs-choice-title">'+esc(name)+'</span><span class="xs-choice-detail">'+esc(detail)+'</span></label>').join('')+'</div>';
}
export function readChoices(markup){
 return [...markup.matchAll(/<span class="xs-choice-title">([^<>]+)<\/span><span class="xs-choice-detail">([^<>]+)<\/span>/g)].map(m=>[decode(m[1]),decode(m[2])]);
}
