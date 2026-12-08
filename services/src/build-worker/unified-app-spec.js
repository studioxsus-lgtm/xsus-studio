// Declarative input only: no executable code, URLs or authorization claims.
const plain=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const keys=(v,allowed)=>plain(v)&&Object.keys(v).every(k=>allowed.includes(k));
const label=(v,max=80)=>typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const id=v=>typeof v==="string"&&/^[a-z][a-z0-9-]{0,39}$/.test(v)&&!["constructor","prototype"].includes(v);
export function validateUnifiedAppSpec(spec){
 if(!keys(spec,["version","title","language","pages"])||spec.version!=="1.0"||!label(spec.title)||!["en","sq","fr"].includes(spec.language)||!Array.isArray(spec.pages)||spec.pages.length<1||spec.pages.length>12)throw new TypeError("Invalid application specification");
 const pageIds=new Set();
 const pages=spec.pages.map(page=>{
  if(!keys(page,["id","title","fields","kind"])||!id(page.id)||pageIds.has(page.id)||!label(page.title)||!Array.isArray(page.fields)||page.fields.length>20|| (page.kind===undefined ? page.fields.length<1 : !["records","dashboard","analytics"].includes(page.kind)||(page.kind==="records"?page.fields.length<1:page.fields.length!==0)))throw new TypeError("Invalid page specification");
  pageIds.add(page.id);
  const fieldIds=new Set();
  const fields=page.fields.map(field=>{
   if(!keys(field,["id","label","type","required"])||!id(field.id)||fieldIds.has(field.id)||!label(field.label)||!["text","number","date","datetime-local","email","textarea","checkbox"].includes(field.type)||typeof field.required!=="boolean")throw new TypeError("Invalid field specification");
   fieldIds.add(field.id);
   return Object.freeze({id:field.id,label:field.label.trim(),type:field.type,required:field.required});
  });
  return Object.freeze({id:page.id,title:page.title.trim(),...(page.kind===undefined?{}:{kind:page.kind}),fields:Object.freeze(fields)});
 });
 return Object.freeze({version:"1.0",title:spec.title.trim(),language:spec.language,pages:Object.freeze(pages)});
}
