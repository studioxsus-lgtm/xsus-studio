const ids=['site','calculators','filters','components','journey','programs','collections','operations'];
const labels={site:'Page architecture',calculators:'Calculators',filters:'Filter lists',components:'Components',journey:'Business journey',programs:'Interactive programs',collections:'Linked data collections',operations:'Business functions'};
const route=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p);
const limit=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const distinct=a=>new Set(a).size===a.length;
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&JSON.stringify(a)===JSON.stringify(b);
export function checkedEngineeringPlan(raw,origin,files){
 if(raw===undefined&&origin?.engineeringPlan===undefined)return null;
 const invalid=()=>{throw Error('Invalid engineering plan')};
 if(!raw||raw.version!==1||typeof raw.sourceMatches!=='boolean'||!raw.stages||!Array.isArray(raw.stages)||raw.stages.length<1||raw.stages.length>8||!Array.isArray(raw.plannedPages)||!Array.isArray(raw.actualPages)||raw.plannedPages.length<1||raw.plannedPages.length>100||raw.actualPages.length>100||!distinct(raw.plannedPages)||!distinct(raw.actualPages)||!raw.plannedPages.includes('index.html')||raw.plannedPages.some(p=>!route(p)||!raw.actualPages.includes(p))||raw.actualPages.some(p=>!route(p))||!limit(raw.deferredResources,30)||!limit(raw.deferredCapabilities,9)||!Array.isArray(raw.collections)||raw.collections.length>4||!Array.isArray(raw.programs)||raw.programs.length>4)invalid();
 const stages=raw.stages.map((s,i)=>{if(!s||!ids.includes(s.id)||!limit(s.count,100)||s.count<1||!same(s.dependsOn,i?[raw.stages[i-1].id]:[])||i===0&&(s.id!=='site'||s.count!==raw.plannedPages.length)||i>0&&ids.indexOf(s.id)<=ids.indexOf(raw.stages[i-1].id))invalid();return {id:s.id,count:s.count,dependsOn:[...s.dependsOn]}});
 const graph=(rows,pattern,outputs)=>{const seen=new Set();return rows.map(r=>{if(!r||!pattern.test(r.id)||seen.has(r.id)||typeof r.title!=='string'||!r.title.trim()||r.title.length>200||/[\u0000-\u001f]/u.test(r.title)||typeof r.target!=='string'||!r.target.trim()||r.target.length>200||/[\u0000-\u001f]/u.test(r.target)||!route(r.path)||!raw.actualPages.includes(r.path)||!Array.isArray(r.dependsOn)||r.dependsOn.length>4||!distinct(r.dependsOn)||r.dependsOn.some(x=>!seen.has(x))||outputs&&(!Array.isArray(r.outputOrder)||r.outputOrder.length<2||r.outputOrder.length>6||!distinct(r.outputOrder)||r.outputOrder.some(x=>typeof x!=='string'||!/^[a-z][a-z0-9_]{0,23}$/.test(x))))invalid();seen.add(r.id);return {id:r.id,title:r.title,target:r.target,dependsOn:[...r.dependsOn],...(outputs?{outputOrder:[...r.outputOrder]}:{}),path:r.path}})};
 const collections=graph(raw.collections,/^[a-f0-9]{24}$/,false),programs=graph(raw.programs,/^tool-[1-4]$/,true);
 if((stages.find(s=>s.id==='collections')?.count??0)!==collections.length||(stages.find(s=>s.id==='programs')?.count??0)!==programs.length)invalid();
 const plan={version:1,stages,plannedPages:[...raw.plannedPages],collections,programs,deferredResources:raw.deferredResources,deferredCapabilities:raw.deferredCapabilities,actualPages:[...raw.actualPages]};
 if(!origin?.engineeringPlan||JSON.stringify(plan)!==JSON.stringify(origin.engineeringPlan)||raw.sourceMatches&&!same([...raw.actualPages].sort(),Object.keys(files).filter(route).sort()))invalid();
 return {...plan,sourceMatches:raw.sourceMatches};
}
export function engineeringPlanPanel(document,plan,t){
 if(!plan)return null;
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el};
 const panel=make('details'),stages=make('ol');panel.open=true;
 panel.append(make('summary',t('Autonomous engineering plan')+' · '+plan.stages.length+' '+t('Steps')),make('p',t(plan.sourceMatches?'Original generated source matches the plan':'Source changed since this original plan; review the current source analysis.')),make('p',t('Planned pages')+': '+plan.plannedPages.join(', ')),make('p',t('Generated pages')+': '+plan.actualPages.join(', ')));
 for(const s of plan.stages)stages.append(make('li',t(labels[s.id])+' · '+s.count+(s.dependsOn.length?' ← '+s.dependsOn.map(x=>t(labels[x])).join(', '):'')));
 panel.append(stages);
 for(const [rows,title] of [[plan.collections,'Collection dependency order'],[plan.programs,'Program dependency order']])if(rows.length){const list=make('ol'),byId=new Map(rows.map(r=>[r.id,r.title]));panel.append(make('h4',t(title)),list);for(const r of rows)list.append(make('li',r.title+' ('+r.path+')'+(r.dependsOn.length?' ← '+r.dependsOn.map(x=>byId.get(x)).join(', '):'')+(r.outputOrder?' · '+r.outputOrder.join(' → '):'')))}
 if(plan.deferredResources||plan.deferredCapabilities)panel.append(make('p',t('Core proposals only, not verified integrations')+': '+plan.deferredResources+' '+t('Resources')+' · '+plan.deferredCapabilities+' '+t('Capabilities')));
 panel.append(make('p',t('Source plan only. Browser tests, business configuration and publication are separate.')));
 return panel;
}
