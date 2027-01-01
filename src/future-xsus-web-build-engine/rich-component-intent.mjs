// V18.5: complete, explicitly named component data compiles into the established
// canonical table/FAQ contracts. No prompt text is executable.
import {choiceName} from './choice-component.mjs';
import {wizardName} from './wizard-component.mjs';
import {configuratorName} from './configurator-component.mjs';
export const richSelectionHeading=String.raw`(?:${choiceName}|${wizardName}|${configuratorName})`;
export const richSelectionFields=Object.freeze({
 choice:/^\s*(?:Choice option|Opsioni i zgjedh[eë]sit|Option du s[eé]lecteur)\s*:\s*(.*?)\s*$/iu,
 step:/^\s*(?:Wizard step|Hapi i udh[eë]zuesit|[ÉE]tape de l[’']assistant)\s*:\s*(.*?)\s*$/iu,
 base:/^\s*(?:Base price|Çmimi baz[eë]|Prix de base)\s*:\s*(.*?)\s*$/iu,
 limits:/^\s*(?:Choice limits|Kufijt[eë] e zgjedhjes|Limites de choix)\s*:\s*(.*?)\s*$/iu,
 price:/^\s*(?:Priced option|Opsioni me çmim|Option chiffr[eé]e)\s*:\s*(.*?)\s*$/iu
});
export const isRichSelectionField=line=>Object.values(richSelectionFields).some(r=>r.test(line));
export function richSelectionKind(s){
 for(const [kind,name] of [['choice',choiceName],['wizard',wizardName],['configurator',configuratorName]])if(new RegExp('^'+name+'$','iu').test(s))return kind;
 return null;
}
const q=String.raw`(?:"[^"\r\n]+"|“[^”\r\n]+”|«[^»\r\n]+»)`;
const quoteRE=new RegExp(q,'yu');
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const unquote=s=>s.slice(1,-1);
const verb=String.raw`(?:add|create|include|shto|krijo|p[eë]rfshi|ajoutez|ajouter|cr[eé]ez|incluez)`;
const article=String.raw`(?:(?:a|an|the|nj[eë]|un|une|le|la)\s+)?`;
const tableName=String.raw`(?:sortable comparison table|sortable table|tabel[eë] krahasimi me renditje|tabel[eë] me renditje|tableau comparatif triable|tableau triable)`;
const faqName=String.raw`(?:accordion FAQ|exclusive FAQ|FAQ me harmonik[eë]|FAQ me nj[eë] pyetje t[eë] hapur|FAQ accord[eé]on|FAQ exclusive)`;
export const richBlockHeading=new RegExp(String.raw`^\s*(?:${tableName}|${faqName}|${richSelectionHeading})\s*:`,'iu');
const cue=new RegExp(String.raw`^${verb}\s+${article}(?<kind>${tableName}|${faqName})(?![\p{L}\p{N}_])`,'iu');
const page=String.raw`\s+(?:on (?:the )?page|n[eë] faqen|sur la page)\s+(?<page>${q})`;
const re=s=>new RegExp(s,'iu');
const table=re(String.raw`^${verb}\s+${article}${tableName}\s+(?<title>${q})${page}\s+(?:with (?:the )?columns|me kolonat|avec les colonnes)\s+(?<columns>.+?)\s*(?:;\s*(?:rows|rreshtat|lignes)|\s+(?:and (?:the )?rows|dhe rreshtat|et les lignes))\s*:?\s*(?<rows>.+?)[.!]?$`);
const faq=re(String.raw`^${verb}\s+${article}${faqName}\s+(?<title>${q})${page}\s+(?:with questions|me pyetjet|avec les questions)\s*:?\s*(?<items>.+?)[.!]?$`);
const answer=re(String.raw`^(?:answered by|with answer|me p[eë]rgjigjen|avec la r[eé]ponse)\s+`);
const ws=(s,i)=>i+(s.slice(i).match(/^\s*/u)?.[0].length??0);
const valid=(s,max)=>s.length>0&&s.length<=max&&s.trim()===s&&!/[<>\u0000-\u001f]/u.test(s);
function quoted(s,i,max){
 i=ws(s,i);quoteRE.lastIndex=i;const m=quoteRE.exec(s);if(!m)throw Error('Missing quoted value');
 const value=unquote(m[0]);if(!valid(value,max))throw Error('Invalid value');
 return [value,ws(s,quoteRE.lastIndex)];
}
function list(s,i,max,count,end){
 const values=[];
 for(;;){
  if(values.length>=count)throw Error('Too many values');
  const [v,j]=quoted(s,i,max);values.push(v);i=j;
  if(end?s[i]===end:i===s.length)return [values,end?i+1:i];
  if(s[i]!==',')throw Error('Expected comma');i++;
 }
}
function rows(s,width){
 const result=[];let i=0;
 for(;;){
  i=ws(s,i);if(s[i]!=='('||result.length>=20)throw Error('Expected row');
  const [r,j]=list(s,i+1,160,5,')');if(r.length!==width)throw Error('Incorrect row width');result.push(r);i=ws(s,j);
  if(i===s.length)return result;
  if(s[i]!==',')throw Error('Expected row separator');i++;
 }
}
function items(s){
 const result=[];let i=0;
 for(;;){
  if(result.length>=12)throw Error('Too many questions');
  const [question,j]=quoted(s,i,160),connector=answer.exec(s.slice(j));if(!connector)throw Error('Missing answer');
  const [response,k]=quoted(s,j+connector[0].length,600);result.push([question,response]);i=k;
  if(i===s.length)return result;
  if(s[i]!==';')throw Error('Expected question separator');i++;
 }
}
const unique=values=>new Set(values.map(fold)).size===values.length;
// Direct author statements are accepted only at the beginning of a command.
function author(s){
 return s.replace(/^(?:I (?:want|need|would like))\s+/iu,'Add ').replace(/^dua\s+/iu,'Shto ').replace(/^(?:je veux|je souhaite|je voudrais)\s+/iu,'Ajoutez ');
}
export function richComponentKind(s){
 const m=cue.exec(author(s));if(!m)return null;
 return new RegExp('^'+tableName+'$','iu').test(m.groups.kind)?'table':'faq';
}
export function readRichComponent(s){
 const kind=richComponentKind(s);if(!kind)return null;s=author(s);
 try{
  if(s.length>12000)throw Error('Too long');
  const m=(kind==='table'?table:faq).exec(s);if(!m)throw Error('Incomplete component');
  const title=unquote(m.groups.title),page=unquote(m.groups.page);
  if(!valid(title,100)||!valid(page,120))throw Error('Invalid scope');
  if(kind==='table'){
   const [columns]=list(m.groups.columns.trim(),0,80,5);if(columns.length<2||!unique(columns))throw Error('Invalid columns');
   return {kind,plan:{kind,title,page,sortable:true,columns,rows:rows(m.groups.rows.trim(),columns.length)}};
  }
  const questions=items(m.groups.items.trim());
  if(questions.length<2||!unique(questions.map(x=>x[0])))throw Error('Invalid questions');
  return {kind,plan:{kind,title,page,exclusive:true,items:questions}};
 }catch{return {kind,invalid:true}}
}
