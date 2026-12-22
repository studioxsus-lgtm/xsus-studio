import {financeMode,financePreview,report,invoicePdf} from "../../assets/js/xsus-app/finance-preview.js";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {it,expect} from "vitest";
import {JSDOM} from "jsdom";
const goal="Krijo aplikacion Android për dyqan me inventar, shitje, fatura, pagesa dhe shpenzime",day="2025-01-02";
const product=["P1","Libër","3","19.90"],sale=["A1","Biznesi","Arbër","P1","2","19.90",day],payment=["A1","20",day],cost=["Dërgesa","5.40",day];
it("derives stock and invoices from the same sale without accepting invalid writes",()=>{
 const data=[[sale],[payment],[cost],[product],[["P1","2",day]]],m=report(data);
 expect(m.stock.get("p1")).toBe(3);
 expect(m.billed).toBe(3980);
 expect(m.unpaid).toBe(1980);
 expect(m.cash).toBe(1460);
 expect(invoicePdf(sale,m).startsWith("%PDF")).toBe(true);
 for(const [index,value] of [[0,"A1"],[3,"B"],[4,"4"],[5,"10.50"]]){
  const other=[...sale];other[0]="A2";other[index]=value;
  expect(()=>report([[sale,other],...data.slice(1)])).toThrow();
 }
 expect(report(data).stock.get("p1")).toBe(3);
 expect(financeMode(androidForms(goal).pages)).toBe(true);
 expect(androidForms(goal+" dhe transport")).toBeNull();
});
it("restores inventory, payment and invoice after a rejected sale",async()=>{
 const spec=androidForms(goal);
 const html='<nav>'+spec.pages.map(p=>'<button>'+p.title+'</button>').join("")+'</nav><aside id="xsus-record-summary"></aside>'+spec.pages.map(p=>'<section data-section="'+p.id+'"><form>'+p.fields.map(f=>'<label>'+f.label+'<input name="'+f.id+'" type="'+f.type+'" required></label>').join("")+'<button type="submit">Add</button><button type="reset">Cancel</button></form><input type="search"><output></output><ul></ul></section>').join("");
 const files=new Map([["index.html",html],["styles.css",""]]);
 financePreview(files,"test");
 const {window:w}=new JSDOM(html,{url:"https://preview.invalid/",runScripts:"outside-only"});
 try{
 const doc=w.document;
 async function reload(){doc.body.innerHTML=files.get("index.html");await w.eval(files.get("main.js"))}
 await reload();
 function add(p,values){const form=doc.forms[p];values.forEach((v,i)=>{
 if(p===0&&i===5){expect(form.elements[i].value).toBe("19.90");return}
 form.elements[i].value=v;form.elements[i].dispatchEvent(new w.Event("change"))
 });form.requestSubmit()}
 add(3,product);add(4,["P1","2",day]);add(0,sale);add(1,payment);add(2,cost);
 add(0,["A2",...sale.slice(1,4),"4","19.90",day]);
 expect(doc.querySelector("output").textContent).toContain("pamjaftueshëm");
 await reload();
 expect(doc.querySelector("aside").textContent).toContain("Stoku aktual: 3");
 expect(doc.querySelector("aside").textContent).toContain("19.80 EUR");
 expect(doc.querySelector("aside").textContent).toContain("14.60 EUR");
 expect(doc.querySelector("ul").children.length).toBe(1);
 expect(doc.querySelector("li button").textContent).toBe("Ruaj PDF");
 }finally{w.close()}
});
