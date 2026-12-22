export function bookingMode(pages){
 if(!Array.isArray(pages)||pages.length!==2)return null;
 const [resource,event]=pages,shape=p=>p.fields.map(f=>f.type).join(",");
 if(shape(resource)!=="text,text"||resource.fields[0].label.toLowerCase()!==event.fields[0]?.label.toLowerCase())return null;
 if(!["rezervime","takime","termine","qira"].includes(event.title.toLowerCase()))return null;
 const names=event.fields.slice(2).map(f=>f.label.toLowerCase()).join(",");
 if(shape(event)==="text,text,date,date"&&names==="hyrja,dalja")return "days";
 if(shape(event)==="text,text,date,text,text"&&names==="data,fillimi,mbarimi")return "hours";
 return null;
}

export function calendar(mode,resources,rows,now){
 const hours=mode==="hours",width=hours?5:4;
 function day(value){
  if(!/^(?!0000)\d{4}-\d\d-\d\d$/.test(value)||isNaN(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw Error("Kontrollo datën.");
  return value;
 }
 function time(value){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw Error("Ora duhet të jetë HH:mm.");
  return value;
 }
 function span(row){
  const d=day(row[2]);
  const start=hours?d+" "+time(row[3]):d,end=hours?d+" "+time(row[4]):day(row[3]);
  if(end<=start)throw Error("Mbarimi duhet të jetë pas fillimit.");
  return [start,end];
 }
 const active=rows.filter(row=>!row[width]&&span(row)[1]>now);
 function occupied(row){
  const [start,end]=span(row);
  if(start<now)throw Error("Fillimi ka kaluar.");
  return new Set(active.filter(r=>{
   const [a,b]=span(r);return a<end&&start<b;
  }).map(r=>r[0]));
 }
 function insert(page,row){
  const list=page?rows:resources;
  if(list.length>=500)throw Error("Kufiri është 500 regjistrime për faqe.");
  if(row.length!==(page?width:2)||row.some(v=>!v.trim()||v.length>160))throw Error("Plotëso të gjitha fushat.");
  if(!page){
   if(resources.some(r=>r[0].toLowerCase()===row[0].toLowerCase()))throw Error("Kodi ekziston.");
   return [row,...resources];
  }
  if(!resources.some(r=>r[0]===row[0]))throw Error("Zgjidh nga lista.");
  if(occupied(row).has(row[0]))throw Error("Ky interval është i zënë.");
  return [[...row,""],...rows];
 }
 function cancel(i){
  if(!active.includes(rows[i]))throw Error("Rezervimi nuk është aktiv.");
  return rows.map((r,j)=>i===j?[...r.slice(0,width),now]:r);
 }
 return {insert,cancel,occupied,span,active,closed:rows.filter(r=>r[width]).length};
}

async function startCalendar(namespace,mode,compute){
 const sections=[...document.querySelectorAll("section[data-section]")];
 const nav=[...document.querySelectorAll("nav button")];
 const forms=sections.map(s=>s.querySelector("form"));
 const inputs=forms.map(f=>[...f.querySelectorAll("input[name]:not([hidden])")]);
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
 let data=[],busy=true;
 const now=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,mode==="hours"?16:10).replace("T"," ")};
 const model=()=>compute(mode,data[0],data[1],now());
 const select=document.createElement("select");
 select.name=inputs[1][0].name;select.required=true;
 inputs[1][0].replaceWith(select);inputs[1][0]=select;
 const availability=document.createElement("p");availability.setAttribute("aria-live","polite");forms[1].before(availability);
 const values=p=>inputs[p].map(f=>f.value.trim());
 const label=select.closest("label");
 if(label){
  const client=inputs[1][1].closest("label");
  forms[1].insertBefore(label,forms[1].querySelector("[type=submit]"));
  if(client)label.after(client);
 }
 inputs[1].slice(2).forEach(f=>{if(f.type==="date")f.min=today();else f.type="time"});
 function lock(value){
  busy=value;
  sections.forEach(s=>s.querySelectorAll("input,button,select").forEach(el=>el.disabled=value));
 }
 function refresh(){
  if(!data.length)return;
  const previous=select.value;
  let taken;
  try{
   taken=model().occupied(values(1));
   availability.textContent="Të lira: "+data[0].filter(r=>!taken.has(r[0])).length+" / "+data[0].length;
  }catch(e){availability.textContent=values(1).slice(2).every(Boolean)?e.message:"Plotëso intervalin për të parë disponueshmërinë."}
  select.replaceChildren(new Option(data[0].length?"Zgjidh nga lista":"Shto fillimisht te "+nav[0].textContent,""));
  for(const [code,name] of data[0]){
   const used=taken?.has(code)===true;
   const opt=new Option(code+" · "+name+(used?" · Zënë":""),code);
   opt.disabled=used;select.add(opt);
   if(previous===code&&!used)opt.selected=true;
  }
 }
 function render(){
  const m=model();
  summary.replaceChildren();
  [nav[0].textContent+": "+data[0].length,"Aktive ose të ardhshme: "+m.active.length,"Anuluar: "+m.closed].forEach(value=>{
   const span=document.createElement("span");span.textContent=value;summary.append(span);
  });
  refresh();
  sections.forEach((section,p)=>{
   const list=section.querySelector("ul");list.replaceChildren();
   data[p].forEach((row,i)=>{
    if(!row.join(" ").toLowerCase().includes(search[p].value.toLowerCase()))return;
    const li=document.createElement("li"),title=document.createElement("span");
    title.textContent=row.slice(0,2).join(" · ");li.append(title);
    if(p){
     title.textContent+=" · "+m.span(row).join(" → ");
     if(row.at(-1))title.textContent+=" · Anuluar: "+row.at(-1);
     else if(!m.active.includes(row))title.textContent+=" · Përfunduar";
     else {
      const b=document.createElement("button");b.type="button";b.textContent="Anulo rezervimin";li.append(b);
      b.onclick=()=>{
       b.textContent="Konfirmo anulimin";b.onclick=()=>apply(1,i);
       const close=document.createElement("button");close.textContent="Mbyll";close.onclick=render;li.append(close);
      };
     }
    }
    list.append(li);
   });
  });
 }
 async function apply(p,index){
  if(busy)return;
  let next;
  try{next=index===undefined?model().insert(p,values(p)):model().cancel(index)}
  catch(e){messages[p].textContent=e.message;return}
  if(!remote&&JSON.stringify(next).length+JSON.stringify(data[1-p]).length>43000){messages[p].textContent="Kufiri i ruajtjes në parapamje.";return}
  lock(true);
  try{
   if(remote){
    const result=await exchange(ids[p],"save",{rows:next,revision:revisions[p]});
    revisions[p]=result.revision;
   } else localStorage.setItem(keys[p],JSON.stringify(next));
   data[p]=next;if(index===undefined)forms[p].reset();search[p].value="";render();
   messages[p].textContent=index===undefined?"U ruajt.":"Rezervimi u anulua.";lock(false);
  }catch{messages[p].textContent="Ruajtja dështoi. Rihap projektin."}
 }
 forms[1].onreset=()=>queueMicrotask(refresh);
 inputs[1].slice(2).forEach(f=>{f.oninput=refresh;f.onchange=refresh});
 nav.forEach((button,p)=>{
  button.onclick=()=>{sections.forEach((s,j)=>{s.hidden=p!==j;nav[j].setAttribute("aria-pressed",String(p===j))});if(data.length)render()};
  forms[p].querySelector("[type=submit]").textContent=p?"Rezervo":"Shto";
  forms[p].onsubmit=e=>{e.preventDefault();apply(p)};
  search[p].oninput=render;
 });
 nav[0].click();lock(true);
 try{
  data=await Promise.all(ids.map(async(id,p)=>{
   const r=remote?await exchange(id,"read"):{rows:JSON.parse(localStorage.getItem(keys[p])||"[]")};
   revisions[p]=r.revision;
   if(!Array.isArray(r.rows)||!r.rows.every(row=>Array.isArray(row)&&row.length===inputs[p].length+p&&row.every(v=>typeof v==="string")))throw Error("invalid storage");
   return r.rows;
  }));
  render();lock(false);
 }catch{messages.forEach(m=>m.textContent="Leximi dështoi. Rihap projektin për të mbrojtur kalendarin.")}
}

export function calendarPreview(files,namespace,mode){
 let count=0;
 files.set("index.html",files.get("index.html").replace(/<\/form>/g,tag=>++count===2?'<input type="text" name="field-cancelled" hidden readonly>'+tag:tag));
 files.set("main.js","("+startCalendar.toString()+")("+JSON.stringify(namespace)+","+JSON.stringify(mode)+","+calendar.toString()+");");
 files.set("styles.css",files.get("styles.css")+"\nselect{padding:10px;border:1px solid #cbd5e1;border-radius:8px;min-height:44px}output{display:block;color:#164b64;padding:8px 0}li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 0}li span{flex:1 1 180px}li button:last-child{color:#134e4a;border-color:#99d6cb}");
}
