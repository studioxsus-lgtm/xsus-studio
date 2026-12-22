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
