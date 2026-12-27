import {programState} from './program-source.mjs';
import {collectionSourceState} from './collection-source.mjs';
import {integrationGraph} from './integration-contract.mjs';
export function integrationAnalysis(files){
 const states=Object.keys(files).filter(p=>p.endsWith('.html')).sort().map(path=>({path,...programState(files,path)})),data=collectionSourceState(files),programCount=states.reduce((n,x)=>n+x.total,0);
 if(!programCount&&!data.total)return null;
 if(!data.ok||states.some(s=>!s.ok))return {version:1,complete:false,programCount,collectionCount:data.total,edges:[]};
 try{return integrationGraph(states.flatMap(s=>s.records.map(r=>({...r,path:s.path}))),data.records)}catch{return {version:1,complete:false,programCount,collectionCount:data.total,edges:[]}}
}
