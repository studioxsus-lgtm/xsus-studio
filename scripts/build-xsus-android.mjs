import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { buildAndroidDebug } from "../services/src/build-worker/android-build-worker.js";

const artifact = await buildAndroidDebug(
  {applicationId:"com.xsus.tasks",displayName:"XSUS Tasks"},
  {minSdk:26,theme:"system"},
  {gradleExecutable:process.env.XSUS_GRADLE_EXECUTABLE,timeoutMs:900000}
);
await mkdir("android-artifacts",{recursive:true});
await writeFile("android-artifacts/xsus-tasks-debug.apk",artifact.bytes);
await writeFile("android-artifacts/receipt.json",JSON.stringify({
  kind:artifact.kind,variant:artifact.variant,size:artifact.size,sha256:artifact.sha256,
  signatureVerified:false,installationVerified:false
},null,2));
console.log("Debug APK generated:",artifact.size,"bytes",artifact.sha256);

// Compile the restaurant profile too. The task build alone doesn't exercise its Compose UI.
const restaurant = await buildAndroidDebug(
  {applicationId:"com.xsus.restaurant.catalog", displayName:"XSUS Restorant Pro"},
  {minSdk:26,theme:"system",profile:"restaurant_orders",navigation:"bottom_bar"},
  {gradleExecutable:process.env.XSUS_GRADLE_EXECUTABLE,timeoutMs:900000}
);
const apk = "android-artifacts/xsus-restaurant-debug.apk";
await writeFile(apk,restaurant.bytes);
const tools = join(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT,"build-tools","35.0.0");
execFileSync(join(tools,"apksigner"),["verify",apk]);
const badging = execFileSync(join(tools,"aapt2"),["dump","badging",apk],{encoding:"utf8"});
if (!badging.includes("package: name='com.xsus.restaurant.catalog'") ||
    !badging.includes("launchable-activity: name='com.xsus.restaurant.catalog.MainActivity'")) {
  throw new Error("Restaurant package or launcher mismatch");
}
await writeFile("android-artifacts/restaurant-receipt.json",JSON.stringify({
  kind:restaurant.kind,variant:restaurant.variant,size:restaurant.size,sha256:restaurant.sha256,
  signatureVerified:true,applicationIdVerified:true,launcherVerified:true,installationVerified:false
},null,2));
console.log("Restaurant debug APK verified:",restaurant.size,"bytes",restaurant.sha256);

for (const [id,profile,displayName] of [["muzeu","forms_v1:Koleksione(Kodi:text,Emri:text);Ekspozita(Koleksione:text,Përshkrimi:text,Data:date);Vizita(Koleksione:text,Vizitori:text,Data:date);Bileta 200(Çmimi:number,Sasia:number,Data:date)","Muzeu"],["kantieri","forms_v1:Punëtorë(Kodi:text,Emri:text,Tarifa:number);Projekte(Kodi:text,Emri:text);Materiale(Projekte:text,Materiali:text,Sasia:number,Çmimi:number,Data:date);Orë pune(Punëtorë:text,Projekte:text,Orë:number,Data:date);Paga(Punëtorë:text,Shuma:number,Data:date)","Kantieri"],["ferma","forms_v1:Parcela(Kodi:text,Emri:text);Mbjellje(Parcela:text,Kultura:text,Data:date)","Ferma"],["staybiz","forms_v1:Rezervime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Hyrja:date,Dalja:date,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Dhoma(Kodi:text,Emri:text,Çmimi për natë:number)","XSUS Hoteli"],["foodbiz","forms_v1:Porosi(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Tavolina:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Menu(Kodi:text,Emri:text,Çmimi:number)","XSUS Restoranti"],["carebiz","forms_v1:Termine(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Dita:date,Fillimi:text,Mbarimi:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Specialistë(Kodi:text,Emri:text,Tarifa:number)","XSUS Klinika"],["repairbiz","forms_v1:Riparime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Orë:number,Targa:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Shërbime(Kodi:text,Emri:text,Çmimi për orë:number)","XSUS Servisi"],["shopplus","forms_v1:Shitje(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Produkte(Kodi:text,Emri:text,Stok:number,Çmimi:number);Hyrje(Kodi:text,Sasia:number,Data:date)","XSUS Dyqani"],["finance","forms_v1:Fatura(Numri:text,Biznesi:text,Klienti:text,Përshkrimi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date)","XSUS Financa"],["stays","forms_v1:Dhoma(Kodi:text,Emri:text);Rezervime(Kodi:text,Klienti:text,Hyrja:date,Dalja:date)","XSUS Dhoma"],["appointments","forms_v1:Specialistë(Kodi:text,Emri:text);Termine(Kodi:text,Pacienti:text,Data:date,Fillimi:text,Mbarimi:text)","XSUS Termine"],["stockledger","forms_v1:Artikuj(Kodi:text,Emri:text,Stok:number);Hyrje(Kodi:text,Sasia:number,Data:date);Dalje(Kodi:text,Sasia:number,Data:date)","XSUS Magazina"],["librarylinked","forms_v1:Libra(Titulli:text,Autori:text,Kopje:number);Huazime(Lexuesi:text,Libri:text,Afati:date)","Biblioteka Plus"],["suite","hotel_bookings+shop_inventory","XSUS Hotel Pro"],["studio","salon_appointments+gym_memberships+shop_inventory","XSUS Studio Fit"],["hotel","hotel_bookings","XSUS Hotel"],["shop","shop_inventory","XSUS Dyqan"],["gym","gym_memberships","XSUS Palestër"],["salon","salon_appointments","XSUS Sallon"],["garage","garage_orders","XSUS Servis"]]) {
 const applicationId="com.xsus."+id;
 const {bytes,size,sha256}=await buildAndroidDebug({applicationId,displayName},
   {minSdk:26,theme:"system",profile,navigation:"bottom_bar",...(["staybiz","foodbiz","carebiz","repairbiz","shopplus"].includes(id)?{design:({staybiz:"gold.dark.serif.side.table.round.insights.normal",foodbiz:"ruby.light.serif.top.grid.flat.catalog.compact",carebiz:"ocean.light.sans.top.list.round.insights.large",repairbiz:"plum.dark.mono.bottom.table.flat.overview.compact",shopplus:"jade.dark.sans.side.grid.round.catalog.normal"})[id]}:{})},
   {gradleExecutable:process.env.XSUS_GRADLE_EXECUTABLE,timeoutMs:900000});
 const file="android-artifacts/"+id+".apk";
 await writeFile(file,bytes);
 execFileSync(join(tools,"apksigner"),["verify",file]);
 const info=execFileSync(join(tools,"aapt2"),["dump","badging",file],{encoding:"utf8"});
 if(!info.includes("package: name='"+applicationId+"'")||!info.includes("launchable-activity: name='"+applicationId+".MainActivity'"))throw Error("Invalid "+profile+" package");
 if(id==="muzeu"||id==="kantieri"||id==="ferma"){
   const dex=execFileSync("unzip",["-p",file,"classes*.dex"],{maxBuffer:128*1024*1024});
   if(id==="muzeu"&&!dex.includes(Buffer.from("Shitja e biletave")))throw Error("Missing ticket ledger");
   if(!dex.includes(Buffer.from("Kodi ekziston."))||(id==="kantieri"&&!dex.includes(Buffer.from("Raporti mujor"))))throw Error("Missing linked forms");
 }
 if(["staybiz","carebiz","repairbiz","foodbiz","shopplus"].includes(id)){
   const dex=execFileSync("unzip",["-p",file,"classes*.dex"],{maxBuffer:128*1024*1024});
   if(["staybiz","carebiz"].includes(id)&&!dex.includes(Buffer.from("Gjithë periudha")))throw Error("Missing insights");
   if(!dex.includes(Buffer.from("Kalendari i dhomave"))||!dex.includes(Buffer.from("Katalogu i produkteve")))throw Error("Missing dashboard UI");
 }
 console.log("Verified business APK",id,size,sha256);
}
