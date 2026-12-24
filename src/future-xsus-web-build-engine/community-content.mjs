// Owner-managed public content, entirely separate from private visitor records.
// Only generated structured sections may receive managed content.
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const text=(v,max,allowEmpty=false)=>{if(typeof v!=='string'||v.trim().length>max||(!allowEmpty&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v))throw TypeError('Invalid community field');return v.trim()};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&v<='2100-12-31'&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const keys=(p,allowed)=>{if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==allowed.length||allowed.some(k=>!Object.hasOwn(p,k)))throw TypeError('Invalid community payload')};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleClass={events:'xs-brief-events',support:'xs-brief-support'};
function sectionMatch(html,kind){
 if(typeof html!=='string'||!/<body\b[^>]*\bdata-xs-brief(?:[\s>])/.test(html)||!roleClass[kind])return null;
 return [...html.matchAll(/<section\b[^>]*\bclass="([^"]*)"[^>]*>/g)].find(m=>m[1].split(/\s+/).includes('xs-brief-section')&&m[1].split(/\s+/).includes(roleClass[kind]))??null;
}
export function communityCapabilities(files){
 const pages=Object.entries(files).filter(([p,v])=>p.endsWith('.html')&&typeof v==='string');
 return Object.fromEntries(['events','support'].map(k=>[k,pages.some(([,v])=>sectionMatch(v,k))]));
}
export const emptyCommunity=()=>({events:null,support:null});
function eventValues(p){
 if(!date(p.date))throw TypeError('Invalid event date');
 return {title:text(p.title,150),date:p.date,description:text(p.description,1000),venue:text(p.venue,160,true)};
}
function supportValues(p){
 if(!int(p.goalMinor,1,100000000)||!int(p.receivedMinor,0,100000000))throw TypeError('Invalid support amount');
 return {goalMinor:p.goalMinor,receivedMinor:p.receivedMinor,description:text(p.description,600,true)};
}
export function validateCommunity(c){
 if(c===undefined)return emptyCommunity();
 keys(c,['events','support']);
 if(c.events!==null){if(!Array.isArray(c.events)||c.events.length>50||new Set(c.events.map(e=>e.id)).size!==c.events.length)throw Error('Invalid community storage');
  for(const e of c.events){keys(e,['id','title','date','description','venue']);if(!uuid(e.id))throw Error('Invalid community storage');eventValues(e)}
 }
 if(c.support!==null){keys(c.support,['goalMinor','receivedMinor','description','asOf']);if(!date(c.support.asOf))throw Error('Invalid community storage');if(c.support.goalMinor===null){if(c.support.receivedMinor!==null||c.support.description!=='')throw Error('Invalid community storage')}else supportValues(c.support)}
 return c;
}
export function mutateCommunity(state,action,p,features,stamp,makeId){
 const c=state.community??emptyCommunity();
 if(action.startsWith('event.')){
  if(!features.events&&action!=='event.remove')throw Error('Feature not available for this website');
  if(action==='event.create'){keys(p,['title','date','description','venue']);const values=eventValues(p);c.events??=[];if(c.events.length>=50)throw Error('Operational record quota exceeded');c.events.push({id:makeId(),...values})}
  else if(action==='event.update'||action==='event.remove'){keys(p,action==='event.update'?['id','title','date','description','venue']:['id']);if(!uuid(p.id))throw TypeError('Invalid record ID');const i=c.events?.findIndex(e=>e.id===p.id)??-1;if(i<0)throw Error('Not found');if(action==='event.remove')c.events.splice(i,1);else c.events[i]={id:p.id,...eventValues(p)}}
  else throw TypeError('Invalid operational action');
 }else{
  if(!features.support&&action!=='support.clear')throw Error('Feature not available for this website');
  if(action==='support.configure'){keys(p,['goalMinor','receivedMinor','description']);c.support={...supportValues(p),asOf:stamp.slice(0,10)}}
  else if(action==='support.clear'){keys(p,[]);if(!features.support&&c.support===null)throw Error('Not found');c.support={goalMinor:null,receivedMinor:null,description:'',asOf:stamp.slice(0,10)}}
  else throw TypeError('Invalid operational action');
 }
 state.community=c;
}
// Freeze only explicitly public fields; never copy owner IDs, visitor records,
// receipts, operational metadata, or unplaced image-library content.
export function snapshotCommunity(files,operations){
 const cap=communityCapabilities(files),c=validateCommunity(operations.community);
 return {events:cap.events&&c.events!==null?c.events.map(({title,date,description,venue})=>({title,date,description,venue})).sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title)):null,support:cap.support&&c.support!==null?{...c.support}:null};
}
const copy={
 en:{empty:'No upcoming or past events have been entered.',venue:'Location',goal:'Donation goal',received:'Received offline',reported:'Owner-reported totals as of',unset:'No donation goal is currently configured.',note:'No online payments are accepted. Contact the owner for information about offering support.',choose:'Choose an amount to ask about (no payment):',contact:'Contact the owner',lead:'I would like information about offering support of'},
 sq:{empty:'Ende nuk janë vendosur aktivitete.',venue:'Vendndodhja',goal:'Objektivi i donacioneve',received:'Mbledhur jashtë website-it',reported:'Shumat e raportuara nga pronari më',unset:'Nuk është përcaktuar ende një objektiv donacionesh.',note:'Nuk pranohen pagesa online. Kontakto pronarin për informacion rreth mbështetjes.',choose:'Zgjidh shumën për të kërkuar informacion (pa pagesë):',contact:'Kontakto pronarin',lead:'Dëshiroj informacion rreth mbështetjes prej'},
 fr:{empty:'Aucun événement n’a encore été renseigné.',venue:'Lieu',goal:'Objectif des dons',received:'Reçu hors ligne',reported:'Montants déclarés par le propriétaire le',unset:'Aucun objectif de dons n’est actuellement configuré.',note:'Aucun paiement en ligne n’est accepté. Contactez le propriétaire pour proposer votre soutien.',choose:'Choisissez un montant pour vous renseigner (sans paiement) :',contact:'Contacter le propriétaire',lead:'Je souhaite des informations pour proposer un soutien de'}
};
function contactTarget(release,path){
 for(const candidate of [path,...Object.keys(release.pages).filter(p=>p!==path)]){
  const html=release.pages[candidate].html;
  const section=html.match(/<section\b[^>]*data-xs-feature="contact"[^>]*>/)?.[0];
  const id=section?.match(/\bid="([a-zA-Z0-9_-]+)"/)?.[1];
  if(section&&id)return {local:candidate===path,href:(candidate===path?'':'/sites/'+release.id+'/'+candidate)+'#'+id};
 }
 return null;
}
function replaceSection(html,kind,content){
 const match=sectionMatch(html,kind);if(!match)return html;
 const start=match.index+match[0].length,end=html.indexOf('</section>',start);if(end<0||html.slice(start,end).includes('<section'))throw Error('Invalid managed section');
 const heading=html.slice(start,end).match(/^\s*<h2\b[^>]*>[\s\S]*?<\/h2>/)?.[0];if(!heading)throw Error('Invalid managed section');
 return html.slice(0,start)+heading+content+html.slice(end);
}
function displayDate(v,lang){return new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'}).format(new Date(v+'T00:00Z'))}
export function renderCommunity(html,release,path,lang){
 const c=release.community;if(!c)return html;
 const w=copy[lang],target=release.features.contact?contactTarget(release,path):null;
 const contact=target?'<a class="xs-brief-button xs-brief-outline" href="'+esc(target.href)+'">'+esc(w.contact)+'</a>':'';
 if(c.events!==null&&c.events!==undefined){
  const items=c.events.length?'<div class="xs-brief-cards">'+c.events.map(e=>'<details><summary><span class="xs-brief-number">'+esc(displayDate(e.date,lang))+'</span>'+esc(e.title)+'</summary>'+(e.venue?'<p>'+esc(w.venue)+': '+esc(e.venue)+'</p>':'')+'<p>'+esc(e.description)+'</p></details>').join('')+'</div>':'<p>'+esc(w.empty)+'</p>';
  html=replaceSection(html,'events',items+contact);
 }
 if(c.support!==null&&c.support!==undefined){
  const s=c.support,amount=n=>new Intl.NumberFormat(lang,{style:'currency',currency:'EUR'}).format(n/100);
  const progress=s.goalMinor===null?'<p>'+esc(w.unset)+'</p>':'<p>'+esc(w.goal)+': '+esc(amount(s.goalMinor))+' · '+esc(w.received)+': '+esc(amount(s.receivedMinor))+'</p><meter min="0" max="'+s.goalMinor+'" value="'+Math.min(s.goalMinor,s.receivedMinor)+'" aria-label="'+esc(w.goal)+'"></meter><p>'+esc(w.reported)+' '+esc(displayDate(s.asOf,lang))+'.</p>';
  const id=sectionMatch(html,'support')?.[0].match(/\bid="([a-zA-Z0-9_-]+)"/)?.[1];
  const inquiry=target?.local&&id?'<p>'+esc(w.choose)+'</p><div class="xs-brief-amounts">'+[10,25,50,100].map(v=>'<a href="#'+id+'" class="xs-brief-button xs-brief-outline" data-xs-pledge="'+v+'">€'+v+'</a>').join('')+'<output data-xs-amount aria-live="polite"></output></div><a href="'+esc(target.href)+'" class="xs-brief-button" data-xs-support="'+esc(w.lead)+'">'+esc(w.contact)+'</a>':contact;
  html=replaceSection(html,'support',progress+(s.description?'<p>'+esc(s.description)+'</p>':'')+'<p>'+esc(w.note)+'</p>'+inquiry);
 }
 return html;
}
