// @vitest-environment jsdom
import {it,expect} from "vitest";
import {generateWorkerStaticPreview} from "../../services/src/build-worker/static-preview-build.js";
it("preserves hotel reservations, inventory and completed sales in the same preview",()=>{
 const {files}=generateWorkerStaticPreview({name:"[XSUS modules hotel+shop] Krijo aplikacion Android për hotel me rezervime, inventar dhe shitje"});
 const src=path=>files.find(f=>f.path===path).content;
 const get=q=>document.querySelector(q);
 function open(){
  document.body.innerHTML=new DOMParser().parseFromString(src("index.html"),"text/html").body.innerHTML;
  new Function(src("main.js"))();
 }
 function submit(id,values){
  const form=get('[data-section="'+id+'"] form');
  form.querySelectorAll("input").forEach((el,i)=>el.value=values[i]);
  form.dispatchEvent(new Event("submit",{cancelable:true}));
 }
 localStorage.clear(); open();
 expect(document.body.textContent).not.toContain("Booking Manager");
 submit("hotel",["Besa","101","2099-01-01","2099-01-04"]);
 submit("hotel",["Arti","101","2099-01-03","2099-01-05"]);
 expect(get("#notice").textContent).toContain("e zënë");
 get('[data-page="shop"]').click();
 submit("shop",["Ujë","U1","1","2.50"]);
 get('[data-section="shop"] article button').click();
 expect(get('[data-section="shop"] article button').disabled).toBe(true);
 open();
 expect(get('[data-section="hotel"]').textContent).toContain("Besa");
 expect(get('[data-section="shop"]').textContent).toContain("Stok: 0");
 get('[data-page="sales"]').click();
 expect(get('[data-section="sales"]').hidden).toBe(false);
 expect(get('[data-section="sales"] strong').textContent).toContain("2.50 €");
 localStorage.clear();
});
it("handles all 31 module selections without silently adding unrequested pages",()=>{
 const ids=["hotel","shop","gym","salon","garage"];
 for(let mask=1;mask<32;mask++){
  const chosen=ids.filter((_,i)=>mask&(1<<i));
  const html=generateWorkerStaticPreview({name:"[XSUS modules "+chosen.join("+")+"]"}).files.find(f=>f.path==="index.html").content;
  for(const id of [...ids,"sales"])expect(html.includes('data-section="'+id+'"')).toBe(chosen.includes(id==="sales"?"shop":id));
 }
});