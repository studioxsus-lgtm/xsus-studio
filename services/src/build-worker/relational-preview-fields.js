import {validateUnifiedAppSpec} from "./unified-app-spec.js";
const escape=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const placeholders={en:"Select a record",sq:"Zgjidh një rekord",fr:"Sélectionner un enregistrement"};
export function relationalPreviewFields(input,pageId){
 const spec=validateUnifiedAppSpec(input);
 const page=spec.pages.find(p=>p.id===pageId);
 if(!page)throw new TypeError("Unknown page");
 return Object.freeze(page.fields.map(field=>{
  const relation=spec.relations?.find(r=>r.sourcePage===pageId&&r.sourceField===field.id);
  if(!relation)return Object.freeze({field,markup:null});
  const placeholder=escape(placeholders[spec.language]);
  return Object.freeze({field,relation,markup:'<label>'+escape(field.label)+'<select name="'+field.id+'" data-relation-page="'+relation.targetPage+'" data-relation-field="'+relation.targetField+'" data-placeholder="'+placeholder+'" disabled '+(field.required?"required":"")+'><option value="">'+placeholder+'</option></select></label>'});
 }));
}
