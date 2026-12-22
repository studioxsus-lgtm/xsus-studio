export function financeMode(pages){
 if(!pages)return false;
 const profile="forms_v1:"+pages.map(p=>p.title+"("+p.fields.map(f=>f.label+":"+f.type).join(",")+")").join(";");
 return profile.toLowerCase()==="forms_v1:Fatura(Numri:text,Biznesi:text,Klienti:text,Përshkrimi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date)".toLowerCase();
}

export function report(data){
 const dues=new Map(),dates=new Map();
 let billed=0,paid=0,cost=0;
 const eur=n=>(n<0?"-":"")+Math.floor(Math.abs(n)/100)+"."+String(Math.abs(n)%100).padStart(2,"0")+" EUR";
 function cents(raw){
  if(!/^[0-9]{1,8}([.,][0-9]{1,2})?$/.test(raw))throw Error("Shuma kërkon deri 8 shifra dhe 2 dhjetore.");
  const [whole,fraction=""]=raw.split(/[.,]/);
  const n=Number(whole)*100+Number(fraction.padEnd(2,"0"));
  if(!n)throw Error("Shuma duhet të jetë pozitive.");
  return n;
 }
 function total(r){
  if(!/^[1-9][0-9]{0,2}$/.test(r[4]))throw Error("Sasia duhet të jetë 1–999.");
  return Number(r[4])*cents(r[5]);
 }
 data.forEach((rows,p)=>{
  if(!Array.isArray(rows)||rows.length>500)throw Error("Kufiri është 500 regjistrime për faqe.");
  for(const r of rows){
   if(!Array.isArray(r)||r.length!==(p?3:7)||!r.every(v=>typeof v==="string"&&v.trim()&&v.length<=72))throw Error("Plotëso të gjitha fushat.");
   const key=r[0].toLowerCase(),date=r.at(-1);
   if(!/^(?!0000)\d{4}-\d\d-\d\d$/.test(date)||isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error("Kontrollo datën.");
   if(!p){
    if(!/^[a-zA-Z0-9_-]{1,24}$/.test(r[0]))throw Error("Numri pranon 1–24 shkronja latine, shifra, - ose _.");
    if(dues.has(key))throw Error("Numri i faturës ekziston.");
    const amount=total(r);dues.set(key,amount);dates.set(key,date);billed+=amount;
   }else if(p===1){
    if(!dues.has(key))throw Error("Zgjidh faturën.");
    if(date<dates.get(key))throw Error("Pagesa është para faturës.");
    const amount=cents(r[1]);
    if(amount>dues.get(key))throw Error("Pagesa tejkalon detyrimin.");
    dues.set(key,dues.get(key)-amount);paid+=amount;
   }else cost+=cents(r[1]);
  }
 });
 return {billed,paid,cost,unpaid:billed-paid,profit:billed-cost,cash:paid-cost,dues,eur,cents,total};
}

// WinAnsi text encoded as hex keeps every PDF offset ASCII and prevents PDF operators in labels.
export function invoicePdf(row,model){
 const {eur,cents,total,dues}=model,amount=total(row),due=dues.get(row[0].toLowerCase());
 function hex(text){
  return Array.from(text,c=>{
   const n=c==="€"?128:c.codePointAt(0);
   if(n>255||n<32)throw Error("Për PDF në shfletues përdor alfabetin latin.");
   return n.toString(16).padStart(2,"0");
  }).join("");
 }
 let content="0.07 0.18 0.32 rg 0 720 595 122 re f\n";
 function line(x,y,size,text,bold=false,white=false){
  content+=(white?"1 1 1":"0.07 0.18 0.32")+" rg BT /"+(bold?"B":"R")+" "+size+" Tf "+x+" "+y+" Td <"+hex(text)+"> Tj ET\n";
 }
 line(40,789,13,"XSUS   /   FINANCA",true,true);
 line(40,747,22,"FATURA  "+row[0],true,true);
 let y=678;
 for(const [title,value] of [["DATA",row[6]],["BIZNESI",row[1]],["KLIENTI",row[2]],["PËRSHKRIMI",row[3]]]){
  line(40,y,10,title,true);y-=20;
  for(let i=0;i<value.length;i+=40){line(40,y,12,value.slice(i,i+40));y-=17}
  y-=16;
 }
 line(40,320,13,"Sasia   "+row[4]+"    ×    "+eur(cents(row[5])),true);
 content+="0.92 0.96 0.99 rg 34 145 527 140 re f\n";
 for(const [i,[name,n]] of [["Totali",amount],["Paguar",amount-due],["Detyrimi",due]].entries()){
  line(48,250-i*40,15,name,true);line(295,250-i*40,15,eur(n),true);
 }
 line(40,65,10,"Dokument i brendshëm · Pa TVSH · I pafiskalizuar");
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>",
  ...["Helvetica","Helvetica-Bold"].map(f=>"<< /Type /Font /Subtype /Type1 /BaseFont /"+f+" /Encoding /WinAnsiEncoding >>"),
  "<< /Length "+content.length+" >>\nstream\n"+content+"endstream"];
 let pdf="%PDF-1.4\n",xref="xref\n0 7\n0000000000 65535 f \n";
 objects.forEach((obj,i)=>{xref+=String(pdf.length).padStart(10,"0")+" 00000 n \n";pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n"});
 return pdf+xref+"trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n"+pdf.length+"\n%%EOF\n";
}

async function startFinance(namespace,compute,pdf){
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

 const select=document.createElement("select");
 select.name=inputs[1][0].name;select.required=true;
 inputs[1][0].replaceWith(select);inputs[1][0]=select;
 const live=document.createElement("strong");live.setAttribute("aria-live","polite");
 forms[0].querySelector("[type=submit]").before(live);
 function recalc(){
  const m=compute([[],[],[]]);
  try{live.textContent="Totali: "+m.eur(m.total(inputs[0].map(f=>f.value)))}
  catch{live.textContent="Totali: —"}
 }
 function lock(value){
  busy=value;
  sections.forEach(s=>s.querySelectorAll("input,button,select").forEach(el=>el.disabled=value));
 }
 function render(){
  const m=compute(data),money=m.eur;
  summary.replaceChildren();
  for(const [name,value] of [["Faturuar",m.billed],["Arkëtuar",m.paid],["Pa arkëtuar",m.unpaid],["Shpenzime",m.cost],["Rezultat para tatimit",m.profit],["Bilanci i arkës",m.cash]]){
   const el=document.createElement("span"),num=document.createElement("strong");
   num.textContent=money(value);el.append(name,num);summary.append(el);
  }
  const old=select.value;
  select.replaceChildren(new Option(m.unpaid?"Zgjidh faturën":"Nuk ka fatura të hapura",""));
  for(const r of data[0]){
   const n=m.dues.get(r[0].toLowerCase());
   if(n)select.add(new Option(r[0]+" · "+r[2]+" · "+money(n),r[0],false,r[0]===old));
  }
  sections.forEach((s,p)=>{
   const list=s.querySelector("ul");list.replaceChildren();
   for(const r of data[p]){
    if(!r.join(" ").toLowerCase().includes(search[p].value.toLowerCase()))continue;
    const li=document.createElement("li"),label=document.createElement("span");
    label.textContent=r[0]+" · "+r.at(-1)+" · ";li.append(label);
    if(p)label.textContent+=money(m.cents(r[1]));
    else{
     label.textContent+=r[2]+" · "+r[3]+" · "+money(m.total(r))+" · Mbeten "+money(m.dues.get(r[0].toLowerCase()));
     const b=document.createElement("button");b.type="button";b.textContent="Ruaj PDF";
     b.onclick=()=>{
      try{
       const url=URL.createObjectURL(new Blob([pdf(r,m)],{type:"application/pdf"}));
       const a=document.createElement("a");a.href=url;a.download="Fatura-"+r[0]+".pdf";document.body.append(a);a.click();a.remove();
       setTimeout(()=>URL.revokeObjectURL(url),30000);
      }catch(e){messages[0].textContent=e.message}
     };
     li.append(b);
    }
    list.append(li);
   }
  });
 }
 async function save(p){
  if(busy)return;
  const row=inputs[p].map(f=>f.value.trim()),next=data.slice();
  if(row.at(-1)>today()){messages[p].textContent="Data nuk mund të jetë në të ardhmen.";return}
  next[p]=[row,...data[p]];
  try{compute(next)}catch(e){messages[p].textContent=e.message;return}
  if(!remote&&JSON.stringify(next).length>43000){messages[p].textContent="Kufiri i ruajtjes në parapamje.";return}
  lock(true);
  try{
   if(remote){
    const result=await exchange(ids[p],"save",{rows:next[p],revision:revisions[p]});
    revisions[p]=result.revision;
   }else localStorage.setItem(keys[p],JSON.stringify(next[p]));
   data=next;forms[p].reset();search[p].value="";render();messages[p].textContent="U ruajt.";lock(false);
  }catch{messages[p].textContent="Ruajtja dështoi. Rihap projektin."}
 }
 forms[0].oninput=recalc;forms[0].onreset=()=>queueMicrotask(recalc);recalc();
 nav.forEach((button,p)=>{
  button.onclick=()=>sections.forEach((s,j)=>{s.hidden=p!==j;nav[j].setAttribute("aria-pressed",String(p===j))});
  inputs[p].forEach((f,j)=>{
   if(f.type==="date"){f.defaultValue=today();f.max=today()}
   if(f.type==="number"){f.min=j===4?"1":"0.01";f.step=j===4?"1":"0.01";f.max=j===4?"999":"99999999.99"}
   if(f.type==="text")f.maxLength=72;
  });
  forms[p].querySelector("[type=submit]").textContent="Regjistro";
  forms[p].onsubmit=e=>{e.preventDefault();save(p)};
  search[p].oninput=render;
 });
 nav[0].click();lock(true);
 try{
  data=await Promise.all(ids.map(async(id,p)=>{
   const r=remote?await exchange(id,"read"):{rows:JSON.parse(localStorage.getItem(keys[p])||"[]")};
   revisions[p]=r.revision;return r.rows;
  }));
  render();lock(false);
 }catch{messages.forEach(m=>m.textContent="Leximi dështoi. Rihap projektin për të mbrojtur të dhënat.")}
}

export function financePreview(files,namespace){
 files.set("index.html",files.get("index.html").replace(/<h1>[^<]*<\/h1>/,"<h1>Financa</h1><small>EUR · Regjistër i brendshëm pa TVSH</small>"));
 files.set("main.js","("+startFinance.toString()+")("+JSON.stringify(namespace)+","+report.toString()+","+invoicePdf.toString()+");");
 files.set("styles.css",files.get("styles.css")+"\nselect{padding:10px;border:1px solid #cbd5e1;border-radius:8px;min-height:44px}output{display:block;color:#164b64;padding:8px 0}li{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 0}li span{flex:1 1 180px}li button:last-child{color:#134e4a;border-color:#99d6cb}#xsus-record-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}#xsus-record-summary span{font-size:13px;font-weight:400;overflow-wrap:anywhere}#xsus-record-summary strong{display:block;font-size:16px;margin-top:5px;color:#114964}header{background:linear-gradient(115deg,#112c46,#076756)}");
}
