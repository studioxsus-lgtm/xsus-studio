import {verifyApplicationArchitecture} from "./application-architecture-verifier.js";
// Only additive, unambiguous navigation repair is permitted.
export function repairApplicationArchitecture(input){
 const before=verifyApplicationArchitecture(input);
 if(before.valid)return {status:"unchanged",draft:input,verification:before,changes:[]};
 const blocked=()=>({status:"review_required",draft:input,verification:before,changes:[]});
 if(before.errors.some(e=>e!=="incomplete_navigation"))return blocked();
 const {spec,navigation}=input;
 if(!navigation||!Array.isArray(navigation.groups))return blocked();
 const assigned=new Set(navigation.groups.flatMap(g=>g.pageIds));
 const missing=spec.pages.map(p=>p.id).filter(id=>!assigned.has(id));
 if(!missing.length)return blocked();
 const groups=navigation.groups.map(g=>({...g,pageIds:[...g.pageIds]}));
 const ungrouped=groups.find(g=>g.label===null);
 if(ungrouped)ungrouped.pageIds.push(...missing);else groups.push({label:null,pageIds:missing});
 const draft={...input,navigation:{...navigation,groups}};
 const verification=verifyApplicationArchitecture(draft);
 if(!verification.valid)return blocked();
 return {status:"repaired",draft,verification,changes:missing.map(pageId=>({operation:"restore_navigation_page",pageId}))};
}
