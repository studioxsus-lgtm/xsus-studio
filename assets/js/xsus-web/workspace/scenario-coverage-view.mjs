const definitions={quote:{role:'visitor',feature:'contact',label:'Request a quote'},booking:{role:'visitor',feature:'booking',label:'Request reservation'},catalog:{role:'visitor',feature:'catalog',label:'Review catalogue'},order:{role:'visitor',feature:'orders',label:'Submit order request'},inbox:{role:'owner',feature:'contact',label:'Manage contact messages'},reviewBooking:{role:'owner',feature:'booking',label:'Confirm reservation requests'},stock:{role:'owner',feature:'catalog',label:'Manage stock'},reviewOrders:{role:'owner',feature:'orders',label:'Manage order requests'}};
const text=(v,n=120)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[<>\u0000-\u001f]/u.test(v);
const path=p=>typeof p==='string'&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/u.test(p);
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const invalid=()=>{throw Error('Invalid scenario coverage')};
const legacyRoutes={contact:'contact contacts kontakt kontakti coordonnees',booking:'reservations reservation booking rezervime rezervimet reservation-de-table appointments appointment takime takimet rendez-vous',catalog:'tickets ticket bileta biletat billets billet menu menuja menus carte products product catalog catalogue katalog katalogu produkte produktet produits'};
const norm=v=>fold(v).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const explicit=(html,f)=>typeof html==='string'&&!disabled(html,f)&&new RegExp('<section\\b[^>]*data-xs-feature="'+f+'"[^>]*>','u').test(html);
const disabled=(html,f)=>/<body\b[^>]*\bdata-xs-disabled-features="([^"]*)"[^>]*>/i.exec(html)?.[1].split(/\s+/u).includes(f)===true;
function pageFeature(p,html,f){
 if(typeof html!=='string'||disabled(html,f))return false;
 if(explicit(html,f))return true;
 if(p==='index.html'||/<body\b[^>]*\bdata-xs-flex(?:[\s>])/.test(html))return false;
 const base=p.split('/').at(-1).replace(/\.html$/i,'');
 return legacyRoutes[f].split(' ').some(x=>norm(x)===norm(base))
}
function story(s){
 if(!s||!Number.isSafeInteger(s.line)||s.line<1||s.line>12000||!['visitor','owner'].includes(s.role))invalid();
 const rationale=s.rationale===undefined?{}:{rationale:s.rationale};if(s.rationale!==undefined&&!text(s.rationale,160))invalid();
 if(s.kind==='capability'){if(!Object.hasOwn(definitions,s.action)||definitions[s.action].role!==s.role||typeof s.deny!=='boolean'||s.deny&&s.role!=='visitor')invalid();if(s.target!==undefined&&(!text(s.target)||s.role!=='visitor'||s.deny||!path(s.expectedPath))||s.target===undefined&&s.expectedPath!==undefined)invalid();return {line:s.line,role:s.role,kind:s.kind,action:s.action,deny:s.deny,...(s.target!==undefined?{target:s.target,expectedPath:s.expectedPath}:{}),...rationale}}
 if(!['program','component','collection','report'].includes(s.kind)||!text(s.title)||!text(s.target)||(s.kind==='collection'||s.kind==='report')!==(s.role==='owner')||s.kind==='component'&&!['configurator','wizard','faq','choice','table'].includes(s.component))invalid();
 return {line:s.line,role:s.role,kind:s.kind,title:s.title,target:s.target,...(s.kind==='component'?{component:s.component}:{}),...rationale};
}
export function checkedScenarioCoverage(raw,origin,analysis,files){
 if(raw===undefined&&origin?.scenarioStories===undefined)return null;
 const originals=origin?.scenarioStories;
 if(!raw||raw.version!==1||raw.configurationVerified!==false||raw.publicationAuthorized!==false||raw.paymentsEnabled!==false||!Array.isArray(originals)||originals.length<1||originals.length>24||new Set(originals.map(x=>x?.line)).size!==originals.length||!Array.isArray(raw.stories)||raw.stories.length!==originals.length||raw.total!==originals.length||typeof raw.complete!=='boolean')invalid();
 const rows=raw.stories.map((r,i)=>{
  const checked=story(r);if(JSON.stringify(checked)!==JSON.stringify(story(originals[i]))||typeof r.covered!=='boolean'||r.route!==null&&(!path(r.route)||!Object.hasOwn(files,r.route)))invalid();
  if(r.kind==='capability'){const f=definitions[r.action].feature,enabled=f==='orders'?analysis.features.catalog&&analysis.ordersAllowed:analysis.features[f];if(r.target!==undefined){
   const physical=f==='orders'?'catalog':f;
   const routes=Object.entries(files).filter(([p,html])=>p.endsWith('.html')&&pageFeature(p,html,physical)).map(([p])=>p);
   const covered=enabled&&routes.length===1&&routes[0]===r.expectedPath&&explicit(files[r.expectedPath]?.replace(/<!--[\s\S]*?-->|<(?:script|style|template)\b[^>]*>[\s\S]*?<\/(?:script|style|template)>/giu,''),physical);
   if(r.covered!==covered||r.route!==(covered?r.expectedPath:null))invalid()
  }else if(r.covered!==(r.deny?!enabled:enabled)||r.deny&&r.route!==null)invalid()}
  else if(r.covered&&r.route===null)invalid();
  if(r.covered&&r.kind==='program'&&!analysis.programs?.programs?.some(p=>p.path===r.route&&fold(p.title)===fold(r.title)))invalid();
  if(r.covered&&r.kind==='component'&&!analysis.components?.components?.some(p=>p.path===r.route&&p.kind===r.component&&fold(p.title)===fold(r.title)))invalid();
  return {...checked,route:r.route,covered:r.covered}
 });
 const count=rows.filter(r=>r.covered).length;if(raw.covered!==count||raw.complete!==(count===rows.length))invalid();
 return {version:1,total:rows.length,covered:count,complete:raw.complete,stories:rows,configurationVerified:false,publicationAuthorized:false,paymentsEnabled:false}
}
export function scenarioCoveragePanel(document,report,t){
 if(!report)return null;const el=(tag,content)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=content;return e};
 const panel=el('details');panel.className='studio-scenario-coverage';panel.open=true;const list=el('ol');
 panel.append(el('summary',t('User story coverage')+' · '+report.covered+'/'+report.total),el('p',t(report.complete?'Every declared story is connected in saved source':'Some declared stories need review')),el('p',t('Source coverage only. Browser tests, owner configuration and publication are separate.')));
 for(const r of report.stories){const label=r.kind==='capability'?t(definitions[r.action].label)+(r.target?' · '+r.target:''):r.title+' · '+r.target;const row=el('li',t(r.role==='owner'?'Owner-managed':'Visitor scenario')+' · '+(r.deny?t('Not allowed')+': ':'')+label+(r.route?' ('+r.route+')':'')+' · '+t(r.covered?'Source connected':'Needs review'));if(r.rationale)row.append(el('p',t('Motivation')+': '+r.rationale));list.append(row)}
 panel.append(list);return panel
}
