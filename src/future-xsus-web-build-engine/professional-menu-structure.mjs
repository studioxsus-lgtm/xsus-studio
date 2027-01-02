// A tiny read-only parser for our canonical one-level menu group. No arbitrary
// nested markup is accepted by page navigation mutations.
const anchor=/<a\b[^<>]*>[^<>]+<\/a>/gi;
const group=/<details class="xs-menu-group"(?: open)?><summary>[^<>]+<\/summary><div class="xs-menu-items">(?:<a\b[^<>]*>[^<>]+<\/a>)+<\/div><\/details>/gi;
export const menuLinks=body=>[...body.matchAll(anchor)].map(m=>m[0]);
export const menuAttr=(tag,key)=>new RegExp('(?:^|\\s)'+key+'="([^"]*)"','i').exec(tag)?.[1];
export const menuDecode=v=>String(v??'').replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
export const menuEscape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const menuFold=v=>menuDecode(v).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/gu,' ');
export const menuGroup=(label,links)=>'<details class="xs-menu-group"'+(links.some(l=>/\baria-current="page"/i.test(l))?' open':'')+'><summary>'+menuEscape(label)+'</summary><div class="xs-menu-items">'+links.join('')+'</div></details>';
export function menuTokens(body){
 // Work in document order, so the exact original anchor markup is retained.
 const re=new RegExp(group.source+'|'+anchor.source,'gi'),tokens=[];let end=0;
 for(const m of body.matchAll(re)){
  if(body.slice(end,m.index).trim())return null;end=m.index+m[0].length;
  if(/^<details/i.test(m[0])){const label=/<summary>([^<>]+)<\/summary>/i.exec(m[0])[1];tokens.push({kind:'group',label:menuDecode(label),links:menuLinks(m[0]),html:m[0]});}
  else tokens.push({kind:'link',links:[m[0]],html:m[0]});
 }
 return end&&body.slice(end).trim()===''?tokens:null;
}
export function renderMenuTokens(tokens){return tokens.map(t=>t.kind==='group'?menuGroup(t.label,t.links):t.links[0]).join('')}
export function isSafeProfessionalNavBody(body){return menuTokens(body)!==null}
