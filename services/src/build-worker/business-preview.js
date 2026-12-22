const specs={
 hotel:["Rezervime","Rezervo dhomën",["Klienti","Dhoma","Hyrja","Dalja"],["text","text","date","date"]],
 shop:["Inventar","Shto produkt",["Produkti","Kodi","Sasia","Çmimi (€)"],["text","text","number","number"]],
 gym:["Abonime","Shto anëtar",["Anëtari","Kodi","Abonimi","Skadimi"],["text","text","text","date"]],
 salon:["Takime","Rezervo takim",["Klienti","Specialisti","Data dhe ora","Minuta"],["text","text","datetime-local","number"]],
 garage:["Servis","Hap urdhër",["Klienti","Targa","Puna","Preventivi (€)"],["text","text","text","number"]]
};
export function businessPreview(ids){
 if(!ids.length||new Set(ids).size!==ids.length||!ids.every(id=>Object.hasOwn(specs,id)))throw Error("Invalid preview modules");
 const pages=ids.flatMap(id=>id==="shop"?[id,"sales"]:[id]);
 const title=ids[0]==="hotel"?"Hoteli":ids[0]==="salon"?"Salloni":ids[0]==="gym"?"Palestra":ids[0]==="garage"?"Servisi":"Dyqani";
 const labels=id=>id==="sales"?"Shitje":specs[id][0];
 function form(id){
  if(id==="sales")return "";
  const [,action,fields,types]=specs[id];
  return '<form>'+fields.map((label,i)=>'<label>'+label+'<input required maxlength="80" name="f'+i+'" type="'+types[i]+'" '+(types[i]==="number"?'min="0" step="'+(id==="salon"||i===2?"1":"0.01")+'"':'')+'></label>').join("")+'<button>'+action+'</button></form>';
 }
 const html='<!doctype html><html lang="sq"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><link rel="stylesheet" href="./styles.css"></head><body><main><header><small>XSUS APP</small><h1>'+title+'</h1><nav>'+pages.map(id=>'<button data-page="'+id+'">'+labels(id)+'</button>').join("")+'</nav></header><p role="status" id="notice"></p>'+pages.map(id=>'<section hidden data-section="'+id+'"><h2>'+labels(id)+'</h2><strong></strong>'+form(id)+'<input type="search" aria-label="Kërko te '+labels(id)+'" placeholder="Kërko…"><div class="rows"></div></section>').join("")+'</main><script src="./main.js"></script></body></html>';
 const css=`*{box-sizing:border-box}body{margin:0;background:#f2f6f7;color:#102c38;font:15px/1.45 system-ui,sans-serif}main{max-width:54rem;margin:auto;padding:14px}header{background:linear-gradient(125deg,#0b253d,#125863);padding:20px;color:white;border-radius:20px}small{letter-spacing:.18em;color:#9ceadd}h1,h2,p{margin:4px 0 12px}nav,article{display:flex;flex-wrap:wrap;gap:6px;align-items:center}button,input{font:inherit;min-height:44px;border-radius:12px;padding:9px 12px;border:1px solid #c6d6dc}button{background:#086458;color:white;cursor:pointer;font-weight:600;border:0}button:disabled{opacity:.45}nav button{background:#ffffff17;font-size:14px}nav [aria-current=page]{background:#aff5de;color:#073c3e}section{padding:16px;background:white;border-radius:18px}form{margin:14px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));align-items:end;gap:12px}label{min-width:0;font-size:14px;font-weight:600}input{display:block;width:100%;min-width:0;color:inherit;background:#f9fbfc;font-size:16px}article{border-top:1px solid #dae5e7;padding:14px 0}article span{flex:1 1 155px;overflow-wrap:anywhere;white-space:pre-line}strong,#notice{color:#086458}#notice{margin:12px 4px}#notice[data-error=true]{color:#a12727}.rows{margin-top:12px}`;
 return [{path:"index.html",content:html},{path:"styles.css",content:css},{path:"main.js",content:"("+run.toString()+")("+JSON.stringify(pages)+");"}];
}
function run(pages){
 const notice=document.getElementById("notice"),key="xsus-modules-v1";
 const report=(msg,error=false)=>{notice.textContent=msg;notice.dataset.error=String(error)};
 const euro=n=>(n/100).toFixed(2)+" €";
 const localDay=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
 let state=Object.fromEntries(pages.map(id=>[id,[]])),locked=false,temporary=false;
 try{
  let saved;
  try{saved=localStorage.getItem(key)}catch{temporary=true}
  if(saved!==null&&!temporary){
   const data=JSON.parse(saved);
   if(!pages.every(id=>Array.isArray(data[id])&&data[id].every(r=>Array.isArray(r)&&r.length===5)))throw Error();
   state=data;
  }
 }catch{locked=true;report("Të dhënat nuk u lexuan. Ndryshimet janë bllokuar.",true)}
 function commit(next){
  if(locked)return false;
  const raw=JSON.stringify(next);
  if(raw.length>42000){report("U arrit kufiri i parapamjes.",true);return false}
  try{if(!temporary)localStorage.setItem(key,raw)}catch{report("Ruajtja dështoi.",true);return false}
  state=next;render();report(temporary?"Vetëm për këtë sesion.":"Ndryshimi u regjistrua.");return true;
 }
 function add(id,values){
  let [a,b,c,d]=values;
  const rows=state[id],fail=msg=>{throw Error(msg)};
  if(values.some(x=>!x))fail("Plotëso të gjitha fushat.");
  if(id==="hotel"){
   if(c<localDay()||d<=c)fail("Kontrollo datat e hyrjes dhe daljes.");
   if(rows.some(r=>r[1].toLowerCase()===b.toLowerCase()&&c<r[3]&&r[2]<d))fail("Dhoma është e zënë për këto data.");
  }
  if(id==="salon"){
   const start=Date.parse(c);d=Number(d);
   if(!(start>Date.now())||!Number.isInteger(d)||d<5||d>480)fail("Zgjidh orë të ardhshme dhe 5–480 minuta.");
   if(rows.some(r=>r[4]!==2&&r[1].toLowerCase()===b.toLowerCase()&&start<Date.parse(r[2])+r[3]*60000&&Date.parse(r[2])<start+d*60000))fail("Specialisti është i zënë.");
  }
  if(id==="garage"){b=b.toUpperCase().replace(/[^A-Z0-9]/g,"");if(b.length<2||b.length>16||rows.some(r=>r[1]===b&&r[4]<3))fail("Targë e pavlefshme ose urdhër i hapur.");}
  if(["shop","gym"].includes(id)&&rows.some(r=>r[1].toLowerCase()===b.toLowerCase()))fail("Ky kod ekziston.");
  if(id==="gym"&&d<localDay())fail("Abonimi ka skaduar.");
  if(id==="shop"){c=Number(c);if(!Number.isInteger(c)||c<0||c>999999)fail("Sasi e pavlefshme.");}
  if(id==="shop"||id==="garage"){
   if(!/^[0-9]{1,6}([.][0-9]{1,2})?$/.test(d))fail("Çmim i pavlefshëm.");
   d=Math.round(Number(d)*100);
   if(id==="shop"&&(d<1||d>9999999))fail("Kontrollo çmimin.");
  }
  return commit({...state,[id]:[...rows,[a,b,c,d,0]]});
 }
 function render(){
  for(const section of document.querySelectorAll("section[data-section]")){
   const id=section.dataset.section,rows=state[id],list=section.querySelector(".rows");
   const q=section.querySelector('[type=search]').value.toLowerCase().trim();
   const summary={hotel:"Rezervime aktive ose të ardhshme: "+rows.filter(r=>r[3]>localDay()).length,
    shop:"Njësi në stok: "+(state.shop||[]).reduce((s,r)=>s+r[2],0),
    sales:"Shitur: "+rows.length+" · "+euro((state.sales||[]).reduce((s,r)=>s+r[3],0)),
    gym:"Anëtarë: "+rows.length,salon:"Në pritje: "+rows.filter(r=>!r[4]).length,garage:"Urdhra të hapur: "+rows.filter(r=>r[4]<3).length};
   section.querySelector("strong").textContent=summary[id];list.replaceChildren();
   rows.forEach(([a,b,c,d,n],i)=>{
    if(![a,b].join(" ").toLowerCase().includes(q))return;
    const card=document.createElement("article"),label=document.createElement("span");
    const detail=id==="hotel"?"Dhoma "+b+" · "+c+" → "+d:id==="shop"?b+" · "+euro(d)+" · Stok: "+c:id==="sales"?b+" · "+c+" · "+euro(d):id==="gym"?b+" · "+c+" · "+d+" · Hyrje: "+n:id==="salon"?b+" · "+c.replace("T"," ")+" · "+d+" min · "+["Në pritje","Përfunduar","Anuluar"][n]:b+" · "+c+" · "+euro(d)+" · "+["Pranuar","Në riparim","Gati","Dorëzuar"][n];
    label.textContent=a+"\n"+detail;card.append(label);
    const action=(title,fn,disabled=false)=>{const btn=document.createElement("button");btn.textContent=title;btn.disabled=disabled||locked;btn.onclick=fn;card.append(btn)};
    function update(x,y,z,extra={}){return commit({...state,...extra,[id]:rows.map((r,j)=>i===j?[a,b,x,y,z]:r)})}
    if(id==="hotel"&&d>localDay())action("Anulo",()=>commit({...state,hotel:rows.filter((_,j)=>j!==i)}));
    if(id==="shop"){
     action("Shit 1",()=>{if(c>0)update(c-1,d,n+1,{sales:[...state.sales,[a,b,localDay(),d,1]]})},c<1);
     action("+1 stok",()=>update(c+1,d,n),c>=999999);
    }
    if(id==="gym"){
     action("Hyrje",()=>update(c,d,n+1),d<localDay());
     action("+1 muaj",()=>{const x=new Date((d<localDay()?localDay():d)+"T00:00:00Z"),day=x.getUTCDate();x.setUTCMonth(x.getUTCMonth()+2,0);x.setUTCDate(Math.min(day,x.getUTCDate()));update(c,x.toISOString().slice(0,10),n)});
    }
    if(id==="garage"&&n<3)action(["Nis riparimin","Shëno gati","Dorëzo makinën"][n],()=>update(c,d,n+1));
    if(id==="salon"&&!n){action("Përfundo",()=>update(c,d,1));action("Anulo",()=>update(c,d,2))}
    list.append(card);
   });
   if(!list.childElementCount)list.textContent=q?"Nuk ka rezultate.":"Ende nuk ka regjistrime.";
  }
 }
 for(const section of document.querySelectorAll("section[data-section]")){
  const form=section.querySelector("form");
  if(form)form.onsubmit=e=>{e.preventDefault();try{if(add(section.dataset.section,Array.from(form.querySelectorAll("input"),el=>el.value.trim())))form.reset()}catch(err){report(err.message,true)}};
  section.querySelector('[type=search]').oninput=render;
 }
 for(const btn of document.querySelectorAll("nav button"))btn.onclick=()=>{
  for(const s of document.querySelectorAll("section[data-section]"))s.hidden=s.dataset.section!==btn.dataset.page;
  for(const b of document.querySelectorAll("nav button"))b.setAttribute("aria-current",b===btn?"page":"false");
  if(!locked)report(temporary?"Vetëm për këtë sesion.":"");
 };
 render();document.querySelector("nav button").click();
}
