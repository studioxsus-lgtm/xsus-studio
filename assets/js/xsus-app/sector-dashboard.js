// Standalone runtime embedded into the generated files, with no external assets.
export function sectorDashboard({kind,shop,nav,forms,inputs,sections,summary,today,namespace}){
 const key=shop?"dyqan":kind;
 const hotel=key==="hotel",clinic=key==="klinikë",food=key==="restorant",garage=key==="servis";
 const config={
  hotel:["Hoteli","Recepsioni","Dhoma","Rezervo","Shto dhomë","Kalendari i dhomave"],
  "klinikë":["Klinika","Konsultat","Specialistë","Cakto termin","Shto specialist","Agjenda e ditës"],
  restorant:["Restoranti","Salla","Menu","Porosit","Shto në menu","Tavolinat dhe porositë"],
  servis:["Servisi","Punishtja","Shërbime","Hap punë","Shto shërbim","Punët në servis"],
  dyqan:["Dyqani","Pika e shitjes","Produkte","Shporta","Shto produkt","Katalogu i produkteve"]
 }[key];
 if(!config)return ()=>{};
 const icons={
  hotel:"M3 21h18M5 21V4h14v17M9 21v-5h6v5M9 8h1m4 0h1m-6 4h1m4 0h1",
  "klinikë":"M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z",
  restorant:"M3 18h18M2 21h20M4 16a8 8 0 0 1 16 0M12 8V5m-2 0h4",
  servis:"M3 17v-6l3-6h12l3 6v6H3ZM3 11h18M6 17v3m12-3v3M6 14h2m8 0h2",
  dyqan:"M4 8h16l1 13H3ZM8 10V6a4 4 0 1 1 8 0v4",
  arrow:"M5 12h14m-6-6 6 6-6 6",plus:"M12 5v14M5 12h14",back:"M15 5l-7 7 7 7",next:"M9 5l7 7-7 7",
  cash:"M2 6h20v12H2ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",receipt:"M6 3h12v18l-3-2-3 2-3-2-3 2ZM9 8h6m-6 4h6",
  calendar:"M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2",
  bed:"M3 6v14m18-6v6M3 16h18v-4a2 2 0 0 0-2-2h-7v6M8 10a2 2 0 1 1 0 4 2 2 0 1 1 0-4",
  parcel:"M3 7l9-4 9 4v10l-9 4-9-4ZM3 7l9 4 9-4m-9 4v10",
  user:"M5 21a7 7 0 0 1 14 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0"
 };
 const make=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e};
 function icon(name){
  const ns="http://www.w3.org/2000/svg",s=document.createElementNS(ns,"svg"),p=document.createElementNS(ns,"path");
  for(const [k,v] of Object.entries({viewBox:"0 0 24 24",width:"20",height:"20",fill:"none",stroke:"currentColor","stroke-linecap":"round","stroke-linejoin":"round","stroke-width":"1.7","aria-hidden":"true"}))s.setAttribute(k,v);
  p.setAttribute("d",icons[name]);s.append(p);return s;
 }
 function btn(title,cls,fn,glyph){
  const e=make("button",cls);e.type="button";e.onclick=fn;if(glyph)e.append(icon(glyph));if(title)e.append(title);return e;
 }
 const body=document.body;body.dataset.sector=key;
 document.title=config[0]+" · XSUS";
 const header=document.querySelector("header");
 if(header){
  const mark=make("div","mark");mark.append(icon(key));
  const title=make("div","brand");title.append(make("small","","XSUS   /   "+config[1].toUpperCase()),make("h1","",config[0]));
  const currency=make("span","currency","EUR");header.replaceChildren(mark,title,currency);
 }
 const host=make("div","dashboard"),aside=summary.closest("aside")||summary;
 aside.before(host);
 const details=make("details","moneybox"),head=make("summary","moneyhead");
 aside.before(details);details.append(head,aside,make("small","notice","Regjistër i brendshëm · EUR · Pa TVSH"));
 const dateText=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 let date=today(),data,m,term="",limit=8,archived=false,active=3;
 const months="Janar Shkurt Mars Prill Maj Qershor Korrik Gusht Shtator Tetor Nëntor Dhjetor".split(" ");
 const days=["Die","Hën","Mar","Mër","Enj","Pre","Sht"];
 const shift=n=>{const d=new Date(date+"T12:00:00");d.setDate(d.getDate()+n);return d};
 const jump=(p)=>{nav[p].click();if(window.scrollTo)window.scrollTo(0,0)};
 const focusInput=f=>{f.focus();f.scrollIntoView?.({block:"center"})};
 function pick(row){
  jump(0);
  const fields=inputs[0];fields[3].value=row[0];
  if(hotel||clinic)fields[4].value=date;
  if(hotel)fields[5].value=dateText(shift(1));
  if(shop||food||garage)fields[4].value="1";
  fields[3].dispatchEvent(new Event("change",{bubbles:true}));
  fields[3].dispatchEvent(new Event("input",{bubbles:true}));
  if(shop)updateCart();
  focusInput(fields[0]);
 }
 const resource=sections[3];resource.classList.add("resource");
 const formTitle=resource.querySelector("h2");if(formTitle)formTitle.textContent=config[4];
 const toggleForm=show=>{forms[3].hidden=!show;if(formTitle)formTitle.hidden=!show};
 toggleForm(false);
 forms[3].addEventListener("reset",()=>{toggleForm(false);window.scrollTo?.(0,0)});
 const add=()=>{toggleForm(true);focusInput(inputs[3][0])};
 const more=()=>btn("Shfaq më shumë","quiet",()=>{limit+=8;draw()});
 let cart;
 function updateCart(){
  if(!shop||!m)return;
  const f=inputs[0],code=f[3].value,item=data[3].find(r=>r[0]===code),left=m.stock.get(code.toLowerCase())||0;
  cart.replaceChildren(make("strong","",item?item[1]:"Zgjidh produktin"));
  if(!item)return;
  const qty=Number(f[4].value)||0;
  const step=n=>{f[4].value=String(Math.max(1,Math.min(left,999,qty+n)));f[4].dispatchEvent(new Event("input",{bubbles:true}))};
  const minus=btn("−","square",()=>step(-1)),plus=btn("+","square",()=>step(1));
  minus.disabled=qty<=1;plus.disabled=qty>=Math.min(left,999);
  cart.append(minus,make("b","",String(qty)),plus,make("span","",qty>=1&&qty<=left&&Number.isInteger(qty)?m.eur(qty*m.cents(item[3])):"Kontrollo sasinë"));
 }
 if(shop){
  cart=make("div","basket");forms[0].before(cart);
  forms[0].addEventListener("input",updateCart);forms[0].addEventListener("change",updateCart);
  forms[0].addEventListener("reset",()=>queueMicrotask(updateCart));
 }
 const labels=food?["Porositur","Në përgatitje","Gati","Shërbyer"]:["Pranuar","Në punë","Gati","Dorëzuar"];
 function stage(r){
  try{const v=Number(localStorage.getItem(namespace+":stage:"+r[0]));return Number.isInteger(v)&&v>=0&&v<=3?v:0}catch{return 0}
 }
 function advance(r,step){
  try{localStorage.setItem(namespace+":stage:"+r[0],String(step));draw()}
  catch{host.prepend(make("p","warning","Ndryshimi nuk u ruajt."))}
 }
 function draw(){
  if(!data)return;
  host.replaceChildren();
  const catalog=data[3],events=data[0],d=shift(0);
  const scheduled=hotel?events.filter(r=>r[4]<=date&&date<r[5]):clinic?events.filter(r=>r[4]===date).sort((a,b)=>a[5].localeCompare(b[5])):[];
  const occupied=new Set(scheduled.map(r=>r[3].toLowerCase()));
  const title=make("div","line");
  title.append(make("h2","",config[5]),btn(config[4],"primary",add,"plus"));host.append(title);
  if(hotel||clinic){
   const calendar=make("div","calendar"),bar=make("div","line");
   const move=n=>{date=dateText(shift(n));draw()};
   const back=btn("","square",()=>move(-7),"back"),next=btn("","square",()=>move(7),"next");
   back.setAttribute("aria-label","Java paraardhëse");next.setAttribute("aria-label","Java tjetër");
   const picker=make("input","datejump");picker.type="date";picker.value=date;picker.setAttribute("aria-label","Zgjidh datën");
   picker.onchange=()=>{if(picker.value){date=picker.value;draw()}};
   const month=make("label","month");month.append(icon("calendar"),months[d.getMonth()]+" "+d.getFullYear(),picker);
   picker.onclick=()=>{try{picker.showPicker?.()}catch{}};
   bar.append(month,btn("Sot","quiet",()=>{date=today();draw()}),back,next);calendar.append(bar);
   const week=make("div","week");
   for(let i=0;i<7;i++){
    const current=shift(i-((d.getDay()+6)%7)),value=dateText(current);
    const day=btn("","day",()=>{date=value;draw()});
    day.setAttribute("aria-label",value);day.setAttribute("aria-pressed",String(value===date));
    day.append(make("small","",days[current.getDay()]),make("b","",current.getDate()));
    if(events.some(r=>hotel?r[4]<=value&&value<r[5]:r[4]===value))day.classList.add("marked");
    week.append(day);
   }
   calendar.append(week);host.append(calendar);
  }
  const metrics=make("div","metrics"),queue=(food||garage)?events.filter(r=>stage(r)<3):[];
  const rows=hotel?[["Të lira",catalog.length-occupied.size],["Të zëna",occupied.size],["Dhoma",catalog.length]]:
   clinic?[["Termine",scheduled.length],["Specialistë",catalog.length],["Të angazhuar",occupied.size]]:
   shop?[["Produkte",catalog.length],["Në stok",[...m.stock.values()].reduce((a,b)=>a+b,0)],["Pa stok",[...m.stock.values()].filter(n=>!n).length]]:
   [[food?"Aktive":"Në servis",queue.length],["Gati",queue.filter(r=>stage(r)===2).length],[food?"Shërbyer":"Dorëzuar",events.length-queue.length]];
  for(const [name,value] of rows){const stat=make("div","stat");stat.append(make("small","",name),make("strong","",value));metrics.append(stat)}
  host.append(metrics);
  if(clinic){
   const agenda=make("div","agenda");
   if(!scheduled.length)agenda.append(make("p","muted","Asnjë termin për këtë datë."));
   for(const r of scheduled.slice(0,limit)){
    const slot=make("div","slot");slot.append(make("b","",r[5]+" – "+r[6]),make("span","",r[2]+" · "+r[3]));agenda.append(slot);
   }
   host.append(agenda);if(scheduled.length>limit)host.append(more());
  }
  if(food||garage){
   const line=make("div","line");line.append(make("h3","",archived?"Historiku":food?"Porositë aktive":"Riparime aktive"),btn(archived?"Aktive":"Historiku","quiet",()=>{archived=!archived;draw()}));host.append(line);
   const list=archived?events.filter(r=>stage(r)===3):queue;
   if(!list.length)host.append(make("p","muted",archived?"Historiku është bosh.":food?"Nuk ka porosi aktive.":"Nuk ka riparime aktive."));
   for(const r of list.slice(0,limit)){
    const card=make("article","ticket"),line=make("div","line"),v=stage(r);
    line.append(make("b","",(food?"Tavolina ":"Targa ")+r[5]),make("small","pill",labels[v]));
    card.append(line,make("p","",r[4]+(food?" × ":" orë · ")+r[3]+" · "+r[0]));
    const actions=make("div","line");
    if(v>0)actions.append(btn("Kthe","quiet",()=>advance(r,v-1)));
    if(v<3)actions.append(btn(labels[v+1]+" →","primary",()=>advance(r,v+1)));
    card.append(actions);host.append(card);
   }
   if(list.length>limit)host.append(more());
  }
  const heading=make("div","line");heading.append(make("h3","",config[2]),make("small","muted",catalog.length+" gjithsej"));host.append(heading);
  const grid=make("div","tiles");
  function paint(){
   grid.replaceChildren();
   const filtered=catalog.filter(r=>r.slice(0,2).join(" ").toLowerCase().includes(term.toLowerCase()));
   for(const r of filtered.slice(0,limit)){
    const id=r[0].toLowerCase(),used=occupied.has(id),left=m.stock.get(id);
    const card=btn("","tile",()=>pick(r)),line=make("div","line");
    const symbol=make("span","symbol");symbol.append(icon(hotel?"bed":clinic?"user":shop?"parcel":key));
    const status=hotel?used?"Zënë":"E lirë":clinic?scheduled.filter(x=>x[3].toLowerCase()===id).length+" termine":shop?"Stok "+left:r[0];
    line.append(symbol,make("small","pill",status));
    card.append(line,make("b","",r[1]),make("small","",(hotel||clinic||shop?r[0]+" · ":"")+m.eur(m.cents(r.at(-1)))+(hotel?" / natë":garage?" / orë":"")));
    card.disabled=(hotel&&used)||left===0||((hotel||clinic)&&date<today());
    if(!card.disabled)card.append(make("span","cta",config[3]+" →"));
    grid.append(card);
   }
   if(!filtered.length){
    const empty=make("div","empty");empty.append(icon(hotel?"bed":clinic?"user":shop?"parcel":key),make("b","",catalog.length?"Nuk u gjet asnjë rezultat.":"Shto regjistrimin e parë"));
    if(!catalog.length)empty.append(make("small","",["Kodi","Emri",hotel?"Çmimi për natë":clinic?"Tarifa":shop?"Stoku · Çmimi":garage?"Çmimi për orë":"Çmimi"].join(" · ")));
    grid.append(empty);
   }
   if(filtered.length>limit)grid.append(more());
  }
  if(catalog.length>4){const filter=make("input","lookup");filter.type="search";filter.placeholder="Kërko në katalog";filter.value=term;filter.oninput=()=>{term=filter.value;paint()};host.append(filter)}
  host.append(grid);paint();
 }
 nav.forEach((b,p)=>{
  const title=p===3?config[2]:b.textContent;
  b.replaceChildren(icon(p===3?key:p===0?(hotel||clinic?"calendar":"receipt"):p===1?"cash":p===2?"receipt":"parcel"),make("span","",title));
  b.addEventListener("click",()=>{active=p;host.hidden=p!==3;details.open=p===1||p===2;if(shop)updateCart()});
 });
 return (values,model)=>{
  data=values;m=model;host.hidden=active!==3;
  head.textContent="Financat  ·  "+m.eur(m.paid)+" arkëtuar";
  draw();if(shop)updateCart();
 };
}

export const dashboardCss="body[data-sector]{--a:#125b53;--ink:#132e31;--bg:#f4f6f5;--tint:#e1f3eb;--dark:#103e40;--fade:#66807c;--edge:#dce6e3;--round:16px;margin:0;color:var(--ink);background:var(--bg);font:15px/1.35 system-ui,sans-serif}\nbody[data-sector=\"klinikë\"]{--a:#285fbd;--tint:#e1eeff;--bg:#f1f6fc;--dark:#152f66;--ink:#162948;--fade:#526c8d;--edge:#d7e3ef;--round:21px}\nbody[data-sector=\"restorant\"]{--a:#a33c23;--tint:#ffebdb;--bg:#faf5eb;--dark:#632116;--ink:#411c16;--fade:#875e50;--edge:#ecdaca;--round:13px}\nbody[data-sector=\"servis\"]{--a:#5f3b9a;--tint:#ece6ff;--bg:#f4f4fa;--dark:#231f36;--ink:#252238;--fade:#68627c;--edge:#deddea;--round:7px}\nbody[data-sector=\"dyqan\"]{--a:#2156ae;--tint:#e2edff;--bg:#f4f6fc;--dark:#15274b;--ink:#14264b;--fade:#566481;--edge:#dbe1ef}\n[data-sector] :is(button,input,select){font:inherit;min-width:0;max-width:100%;border:1px solid var(--edge);border-radius:11px}\n[data-sector] button{cursor:pointer;min-height:42px;font-size:14px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:6px;line-height:1.25;color:var(--a);background:white;padding:9px 13px}\n[data-sector] button:hover{filter:brightness(.968)}\n[data-sector] button:focus-visible{outline:3px solid #e6a544;outline-offset:2px}\n[data-sector] :is(input,select){padding:11px;background:white;color:var(--ink);font-size:16px;width:100%;height:46px}\n[data-sector] button svg{flex:none}\n[data-sector] header{background:radial-gradient(ellipse at 98% 0%,#ffffff18,transparent 58%),linear-gradient(112deg,var(--dark),var(--a));padding:21px max(16px,calc((100% - 1024px)/2));overflow:hidden;position:relative;display:flex;align-items:center;gap:13px;color:white}\n[data-sector] header:after{position:absolute;content:\"\";height:280px;width:280px;right:2%;top:30px;border-radius:50%;box-shadow:0 0 0 14px #ffffff0a,0 0 0 30px #ffffff0a,0 0 0 48px #ffffff0a,0 0 0 69px #ffffff0a,0 0 0 90px #ffffff0a;pointer-events:none}\n.mark{border:1px solid #ffffff50;background:#ffffff13;display:grid;place-items:center;width:49px;height:49px;border-radius:15px}\n.mark svg{width:29px;height:29px}\n.brand small,.currency{font-size:10px;font-weight:700;letter-spacing:1.65px;color:#ffffffda}\n.currency{margin-left:auto;border:1px solid #ffffff40;border-radius:40px;padding:5px 10px}\n[data-sector] header h1{font-size:27px;line-height:1.1;margin:2px 0}\n[data-sector=\"hotel\"] header h1,[data-sector=\"restorant\"] header h1{font: bold 31px/1.05 Georgia,serif}\n[data-sector] nav{display:flex;flex-wrap:nowrap;max-width:none;padding:0 max(6px,calc((100% - 1024px)/2));gap:0;position:sticky;top:0;background:white;z-index:5;box-shadow:0 1px 0 var(--edge)}\n[data-sector] nav button{border:0;border-bottom:3px solid transparent;border-radius:0;color:var(--fade);background:white;flex:1 1 0;min-width:0;min-height:59px;font-size:13px;padding:10px 0 7px}\n[data-sector] nav button:nth-child(4){order:-1}\n[data-sector] nav button[aria-pressed=true]{color:var(--a);border-color:var(--a);background:white;outline:none}\n[data-sector] nav button:focus-visible{outline:2px solid var(--a);outline-offset:-3px}\n[data-sector] main{padding:18px 14px 80px;max-width:1052px;display:block;margin:auto}\n[data-sector] :is(h2,h3,p){margin:0;line-height:1.3}\n[data-sector] h2{font-size:20px;letter-spacing:-.55px}\n[data-sector] h3{font-size:17px}\n[data-sector] .line{display:flex;align-items:center;justify-content:space-between;gap:8px}\n.dashboard{display:grid;gap:15px;margin-bottom:16px}\n[data-sector] .primary,[data-sector] form button[type=submit]{background:var(--a);color:white;border:0;border-radius:11px}\n[data-sector] .primary{flex:none;font-size:13px;padding:10px 12px}\n[data-sector] .quiet{color:var(--a);background:var(--tint);border:0}\n[data-sector] .square{padding:6px;min-width:36px;min-height:36px}\n.calendar,.stat,.tile,.ticket,.agenda,.moneybox,.basket,[data-sector] main section{background:white;border:1px solid var(--edge);border-radius:var(--round);box-shadow:0 3px 7px #263f5705;padding:14px}\n.calendar .line{justify-content:flex-end}\n[data-sector] .month{position:relative;margin-right:auto;border:0;padding:0;background:white;min-height:36px}\n[data-sector] .datejump{opacity:0;position:absolute;inset:0;width:100%;height:100%;padding:0;cursor:pointer}\n.week{margin-top:11px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}\n[data-sector] .day{font-size:16px;background:var(--bg);color:var(--ink);border:0;display:grid;gap:3px;padding:8px 0 6px}\n.day small{font-weight:500;opacity:.86;font-size:11px}\n.day:after{content:\"\";border-radius:50%;width:4px;height:4px;margin:auto}\n.day.marked:after{background:currentColor}\n[data-sector] .day[aria-pressed=true]{background:var(--a);color:white}\n.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n.stat{display:flex;flex-direction:column;justify-content:space-between;gap:3px;padding:12px}\n.stat:first-child{background:var(--tint);border-color:var(--tint);color:var(--a)}\n.stat small,.muted,.tile small,.notice{font-size:12px;color:var(--fade)}\n.stat small{font-weight:550;overflow-wrap:anywhere}\n.stat strong{font-size:25px;line-height:1.1;letter-spacing:-.8px}\n.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(158px,100%),1fr));gap:10px}\n[data-sector] .tile{display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:9px;padding:14px;color:var(--ink);border-radius:var(--round);line-height:1.25;overflow-wrap:anywhere}\n.tile .line{width:100%}\n.tile b{font-size:16px}\n.tile .cta{margin-top:auto;color:var(--a);font-size:13px}\n.symbol{width:32px;height:32px;background:var(--tint);color:var(--a);border-radius:10px;display:grid;place-items:center}\n[data-sector] .pill{color:var(--a);font-size:11px;font-weight:650;background:var(--tint);padding:5px 8px;border-radius:30px}\n[data-sector] .tile:disabled{opacity:1;color:var(--fade);cursor:default}\n.tile:disabled .pill{background:#ffeadc;color:#98411b}\n.empty{grid-column:1/-1;border-radius:var(--round);border:1px dashed var(--edge);background:white;display:grid;place-items:center;gap:6px;padding:22px}\n.empty svg{width:30px;height:30px;color:var(--a)}\n.empty small{color:var(--fade)}\n[data-sector=\"klinikë\"] .tiles,[data-sector=\"servis\"] .tiles{grid-template-columns:repeat(auto-fill,minmax(min(275px,100%),1fr))}\n[data-sector=\"klinikë\"] .symbol{border-radius:50%}\n[data-sector=\"servis\"] .ticket{border-left:5px solid var(--a)}\n[data-sector=\"restorant\"] .ticket{border-style:dashed}\n.ticket p,.slot{padding:10px 0}\n.slot{display:flex;gap:10px;border-left:3px solid var(--a);padding-left:10px}\n.slot b{color:var(--a)}\n.agenda,.basket{display:grid;gap:6px}\n.basket{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;background:var(--tint);margin:12px 0}\n.moneybox{margin:0 0 15px;padding:0 12px}\n.moneyhead{cursor:pointer;padding:15px 3px;color:var(--a);font-weight:650;font-size:14px}\n.notice{display:block;margin-bottom:12px}\n[data-sector] .resource:has(form[hidden]),[data-sector] .resource :is(ul,h3,input[type=search]){display:none}\n[data-sector] form{background:transparent;padding:16px 0 0;gap:14px}\n[data-sector] form label{gap:7px;font-size:13px}\n[data-sector] form button{min-height:46px}\n[data-sector] section h3{margin:18px 0 10px}\n[data-sector] ul{list-style:none;padding:0}\n[data-sector] li{border-top:1px solid var(--edge)}\n[data-sector] [hidden]{display:none!important}\n@media(max-width:620px){\n[data-sector] nav button{flex-direction:column;font-size:clamp(10px,2.95vw,13px);line-height:1;gap:6px}\n[data-sector] .line h2{font-size:18px}\n[data-sector] .primary{font-size:12px;padding:9px}\n[data-sector] .primary svg{width:16px}\n[data-sector] .stat{padding:10px}\n[data-sector] main{padding:15px 12px 75px}\n[data-sector] .calendar{padding:11px}\n[data-sector] .calendar .line{gap:5px}\n[data-sector] .calendar button{font-size:13px}\n[data-sector] .week .day{font-size:15px}\n}\n@media(max-width:360px){[data-sector] .tiles{grid-template-columns:1fr}[data-sector] .month svg{display:none}}\n";
