import {it,expect} from "vitest";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
it("selects only compatible booking contracts",()=>{
 const profiles=["forms_v1:Dhoma(Kodi:text,Emri:text);Rezervime(Kodi:text,Klienti:text,Hyrja:date,Dalja:date)","forms_v1:Specialistë(Kodi:text,Emri:text);Termine(Kodi:text,Pacienti:text,Data:date,Fillimi:text,Mbarimi:text)","forms_v1:Automjete(Targa:text,Modeli:text);Rezervime(Targa:text,Klienti:text,Hyrja:date,Dalja:date)","forms_v1:Parukierë(Kodi:text,Emri:text);Takime(Kodi:text,Klienti:text,Data:date,Fillimi:text,Mbarimi:text)"];
 const screen=p=>dynamicScreen("com.xsus.test",p);
 profiles.forEach((p,i)=>{
  expect(screen(p)).toContain("hourly="+Boolean(i%2));
  expect(screen(p)).toContain("existing.first<range.second && range.first<existing.second");
 });
 for(const bad of ["Kodi","Dalja","Rezervime"])expect(screen(profiles[0].replace(bad,"Tjeter"))).not.toContain("Konfirmo anulimin");
});
