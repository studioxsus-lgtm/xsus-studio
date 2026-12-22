import {financeMode,financePreview,report,invoicePdf,serviceLedger} from "../../assets/js/xsus-app/finance-preview.js";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {it,expect} from "vitest";
import {JSDOM} from "jsdom";
const day="2025-01-02",catalog=[["C1","Standard","20.50"]];
const cases=[["hotel","Krijo aplikacion Android për hotel me dhoma, rezervime, fatura, pagesa dhe shpenzime",["2099-01-01","2099-01-04"],3],["restorant","Krijo aplikacion Android për restorant me menu, porosi, fatura, pagesa dhe shpenzime",["2","12"],2],["klinikë","Krijo aplikacion Android për klinikë me specialistë, termine, fatura, pagesa dhe shpenzime",["2099-01-02","10:00","10:30"],1],["servis","Krijo aplikacion Android për servis me shërbime, riparime, fatura, pagesa dhe shpenzime",["4","AB123"],4]];
const event=fields=>["A1","Biznesi","Ada","C1",...fields,day];
const convert=(kind,rows)=>serviceLedger([rows,[],[],catalog],kind,report([[],[],[]]).cents);
it("blocks overlap and permits back-to-back bookings without issuing a duplicate invoice",()=>{
 for(const [key,,fields] of cases){
  const first=event(fields);
  expect(()=>convert(key,[[...first.slice(0,3),"X",...first.slice(4)]])).toThrow();
  if(["hotel","klinikë"].includes(key)){
   const second=["A2",...first.slice(1)];
   expect(()=>convert(key,[first,second])).toThrow();
   if(key==="hotel"){second[4]=first[5];second[5]="2099-01-06"}
   else{second[5]=first[6];second[6]="11:00"}
   expect(convert(key,[first,second])[0]).toHaveLength(2);
  }
 }
});
it.each(cases)("prices and reloads %s invoices and partial payments",async (key,goal,fields,n)=>{
 const spec=androidForms(goal);
 expect(financeMode(spec.pages)).toBe(true);
 const data=convert(key,[event(fields)]),m=report(data);
 expect(m.billed).toBe(2050*n);
 expect(invoicePdf(data[0][0],m)).toContain("%PDF-1.4");
 const html='<nav>'+spec.pages.map(p=>'<button>'+p.title+'</button>').join("")+'</nav><aside id="xsus-record-summary"></aside>'+spec.pages.map(p=>'<section data-section="'+p.id+'"><form>'+p.fields.map(f=>'<label>'+f.label+'<input name="'+f.id+'" type="'+f.type+'" required></label>').join("")+'<button type="submit">Add</button><button type="reset">Cancel</button></form><input type="search"><output></output><ul></ul></section>').join("");
 const files=new Map([["index.html",html],["styles.css",""]]);
 financePreview(files,"test",spec.pages);
 const {window:w}=new JSDOM(html,{url:"https://preview.invalid/",runScripts:"outside-only"});
 try{
 const doc=w.document;
 async function reload(){doc.body.innerHTML=files.get("index.html");await w.eval(files.get("main.js"))}
 await reload();
 function add(p,values){const form=doc.forms[p];values.forEach((v,i)=>form.elements[i].value=v);form.requestSubmit()}
 add(3,catalog[0]);add(0,event(fields));add(1,["A1","10",day]);add(2,["Kosto","2",day]);
 await reload();
 expect(doc.querySelector("aside").textContent).toContain(m.eur(2050*n-1000));
 expect(doc.querySelector("aside").textContent).toContain("8.00 EUR");
 expect(doc.querySelector("li button").textContent).toBe("Ruaj PDF");
 }finally{w.close()}
});
