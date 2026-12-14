// Browser-compatible DOM adapter; persistence remains the caller's responsibility.
export function bindRelationSelect(select,{readOptions,subscribe,onError=()=>{}}){
 if(!select||select.tagName!=="SELECT"||typeof readOptions!=="function"||typeof subscribe!=="function")throw new TypeError("Invalid relation binding");
 let disposed=false,sequence=0;
 async function refresh(){
  if(disposed)return;
  const request=++sequence,previous=select.value;
  select.disabled=true;
  try{
   const options=await readOptions();
   if(disposed||request!==sequence)return;
   if(!Array.isArray(options)||options.some(o=>typeof o?.value!=="string"||!o.value||typeof o.label!=="string")||new Set(options.map(o=>o.value)).size!==options.length)throw new TypeError("Invalid options");
   const placeholder=select.ownerDocument.createElement("option");
   placeholder.value="";placeholder.textContent=select.dataset.placeholder||"";
   const nodes=options.map(item=>{const option=select.ownerDocument.createElement("option");option.value=item.value;option.textContent=item.label;return option});
   select.replaceChildren(placeholder,...nodes);
   select.value=options.some(o=>o.value===previous)?previous:"";
   select.disabled=false;
  }catch(error){if(!disposed&&request===sequence){select.replaceChildren();select.disabled=true;onError(error)}}
 }
 const unsubscribe=subscribe(refresh);
 if(typeof unsubscribe!=="function")throw new TypeError("Invalid subscription");
 const ready=refresh();
 return Object.freeze({ready,refresh,dispose(){disposed=true;sequence++;unsubscribe();select.disabled=true}});
}
