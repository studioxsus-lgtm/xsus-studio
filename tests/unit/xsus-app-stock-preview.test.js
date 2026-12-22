import {stockRules,stockPreview,stockState} from "../../assets/js/xsus-app/stock-preview.js";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {it,expect} from "vitest";
import {JSDOM} from "jsdom";
const goals=["Krijo aplikacion Android me faqe Artikuj (Kodi, Emri, Stok:numër) dhe Hyrje (Kodi, Sasia:numër, Data:datë) dhe Dalje (Kodi, Sasia:numër, Data:datë)","Krijo aplikacion Android me faqe Produkte (Kodi, Emri, Stok:numër) dhe Shitje (Kodi, Sasia:numër, Data:datë)"];
const day="2026-01-01";
it("validates the complete relation, quantities, dates and unique keys",()=>{
 const rules=g=>stockRules(androidForms(g).pages);
 expect(rules(goals[0])).toEqual([0,1,-1]);
 expect(rules(goals[1])).toEqual([0,-1]);
 expect(rules(goals[0].replace("Kodi","Barkodi"))).toBeNull();
 expect(rules(goals[0].replace("Dalje","Shënime"))).toBeNull();
 const products=[["A","Artikull","3"],["B","Tjetër","1"]];
 for(const row of [["A","4",day],["A","0",day],["B","1.5",day],["X","1",day],["A","1","2026-02-29"]])
  expect(()=>stockState([products,[row]],[0,-1])).toThrow();
 expect(()=>stockState([[...products,["a","Dy","0"]],[]],[0,-1])).toThrow();
 const result=stockState([products,[["B","4",day]],[["A","3",day]]],[0,1,-1]);
 expect(result.total).toBe(5);
 expect(result.empty).toBe(1);
 expect(result.stock.get("b")).toBe(5);
});
it.each(goals)("persists balances and rejects excessive outflow for %s",async goal=>{
 const spec=androidForms(goal),signs=stockRules(spec.pages);
 const html='<nav>'+spec.pages.map(p=>'<button>'+p.title+'</button>').join("")+'</nav><aside id="xsus-record-summary"></aside>'+spec.pages.map(p=>'<section data-section="'+p.id+'"><form>'+p.fields.map(f=>'<label>'+f.label+'<input name="'+f.id+'" type="'+f.type+'" required></label>').join("")+'<button type="submit">Add</button><button type="reset">Cancel</button></form><input type="search"><output></output><ul></ul></section>').join("");
 const files=new Map([["index.html",html],["styles.css",""]]);
 stockPreview(files,"test",signs);
 const {window:w}=new JSDOM(html,{url:"https://preview.invalid/",runScripts:"outside-only"});
 try{
 const doc=w.document;
 await w.eval(files.get("main.js"));
 function add(p,values){const form=doc.forms[p];values.forEach((v,i)=>form.elements[i].value=v);form.requestSubmit()}
 add(0,["A","Stilolaps","3"]);
 if(signs.length===3)add(1,["A","2",day]);
 const last=signs.length-1;
 add(last,["A","6",day]);
 expect(doc.querySelectorAll("output")[last].textContent).toContain("pamjaftueshëm");
 add(last,["A","3",day]);
 doc.body.innerHTML=html;
 await w.eval(files.get("main.js"));
 expect(doc.querySelector("aside").textContent).toContain("Stoku aktual: "+(last===2?2:0));
 expect(doc.querySelectorAll("ul")[last].children.length).toBe(1);
 }finally{w.close()}
});
