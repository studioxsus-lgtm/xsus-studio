import {relationalBrowserBundle} from "./relational-browser-bundle.js";
export function relationalPreviewRuntime(spec,namespace){
 return relationalBrowserBundle()+"\n("+async function boot(spec,key){
  const sections=[...document.querySelectorAll("[data-section]")];
  const initial={revision:0,records:Object.fromEntries(spec.pages.filter(p=>p.fields.length).map(p=>[p.id,[]]))};
  const read=()=>{const raw=localStorage.getItem(key);return raw===null?structuredClone(initial):JSON.parse(raw)};
  const localRuntime=()=>createRelationalRuntime(spec,{read,compareAndSwap:async(revision,next)=>{
   if(!navigator.locks)throw new Error("Atomic storage unavailable");
   return navigator.locks.request(key,()=>{if(read().revision!==revision)return false;localStorage.setItem(key,JSON.stringify(next));return true});
  }});
  let runtime;
  if(window.parent===window){runtime=localRuntime();}
  else{
   const port=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{window.removeEventListener("message",receive);reject(new Error("Relational channel unavailable"));},10000);
    function receive(event){
     if(event.source!==window.parent||event.data?.protocol!=="xsus-relational-v1"||event.data?.operation!=="connect"||event.ports.length!==1)return;
     clearTimeout(timer);window.removeEventListener("message",receive);resolve(event.ports[0]);
    }
    window.addEventListener("message",receive);
   }).catch(()=>null);
   if(!port){for(const form of document.forms){for(const field of form.elements)field.disabled=true;}return;}
   const client=createRelationalPreviewPortClient(port),listeners=new Set();
   let queue=Promise.resolve();
   const serial=fn=>{const task=queue.then(fn);queue=task.catch(()=>{});return task;};
   const load=()=>serial(async()=>{const state=await client.load();return {revision:state.revision,records:validateRelationalSnapshot(spec,state.records)};});
   runtime={load,readOptions:async(page,field)=>resolveRelationOptions(spec,(await load()).records,page,field),subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},async transact(command){
    const state=await serial(()=>client.transact(command));
    validateRelationalSnapshot(spec,state.records);
    for(const fn of listeners){try{Promise.resolve(fn()).catch(()=>{});}catch{}}
    return state;
   }};
   window.addEventListener("pagehide",()=>client.close(),{once:true});
  }
  const messages={en:["Edit","Remove","Unable to save or load records"],sq:["Modifiko","Fshi","Nuk mund të ruhen ose ngarkohen rekordet"],fr:["Modifier","Supprimer","Impossible de sauvegarder ou charger les données"]}[spec.language];
  for(const section of sections){
   const form=section.querySelector("form");if(!form)continue;
   const pageId=section.dataset.section,fields=[...form.elements].filter(e=>e.name),list=section.querySelector("ul"),out=section.querySelector("output");
   let editing=null,state=null,busy=false;
   const bindings=fields.filter(f=>f.tagName==="SELECT").map(f=>bindRelationSelect(f,{readOptions:()=>runtime.readOptions(pageId,f.name),subscribe:runtime.subscribe,onError:()=>out.textContent=messages[2]}));
   async function render(){
    state=await runtime.load();list.replaceChildren();
    for(const record of state.records[pageId]){
     const li=document.createElement("li"),label=document.createElement("span");
     const values=await Promise.all(fields.map(async(f,i)=>f.tagName==="SELECT"?(await runtime.readOptions(pageId,f.name)).find(o=>o.value===record.values[i])?.label??"":record.values[i]));
     label.textContent=values.join(" · ");li.append(label);
     for(const action of ["update","delete"]){
      const button=document.createElement("button");button.type="button";button.textContent=messages[action==="update"?0:1];
      button.onclick=async()=>{if(busy)return;if(action==="update"){editing=record.id;fields.forEach((f,i)=>{if(f.type==="checkbox")f.checked=record.values[i]==="true";else f.value=record.values[i]});return}
       busy=true;try{await runtime.transact({operation:"delete",pageId,recordId:record.id,expectedRevision:state.revision});form.reset()}catch{out.textContent=messages[2]}finally{busy=false}};
      li.append(button);
     }list.append(li);
    }
   }
   const refresh=()=>render().catch(()=>out.textContent=messages[2]);
   runtime.subscribe(refresh);
   form.addEventListener("reset",()=>editing=null);
   form.addEventListener("submit",async e=>{e.preventDefault();if(busy||!state||fields.some(f=>f.disabled)||!form.reportValidity())return;busy=true;
    try{await runtime.transact({operation:editing?"update":"insert",pageId,recordId:editing,expectedRevision:state.revision,values:fields.map(f=>f.type==="checkbox"?String(f.checked):f.value)});form.reset()}catch{out.textContent=messages[2]}finally{busy=false}
   });
   Promise.all(bindings.map(b=>b.ready)).then(refresh);
  }
 }.toString()+")("+JSON.stringify(spec)+","+JSON.stringify(namespace)+");";
}
