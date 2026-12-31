// V15.7: typed conversational changes to existing local estimate components.
// Prices are supplied explicitly, never inferred, and currency cannot change.
import {validConfigurator,parseMinor} from './configurator-component.mjs';
const q=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»)`;
const ref=String.raw`(?:${q}|[\p{L}\p{N}_./ -]{1,100}?)`;
const val=s=>s?.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const name=String.raw`(?:package configurator|estimate configurator|configurator|konfigurues(?:in|it|i)?(?: paketash| oferte)?|configurateur(?: de forfait| de devis)?)`;
const relative=String.raw`(?:this (?:package )?configurator|k[eë]t[eë] konfigurues|ky konfigurues|k[eë]tij konfiguruesi|ce configurateur)`;
const target=String.raw`(?:${name}\s+(${q})|${relative})(?:\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\s+(${ref}))?`;
const where=String.raw`\s+(?:in(?: the)?|of(?: the)?|to(?: the)?|from(?: the)?|n[eë]|te|e|t[eë]|nga|dans|du|de|au)\s+${target}`;
const price=String.raw`(\d+(?:[.,]\d{1,2})?)\s+(EUR|USD|GBP)`;
const change=String.raw`(?:change|set|ndrysho|vendos|modifiez|fixez)`;
const to=String.raw`(?:to|n[eë]|en|[aà])`;
const opt=String.raw`(?:option|opsionin|opsionit|l.option)`;
const re=s=>new RegExp('^'+s+'[.!?]?$','iu');
const patterns=[
 [re(String.raw`${change}\s+(?:the base price|base price|çmimin baz[eë]|cmimin baz[eë]|le prix de base)${where}\s+${to}\s+${price}`),'component-configurator-base',m=>({name:val(m[1]),page:val(m[2]),amount:m[3],currency:m[4]})],
 [re(String.raw`${change}\s+(?:the price of option|price of option|çmimin e opsionit|cmimin e opsionit|le prix de l.option)\s+(${q})${where}\s+${to}\s+${price}`),'component-configurator-price',m=>({option:val(m[1]),name:val(m[2]),page:val(m[3]),amount:m[4],currency:m[5]})],
 [re(String.raw`(?:add|shto|ajoutez)\s+${opt}\s+(${q})\s+(?:with price|at|me çmim|me cmim|au prix de|[aà])\s+${price}${where}`),'component-configurator-add',m=>({option:val(m[1]),amount:m[2],currency:m[3],name:val(m[4]),page:val(m[5])})],
 [re(String.raw`(?:remove|delete|hiq|fshi|supprimez)\s+${opt}\s+(${q})${where}`),'component-configurator-remove',m=>({option:val(m[1]),name:val(m[2]),page:val(m[3])})],
 [re(String.raw`(?:rename|riem[eë]rto|renommez)\s+${opt}\s+(${q})\s+${to}\s+(${q})${where}`),'component-configurator-rename',m=>({option:val(m[1]),value:val(m[2]),name:val(m[3]),page:val(m[4])})],
 [re(String.raw`${change}\s+(?:the selection limits|selection limits|kufijt[eë] e zgjedhjeve|les limites de choix)${where}\s+${to}\s+(\d)\s+(?:to|deri|[aà])\s+(\d)\s+(?:options|opsione)`),'component-configurator-limits',m=>({name:val(m[1]),page:val(m[2]),min:Number(m[3]),max:Number(m[4])})]
];
export const configuratorEditKinds=Object.freeze(patterns.map(x=>x[1]));
export const configuratorEditMention=new RegExp(String.raw`(?<![\p{L}\p{N}_])(?:${name}|${relative})(?![\p{L}\p{N}_])`,'iu');
// Recognize malformed component edit intent without treating quoted copy as an action.
export function isConfiguratorEditAttempt(command){
 const plain=command.replace(new RegExp(q,'gu'),'""');
 return configuratorEditMention.test(plain)&&/^(?:(?:then|now|pastaj|tani|puis|maintenant)\s+)?(?:change|set|add|remove|delete|rename|ndrysho|vendos|shto|hiq|fshi|riem[eë]rto|modifiez|fixez|ajoutez|supprimez|renommez)\s+(?:(?:the|le|les|la)\s+)?(?:base price|price of option|selection limits|option|l.option|çmimin|cmimin|kufijt[eë]|opsion|prix|limites de choix)\b/iu.test(plain);
}
export function parseConfiguratorEdit(command){
 for(const [pattern,kind,extract] of patterns){const m=pattern.exec(command);if(m){const op=extract(m);return {kind,type:'configurator',...op,...(!op.name?{relative:true}:{})}}}
 // Coordinated page scopes append the path after the complete action.
 const scoped=new RegExp(String.raw`^(.+?)\s+(?:on(?: the)? page|n[eë] faqen|sur la page)\s+(${q})[.!?]?$`,'iu').exec(command);
 if(scoped){for(const [pattern,kind,extract] of patterns){const m=pattern.exec(scoped[1]);if(m){const op=extract(m);if(op.page)return null;return {kind,type:'configurator',...op,page:val(scoped[2]),...(!op.name?{relative:true}:{})}}}}
 return null;
}
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
export function editConfiguratorDefinition(old,op){
 const configuration=structuredClone(old.configuration);
 if(!validConfigurator(configuration))return null;
 const i=configuration.options.findIndex(o=>fold(o.label)===fold(op.option));let amount;
 if(op.amount!==undefined){if(op.currency?.toUpperCase()!==configuration.currency)return null;try{amount=parseMinor(op.amount)}catch{return null}}
 switch(op.kind){
  case 'component-configurator-base':configuration.base=amount;break;
  case 'component-configurator-price':if(i<0)return null;configuration.options[i].price=amount;break;
  case 'component-configurator-add':if(i>=0)return null;configuration.options.push({label:op.option,price:amount});break;
  case 'component-configurator-remove':if(i<0)return null;configuration.options.splice(i,1);break;
  case 'component-configurator-rename':if(i<0)return null;configuration.options[i].label=op.value;break;
  case 'component-configurator-limits':configuration.min=op.min;configuration.max=op.max;break;
  default:return null;
 }
 if(!validConfigurator(configuration)||JSON.stringify(configuration)===JSON.stringify(old.configuration))return null;
 return {configuration};
}
