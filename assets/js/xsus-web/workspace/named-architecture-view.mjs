 // UI mirror of V15.2 named architecture shape and actual source-link verification.
const relative=(from,to)=>{const a=from.split('/').slice(0,-1),b=to.split('/');while(a.length&&b.length&&a[0]===b[0]){a.shift();b.shift()}return '../'.repeat(a.length)+b.join('/')};
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const text=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[<>\u0000-\u001f]/u.test(v);
const route=v=>typeof v==='string'&&v.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/u.test(v);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fail=()=>{throw Error('Invalid named architecture')};
function linksFor(chains){
 const edges=new Map();
 for(const path of chains)for(let i=0;i<path.length-1;i++){
  const from=path[i],to=path[i+1];if(!edges.has(from))edges.set(from,new Set());edges.get(from).add(to);
 }
 return edges;
}
function cyclic(edges){
 const active=new Set(),done=new Set();
 const walk=n=>{if(active.has(n))return true;if(done.has(n))return false;active.add(n);for(const x of edges.get(n)??[])if(walk(x))return true;active.delete(n);done.add(n);return false};
 return [...edges.keys()].some(walk);
}
export function normalizeNamedArchitecture(raw){
 if(!raw||raw.version!==1||!Array.isArray(raw.pages)||raw.pages.length<2||raw.pages.length>30||!Array.isArray(raw.flows)||!raw.flows.length||raw.flows.length>6)fail();
 const pages=raw.pages.map(p=>{if(!p||!route(p.path)||!text(p.title,120))fail();return {path:p.path,title:p.title}});
 const allowed=new Set(pages.map(p=>p.path));
 if(allowed.size!==pages.length||!allowed.has('index.html')||new Set(pages.map(p=>fold(p.title))).size!==pages.length)fail();
 let total=0;const flows=raw.flows.map((f,i)=>{
  if(!f||!text(f.title,100)||!Array.isArray(f.chains)||!f.chains.length||f.chains.length>4)fail();
  total+=f.chains.length;
  const chains=f.chains.map(c=>{if(!Array.isArray(c)||c.length<2||c.length>12||new Set(c).size!==c.length||c.some(p=>!allowed.has(p)))fail();return [...c]});
  if(new Set(chains.map(c=>JSON.stringify(c))).size!==chains.length||new Set(chains.map(c=>c[0])).size!==1)fail();
  const edges=linksFor(chains);
  // A branch must not terminate at a page where the same journey continues.
  if(chains.some(c=>edges.has(c.at(-1)))||[...edges.values()].some(e=>e.size>3)||cyclic(edges))fail();
  return {id:'journey-'+(i+1),title:f.title,chains};
 });
 const merged=linksFor(flows.flatMap(f=>f.chains));
 if(total>12||new Set(flows.map(f=>fold(f.title))).size!==flows.length||cyclic(merged)||[...merged.values()].some(e=>e.size>6))fail();
 return {version:1,pages,flows};
}
export function namedArchitectureHasEdge(plan,from,to){
 return plan.flows.some(f=>linksFor(f.chains).get(from)?.has(to));
}
export function namedArchitectureRenderPlan(raw){
 const plan=normalizeNamedArchitecture(raw),titles=new Map(plan.pages.map(p=>[p.path,p.title])),pages=Object.create(null);
 for(const flow of plan.flows)for(const [path,next] of linksFor(flow.chains)){
  (pages[path]??=[]).push({kind:next.size===1?'action':'cards',heading:flow.title,body:null,journeyId:flow.id,links:[...next].map(p=>({path:p,label:titles.get(p),summary:null}))});
 }
 return {version:1,pages};
}
export function verifyNamedArchitecture(files,raw){
 try{
  const plan=normalizeNamedArchitecture(raw),expected=namedArchitectureRenderPlan(plan).pages;
  for(const p of plan.pages)if(typeof files[p.path]!=='string')return false;
  for(const [path,html] of Object.entries(files)){
   if(!path.endsWith('.html'))continue;
   const groups=expected[path]??[],source=html.replace(/<!--[\s\S]*?-->|<(?:script|style|template)\b[^>]*>[\s\S]*?<\/(?:script|style|template)>/giu,'');
   const marked=[...source.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/gu)].filter(m=>/\bxs-named-journey\b/u.test(m[1]));
   if(marked.length!==groups.length)return false;
   // Validate every named section, every labelled link and group ordering.
   let checked=0;
   for(const [i,g] of groups.entries()){
    const m=marked[i],marker='xs-named-'+g.journeyId;
    const classes=m[1].match(/\bclass="([^"]*)"/u)?.[1].split(/\s+/u);if(!classes?.includes('xs-named-journey')||!classes.includes(marker)||classes.filter(x=>/^xs-named-journey-[1-6]$/u.test(x)).length!==1)return false;
    const heading=/<h2\b[^>]*>([\s\S]*?)<\/h2>/u.exec(m[2])?.[1];if(heading!==esc(g.heading))return false;
    const links=[...m[2].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gu)];
    if(links.length!==g.links.length)return false;
    for(const [j,l] of g.links.entries()){
     const [,attrs,label]=links[j],href=attrs.match(/\shref="([^"]+)"/u)?.[1],classes=attrs.match(/\bclass="([^"]*)"/u)?.[1].split(/\s+/u);
     if(!classes?.includes('xs-journey-link')||href!==relative(path,l.path)||label!==esc(l.label)||typeof files[l.path]!=='string')return false;
    }
    checked+=links.length;
   }
   // An unaccounted guided link, including a legacy journey, is not allowed.
   if([...source.matchAll(/<a\b[^>]*\bclass="[^"]*\bxs-journey-link\b[^"]*"[^>]*>/gu)].length!==checked)return false;
  }
  return true;
 }catch{return false}
}

export function checkedNamedArchitecture(raw,origin,files){
 if(raw===undefined&&origin?.namedArchitecture===undefined)return null;
 const invalid=()=>{throw Error('Invalid named architecture')};
 if(!raw||typeof raw.sourceMatches!=='boolean'||!origin?.namedArchitecture)invalid();
 const {sourceMatches,...payload}=raw,plan=normalizeNamedArchitecture(payload);
 if(JSON.stringify(payload)!==JSON.stringify(plan)||JSON.stringify(origin.namedArchitecture)!==JSON.stringify(plan)||sourceMatches&&!verifyNamedArchitecture(files,plan))invalid();
 return {...plan,sourceMatches};
}
export function namedArchitecturePanel(document,plan,t){
 if(!plan)return null;
 const make=(tag,value)=>{const el=document.createElement(tag);if(value!==undefined)el.textContent=value;return el};
 const panel=make('details');panel.className='studio-named-architecture';panel.open=true;
 panel.append(make('summary',t('Named visitor journeys')+' · '+plan.flows.length),make('p',t(plan.sourceMatches?'Named journeys match the saved source':'Named journey source changed; review the original architecture.')));
 const titles=new Map(plan.pages.map(p=>[p.path,p.title]));
 for(const f of plan.flows){
  const list=make('ol');for(const chain of f.chains)list.append(make('li',chain.map(path=>titles.get(path)).join(' → ')));
  panel.append(make('h4',f.title),list);
 }
 panel.append(make('p',t('These paths guide navigation only; they do not grant permissions or publish the website.')));
 return panel;
}
