import {richComponentKind,readRichComponent,richBlockHeading,isRichSelectionField} from './rich-component-intent.mjs';
import {configuratorName,parseConfigurator} from './configurator-component.mjs';
import {wizardName,parseWizardSteps} from './wizard-component.mjs';
import {choiceName,parseChoiceItems} from './choice-component.mjs';
// Grounded natural creation: no guessing business data, formulas, or endpoints.
// Quoted titles/labels retain their exact spelling; the action is ordinary prose.
import {normalizeNaturalCommand} from './natural-edit-request.mjs';
const q=String.raw`(?:"[^"\n]+"|“[^”\n]+”|«[^»\n]+»)`;
const unquote=s=>s?.replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c).trim();
const ref=String.raw`(?:${q}|[\p{L}\p{N}_./’' -]{1,100}?)`;
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const label=(s,n=100)=>typeof s==='string'&&s.length>0&&s.length<=n&&!/[<>\u0000-\u001f]/u.test(s);
const verbs=String.raw`(?:add|create|include|shto|krijo|p[eë]rfshi|ajoutez|ajouter|cr[eé]ez|incluez)`;
const article=String.raw`(?:(?:a|an|the|nj[eë]|un|une|le|la)\s+)?`;
const page=String.raw`(?:\s+(?:on (?:the )?page|n[eë] faqen|sur la page)\s+(?<page>${ref}))?`;
const pair=String.raw`(?<first>${ref})\s+(?:and|dhe|et)\s+(?<second>${ref})`;
const result=String.raw`(?:\s+(?:and show (?:the )?result|dhe shfaq rezultatin|et affichez le r[eé]sultat)\s+(?<result>${q}))?`;
const calc=String.raw`(?:calculator|kalkulator(?:in|i)?|calculateur)`;
const tab=String.raw`(?:comparison table|table|tabel[eë] krahasimi|tabel[eë]n?|tableau comparatif|tableau)`;
const faq=String.raw`(?:FAQ(?: component)?|komponent FAQ|composant FAQ)`;
const start=k=>String.raw`^${verbs}\s+${article}${k}\s+(?<title>${ref})${page}`;
const re=s=>new RegExp(s+'[.!?]?$', 'iu');
const actions=new Map(Object.entries({
 'multiply them':'*','shumezoji':'*','shumezojini':'*','multipliez-les':'*',
 'add them':'+','sum them':'+','mblidhi':'+','additionnez-les':'+',
 'subtract the second from the first':'-','zbrit te dyten nga e para':'-','soustrayez le second du premier':'-',
 'divide the first by the second':'/','pjesto te paren me te dyten':'/','pjeseto te paren me te dyten':'/','divisez le premier par le second':'/'
}));
const calcPattern=re(start(calc)+String.raw`\s+(?:with (?:the )?(?:fields|inputs)|me fushat|avec les champs)\s+${pair}\s*[,;]\s*(?<action>multiply them|add them|sum them|subtract the second from the first|divide the first by the second|shum[eë]zoji(?:ni)?|mblidhi|zbrit t[eë] dyt[eë]n nga e para|pjes[eë]?to t[eë] par[eë]n me t[eë] dyt[eë]n|multipliez-les|additionnez-les|soustrayez le second du premier|divisez le premier par le second)${result}`);
const tablePattern=re(start(tab)+String.raw`\s+(?:with (?:the )?columns|me kolonat|avec les colonnes)\s+${pair}\s*[,;]?\s*(?:and (?:the )?rows|with (?:the )?rows|dhe rreshtat|me rreshtat|et les lignes|avec les lignes)\s+(?<rows>.+?)`);
const rowRE=new RegExp(String.raw`\s*(${q})\s+(?:with|me|avec)\s+(${q})\s*`,'iyu');
const faqPattern=re(start(faq)+String.raw`\s+(?:with (?:the )?question|me pyetjen|avec la question)\s+(?<question>${q})\s+(?:and (?:the )?answer|dhe p[eë]rgjigjen|et la r[eé]ponse)\s+(?<answer>${q})`);
const contact=String.raw`(?:contact form|formular(?:in)? (?:e |t[eë] )?kontakt(?:i|it)?|formulaire de contact)`;
const contactPattern=re(start(contact));
const configuratorPattern=re(start(configuratorName)+String.raw`\s+(?:with base|me baz[eë]|avec une base de)\s+(?<base>\d+(?:[.,]\d{1,2})?)\s+(?<currency>EUR|USD|GBP)\s*,\s*(?:select|zgjidh|choisissez)\s+(?<min>\d)\s+(?:to|deri|[aà])\s+(?<max>\d)\s+(?:options|opsione)\s*:\s*(?<config>.+?)`);
const wizardPattern=re(start(wizardName)+String.raw`\s*:\s*(?<steps>.+?)`);
const choicePattern=re(start(choiceName)+String.raw`\s+(?:with (?:the )?options|me opsionet|avec les options)\s+(?<options>.+?)`);
const unnamedContact=re(String.raw`^${verbs}\s+${article}${contact}\s+(?:on (?:the )?page|n[eë] faqen|sur la page)\s+(?<page>${ref})`);
export function creationKind(command){
 const s=normalizeNaturalCommand(command);
 const rich=richComponentKind(s);if(rich)return rich;
 const m=new RegExp(String.raw`^${verbs}\s+${article}(?<kind>${calc}|${tab}|${faq}|${choiceName}|${wizardName}|${configuratorName}|contact form|formular(?:in)? (?:e |t[eë] )?kontakt(?:i|it)?|formulaire de contact)(?![\p{L}\p{N}_])`,'iu').exec(s);
 if(!m)return null;const k=fold(m.groups.kind);return /(?:configurator|konfigurues|configurateur)/.test(k)?'configurator':/^(step-by-step|multi-step|guided selector|udhezues|zgjedhes me hapa|assistant par etapes|selecteur par etapes)/.test(k)?'wizard':/^(option selector|package selector|zgjedhes|selecteur)/.test(k)?'choice':/^(calculator|kalkulator|calculateur)/.test(k)?'calculator':/faq/.test(k)?'faq':/^(table|tabel)/.test(k)?'table':'contact';
}
export function parseNaturalCreation(command,language){
 const s=normalizeNaturalCommand(command),rich=readRichComponent(s);if(rich)return rich;
 const kind=creationKind(s);
 if(!kind)return null;
 if(kind==='contact'){
  const direct=unnamedContact.exec(s);
  if(direct){const path=unquote(direct.groups.page);return label(path,120)?{kind,plan:{kind,title:{en:'Contact us',sq:'Na kontakto',fr:'Contactez-nous'}[language],page:path}}:{kind,invalid:true}}
 }
 const match=(kind==='calculator'?calcPattern:kind==='table'?tablePattern:kind==='faq'?faqPattern:kind==='choice'?choicePattern:kind==='wizard'?wizardPattern:kind==='configurator'?configuratorPattern:contactPattern).exec(s);
 if(!match)return {kind,invalid:true};
 const g=match.groups,title=unquote(g.title),path=unquote(g.page)??'index.html';
 if(!label(title)||!label(path,120)||! /^["“«]/u.test(g.title)&&/^(?:on (?:the )?page|n[eë] faqen|sur la page)(?:\s|$)/iu.test(title))return {kind,invalid:true};
 if(kind==='calculator'){
  const first=unquote(g.first),second=unquote(g.second),op=actions.get(fold(g.action)),resultLabel=unquote(g.result)??{en:'Total',sq:'Totali',fr:'Total'}[language];
  if(!label(first)||!label(second)||[g.first,g.second].some(v=>! /^["“«]/u.test(v)&&/(?:^|\s)(?:and|dhe|et)(?:\s|$)/iu.test(v))||fold(first)===fold(second)||!op||!label(resultLabel))return {kind,invalid:true};
  return {kind,plan:{title,path,inputs:[{key:'input1',label:first},{key:'input2',label:second}],formula:['$input1','$input2',op],result:resultLabel}};
 }
 if(kind==='contact')return {kind,plan:{kind,title,page:path}};
 if(kind==='configurator'){const configuration=parseConfigurator(g.currency,g.base,g.min,g.max,g.config);return configuration&&g.page?{kind,plan:{kind,title,page:path,configuration}}:{kind,invalid:true}}
 if(kind==='wizard'){const steps=parseWizardSteps(g.steps);return steps?{kind,plan:{kind,title,page:path,steps}}:{kind,invalid:true}}
 if(kind==='choice'){const items=parseChoiceItems(g.options);return items?{kind,plan:{kind,title,page:path,items}}:{kind,invalid:true}}
 if(kind==='faq'){
  const question=unquote(g.question),answer=unquote(g.answer);
  return label(question,160)&&label(answer,600)?{kind,plan:{kind,title,page:path,items:[[question,answer]]}}:{kind,invalid:true};
 }
 const columns=[unquote(g.first),unquote(g.second)],rows=[];
 if(columns.some(c=>!label(c,80))||[g.first,g.second].some(v=>! /^["“«]/u.test(v)&&/(?:^|\s)(?:and|dhe|et)(?:\s|$)/iu.test(v))||fold(columns[0])===fold(columns[1]))return {kind,invalid:true};
 rowRE.lastIndex=0;
 while(rowRE.lastIndex<g.rows.length){
  const pos=rowRE.lastIndex,m=rowRE.exec(g.rows);
  if(!m||rowRE.lastIndex<=pos)return {kind,invalid:true};
  rows.push([unquote(m[1]),unquote(m[2])]);if(rows.length>20)return {kind,invalid:true};
  if(rowRE.lastIndex<g.rows.length){
   const separator=/^(?:,\s*(?:(?:and|dhe|et)\s+)?|(?:and|dhe|et)\s+)/iu.exec(g.rows.slice(rowRE.lastIndex));
   if(!separator||rowRE.lastIndex+separator[0].length>=g.rows.length)return {kind,invalid:true};
   rowRE.lastIndex+=separator[0].length;
  }
 }
 if(!rows.length||rows.some(r=>r.some(c=>!label(c,160))))return {kind,invalid:true};
 return {kind,plan:{kind,title,page:path,columns,rows}};
}
export const naturalCreationQuestion={
 en:'Name the calculator, two numeric input labels and the operation (multiply, add, subtract or divide). Include an existing page if needed. No calculation is guessed.',
 sq:'Jep emrin e kalkulatorit, dy etiketat numerike dhe veprimin (shumëzim, mbledhje, zbritje ose pjesëtim). Përcakto faqen kur duhet. Nuk shpiket asnjë llogaritje.',
 fr:'Indiquez le nom du calculateur, deux champs numériques et l’opération (multiplier, additionner, soustraire ou diviser). Indiquez la page si nécessaire. Aucun calcul inventé.'
};

export function splitCreationLines(prompt){
 return prompt.split(/\r?\n/).flatMap(line=>{
  if(richBlockHeading.test(line)||isRichSelectionField(line)||/^\s*(?:Question|Pyetje|Row|Rreshti|Ligne|Columns|Kolonat|Colonnes|Component page|Faqja e komponentit|Page du composant|Fields|Fushat|Champs|Formula|Formule|Result|Rezultati?|R[eé]sultat)\s*:/iu.test(line))return [line];
  const masked=line.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,m=>' '.repeat(m.length));
  const parts=[];let start=0;
  for(const m of masked.matchAll(/[.!?]\s+/gu)){
   const end=m.index+m[0].length;
   if(creationKind(line.slice(end))){parts.push(line.slice(start,m.index+1));start=end}
  }
  parts.push(line.slice(start));return parts;
 });
}
