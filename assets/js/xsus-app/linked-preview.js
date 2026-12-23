import {linkedSchema} from "./linked-schema.js?v=tickets42";
export function ticketTotal(r){
 if(!/^[1-9][0-9]{0,4}$/.test(r[1]))throw Error("Sasia duhet të jetë numër i plotë pozitiv.");
 if(!/^[0-9]{1,6}([.,][0-9]{1,2})?$/.test(r[0]))throw Error("Kontrollo çmimin.");
 const cents=Math.round(Number(r[0].replace(",","."))*100);
 if(!cents)throw Error("Çmimi duhet të jetë pozitiv.");
 return cents*Number(r[1]);
}
export function validateRows(all,{pages,links,work,ticket,capacity},total=ticketTotal){
 const sold=new Map();
 const hours=new Map();
 function positive(v){
  if(!/^[0-9]{1,6}([.,][0-9]{1,2})?$/.test(v)||!Number(v.replace(",",".")))throw Error("Vendos vlerë pozitive me deri dy shifra dhjetore.");
  return Math.round(Number(v.replace(",","."))*100);
 }
 all.forEach((rows,p)=>{
  const fields=pages[p].fields,keys=new Set();
  if(!Array.isArray(rows)||rows.length>500)throw Error("Kufiri është 500 regjistrime për faqe.");
  for(const row of rows){
   if(!Array.isArray(row)||row.length!==fields.length)throw Error("Regjistrim i pavlefshëm.");
   row.forEach((v,j)=>{
    if(typeof v!=="string"||!v.trim()||v.length>160)throw Error("Plotëso të gjitha fushat.");
    const type=fields[j].type;
    if(type==="number"){
     if(work)positive(v);
     else if(!/^-?[0-9]{1,12}([.,][0-9]{1,6})?$/.test(v))throw Error("Numër i pavlefshëm.");
    }
    if(type==="date"&&(!/^(?!0000)\d{4}-\d\d-\d\d$/.test(v)||isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))throw Error("Datë e pavlefshme.");
    if(type==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw Error("Email i pavlefshëm.");
    const parent=links[p][j];
    if(parent>=0&&!all[parent].some(r=>r[0]===v))throw Error("Kodi mungon ose përdoret në një faqe tjetër.");
   });
   if(fields[0].label.toLowerCase()==="kodi"){
    const key=row[0].toLowerCase();
    if(keys.has(key))throw Error("Kodi ekziston.");keys.add(key);
   }
   if(p===ticket){
    total(row);
    const n=(sold.get(row[2])||0)+Number(row[1]);
    if(n>capacity)throw Error("Kufiri ditor është "+capacity+" bileta.");
    sold.set(row[2],n);
   }
   if(work&&p===3){
    const key=JSON.stringify([row[0],row[3]]);
    hours.set(key,(hours.get(key)||0)+positive(row[2]));
    if(hours.get(key)>2400)throw Error("Maksimumi 24 orë në ditë për punëtor.");
   }
  }
 });
}
export function monthly(all,month){
 const units=v=>Math.round(Number(v.replace(",","."))*100);
 const people=new Map(all[0].map(r=>[r[0],{name:r[1],rate:units(r[2]),hours:0,earned:0,paid:0}]));
 const sites=new Map(all[1].map(r=>[r[0],{name:r[1],materials:0,labor:0}]));
 const sum={hours:0,earned:0,paid:0,materials:0};
 const within=r=>r.at(-1).slice(0,7)===month;
 for(const r of all[3].filter(within)){
  const w=people.get(r[0]),h=units(r[2]),n=Math.round(h*w.rate/100);
  w.hours+=h;w.earned+=n;sum.hours+=h;sum.earned+=n;sites.get(r[1]).labor+=n;
 }
 for(const r of all[2].filter(within)){
  const n=Math.round(units(r[2])*units(r[3])/100);
  sites.get(r[0]).materials+=n;sum.materials+=n;
 }
 for(const r of all[4].filter(within)){const n=units(r[1]);people.get(r[0]).paid+=n;sum.paid+=n}
 return {...sum,cost:sum.materials+sum.earned,balance:sum.earned-sum.paid,people,sites};
}
async function run(schema,namespace,validate,report,total){
 const {pages,work,links,ticket,capacity}=schema;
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


 const make=(tag,label)=>{const el=document.createElement(tag);if(label!==undefined)el.textContent=label;return el};
 function button(label,fn){const el=make("button",label);el.type="button";el.onclick=fn;return el}
 let month=today().slice(0,7),editing=-1,active=0;
 const fmt=n=>(n/100).toFixed(2),money=n=>fmt(n)+" EUR";
 const box=summary.closest("aside")||summary;
 function stats(){
  summary.replaceChildren();box.hidden=active!==0;
  if(active===ticket){
   box.hidden=false;
   const r=inputs[ticket].map(f=>f.value.trim()),day=r[2];
   const rows=data[ticket],daily=rows.filter(v=>v[2]===day);
   const count=daily.reduce((s,v)=>s+Number(v[1]),0);
   const revenue=rs=>money(rs.reduce((s,v)=>s+total(v),0));
   let subtotal="—";try{subtotal=money(total(r))}catch{}
   const title=make("div");title.append(make("h2","Shitja e biletave"),make("b","Kufiri · "+capacity));summary.append(title);
   for(const [key,value] of [["Shitur sot",count],["Të lira",capacity-count],["Të ardhura ditore",revenue(daily)],["Të ardhura mujore",revenue(rows.filter(v=>v[2].slice(0,7)===day.slice(0,7)))]]){
    const item=make("span",key==="Shitur sot"?"Shitur për datën":key);item.append(make("strong",day?value:"—"));summary.append(item);
   }
   const note=make("div","1 biletë = 1 vizitor. Vizitat mbahen veçmas.");note.className="ticket-note";summary.append(note);
   document.getElementById("xs-total").textContent="Totali · "+subtotal;
   return;
  }
  if(!work){for(const [p,rows] of data.entries())summary.append(make("span",(p===ticket?"Bileta":pages[p].title)+" · "+rows.length));return}
  const m=report(data,month),bar=make("div"),date=make("div");
  const [year,index]=month.split("-").map(Number);
  const names="Janar Shkurt Mars Prill Maj Qershor Korrik Gusht Shtator Tetor Nëntor Dhjetor".split(" ");
  function move(n){const d=new Date(year,index-1+n,1,12);month=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");stats()}
  const prev=button("‹",()=>move(-1)),next=button("›",()=>move(1));
  prev.setAttribute("aria-label","Muaji i kaluar");next.setAttribute("aria-label","Muaji tjetër");
  date.className="period";date.append(prev,make("b",names[index-1]+" "+year),next);
  bar.append(make("h2","Raporti mujor"),date);summary.append(bar);
  for(const [label,value] of [["Orë pune",fmt(m.hours)],["Paga të llogaritura",money(m.earned)],["Paguar",money(m.paid)],["Diferenca",money(m.balance)],["Materiale",money(m.materials)],["Kosto gjithsej",money(m.cost)]]){
   const el=make("span",label);el.append(make("strong",value));summary.append(el);
  }
  const d=make("details");d.append(make("summary","Punëtorët dhe projektet"));
  for(const w of m.people.values())d.append(make("p",w.name+" · "+fmt(w.hours)+" orë · Diferenca "+money(w.earned-w.paid)));
  for(const site of m.sites.values())d.append(make("p",site.name+" · Kosto "+money(site.labor+site.materials)));
  summary.append(d);
 }
 function lock(v){busy=v;document.querySelectorAll("input,button,select").forEach(el=>el.disabled=v)}
 function reset(p){
  editing=-1;inputs[p].forEach(f=>f.value=f.type==="date"?today():"");
  forms[p].querySelector('[type=submit]').textContent="Shto";
 }
 async function save(p,rows){
  if(busy)return;
  lock(true);
  try{
   const next=data.slice();next[p]=rows;
   validate(next,schema,total);
   if(work&&p===0&&editing>=0&&rows.length===data[p].length&&rows[editing][2]!==data[p][editing][2]&&data[3].some(r=>r[0]===data[p][editing][0]))throw Error("Tarifa përdoret në orët ekzistuese.");
   if(remote){
    const r=await exchange(ids[p],"save",{rows,revision:revisions[p]});revisions[p]=r.revision;
   }else localStorage.setItem(keys[p],JSON.stringify(rows));
   data=next;search[p].value="";reset(p);render();messages[p].textContent="U ruajt.";
  }catch(e){messages[p].textContent=e.message}
  finally{lock(false)}
 }
 function list(p){
  const ul=sections[p].querySelector("ul");ul.replaceChildren();
  data[p].forEach((r,i)=>{
   if(!r.join(" ").toLowerCase().includes(search[p].value.toLowerCase()))return;
   const li=make("li"),info=make("span",r.join(" · ")+(p===ticket?" · "+money(total(r)):""));
   li.append(info,button("Modifiko",()=>{editing=i;inputs[p].forEach((f,j)=>f.value=r[j]);forms[p].querySelector('[type=submit]').textContent="Ruaj";if(p===ticket)stats();inputs[p][0].focus()}),
   button("Fshi",()=>{const ok=button("Konfirmo fshirjen",()=>save(p,data[p].filter((_,j)=>i!==j)));li.replaceChildren(info,ok,button("Anulo",()=>list(p)))}));
   ul.append(li);
  });
 }
 function render(){
  stats();
  inputs.forEach((fields,p)=>{
   fields.forEach((field,j)=>{
    const parent=links[p][j];if(parent<0)return;
    const rows=data[parent];field.replaceChildren(new Option((rows.length?"Zgjidh · ":"Shto fillimisht · ")+pages[parent].title,""));
    for(const row of rows)field.add(new Option(row.slice(0,2).join(" · "),row[0]));
   });list(p);
  });
 }
 nav.forEach((b,p)=>{
  if(p===ticket){
   b.textContent="Bileta";sections[p].querySelector("h2").textContent="Bileta";
   const amount=make("strong");amount.id="xs-total";amount.setAttribute("aria-live","polite");forms[p].querySelector("[type=submit]").before(amount);
   forms[p].oninput=()=>{if(!busy&&active===p)stats()};
  }
  b.onclick=()=>{active=p;sections.forEach((s,i)=>{s.hidden=i!==p;nav[i].setAttribute("aria-pressed",String(i===p))});reset(p);stats();messages[p].textContent=""};
  inputs[p].forEach((f,j)=>{
   if(f.type==="number")f.step="any";
   if(links[p][j]<0)return;
   const select=make("select");select.name=f.name;select.required=true;f.replaceWith(select);inputs[p][j]=select;
  });
  forms[p].onsubmit=e=>{
   e.preventDefault();const r=inputs[p].map(f=>f.value.trim());
   save(p,editing<0?[r,...data[p]]:data[p].map((row,i)=>i===editing?r:row));
  };
  forms[p].onreset=e=>{e.preventDefault();reset(p);stats()};
  search[p].oninput=()=>list(p);
 });
 lock(true);
 try{
  data=await Promise.all(ids.map(async(id,p)=>{
   const r=remote?await exchange(id,"read"):{rows:JSON.parse(localStorage.getItem(keys[p])||"[]")};
   revisions[p]=r.revision;return r.rows;
  }));
  validate(data,schema,total);render();lock(false);nav[ticket>=0?ticket:0].click();
 }catch{summary.textContent="Leximi dështoi. Ruajtja u bllokua për të mbrojtur të dhënat."}
}
export function linkedPreview(files,pages,namespace){
 const config=linkedSchema(pages);if(!config)return;
 const title=config.ticket>=0&&pages[0].title==="Koleksione"?"Muzeu":config.work?"Punë dhe projekte":pages[0].title;
 files.set("index.html",files.get("index.html").replace(/<h1>[^<]*<\/h1>/,"<h1>"+title+"</h1>"));
 files.set("main.js","//xsus-linked-v4 "+JSON.stringify({goal:config.goal,namespace})+"\n("+run.toString()+")("+JSON.stringify({...config,pages})+","+JSON.stringify(namespace)+","+validateRows.toString()+","+monthly.toString()+","+ticketTotal.toString()+");");
 files.set("styles.css",files.get("styles.css")+`
 #xs-total{display:block;color:#12615d;font-size:20px;padding:8px 0}.ticket-note{font-size:13px;color:#39516a}
 body header{background:linear-gradient(112deg,#102441,#165e69);border-bottom:4px solid #efa843}
 body nav{display:flex;flex-wrap:wrap;gap:6px}body nav button{flex:1 1 88px;min-height:44px}
 body nav button[aria-pressed=true],body form button[type=submit]{background:#12615d}
 [hidden]{display:none!important}
 #xsus-record-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #xsus-record-summary>div,#xsus-record-summary>details{grid-column:1/-1}
 #xsus-record-summary>div{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}
 #xsus-record-summary h2{margin:0;font-size:18px}
  .period{display:flex;align-items:center;gap:6px;font-size:13px}.period button{background:#e2f1ee;color:#165e69;min-width:40px;min-height:44px;padding:4px;font-size:20px}
 #xsus-record-summary span{font-size:13px;border-top:3px solid #187569;overflow-wrap:anywhere}
 #xsus-record-summary strong{display:block;font-size:17px;color:#10384a;margin-top:5px}
 details{padding:10px;color:#164851;background:#e4f2ee;border-radius:10px;font-size:14px}
 select{min-height:46px;width:100%;border-radius:8px;border:1px solid #c8d3d9;padding:8px;background:white}
 li{display:flex;align-items:center;flex-wrap:wrap;gap:6px}li span{flex:1 1 140px;overflow-wrap:anywhere}
 output{display:block;padding:8px;color:#155561}
 `);
}
