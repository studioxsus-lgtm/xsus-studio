import {integrationGraph} from './integration-contract.mjs?v=123';
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const scan=(files,attribute,kind)=>{
 const records=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
  const source=files[path].replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
  for(const m of source.matchAll(new RegExp('<section\\b[^>]*\\b'+attribute+'="([^"]*)"[^>]*>','gi'))){const id=kind==='program'?/\baria-labelledby="(xs-program-[1-9][0-9]*)"/.exec(m[0])?.[1]:/\bid="xs-collection-([a-f0-9]{24})"/.exec(m[0])?.[1];if(!id)throw Error();records.push({path,id,[kind==='program'?'graph':'schema']:JSON.parse(decode(m[1]))})}
 }
 return records;
};
export function checkedIntegrationMemory(raw,files){
 if(raw===undefined||raw===null)return null;
 const invalid=()=>{throw Error('Invalid integration memory')};
 if(!raw||raw.version!==1||typeof raw.complete!=='boolean'||![raw.programCount,raw.collectionCount].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=400)||!Array.isArray(raw.edges)||raw.edges.length>80)invalid();
 if(!raw.complete){if(raw.edges.length)invalid();return {version:1,complete:false,programCount:raw.programCount,collectionCount:raw.collectionCount,edges:[]}}
 try{const expected=integrationGraph(scan(files,'data-xs-program','program'),scan(files,'data-xs-collection','collection'));if(JSON.stringify(expected)!==JSON.stringify(raw))invalid();return expected}catch{return invalid()}
}
export function integrationMemoryPanel(document,report,t){
 if(!report)return null;
 const make=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
 const panel=make('details');panel.className='studio-integration-memory';panel.append(make('summary',t('Project integrations')+' · '+report.edges.length),make('p',t('Verified saved definitions, not operational data or runtime proof. Numeric transfers are editable estimates; server relations are separate.')));
 if(!report.complete){panel.append(make('p',t('Integration source needs review.')));return panel}
 const labels={'numeric-transfer':'Numeric page transfer','record-reference':'Record reference','server-lookup':'Server value lookup','capacity-reservation':'Capacity reserved after approval','approval-workflow':'Approval creates pending record'};
 const rows=make('ul');
 for(const edge of report.edges){const row=make('li');row.append(make('strong',t(labels[edge.kind])),make('p',edge.from.title+' ('+edge.from.path+') → '+edge.to.title+' ('+edge.to.path+')'));if(edge.mappings.length)row.append(make('p',edge.mappings.map(m=>m.from.label+' → '+m.to.label).join(' · ')));rows.append(row)}
 if(!report.edges.length)panel.append(make('p',t('No explicit connections')));else panel.append(rows);
 return panel;
}
