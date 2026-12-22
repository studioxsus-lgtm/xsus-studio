import {it,expect} from "vitest";
import {businessModules,previewPages} from "../../assets/js/xsus-app/business-modules.js";
it("preserves the Albanian hotel, inventory and sales request",()=>{
 const modules=businessModules("Krijo aplikacion Android për hotel me rezervime, inventar dhe shitje");
 expect(previewPages(modules)).toEqual(["hotel","shop","sales"]);
 expect(businessModules("Krijo aplikacion Android për hotel me rezervime")).toEqual(["hotel"]);
 expect(businessModules("Krijo aplikacion Android për sallon me takime, abonime, inventar dhe shitje")).toEqual(["salon","gym","shop"]);
 expect(businessModules("Krijo aplikacion Android me menaxhim detyrash")).toBeNull();
 expect(()=>businessModules("Krijo aplikacion Android për hotel me rezervime dhe pagesa online")).toThrow();
});
it("routes all 26 compositions to their selected modules",()=>{
 const terms=["rezervime hoteli","inventar","abonime","takime","urdhra pune"];
 for(let mask=1;mask<32;mask++){
  const pick=(_,i)=>mask&(1<<i);
  if(terms.filter(pick).length<2)continue;
  expect(businessModules("Krijo aplikacion Android me "+terms.filter(pick).join(", "))).toEqual(["hotel","shop","gym","salon","garage"].filter(pick));
 }
});