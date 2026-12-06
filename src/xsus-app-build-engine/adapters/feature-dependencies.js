// Dependencies must be supplied explicitly; never infer or silently add features.
export function reviewFeatureDependencies(features,dependencies=[]){
 if(!Array.isArray(features)||features.length>200||!features.every(x=>typeof x==="string"&&x.trim()&&x.length<=2000)||!Array.isArray(dependencies)||dependencies.length>1000)throw new TypeError("Invalid feature dependency inputs");
 const nodes=new Set(features),edges=new Map([...nodes].map(x=>[x,new Set()])),issues=[];
 for(const item of dependencies){
  if(!item||typeof item.feature!=="string"||typeof item.requires!=="string")throw new TypeError("Invalid dependency edge");
  if(!nodes.has(item.feature)||!nodes.has(item.requires)){issues.push(Object.freeze({kind:"unknown-feature",feature:item.feature,requires:item.requires}));continue;}
  edges.get(item.feature).add(item.requires);
 }
 const active=new Set(),done=new Set(),order=[];
 function visit(node){
  if(active.has(node)){issues.push(Object.freeze({kind:"dependency-cycle",feature:node}));return;}
  if(done.has(node))return;
  active.add(node);
  for(const dependency of edges.get(node))visit(dependency);
  active.delete(node);done.add(node);order.push(node);
 }
 for(const node of nodes)visit(node);
 return Object.freeze({version:"1.0.0",reviewRequired:issues.length>0,issues:Object.freeze(issues),order:issues.length?null:Object.freeze(order)});
}
