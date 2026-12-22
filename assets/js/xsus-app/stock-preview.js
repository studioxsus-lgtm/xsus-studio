// A named stock column and a shared text key opt the whole schema into quantity tracking.
export function stockRules(pages){
 if(!Array.isArray(pages)||pages.length<2)return null;
 const shape=p=>p.fields.map(f=>f.type).join(",");
 const name=f=>f.label.trim().toLowerCase();
 const [base,...events]=pages;
 if(shape(base)!=="text,text,number"||!["stok","stoku","stok fillestar"].includes(name(base.fields[2])))return null;
 const signs=[0];
 for(const p of events){
  if(shape(p)!=="text,number,date"||name(p.fields[0])!==name(base.fields[0])||!["sasi","sasia"].includes(name(p.fields[1])))return null;
  const verb=p.title.toLowerCase().split(" ")[0];
  if(["hyrje","furnizime","blerje"].includes(verb))signs.push(1);
  else if(["dalje","shitje","konsum"].includes(verb))signs.push(-1);
  else return null;
 }
 return signs;
}

export function stockState(data,signs){
 const stock=new Map(),totals=signs.map(()=>0);
 if(data.length!==signs.length)throw Error("Faqe të paplota.");
 data.forEach((rows,p)=>{
  if(!Array.isArray(rows)||rows.length>500)throw Error("Kufiri është 500 regjistrime për faqe.");
  for(const row of rows){
   if(!Array.isArray(row)||row.length!==3||!row.every(v=>typeof v==="string"&&v.trim()&&v.length<=160))throw Error("Plotëso të gjitha fushat.");
   const key=row[0].trim().toLowerCase(),raw=row[p?1:2];
   if(!/^[0-9]{1,6}$/.test(raw)||(p&&Number(raw)===0))throw Error("Kontrollo sasinë. Duhet numër i plotë deri në 999999.");
   const n=Number(raw);
   if(p===0){
    if(stock.has(key))throw Error("Kodi ekziston.");
    stock.set(key,n);
   }else{
    if(!stock.has(key))throw Error("Zgjidh artikullin.");
    if(!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(row[2])||Number.isNaN(Date.parse(row[2]))||new Date(row[2]).toISOString().slice(0,10)!==row[2])throw Error("Kontrollo datën.");
    stock.set(key,stock.get(key)+signs[p]*n);
   }
   totals[p]+=n;
  }
 });
 const counts=[...stock.values()];
 if(counts.some(v=>v<0))throw Error("Stok i pamjaftueshëm.");
 return {stock,totals,total:counts.reduce((sum,n)=>sum+n,0),empty:counts.filter(v=>v===0).length};
}

async function startStock(namespace,signs,compute){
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
 let data=[],busy=true,edit=-1;
 function lock(value){
  busy=value;
  sections.forEach(s=>s.querySelectorAll("input,button,select").forEach(el=>el.disabled=value));
 }
 function resetEdit(){
  edit=-1;inputs[0][0].readOnly=false;inputs[0][2].readOnly=false;
  forms[0].querySelector("[type=submit]").textContent="Shto artikullin";
 }
 function render(){
  const {stock,total,empty,totals}=compute(data,signs);
  summary.replaceChildren();
  const metrics=["Stoku aktual: "+total,"Pa stok: "+empty,...totals.slice(1).map((n,i)=>nav[i+1].textContent+": "+n)];
  metrics.forEach(value=>{const span=document.createElement("span");span.textContent=value;summary.append(span)});
  sections.forEach((section,p)=>{
   if(p){
    const select=inputs[p][0],old=select.value;
    select.replaceChildren(new Option(data[0].length?"Zgjidh artikullin":"Shto fillimisht një artikull",""));
    for(const [code,label] of data[0]){
     const n=stock.get(code.toLowerCase()),opt=new Option(code+" · "+label+" · Stok: "+n,code);
     opt.disabled=signs[p]<0&&n===0;
     select.add(opt);
     if(old===code&&!opt.disabled)opt.selected=true;
    }
   }
   const list=section.querySelector("ul");list.replaceChildren();
   data[p].forEach((row,i)=>{
    if(!row.join(" ").toLowerCase().includes(search[p].value.toLowerCase()))return;
    const li=document.createElement("li"),label=document.createElement("span");
    label.textContent=p?row[0]+" · "+row[2]+" · "+(signs[p]>0?"+":"−")+row[1]:
     row[0]+" · "+row[1]+" · Stok fillestar: "+row[2]+" · Gjendja: "+stock.get(row[0].toLowerCase());
    li.append(label);
    if(!p){
     const b=document.createElement("button");b.type="button";b.textContent="Ndrysho emrin";
     b.onclick=()=>{
      edit=i;inputs[0].forEach((f,j)=>{f.value=row[j];f.readOnly=j!==1});
      inputs[0][1].focus();forms[0].querySelector("[type=submit]").textContent="Ruaj";
     };
     li.append(b);
    }
    list.append(li);
   });
  });
 }
 async function submit(p){
  if(busy)return;
  const row=inputs[p].map(f=>f.value.trim());
  const next=data.slice();
  if(p&&row[2]>today()){messages[p].textContent="Data nuk mund të jetë në të ardhmen.";return}
  if(!p&&edit>=0){
   next[0]=data[0].slice();next[0][edit]=[data[0][edit][0],row[1],data[0][edit][2]];
  }else next[p]=[row,...data[p]];
  try{compute(next,signs)}catch(e){messages[p].textContent=e.message;return}
  if(!remote&&JSON.stringify(next).length>43000){messages[p].textContent="Kufiri i ruajtjes në parapamje.";return}
  lock(true);
  try{
   if(remote){
    const result=await exchange(ids[p],"save",{rows:next[p],revision:revisions[p]});
    revisions[p]=result.revision;
   } else localStorage.setItem(keys[p],JSON.stringify(next[p]));
   data=next;forms[p].reset();search[p].value="";render();
   messages[p].textContent="U ruajt.";lock(false);
  }catch{messages[p].textContent="Ruajtja dështoi. Rihap projektin."}
 }
 nav.forEach((button,p)=>{
  button.onclick=()=>sections.forEach((section,j)=>{section.hidden=p!==j;nav[j].setAttribute("aria-pressed",String(p===j))});
  const amount=inputs[p][p?1:2];amount.min=p?"1":"0";amount.max="999999";amount.step="1";
  if(p){
   const select=document.createElement("select");select.name=inputs[p][0].name;select.required=true;
   inputs[p][0].replaceWith(select);inputs[p][0]=select;
   inputs[p][2].defaultValue=today();inputs[p][2].max=today();
   forms[p].querySelector("[type=submit]").textContent="Regjistro lëvizjen";
  }else{
   if(amount.parentElement.tagName==="LABEL")amount.parentElement.firstChild.textContent="Stok fillestar";
   forms[0].onreset=resetEdit;resetEdit();
  }
  forms[p].onsubmit=e=>{e.preventDefault();submit(p)};
  search[p].oninput=render;
 });
 nav[0].click();lock(true);
 try{
  data=await Promise.all(ids.map(async(id,p)=>{
   const r=remote?await exchange(id,"read"):{rows:JSON.parse(localStorage.getItem(keys[p])||"[]")};
   revisions[p]=r.revision;return r.rows;
  }));
  render();lock(false);
 }catch{messages.forEach(m=>m.textContent="Leximi dështoi. Rihap projektin për të mbrojtur historikun.")}
}

export function stockPreview(files,namespace,signs){
 files.set("main.js","("+startStock.toString()+")("+JSON.stringify(namespace)+","+JSON.stringify(signs)+","+stockState.toString()+");");
 files.set("styles.css",files.get("styles.css")+"\nselect{padding:10px;border:1px solid #cbd5e1;border-radius:8px;min-height:44px}output{display:block;color:#164b64;padding:8px 0}li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 0}li span{flex:1 1 180px}li button:last-child{color:#134e4a;border-color:#99d6cb}");
}
