const definitions={
 enquiries:{feature:'contact',actor:'visitor',operation:'contact.create',ownerActions:['contact.read'],requiredConfiguration:[],label:'Receive contact and quote requests'},
 reservations:{feature:'booking',actor:'visitor',operation:'booking.request',ownerActions:['booking.configure','booking.status'],requiredConfiguration:['opening-hours','time-zone','capacity'],label:'Accept reservation requests'},
 catalogue:{feature:'catalog',actor:'visitor',operation:'catalogue-view',ownerActions:['catalog.create','catalog.update'],requiredConfiguration:['items','prices','currency','stock'],label:'Show products and prices'},
 orders:{feature:'catalog',actor:'visitor',operation:'order-request',ownerActions:['catalog.create','order.status'],requiredConfiguration:['items','prices','currency','stock'],label:'Accept order requests'},
 inventory:{feature:'catalog',actor:'owner',operation:'catalog.update',ownerActions:['catalog.create','catalog.update'],requiredConfiguration:['items','prices','currency','stock'],label:'Manage stock'}
};
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
export function checkedBusinessIntelligence(raw,origin,analysis,files){
 if(raw===undefined&&origin?.businessGoals===undefined)return null;
 if(!raw||raw.version!==1||raw.configurationVerified!==false||raw.publicationAuthorized!==false||raw.paymentsEnabled!==false||typeof raw.sourceReady!=='boolean'||!Array.isArray(raw.goals)||!raw.goals.length||raw.goals.length>5||!same(origin?.businessGoals,raw.goals.map(x=>x?.goal))||new Set(origin.businessGoals).size!==raw.goals.length)throw Error('Invalid business intelligence');
 const goals=raw.goals.map(row=>{
  if(!Object.hasOwn(definitions,row?.goal))throw Error('Invalid business intelligence');
  const def=definitions[row.goal];
  if(row.actor!==def.actor||row.operation!==def.operation||!same(row.ownerActions,def.ownerActions)||!same(row.requiredConfiguration,def.requiredConfiguration)||!Array.isArray(row.routes)||row.routes.length>100||new Set(row.routes).size!==row.routes.length||row.routes.some(p=>typeof p!=='string'||!p.endsWith('.html')||!Object.hasOwn(files,p))||typeof row.sourceReady!=='boolean'||row.sourceReady!==(row.routes.length>0&&analysis.features[def.feature]===true&&(row.goal!=='orders'||analysis.ordersAllowed)))throw Error('Invalid business intelligence');
  return {goal:row.goal,actor:def.actor,operation:def.operation,ownerActions:[...def.ownerActions],requiredConfiguration:[...def.requiredConfiguration],routes:[...row.routes],sourceReady:row.sourceReady};
 });
 if(raw.sourceReady!==goals.every(r=>r.sourceReady))throw Error('Invalid business intelligence');
 return {version:1,goals,sourceReady:raw.sourceReady,configurationVerified:false,publicationAuthorized:false,paymentsEnabled:false};
}
export function businessIntelligencePanel(document,report,t){
 if(!report)return null;
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el};
 const panel=make('details'),rows=make('ul');panel.open=true;
 panel.append(make('summary',t('Business intelligence')+' · '+report.goals.length),make('p',t(report.sourceReady?'Business goals connected in saved source':'Business goals need review')),make('p',t('Configuration and publication are not verified by this analysis. Online payments are inactive.')));
 const setup={'opening-hours':'Opening hours','time-zone':'Time zone',capacity:'Capacity',items:'Products',prices:'Prices',currency:'Currency',stock:'Stock'};
 for(const row of report.goals){
  const detail=[t(definitions[row.goal].label),t(row.actor==='owner'?'Owner-managed':'Visitor request or view'),row.routes.join(', ')||t('No connected page'),t(row.sourceReady?'Source connected':'Needs review')].join(' · ');
  const li=make('li',detail);
  if(row.requiredConfiguration.length)li.append(make('p',t('Owner configuration')+': '+row.requiredConfiguration.map(k=>t(setup[k])).join(', ')));
  rows.append(li);
 }
 panel.append(rows);return panel;
}
