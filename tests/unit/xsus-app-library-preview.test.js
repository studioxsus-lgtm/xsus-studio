import {ledger,isLibrary,libraryPreview} from "../../assets/js/xsus-app/library-preview.js";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {it,expect} from "vitest";
import {JSDOM} from "jsdom";
const day="2026-12-22",book=["B","A","1"],loan=["L","B",day];
const spec=androidForms("Krijo aplikacion Android me faqe Libra (Titulli, Autori, Kopje:numër) dhe Huazime (Lexuesi, Libri, Afati:datë)");
it("rejects orphan loans, bad dates, duplicates, stock underflow and double returns",()=>{
 expect(isLibrary(spec)).toBe(true);
 const initial=ledger([book],[],day);
 for(const row of [["L","X",day],["L","B","2026-12-21"],["L","B","2027-02-29"]])
  expect(()=>initial.update(1,"save",-1,row)).toThrow();
 for(const row of [["b","Z","2"],["X","Z","1.5"],["X","Z","-1"]])
  expect(()=>initial.update(0,"save",-1,row)).toThrow();
 const rows=initial.update(1,"save",-1,loan);
 const active=ledger([book],rows,"2026-12-23");
 expect(active.stats).toEqual([0,1,1,0]);
 expect(()=>active.update(1,"save",-1,loan)).toThrow();
 expect(()=>active.update(0,"delete",0)).toThrow();
 expect(()=>active.update(0,"save",0,["B","A","0"])).toThrow();
 const closed=ledger([book],active.update(1,"return",0),day);
 expect(closed.stats).toEqual([1,0,0,1]);
 expect(()=>closed.update(1,"return",0)).toThrow();
 expect(()=>closed.update(0,"delete",0)).toThrow();
});
it("runs the generated preview, reloads local data and restores a returned copy",async()=>{
 const html='<h1>Libra</h1><nav><button>Libra</button><button>Huazime</button></nav><aside id="xsus-record-summary"></aside>'+spec.pages.map(p=>'<section data-section="'+p.id+'"><form>'+p.fields.map(f=>'<input name="'+f.id+'" type="'+f.type+'">').join("")+'<button type="submit">Add</button><button type="reset">Cancel</button></form><input type="search"><output></output><ul></ul></section>').join("");
 const files=new Map([["index.html",html],["styles.css",""]]);
 libraryPreview(files,"test");
 const {window:w}=new JSDOM(files.get("index.html"),{url:"https://preview.invalid/",runScripts:"outside-only"});
 try{
 const doc=w.document,forms=doc.forms;
 await w.eval(files.get("main.js"));
 function add(p,values){values.forEach((v,i)=>forms[p].elements[i].value=v);forms[p].requestSubmit()}
 add(0,book);
 expect(doc.querySelector("select").options.length).toBe(2);
 add(1,["Lexues","B","2099-12-20"]);
 expect(doc.querySelector("select").options.length).toBe(1);
 doc.body.innerHTML=files.get("index.html");
 await w.eval(files.get("main.js"));
 expect(doc.querySelector("aside").textContent).toContain("Kopje të lira: 0");
 doc.querySelectorAll("nav button")[1].click();
 doc.querySelector("section:nth-of-type(2) li button").click();
 doc.querySelector("section:nth-of-type(2) li button").click();
 expect(doc.querySelector("aside").textContent).toContain("Kopje të lira: 1");
 expect(doc.querySelector("aside").textContent).toContain("Kthyer: 1");
 }finally{w.close()}
});
