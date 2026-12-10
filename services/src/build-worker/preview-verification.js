import {Script} from "node:vm";
import {validateUnifiedAppSpec} from "./unified-app-spec.js";
export function verifyGeneratedPreview(files,{unifiedSpec,compositeSpec}={}){
 if(!Array.isArray(files)||files.length!==3)throw new TypeError("Invalid preview files");
 const map=new Map(files.map(f=>[f.path,f.content]));
 for(const path of ["index.html","styles.css","main.js"])if(typeof map.get(path)!=="string"||!map.get(path).trim()||map.get(path).length>250000)throw new TypeError("Invalid preview file");
 new Script(map.get("main.js"),{filename:"generated-main.js"});
 const html=map.get("index.html");
 if(!/<html\b/i.test(html)||!/<body\b/i.test(html)||!html.includes("./styles.css")||!html.includes("./main.js"))throw new TypeError("Incomplete preview document");
 const input=compositeSpec?.application??unifiedSpec;
 if(input){
 const spec=validateUnifiedAppSpec(input);
 for(const page of spec.pages){
 const marker='data-section="'+page.id+'"',start=html.indexOf(marker),end=html.indexOf("</section>",start);
 if(start<0||end<0||!html.includes('data-page="'+page.id+'"'))throw new TypeError("Missing requested module");
 const section=html.slice(start,end);
 for(const field of page.fields)if(!section.includes('name="'+field.id+'"'))throw new TypeError("Missing requested field");
 if((page.kind==="dashboard"||page.kind==="analytics")&&!section.includes('data-report="'+page.kind+'"'))throw new TypeError("Missing report");
 }
 }
 if(compositeSpec&&!html.includes('id="xsus-reservation-module"'))throw new TypeError("Missing reservation module");
 return Object.freeze({valid:true,syntaxVerified:true,structureVerified:true,runtimeVerified:false});
}
