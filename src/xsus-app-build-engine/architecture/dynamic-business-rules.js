const ID=/^[a-z][a-zA-Z0-9_]{0,62}$/;
const safe=x=>typeof x==="string"&&ID.test(x)&&!["constructor","prototype","__proto__"].includes(x);
const scalar=x=>x===null||typeof x==="boolean"||typeof x==="string"&&x.length<=4096||typeof x==="number"&&Number.isFinite(x);
const ops=new Set(["eq","neq","gt","gte","lt","lte"]);
export function compileBusinessRules(input){
 if(!Array.isArray(input)||input.length>200)throw new TypeError("Invalid rules");
 const ids=new Set();
 return Object.freeze(input.map(r=>{
  if(!r||!safe(r.id)||ids.has(r.id)||!["allow","deny"].includes(r.effect)||!Array.isArray(r.conditions)||!r.conditions.length||r.conditions.length>20)throw new TypeError("Invalid rule");
  ids.add(r.id);
  const conditions=r.conditions.map(c=>{
   if(!c||!safe(c.field)||!ops.has(c.operator)||!scalar(c.value)||(!["eq","neq"].includes(c.operator)&&typeof c.value!=="number"))throw new TypeError("Invalid condition");
   return Object.freeze({field:c.field,operator:c.operator,value:c.value});
  });
  return Object.freeze({id:r.id,effect:r.effect,conditions:Object.freeze(conditions)});
 }));
}
export function evaluateBusinessRules(input,record){
 const rules=compileBusinessRules(input);
 if(!record||typeof record!=="object"||![Object.prototype,null].includes(Object.getPrototypeOf(record)))throw new TypeError("Invalid record");
 const matched=[],unresolved=[];
 for(const r of rules){
  const results=r.conditions.map(c=>{
   const d=Object.getOwnPropertyDescriptor(record,c.field);
   if(!d||!Object.hasOwn(d,"value")||!scalar(d.value))return null;
   const v=d.value,w=c.value;
   if(c.operator==="eq")return v===w;
   if(c.operator==="neq")return v!==w;
   if(typeof v!=="number")return null;
   switch(c.operator){case "gt":return v>w;case "gte":return v>=w;case "lt":return v<w;case "lte":return v<=w;}
  });
  if(results.includes(false))continue;
  if(results.includes(null)){unresolved.push(r.id);continue;}
  matched.push(r);
 }
 const allowed=unresolved.length===0&&matched.some(r=>r.effect==="allow")&&!matched.some(r=>r.effect==="deny");
 return Object.freeze({allowed,matchedRuleIds:Object.freeze(matched.map(r=>r.id)),unresolvedRuleIds:Object.freeze(unresolved),scope:"business-rule-evaluation",executed:false,authorizationVerified:false});
}
