// Shared pure summary of the verified saved integration graph. No record
// values, visitor data, binding secrets or automatic transaction authority.
const key=p=>typeof p==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(p);
const title=p=>typeof p==='string'&&p.length>0&&p.length<=100&&!/[<>\u0000-\u001f]/u.test(p);
const page=p=>typeof p==='string'&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(p);
const type=f=>f.domain?.kind??f.type??(f.program?'result':'number');
const field=f=>{if(!f||!key(f.key)||!title(f.label))throw Error('Invalid integration field');return {key:f.key,label:f.label,type:type(f)}};
const tool=r=>({id:r.id,path:r.path,title:r.graph.title,kind:'program'});
const collection=r=>({id:r.id,path:r.path,title:r.schema.title,kind:'collection'});
const endpoint=(r,kind)=>kind==='program'?tool(r):collection(r);
export function integrationGraph(programs,collections){
 if(!Array.isArray(programs)||!Array.isArray(collections)||programs.length>4||collections.length>4)throw Error('Invalid integration inventory');
 const nodes=[...programs.map(tool),...collections.map(collection)],edges=[];
 if(nodes.some(r=>!page(r.path)||!title(r.title)||(r.kind==='program'?!/^xs-program-[1-9][0-9]*$/.test(r.id):! /^[a-f0-9]{24}$/.test(r.id)))||new Set(nodes.map(r=>r.kind+':'+r.id)).size!==nodes.length)throw Error('Invalid integration identities');
 const find=(r,k)=>r.schema.fields.find(f=>f.key===k);
 const add=(kind,a,b,as,bs,fields)=>{if(!a||!b)throw Error('Missing integration peer');edges.push({kind,from:endpoint(a,as),to:endpoint(b,bs),mappings:fields.map(([x,y])=>({from:field(x),to:field(y)}))})};
 for(const a of programs.filter(r=>r.graph.link?.direction==='send')){
  const l=a.graph.link,b=programs.find(r=>r.id===l.peer&&r.graph.link?.direction==='receive'&&r.graph.link.peer===a.id&&r.graph.link.binding===l.binding&&JSON.stringify(r.graph.link.mapping)===JSON.stringify(l.mapping));
  if(!b||a.path===b.path||!Array.isArray(l.mapping)||l.mapping.length<1||l.mapping.length>4)throw Error('Invalid transfer peer');
  add('numeric-transfer',a,b,'program','program',l.mapping.map(m=>[[...a.graph.inputs,...a.graph.outputs].find(f=>f.key===m.from),b.graph.inputs.find(f=>f.key===m.to)]));
 }
 const byId=new Map(collections.map(r=>[r.id,r]));
 for(const a of collections){
  for(const f of a.schema.fields.filter(f=>f.type==='reference')){const b=byId.get(f.target);add('record-reference',a,b,'collection','collection',[[f,find(b,f.display)]])}
  for(const f of a.schema.fields.filter(f=>f.type==='lookup')){const via=find(a,f.via),b=byId.get(via?.target);add('server-lookup',b,a,'collection','collection',[[find(b,f.source),f]])}
  for(const c of a.schema.allocations??[]){const via=find(a,c.via),b=byId.get(via?.target);add('capacity-reservation',a,b,'collection','collection',[[find(a,c.quantity),find(b,c.capacity)]])}
  if(a.schema.workflow){const via=find(a,a.schema.workflow.via),b=byId.get(via?.target);add('approval-workflow',b,a,'collection','collection',a.schema.workflow.mappings.map(m=>[find(b,m.from),find(a,m.to)]))}
 }
 if(edges.length>80||edges.some(e=>e.mappings.length>8))throw Error('Integration graph too large');
 return {version:1,complete:true,programCount:programs.length,collectionCount:collections.length,edges};
}
