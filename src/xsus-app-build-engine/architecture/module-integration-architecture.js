import {createProjectArchitecture} from "./project-architect.js";
export function createModuleIntegrationArchitecture(input,dependencies=[]){
 const architecture=createProjectArchitecture(input);
 if(!Array.isArray(dependencies)||dependencies.length>2000)throw new TypeError("Invalid dependencies");
 const ids=architecture.modules.map(m=>m.id);
 const graph=new Map(ids.map(id=>[id,new Set()]));
 const edges=[];
 for(const edge of dependencies){
  if(!edge||!graph.has(edge.from)||!graph.has(edge.to)||edge.from===edge.to)throw new TypeError("Invalid module dependency");
  if(graph.get(edge.from).has(edge.to))throw new TypeError("Duplicate module dependency");
  graph.get(edge.from).add(edge.to);
  edges.push(Object.freeze({from:edge.from,to:edge.to}));
 }
 const order=[],active=new Set(),done=new Set();
 function visit(id){
  if(active.has(id))throw new TypeError("Cyclic module dependency");
  if(done.has(id))return;
  active.add(id);
  for(const dependency of graph.get(id))visit(dependency);
  active.delete(id);done.add(id);order.push(id);
 }
 for(const id of ids)visit(id);
 return Object.freeze({version:"1.0.0",architecture,dependencies:Object.freeze(edges),integrationOrder:Object.freeze(order),requiresApproval:true,verified:false});
}
