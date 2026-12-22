// Match only the reviewed library contract. Other form sets retain the standard runtime.
export function isLibrary(spec){
 const schema=spec?.pages?.map(p=>[p.title,...p.fields.map(f=>f.label+":"+f.type)]);
 return JSON.stringify(schema)===JSON.stringify([
  ["Libra","Titulli:text","Autori:text","Kopje:number"],
  ["Huazime","Lexuesi:text","Libri:text","Afati:date"]
 ]);
}

export function ledger(books,loans,today){
 const same=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
 const active=loans.filter(l=>!l[3]);
 const count=title=>active.filter(l=>same(l[1],title)).length;
 const free=book=>Number(book[2])-count(book[0]);
 const linked=book=>loans.some(l=>same(l[1],book[0]));
 function update(page,action,index,row){
  const rows=page?loans:books;
  const next=rows.slice();
  if(action==="return"){
   if(!page||!rows[index]||rows[index][3])throw Error("Huazimi nuk është aktiv.");
   next[index]=[...rows[index].slice(0,3),today];
  }else if(action==="delete"){
   if(page||!rows[index]||linked(rows[index]))throw Error("Libri ka historik huazimesh.");
   next.splice(index,1);
  }else{
   if(!row||row.length!==3||row.some(v=>!v.trim()||v.length>160))throw Error("Plotëso të gjitha fushat.");
   if(page){
    const matches=books.filter(b=>same(b[0],row[1]));
    if(index!==-1||matches.length!==1||free(matches[0])<1)throw Error("Nuk ka kopje të lira.");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(row[2])||row[2]<today||Number.isNaN(Date.parse(row[2]))||new Date(row[2]).toISOString().slice(0,10)!==row[2])throw Error("Afati duhet të jetë sot ose më vonë.");
    next.unshift([...row,""]);
   }else{
    if(!/^\d+$/.test(row[2])||Number(row[2])>999999||Number(row[2])<count(row[0]))throw Error("Kontrollo kopjet dhe huazimet aktive.");
    if(books.some((b,i)=>i!==index&&same(b[0],row[0])))throw Error("Titulli ekziston.");
    if(index===-1)next.unshift(row);
    else {
     if(linked(books[index])&&books[index][0]!==row[0])throw Error("Titulli është i lidhur me historikun.");
     next[index]=row;
    }
   }
  }
  if(next.length>500)throw Error("Kufiri është 500 regjistrime për faqe.");
  return next;
 }
 return {free,linked,update,stats:[books.reduce((n,b)=>n+free(b),0),active.length,active.filter(l=>l[2]<today).length,loans.length-active.length]};
}

async function startLibrary(namespace,makeLedger){
 const sections=[...document.querySelectorAll("section[data-section]")];
 const nav=[...document.querySelectorAll("nav button")];
 const forms=sections.map(s=>s.querySelector("form"));
 const inputs=forms.map(f=>[...f.querySelectorAll("input[name]")].slice(0,3));
 const messages=sections.map(s=>s.querySelector("output"));
 const search=sections.map(s=>s.querySelector("input[type=search]"));
 const summary=document.getElementById("xsus-record-summary");
 const channel=document.querySelector("meta[name=xsus-page-channel]")?.content;
 const remote=window.parent!==window&&/^[a-f0-9]{32}$/i.test(channel||"");
 function exchange(pageId,operation,payload={}){
  return new Promise((resolve,reject)=>{
   const requestId=crypto.randomUUID();
   const send=()=>window.parent.postMessage({protocol:"xsus-page-data-v1",channel,pageId,requestId,operation,...payload},"*");
   const retry=operation==="read"?setInterval(send,1000):null;
   const timer=setTimeout(()=>finish(null),25000);
   function finish(m){
    clearInterval(retry);clearTimeout(timer);window.removeEventListener("message",receive);
    if(m?.status==="ok")resolve(m);else reject(Error("Sinkronizimi dështoi. Rihap projektin."));
   }
   function receive(e){
    const m=e.data;
    if(e.source!==window.parent||m?.protocol!=="xsus-page-data-v1"||m.channel!==channel||m.pageId!==pageId||m.requestId!==requestId)return;
    if(m.status!=="busy"||operation!=="read")finish(m);
   }
   window.addEventListener("message",receive);send();
  });
 }
 const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
 const ids=sections.map(s=>s.dataset.section);
 const keys=ids.map(id=>namespace+":"+id);
 const revisions=[];
 let data=[[],[]],edit=-1,busy=true;
 const state=()=>makeLedger(data[0],data[1],today());
 const select=document.createElement("select");
 select.name=inputs[1][1].name;select.required=true;
 inputs[1][1].replaceWith(select);inputs[1][1]=select;
 inputs[0][2].min="0";inputs[0][2].max="999999";
 forms[0].querySelector("[type=submit]").textContent="Shto librin";
 forms[1].querySelector("[type=submit]").textContent="Huazo";
 forms[0].onreset=()=>{edit=-1;forms[0].querySelector("[type=submit]").textContent="Shto librin"};
 function lock(value){
  busy=value;
  sections.forEach(s=>s.querySelectorAll("input,button,select").forEach(el=>el.disabled=value));
 }
 function render(){
  const model=state();
  summary.replaceChildren();
  ["Kopje të lira","Në huazim","Me vonesë","Kthyer"].forEach((label,i)=>{
   const span=document.createElement("span");span.textContent=label+": "+model.stats[i];summary.append(span);
  });
  const selected=select.value;
  select.replaceChildren(new Option("Zgjidh librin",""));
  for(const book of data[0])if(model.free(book)>0)select.add(new Option(book[0]+" · "+model.free(book)+" të lira",book[0]));
  select.value=selected;if(select.selectedIndex<0)select.selectedIndex=0;
  inputs[1][2].min=today();
  sections.forEach((s,p)=>{
   const list=s.querySelector("ul");list.replaceChildren();
   data[p].forEach((row,i)=>{
    if(!row.join(" ").toLowerCase().includes(search[p].value.toLowerCase()))return;
    const li=document.createElement("li"),label=document.createElement("span");
    label.textContent=row[0]+" · "+row[1]+" · "+(p?"Afati "+row[2]+" · "+(row[3]?"Kthyer "+row[3]:row[2]<today()?"Me vonesë":"Aktiv"):"Të lira "+model.free(row)+" / "+row[2]);
    li.append(label);
    function button(title,fn){
     const b=document.createElement("button");b.type="button";b.textContent=title;b.onclick=fn;li.append(b);
    }
    if(!p){
     button("Modifiko",()=>{edit=i;inputs[0].forEach((f,j)=>f.value=row[j]);inputs[0][0].focus();forms[0].querySelector("[type=submit]").textContent="Ruaj"});
     if(!model.linked(row))button("Fshi",()=>confirmAction(li,p,"delete",i));
    }else if(!row[3])button("Kthe librin",()=>confirmAction(li,p,"return",i));
    list.append(li);
   });
  });
 }
 function confirmAction(li,p,action,i){
  li.querySelectorAll("button").forEach(b=>b.remove());
  const yes=document.createElement("button"),no=document.createElement("button");
  yes.textContent="Konfirmo";no.textContent="Anulo";
  yes.onclick=()=>apply(p,action,i);no.onclick=render;li.append(yes,no);
 }
 async function apply(p,action,index,row){
  if(busy)return;
  let next;
  try { next=state().update(p,action,index,row) }
  catch(e){messages[p].textContent=e.message;return}
  lock(true);
  try{
   if(remote){
    const result=await exchange(ids[p],"save",{rows:next,revision:revisions[p]});
    revisions[p]=result.revision;
   } else {
    const encoded=JSON.stringify(next);
    if(encoded.length+JSON.stringify(data[1-p]).length>44000)throw Error("Kufiri i ruajtjes në parapamje.");
    localStorage.setItem(keys[p],encoded);
   }
   data[p]=next;forms[p].reset();search[p].value="";render();
   messages[p].textContent=action==="return"?"Libri u kthye.":"U ruajt.";
   lock(false);
  }catch(e){messages[p].textContent=e.message+" Rihap projektin."}
 }
 nav.forEach((button,p)=>{
  button.onclick=()=>{sections.forEach((s,j)=>{s.hidden=p!==j;nav[j].setAttribute("aria-pressed",String(p===j))})};
  forms[p].onsubmit=e=>{e.preventDefault();apply(p,"save",p?-1:edit,inputs[p].map(f=>f.value.trim()))};
  search[p].oninput=render;
 });
 nav[0].click();lock(true);
 try{
  data=await Promise.all(ids.map(async(id,p)=>{
   const r=remote?await exchange(id,"read"):{rows:JSON.parse(localStorage.getItem(keys[p])||"[]")};
   revisions[p]=r.revision;
   if(!Array.isArray(r.rows)||!r.rows.every(row=>Array.isArray(row)&&row.length===3+p&&row.every(v=>typeof v==="string")))throw Error("invalid storage");
   return r.rows;
  }));
  render();lock(false);
 }catch{messages.forEach(m=>m.textContent="Leximi dështoi. Rihap projektin për të mbrojtur të dhënat.")}
}

export function libraryPreview(files,namespace){
 const html=files.get("index.html");
 if(!html.includes('type="date"'))throw Error("Mungon afati.");
 let n=0;
 files.set("index.html",html.replace(/<\/form>/g,tag=>++n===2?'<input type="text" name="field-returned" hidden readonly>'+tag:tag).replace(/<h1>[^<]*<\/h1>/,"<h1>Biblioteka</h1>"));
 files.set("main.js","("+startLibrary.toString()+")("+JSON.stringify(namespace)+","+ledger.toString()+");");
 files.set("styles.css",files.get("styles.css")+"\nselect{padding:10px;border:1px solid #cbd5e1;border-radius:8px;min-height:44px}output{display:block;color:#164b64;padding:8px 0}li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 0}li span{flex:1 1 180px}li button:last-child{color:#134e4a;border-color:#99d6cb}");
}
