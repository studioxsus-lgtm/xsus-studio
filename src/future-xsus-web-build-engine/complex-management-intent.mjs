// V20.2: an explicit multi-line owner management outline. Lower only complete
// named declarations into the existing API/dashboard contracts. No new access,
// execution surface, inferred defaults, or public data exposure.
import {parseGeneratedApis} from './generated-apis.mjs';
import {parseGeneratedDashboards} from './generated-dashboards.mjs';
const fold=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const lang={
 en:{block:'private management',fields:['collection','fields','status','sort','limit'],api:'Private API',dashboard:'Private dashboard',question:'In ## Private management, declare each private API or private dashboard by name under a ### heading. Supply the collection, fields, status, sort and limit, or the exact dashboard widgets. No public or write API is supported.'},
 sq:{block:'menaxhimi privat',fields:['koleksioni','fushat','statusi','rendit','kufiri'],api:'API private',dashboard:'Panel privat',question:'Te ## Menaxhimi privat, deklaro çdo API private ose panel privat me emër nën një titull ###. Plotëso koleksionin, fushat, statusin, renditjen dhe kufirin, ose treguesit e panelit. API publike ose me shkrim nuk mbështeten.'},
 fr:{block:'gestion privee',fields:['collection','champs','statut','tri','limite'],api:'API privée',dashboard:'Tableau de bord privé',question:'Dans ## Gestion privée, nommez chaque API privée ou tableau de bord privé sous un titre ###. Indiquez la collection, les champs, le statut, le tri et la limite, ou les éléments exacts du tableau de bord. Pas d’API publique ou en écriture.'}
};
const heading=/^\s*(#{2,4})\s+([^#].*?)\s*$/u;
const item=/^\s*[-*]\s+(.+?)\s*$/u;
const safe=v=>v.length>0&&v.length<=1200&&!/[<>|\u0000-\u001f]/u.test(v);
export function lowerComplexManagement(prompt,language){
 const c=lang[language];if(!c||typeof prompt!=='string')throw TypeError('Invalid management brief');
 const fail=()=>({status:'clarification_required',questions:[c.question],executable:false,publicationAuthorized:false});
 const lines=prompt.split(/\r?\n/u);
 if(!lines.some(raw=>{const h=heading.exec(raw);return h?.[1]==='##'&&fold(h[2])===c.block}))return {prompt};
 let active=false,seen=false,current=null,count=0;
 const rest=[],decls=[];
 function finish(){
  if(!current)return false;
  const {kind,title,rows}=current;
  if(kind==='api'&&rows.length!==5||kind==='dashboard'&&(!rows.length||rows.length>6))return false;
  let parts=rows;
  if(kind==='api'){
   const values=new Map();
   for(const row of rows){
    const m=/^([^:]+):\s*(.+)$/u.exec(row);
    if(!m)return false;
    const field=c.fields.find(x=>fold(x)===fold(m[1]));
    if(!field||values.has(field)||!safe(m[2]))return false;
    values.set(field,m[2]);
   }
   if(values.size!==c.fields.length)return false;
   parts=c.fields.map(field=>field+' '+values.get(field));
  }
  const declaration=(kind==='api'?c.api:c.dashboard)+' "'+title+'": '+parts.join(' | ');
  const parsed=kind==='api'?parseGeneratedApis(declaration,language):parseGeneratedDashboards(declaration,language);
  if(parsed.questions||parsed.defs?.length!==1||parsed.prompt.trim())return false;
  decls.push(declaration);current=null;count++;return true;
 }
 for(const raw of lines){
  const h=heading.exec(raw);
  if(h?.[1]==='##'){
   if(active){if(!finish())return fail();active=false}
   if(fold(h[2])===c.block){if(seen)return fail();seen=active=true;continue}
  }
  if(!active){rest.push(raw);continue}
  if(!raw.trim())continue;
  if(h){
   if(h[1]!=='###'||current&&!finish()||count>=6)return fail();
   const m=/^([^:]+):\s*"([^"]+)"$/u.exec(h[2]);if(!m||!safe(m[2])||m[2].length>80)return fail();
   const k=fold(m[1]),kind=k===fold(c.api)?'api':k===fold(c.dashboard)?'dashboard':null;
   if(!kind)return fail();current={kind,title:m[2],rows:[]};continue;
  }
  const b=item.exec(raw);if(!current||!b||!safe(b[1])||current.rows.length>=6)return fail();
  current.rows.push(b[1]);
 }
 if(active&&!finish()||!count)return fail();
 // Terminal declarations are read by the established parsers before the page
 // outline. Their existing duplicate, language, authorization and binding
 // checks apply across this block AND older single-line declarations.
 const normalized=[...rest,...decls].join('\n');
 if(normalized.length>12000)return fail();
 return {prompt:normalized};
}
