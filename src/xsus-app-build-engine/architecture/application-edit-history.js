import {generateStaticApp} from "../generator/code-generator.js";
import {modifyApplicationDraft} from "./targeted-application-modification.js";
export function createApplicationEditHistory(input,{limit=20}={}){
 if(!Number.isInteger(limit)||limit<2||limit>50)throw new TypeError("Invalid history limit");
 const initial=structuredClone({architecture:input.architecture,options:input.options??{},dependencies:input.dependencies??[]});
 generateStaticApp(initial.architecture,initial.options);
 let versions=[{id:0,state:initial}],cursor=0,nextId=1;
 const current=()=>structuredClone(versions[cursor]);
 function commit(operations){
  const result=modifyApplicationDraft(versions[cursor].state,operations);
  const state=structuredClone({architecture:result.architecture,options:result.options,dependencies:result.dependencies});
  versions=versions.slice(0,cursor+1);
  versions.push({id:nextId++,state});
  if(versions.length>limit)versions.shift();
  cursor=versions.length-1;
  return current();
 }
 function move(delta){const target=cursor+delta;if(target<0||target>=versions.length)throw new RangeError("History boundary");cursor=target;return current();}
 function compare(from,to){
  const get=id=>{const v=versions.find(v=>v.id===id);if(!v)throw new RangeError("Unknown version");return new Map(generateStaticApp(v.state.architecture,v.state.options).files.map(f=>[f.path,f.content]));};
  const a=get(from),b=get(to);
  return {added:[...b.keys()].filter(k=>!a.has(k)),removed:[...a.keys()].filter(k=>!b.has(k)),changed:[...b.keys()].filter(k=>a.has(k)&&a.get(k)!==b.get(k))};
 }
 return Object.freeze({current,commit,undo:()=>move(-1),redo:()=>move(1),compare,list:()=>versions.map(v=>({id:v.id,current:v.id===versions[cursor].id})),persisted:false});
}
