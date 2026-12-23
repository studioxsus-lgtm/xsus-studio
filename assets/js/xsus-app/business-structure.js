// This function runs inside the isolated preview. All amounts come from report().
function organize({host,data,m,nav,make,btn}){
 const css=getComputedStyle(document.body);
 const option=name=>css.getPropertyValue("--xs-"+name).trim();
 const view=option("view");
 if(!view)return;
 if(option("nav")==="side"&&!document.querySelector(".xs-trigger")){
  const bar=nav[0].parentNode,dialog=make("dialog","xs-drawer");
  const open=btn("☰  Menu","xs-trigger",()=>dialog.showModal());
  open.setAttribute("aria-haspopup","dialog");
  dialog.setAttribute("aria-label","Navigimi");
  const close=btn("Mbyll ×","quiet",()=>dialog.close());
  bar.before(dialog);dialog.append(close,bar);
  const header=document.querySelector("header");
  if(header)header.prepend(open);else dialog.before(open);
  for(const tab of nav)tab.addEventListener("click",()=>{if(dialog.open)dialog.close()});
  dialog.addEventListener("click",event=>{if(event.target===dialog&&event.clientX>dialog.getBoundingClientRect().right)dialog.close()});
 }
 const tiles=host.querySelector(".tiles"),title=host.firstElementChild;
 if(view==="insights"){
  const chart=make("div","xs-chart");
  chart.append(make("h3","","Financat · Gjithë periudha"));
  const peak=Math.max(1,m.billed,m.paid,m.cost);
  for(const [label,value] of [["Faturuar",m.billed],["Arkëtuar",m.paid],["Shpenzime",m.cost]]){
   const line=make("div","line");
   line.append(make("span","",label),make("b","",m.eur(value)));
   const bar=make("div","xs-track"),fill=make("div","xs-fill");
   fill.style.width=(100*value/peak)+"%";bar.append(fill);chart.append(line,bar);
  }
  const h=title.querySelector("h2");
  if(h&&host.querySelector(".calendar")){
   host.querySelector(".calendar").before(make("h3","xs-sub",h.textContent));
   h.textContent="Përmbledhje";
  }
  title.after(chart);
 }
 if(view==="catalog"){
  const filter=host.querySelector(".lookup");
  const heading=(filter||tiles).previousElementSibling;
  const group=make("div","xs-catalog");
  group.append(heading);if(filter)group.append(filter);group.append(tiles);
  title.after(group);
 }
 if(option("layout")==="table"&&data[3].length){
  const line=make("div","xs-columns");
  for(const label of ["Emri",["servis","restorant"].includes(document.body.dataset.sector)?"Kodi":"Gjendja","Çmimi"])line.append(make("span","",label));
  tiles.before(line);
 }
}

// Upgrade older generated dashboards only in the assembled preview, preserving their data key.
export function withStructure(source){
 const marker="host.append(grid);paint();";
 if(!source.includes(marker)||!source.includes("Kalendari i dhomave")||source.includes("function organize("))return source;
 return source.replace(marker,()=>marker+"("+organize.toString()+")({host,data,m,nav,make,btn});");
}
