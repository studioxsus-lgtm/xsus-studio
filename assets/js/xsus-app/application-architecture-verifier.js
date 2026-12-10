// Advisory verification; never grants build authorization.
export function verifyApplicationArchitecture({spec,navigation,workflow}={}){
 const errors=[],fail=code=>errors.push(code);
 const id=v=>typeof v==="string"&&/^[a-z][a-z0-9-]{0,39}$/.test(v)&&!["constructor","prototype"].includes(v);
 const label=v=>typeof v==="string"&&v.trim().length>0&&v.length<=80&&!/[\u0000-\u001f\u007f]/.test(v);
 const pages=new Map(),fields=new Map(),relationFields=new Set();
 if(spec?.version!=="1.0"||!label(spec?.title)||!["en","sq","fr"].includes(spec?.language)||!Array.isArray(spec?.pages)||spec.pages.length<1||spec.pages.length>12)fail("invalid_spec");
 for(const p of Array.isArray(spec?.pages)?spec.pages.slice(0,12):[]){
  if(!id(p?.id)||pages.has(p.id)||!label(p.title)||!Array.isArray(p.fields)||p.fields.length>20||!["records","dashboard","analytics"].includes(p.kind??"records")||((p.kind??"records")==="records"?p.fields.length===0:p.fields.length!==0)){fail("invalid_page");continue;}
  pages.set(p.id,p);
  for(const f of p.fields){
   const key=p.id+":"+f?.id;
   if(!id(f?.id)||fields.has(key)||!label(f.label)||!["text","number","date","datetime-local","email","textarea","checkbox"].includes(f.type)||typeof f.required!=="boolean"){fail("invalid_field");continue;}
   fields.set(key,f);
  }
 }
 if(spec?.relations!==undefined&&(!Array.isArray(spec.relations)||spec.relations.length>40))fail("invalid_relations");
 for(const r of Array.isArray(spec?.relations)?spec.relations.slice(0,40):[]){
  const key=r?.sourcePage+":"+r?.sourceField,a=fields.get(key),b=fields.get(r?.targetPage+":"+r?.targetField);
  if(!a||!b||r.sourcePage===r.targetPage||a.type!=="text"||b.type!=="text"||!b.required||relationFields.has(key))fail("invalid_relation");else relationFields.add(key);
 }
 if(navigation!==undefined){
  const seen=new Set();
  if(navigation?.version!=="1.0"||navigation.executable!==false||!pages.has(navigation.homePageId)||!Array.isArray(navigation.groups)||navigation.groups.length>12)fail("invalid_navigation");
  for(const g of Array.isArray(navigation?.groups)?navigation.groups.slice(0,12):[]){
   if(!Array.isArray(g?.pageIds)||!g.pageIds.length||g.pageIds.length>12){fail("invalid_navigation_group");continue;}
   for(const p of g.pageIds){if(!pages.has(p)||seen.has(p))fail("invalid_navigation_page");seen.add(p);}
  }
  if(seen.size!==pages.size)fail("incomplete_navigation");
 }
 if(workflow!==undefined){
  const seen=new Set();
  if(workflow?.version!=="1.0"||workflow.executable!==false||workflow.sideEffects!==false||!Array.isArray(workflow.workflows)||workflow.workflows.length>12)fail("invalid_workflow");
  for(const w of Array.isArray(workflow?.workflows)?workflow.workflows.slice(0,12):[]){
   const key=w?.pageId+":"+w?.fieldId,f=fields.get(key),s=w?.states,t=w?.transitions;
   if(!f||f.type!=="text"||!f.required||seen.has(key)||relationFields.has(key)||!Array.isArray(s)||s.length<2||s.length>12||!s.every(label)||new Set(s.map(v=>v.normalize("NFC").trim().toLowerCase())).size!==s.length||w.initial!==s[0]||!Array.isArray(t)||t.length!==s.length-1||!t.every((v,i)=>v?.from===s[i]&&v?.to===s[i+1]))fail("invalid_workflow_transition");
   seen.add(key);
  }
 }
 return {valid:errors.length===0,errors:[...new Set(errors)],executable:false,requiresReview:true};
}
