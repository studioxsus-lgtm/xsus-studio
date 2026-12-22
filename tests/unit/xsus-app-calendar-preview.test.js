import {bookingMode,calendarPreview,calendar} from "../../assets/js/xsus-app/calendar-preview.js";
import {androidForms} from "../../assets/js/xsus-app/android-forms.js";
import {it,expect} from "vitest";
import {JSDOM} from "jsdom";
const goals=["Krijo aplikacion Android me faqe Dhoma (Kodi, Emri) dhe Rezervime (Kodi, Klienti, Hyrja:datë, Dalja:datë)","Krijo aplikacion Android me faqe Specialistë (Kodi, Emri) dhe Termine (Kodi, Pacienti, Data:datë, Fillimi, Mbarimi)","Krijo aplikacion Android me faqe Automjete (Targa, Modeli) dhe Rezervime (Targa, Klienti, Hyrja:datë, Dalja:datë)","Krijo aplikacion Android me faqe Parukierë (Kodi, Emri) dhe Takime (Kodi, Klienti, Data:datë, Fillimi, Mbarimi)"];
it("checks half-open intervals per resource, invalid times, past dates and cancellation",()=>{
 const resources=[["A","Një"],["B","Dy"]],day="2099-01-02";
 const r=(a,b,key="A")=>[key,"Test",day,a,b];
 const model=rows=>calendar("hours",resources,rows,day+" 08:00");
 const booked=model([]).insert(1,r("10:00","11:00"));
 for(const row of [r("10:00","11:00"),r("09:00","10:01"),r("10:30","11:30"),r("09:00","12:00"),r("10:15","10:30"),r("12:00","12:00"),r("12:00","11:00"),r("07:00","09:00"),r("14:00","24:00"),r("12:00","13:00","Z")])
  expect(()=>model(booked).insert(1,row)).toThrow();
 for(const row of [r("09:00","10:00"),r("11:00","12:00"),r("10:00","11:00","B")])
  expect(model(booked).insert(1,row)).toHaveLength(2);
 const cancelled=model(booked).cancel(0);
 expect(()=>model(cancelled).cancel(0)).toThrow();
 expect(model(cancelled).insert(1,r("10:00","11:00"))).toHaveLength(2);
 const days=calendar("days",resources,[["A","Test",day,"2099-01-05",""]],day);
 for(const dates of [[day,"2099-01-04"],["2099-01-01",day],["2099-02-29","2099-03-01"]])
  expect(()=>days.insert(1,["A","Test",...dates])).toThrow();
 expect(days.insert(1,["A","Test","2099-01-05","2099-01-06"])).toHaveLength(2);
 expect(bookingMode(androidForms(goals[0].replace("Kodi","Barkodi")).pages)).toBeNull();
});
it.each(goals)("reloads, disables occupied choices and releases after cancellation: %s",async goal=>{
 const spec=androidForms(goal),mode=bookingMode(spec.pages);
 expect(mode).toBe(goals.indexOf(goal)%2?"hours":"days");
 const html='<nav>'+spec.pages.map(p=>'<button>'+p.title+'</button>').join("")+'</nav><aside id="xsus-record-summary"></aside>'+spec.pages.map(p=>'<section data-section="'+p.id+'"><form>'+p.fields.map(f=>'<label>'+f.label+'<input name="'+f.id+'" type="'+f.type+'" required></label>').join("")+'<button type="submit">Add</button><button type="reset">Cancel</button></form><input type="search"><output></output><ul></ul></section>').join("");
 const files=new Map([["index.html",html],["styles.css",""]]);
 calendarPreview(files,"test",mode);
 const {window:w}=new JSDOM(files.get("index.html"),{url:"https://preview.invalid/",runScripts:"outside-only"});
 try{
 const doc=w.document;
 async function reload(){doc.body.innerHTML=files.get("index.html");await w.eval(files.get("main.js"))}
 await reload();
 const add=doc.forms[0];add.elements[0].value="101";add.elements[1].value="Test";add.requestSubmit();
 function interval(){
  doc.querySelectorAll("nav button")[1].click();
  const inputs=doc.forms[1].querySelectorAll("input:not([hidden])");
  const values=mode==="hours"?["2099-03-02","10:00","11:00","Ada"]:["2099-03-02","2099-03-03","Ada"];
  inputs.forEach((f,i)=>f.value=values[i]);inputs[0].dispatchEvent(new w.Event("change"));
  return doc.querySelector("select");
 }
 interval().value="101";doc.forms[1].requestSubmit();
 await reload();
 expect(interval().options[1].disabled).toBe(true);
 const cancel=doc.querySelector("li button");cancel.click();cancel.click();
 expect(interval().options[1].disabled).toBe(false);
 expect(doc.querySelector("aside").textContent).toContain("Anuluar: 1");
 }finally{w.close()}
});
