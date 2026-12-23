import {it,expect} from "vitest";
import {designRequest,restyle} from "../../assets/js/xsus-app/business-design.js";
import {validDesign} from "../../services/src/build-worker/design-contract.js";
const src={"index.html":"<h1>Hoteli</h1>","main.js":"Kalendari i dhomave","styles.css":"body[data-sector]{}"};
it("isolates edits, persists independent settings and restores original CSS",()=>{
 const [goal,style]=designRequest("Krijo aplikacion Android për hotel, stil luksoz");
 expect(goal).toBe("Krijo aplikacion Android për hotel");
 const first=restyle(src,style);
 expect(first["styles.css"]).toContain("gold.dark.serif.bottom.grid.round");
 const next=restyle(first,"Ndrysho navigimin sipër dhe përdor listë");
 expect(next["styles.css"]).toContain("gold.dark.serif.top.list.round");
 expect(next["styles.css"].match(/xsus-design:/g)).toHaveLength(1);
 expect(restyle(next,"Kthe dizajnin origjinal")).toEqual(src);
 expect(restyle(next,"Ndrysho diçka")).toBeNull();
 expect(validDesign("gold.dark.serif.top.list.round;")).toBe(false);
});

import {createAndroidJobsRoute} from "../../services/src/deployment/android-jobs-route.js";
import {Readable} from "node:stream";
it("submits the saved design alongside the original business goal, and rejects stale revisions",async()=>{
 const id="11111111-2222-4333-8444-555555555555",origin="https://example.test";
 const snapshot={version:1,goal:"",session:{generatedFiles:restyle(src,"stil luksoz"),messages:[
  {role:"user",text:"Krijo aplikacion Android për hotel"},
  {role:"assistant",text:"Parapamja është gati. Hoteli"},
  {role:"user",text:"Ndrysho stilin në luksoz"}
 ]}};
 const client={auth:{getUser:async()=>({data:{user:{id:"owner"}}})},from(){return this},select(){return this},eq(){return this},maybeSingle:async()=>({data:{id,owner_id:"owner",snapshot}})};
 let job,status;
 const route=createAndroidJobsRoute({allowedOrigins:[origin],createUserClient:()=>client,jobs:{submit:x=>{job=x;return {id}}}});
 const req=Object.assign(Readable.from([Buffer.from(JSON.stringify({projectId:id,approved:true,displayName:"Hotel",applicationId:"com.xsus.stay"}))]),{method:"POST",url:"/api/android/jobs",headers:{origin,authorization:"Bearer "+"a".repeat(32),"content-type":"application/json"}});
 await route(req,{writeHead:x=>status=x,end(){}});
 expect(status).toBe(202);
 expect(job.design).toBe("gold.dark.serif.bottom.grid.round");
 expect(job.goal).toBe("Krijo aplikacion Android për hotel");
 expect(await job.authorizeCurrentRevision()).toBe(true);
 snapshot.session.generatedFiles=restyle(src,"Ngjyra blu");
 expect(await job.authorizeCurrentRevision()).toBe(false);
});

import {withStructure} from "../../assets/js/xsus-app/business-structure.js";
it("retains V3 structure through follow-up palette changes and upgrades V2 only once",()=>{
 const files=restyle(src,"Ndrysho dizajnin në stil luksoz me menu anësore, grafik financiar dhe tabelë kompakte");
 const updated=restyle(files,"Ndrysho ngjyrën në blu");
 expect(updated["styles.css"]).toContain("ocean.dark.serif.side.table.round.insights.compact");
 expect(validDesign("ocean.dark.serif.side.table.round.insights.compact")).toBe(true);
 expect(validDesign("ocean.dark.serif.side.table.round.insights.bad")).toBe(false);
 expect(restyle(updated,"Vendos dhomat në fillim")["styles.css"]).toContain("catalog.compact");
 const legacy="Kalendari i dhomave;host.append(grid);paint();";
 expect(withStructure(legacy)).toContain("function organize(");
 expect(withStructure(withStructure(legacy))).toBe(withStructure(legacy));
});
