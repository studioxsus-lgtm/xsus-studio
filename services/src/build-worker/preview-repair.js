import {verifyGeneratedPreview} from "./preview-verification.js";
export function repairGeneratedPreview(files,options={}){
 try{return {files,verification:verifyGeneratedPreview(files,options),repairs:[]};}catch(error){
 if(error.message!=="Incomplete preview document")throw error;
 }
 const html=files.find(f=>f.path==="index.html")?.content;
 if(typeof html!=="string"||!/<html\b/i.test(html)||!/<body\b/i.test(html))throw new TypeError("Unrepairable document");
 let next=html;const repairs=[];
 if(!next.includes("./styles.css")){
 if(!/<\/head\s*>/i.test(next))throw new TypeError("Missing head");
 next=next.replace(/<\/head\s*>/i,'<link rel="stylesheet" href="./styles.css"></head>');repairs.push("restore_stylesheet");
 }
 if(!next.includes("./main.js")){
 if(!/<\/body\s*>/i.test(next))throw new TypeError("Missing body");
 next=next.replace(/<\/body\s*>/i,'<script src="./main.js"></script></body>');repairs.push("restore_script");
 }
 if(!repairs.length)throw new TypeError("Unrepairable document");
 const repaired=files.map(f=>f.path==="index.html"?{...f,content:next}:f);
 return {files:repaired,verification:verifyGeneratedPreview(repaired,options),repairs};
}
