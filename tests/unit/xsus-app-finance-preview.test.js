import {financeMode,financePreview,report,invoicePdf} from "../../assets/js/xsus-app/finance-preview.js";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {it,expect} from "vitest";
import {JSDOM} from "jsdom";
const goal="Krijo aplikacion Android me faqe Fatura (Numri, Biznesi, Klienti, Përshkrimi, Sasia:numër, Çmimi:numër, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë)",day="2025-01-02";
const row=["A1","Biznesi","Arbër","Rezervim dhomë","3","19.90",day],payment=["A1","20",day],cost=["Pastrim","5.40",day];
it("computes cents, balances, cash and rejects invalid payments",()=>{
 const data=[[row],[payment],[cost]],m=report(data);
 expect(m.billed).toBe(5970);
 expect(m.unpaid).toBe(3970);
 expect(m.cash).toBe(1460);
 expect(m.profit).toBe(5430);
 expect(m.cents("0,10")).toBe(10);
 expect(m.eur(-1)).toBe("-0.01 EUR");
 for(const bad of [["A1","39.71",day],["A1","1.005",day],["A1","-1",day],["B1","1",day],["A1","1","2025-01-01"]])
  expect(()=>report([[row],[payment,bad],[]])).toThrow();
 expect(()=>report([[row,row],[],[]])).toThrow();
 expect(report([[row],[payment,["a1","39.70",day]],[]]).unpaid).toBe(0);
 expect(financeMode(androidForms(goal).pages)).toBe(true);
 expect(financeMode(androidForms(goal.replace("Shuma","Vlera")).pages)).toBe(false);
 const pdf=invoicePdf(row,m);
 expect(pdf.startsWith("%PDF-1.4")).toBe(true);
 expect(pdf.slice(Number(pdf.split("startxref\n")[1].split("\n")[0]),-1).startsWith("xref")).toBe(true);
});
it("persists invoices, partial payment, expense and PDF control in the actual preview runtime",async()=>{
 const spec=androidForms(goal);
 const html='<nav>'+spec.pages.map(p=>'<button>'+p.title+'</button>').join("")+'</nav><aside id="xsus-record-summary"></aside>'+spec.pages.map(p=>'<section data-section="'+p.id+'"><form>'+p.fields.map(f=>'<label>'+f.label+'<input name="'+f.id+'" type="'+f.type+'" required></label>').join("")+'<button type="submit">Add</button><button type="reset">Cancel</button></form><input type="search"><output></output><ul></ul></section>').join("");
 const files=new Map([["index.html",html],["styles.css",""]]);
 financePreview(files,"test");
 const {window:w}=new JSDOM(html,{url:"https://preview.invalid/",runScripts:"outside-only"});
 try{
 const doc=w.document;
 async function reload(){doc.body.innerHTML=files.get("index.html");await w.eval(files.get("main.js"))}
 await reload();
 function add(p,values){const form=doc.forms[p];values.forEach((v,i)=>form.elements[i].value=v);form.requestSubmit()}
 add(0,row);add(1,payment);add(2,cost);
 await reload();
 expect(doc.querySelector("aside").textContent).toContain("39.70 EUR");
 expect(doc.querySelector("aside").textContent).toContain("14.60 EUR");
 expect(doc.querySelector("li button").textContent).toBe("Ruaj PDF");
 add(1,["A1","39.71",day]);
 expect(doc.querySelectorAll("output")[1].textContent).toContain("tejkalon");
 add(1,["A1","39.70",day]);
 expect(doc.querySelector("select").options.length).toBe(1);
 }finally{w.close()}
});
