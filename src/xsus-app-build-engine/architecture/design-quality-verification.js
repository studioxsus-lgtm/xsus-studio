import {createDesignSystem} from "./dynamic-design-system.js";
import {createLayoutPlan} from "./intelligent-layout.js";
import {generateStaticApp} from "../generator/code-generator.js";
function luminance(hex){
 if(typeof hex!=="string"||!/^#[0-9a-f]{6}$/i.test(hex))throw new TypeError("Invalid color");
 return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
}
export function contrastRatio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function verifyDesignQuality(architecture,{design={},layout={},components,accessibility={}}={}){
 const tokens=createDesignSystem(design);
 const structure=createLayoutPlan(layout);
 const artifact=generateStaticApp(architecture,{design,layout,components,accessibility});
 const html=artifact.files.find(f=>f.path==="index.html").content;
 const css=artifact.files.find(f=>f.path==="styles.css").content;
 const checks=[
 ["text-contrast",contrastRatio(tokens.text,tokens.background)>=4.5],
 ["link-contrast",contrastRatio(tokens.accent,tokens.background)>=4.5],
 ["viewport",html.includes('name="viewport"')],
 ["skip-link",html.includes('href="#page"')&&html.includes('tabindex="-1"')],
 ["focus-indicator",css.includes(":focus-visible")],
 ["reduced-motion",css.includes("prefers-reduced-motion")],
 ["table-overflow",css.includes("overflow-x:auto")],
 ["layout-css",css.includes(structure.css)]
 ].map(([id,passed])=>Object.freeze({id,passed}));
 return Object.freeze({checks:Object.freeze(checks),structuralValidationPassed:checks.every(c=>c.passed),artifact,browserVerified:false,wcagCertified:false,productionReady:false,requiresReview:true});
}
