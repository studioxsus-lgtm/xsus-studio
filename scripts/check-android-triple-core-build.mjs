import {createRemoteAndroidOrchestrator} from "../services/src/build-worker/android-remote-orchestrator.js";
import {requestAndroidWorkerHttps} from "../services/src/build-worker/android-worker-https.js";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
try {
 if(process.env.XSUS_ANDROID_LIVE_PROBE_APPROVED!=="true")throw Error("Explicit live probe approval required");
 const billing=process.env.XSUS_BILLING_PROBE==="true";
 const sectors=[
  [
    "forms_v1:Rezervime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Hyrja:date,Dalja:date,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Dhoma(Kodi:text,Emri:text,Çmimi për natë:number)",
    "Krijo aplikacion Android për hotel me dhoma, rezervime, fatura, pagesa dhe shpenzime"
  ],
  [
    "forms_v1:Porosi(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Tavolina:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Menu(Kodi:text,Emri:text,Çmimi:number)",
    "Krijo aplikacion Android për restorant me menu, porosi, fatura, pagesa dhe shpenzime"
  ],
  [
    "forms_v1:Termine(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Dita:date,Fillimi:text,Mbarimi:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Specialistë(Kodi:text,Emri:text,Tarifa:number)",
    "Krijo aplikacion Android për klinikë me specialistë, termine, fatura, pagesa dhe shpenzime"
  ],
  [
    "forms_v1:Riparime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Orë:number,Targa:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Shërbime(Kodi:text,Emri:text,Çmimi për orë:number)",
    "Krijo aplikacion Android për servis me shërbime, riparime, fatura, pagesa dhe shpenzime"
  ]
];
 const shop=process.env.XSUS_SHOP_PROBE==="true";
 const shopGoal="Krijo aplikacion Android për dyqan me inventar, shitje, fatura, pagesa dhe shpenzime";
 const shopProfile="forms_v1:Shitje(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Produkte(Kodi:text,Emri:text,Stok:number,Çmimi:number);Hyrje(Kodi:text,Sasia:number,Data:date)";
 const finance=process.env.XSUS_FINANCE_PROBE==="true";
 const financeGoal="Krijo aplikacion Android me faqe Fatura (Numri, Biznesi, Klienti, Përshkrimi, Sasia:numër, Çmimi:numër, Data:datë) dhe Pagesa (Numri, Shuma:numër, Data:datë) dhe Shpenzime (Përshkrimi, Shuma:numër, Data:datë)";
 const financeProfile="forms_v1:Fatura(Numri:text,Biznesi:text,Klienti:text,Përshkrimi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date)";
 const calendar=process.env.XSUS_CALENDAR_PROBE==="true";
 const calendars=[
  [
    "forms_v1:Dhoma(Kodi:text,Emri:text);Rezervime(Kodi:text,Klienti:text,Hyrja:date,Dalja:date)",
    "Krijo aplikacion Android me faqe Dhoma (Kodi, Emri) dhe Rezervime (Kodi, Klienti, Hyrja:datë, Dalja:datë)"
  ],
  [
    "forms_v1:Specialistë(Kodi:text,Emri:text);Termine(Kodi:text,Pacienti:text,Data:date,Fillimi:text,Mbarimi:text)",
    "Krijo aplikacion Android me faqe Specialistë (Kodi, Emri) dhe Termine (Kodi, Pacienti, Data:datë, Fillimi, Mbarimi)"
  ],
  [
    "forms_v1:Automjete(Targa:text,Modeli:text);Rezervime(Targa:text,Klienti:text,Hyrja:date,Dalja:date)",
    "Krijo aplikacion Android me faqe Automjete (Targa, Modeli) dhe Rezervime (Targa, Klienti, Hyrja:datë, Dalja:datë)"
  ],
  [
    "forms_v1:Parukierë(Kodi:text,Emri:text);Takime(Kodi:text,Klienti:text,Data:date,Fillimi:text,Mbarimi:text)",
    "Krijo aplikacion Android me faqe Parukierë (Kodi, Emri) dhe Takime (Kodi, Klienti, Data:datë, Fillimi, Mbarimi)"
  ]
];
 const stock=process.env.XSUS_STOCK_PROBE==="true";
 const stockGoal="Krijo aplikacion Android me faqe Artikuj (Kodi, Emri, Stok:numër) dhe Hyrje (Kodi, Sasia:numër, Data:datë) dhe Dalje (Kodi, Sasia:numër, Data:datë)";
 const stockProfile="forms_v1:Artikuj(Kodi:text,Emri:text,Stok:number);Hyrje(Kodi:text,Sasia:number,Data:date);Dalje(Kodi:text,Sasia:number,Data:date)";
 const work=process.env.XSUS_WORK_PROBE==="true";
 const forms=work||process.env.XSUS_FORMS_PROBE==="true";
 const formProfile=work?"forms_v1:Punëtorë(Kodi:text,Emri:text,Tarifa:number);Projekte(Kodi:text,Emri:text);Materiale(Projekte:text,Materiali:text,Sasia:number,Çmimi:number,Data:date);Orë pune(Punëtorë:text,Projekte:text,Orë:number,Data:date);Paga(Punëtorë:text,Shuma:number,Data:date)":"forms_v1:Libra(Titulli:text,Autori:text,Kopje:number);Huazime(Lexuesi:text,Libri:text,Afati:date)";
 const formGoal=work?"Krijo aplikacion Android me faqe Punëtorë (Kodi, Emri, Tarifa:numër) dhe Projekte (Kodi, Emri) dhe Materiale (Projekte, Materiali, Sasia:numër, Çmimi:numër, Data:datë) dhe Orë pune (Punëtorë, Projekte, Orë:numër, Data:datë) dhe Paga (Punëtorë, Shuma:numër, Data:datë)":"Krijo aplikacion Android me faqe Libra (Titulli, Autori, Kopje:numër) dhe Huazime (Lexuesi, Libri, Afati:datë)";
 const composite=process.env.XSUS_COMPOSITE_PROBE==="true";
 const projectId="connectivity-probe";
 let approvals=0, navigation;
 const stages=new Map([[process.env.XSUS_ANDROID_PLANNING_URL,'planning'],[process.env.XSUS_ANDROID_REVIEW_URL,'review'],[process.env.XSUS_ANDROID_BUILD_URL,'build']]);
 const fetchImpl=async (url,options)=>{const stage=stages.get(String(url))??'unknown';console.log('Starting '+stage);if(stage==='build'){const payload=JSON.parse(options.body);navigation=payload.navigation;if(billing&&payload.profile!==sectors[0][0])throw Error("Wrong billing profile");if(shop&&payload.profile!==shopProfile)throw Error("Wrong shop profile");if(finance&&payload.profile!==financeProfile)throw Error("Wrong finance profile");if(calendar&&payload.profile!==calendars[1][0])throw Error("Wrong calendar profile");if(stock&&payload.profile!==stockProfile)throw Error("Wrong stock profile");if(forms&&payload.profile!==formProfile)throw Error("Wrong form schema");if(composite&&payload.profile!=="hotel_bookings+shop_inventory")throw Error("Wrong module selection");if(navigation!=="bottom_bar")throw Error("Multi-page plan required");}try{const response=await (stage==="build"?requestAndroidWorkerHttps:fetch)(url,options);console.log(stage+' HTTP '+response.status);if(stage==='build'&&response.status===503){let reason='unknown';try{const reader=(typeof response.clone==="function"?response.clone():response).body.getReader();const {value,done}=await reader.read();if(value&&value.length<=1024){const parsed=JSON.parse(new TextDecoder().decode(value));if(['build_worker_not_configured','android_build_failed'].includes(parsed.error))reason=parsed.error;}void reader.cancel().catch(()=>{});}catch{}console.log('Build failure category: '+reason);}return response;}catch{const code=error?.cause?.code??error?.code??error?.name;console.error(stage+' transport failed '+(/^[A-Z_]{1,60}$/.test(code??'')?code:'transport_error'));throw Error('Transport failed');}};
 // Check each business contract against the deployed peers without approving extra builds.
 const businesses = [
  [formProfile,formGoal],
  [stockProfile,stockGoal],
  ...sectors,
  [shopProfile,shopGoal],
  [financeProfile,financeGoal],
  ...calendars,
  ["forms_v1:Produkte(Kodi:text,Emri:text,Stok:number);Shitje(Kodi:text,Sasia:number,Data:date)","Krijo aplikacion Android me faqe Produkte (Kodi, Emri, Stok:numër) dhe Shitje (Kodi, Sasia:numër, Data:datë)"],
  ["hotel_bookings","hotel me dhoma dhe rezervime"],
  ["shop_inventory","dyqan me produkte, stok dhe shitje"],
  ["gym_memberships","palestër me anëtarë dhe abonime"],
  ["salon_appointments","sallon me takime dhe specialistë"],
  ["garage_orders","servis makinash me urdhra pune dhe targa"],
  ["hotel_bookings+shop_inventory","hotel me rezervime, inventar dhe shitje"],
  ["salon_appointments+gym_memberships+shop_inventory","sallon me takime, abonime, inventar dhe shitje"]
 ];
 for(const [profile,goal] of businesses){
  let reviewed=false;
  const check=createRemoteAndroidOrchestrator({
   env:{...process.env,XSUS_ANDROID_ORCHESTRATION_ENABLED:"true"},
   fetchImpl:async(url,options)=>{
    if(stages.get(String(url))==="review"){
     const features=JSON.parse(options.body).specification?.application?.features;
     if(!Array.isArray(features)||JSON.stringify(features)!==JSON.stringify(profile.split("+")))throw Error("Unexpected business plan");
     reviewed=true;
    }
    return fetchImpl(url,options);
   },
   authorize:async()=>false
  });
  const result=await check({project_id:projectId+"-"+(calendars.some(([id])=>id===profile)?"calendar-"+calendars.findIndex(([id])=>id===profile):sectors.some(([id])=>id===profile)?"sector-"+sectors.findIndex(([id])=>id===profile):profile===shopProfile?"shop":profile===financeProfile?"finance":profile===formProfile?"forms":profile===stockProfile?"warehouse":profile.startsWith("forms_v1:")?"sales":profile.replaceAll("+","-")),prompts:[profile.startsWith("forms_v1:")?goal:"Krijo aplikacion Android për "+goal],application_id:"com.xsus.connectivity",display_name:"XSUS Connectivity",min_sdk:26,accept_storage_profile:true});
  if(!reviewed||result.status!=="authorization_required"){
   console.error("Business review failed: "+profile);
   throw Error("Business plan or review rejected");
  }
  console.log("Accepted business plan and review: "+profile+" (no build requested)");
 }
 const run=createRemoteAndroidOrchestrator({env:{...process.env,XSUS_ANDROID_ORCHESTRATION_ENABLED:"true"},fetchImpl,authorize:async binding=>{
  if(binding.projectId!==projectId||!Number.isSafeInteger(binding.revision)||! /^[a-f0-9]{64}$/.test(binding.snapshotDigest)||! /^[a-f0-9]{64}$/.test(binding.buildDigest)||approvals!==0)return false;
  approvals++;console.log('Build authorization accepted');return true;
 }});
 const result=await run({project_id:projectId,prompts:[billing?sectors[0][1]:shop?shopGoal:finance?financeGoal:calendar?calendars[1][1]:stock?stockGoal:forms?formGoal:composite?"Krijo aplikacion Android për hotel me rezervime, inventar dhe shitje":"Krijo aplikacion Android me menaxhim detyrash me shumë faqe"],application_id:"com.xsus.connectivity",display_name:billing?"XSUS Hoteli Design":shop?"XSUS Dyqani":finance?"XSUS Financa":calendar?"XSUS Termine":stock?"XSUS Magazina":work?"Kantieri":forms?"Biblioteka Plus":composite?"XSUS Hotel Live":"XSUS Connectivity",min_sdk:26,accept_storage_profile:true},billing?{design:"gold.dark.serif.side.table.round.insights.normal"}:{});
 console.log('Orchestration status: '+(['compiled_pending_verification','review_required','authorization_required'].includes(result.status)?result.status:'unexpected'));
 if(result.status!=="compiled_pending_verification"||approvals!==1||navigation!=="bottom_bar")throw Error("Build not ready");
 const dir=await mkdir("android-live-artifacts",{recursive:false});
 await writeFile(join("android-live-artifacts","connectivity-debug.apk"),result.artifact.bytes,{flag:"wx"});
 await writeFile(join("android-live-artifacts","receipt.json"),JSON.stringify({status:result.status,size:result.artifact.size,sha256:result.artifact.sha256,navigation,signatureVerified:false,installationVerified:false},null,2),{flag:"wx"});
 console.log("Triple-core compilation completed; signature and installation verification pending");
}catch{
 console.error("Live triple-core build probe failed");
 process.exitCode=1;
}

