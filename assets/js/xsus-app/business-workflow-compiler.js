// Advisory workflow contract; no execution or authorization.
export function compileBusinessWorkflowDraft(goal,spec){
 if(typeof goal!=="string"||goal.length>2000||!Array.isArray(spec?.pages)||!["en","sq","fr"].includes(spec.language))return null;
 const lines=goal.split(/\r?\n/).filter(l=>/^\s*(?:workflow|rrjedhë|processus)\s*:/iu.test(l));
 if(!lines.length||lines.length>12)return null;
 const norm=s=>s.normalize("NFC").trim().toLowerCase();
 const workflows=[],used=new Set();
 for(const line of lines){
  const match=/^\s*(?:workflow|rrjedhë|processus)\s*:\s*([^.:]+)\.([^.:]+)\s*:\s*(.+)$/iu.exec(line);
  if(!match)return null;
  const pages=spec.pages.filter(p=>norm(p.title)===norm(match[1]));
  if(pages.length!==1)return null;
  const page=pages[0],fields=page.fields.filter(f=>norm(f.label)===norm(match[2]));
  if(fields.length!==1||fields[0].type!=="text"||!fields[0].required)return null;
  const field=fields[0],key=page.id+":"+field.id;
  if(used.has(key)||spec.relations?.some(r=>r.sourcePage===page.id&&r.sourceField===field.id))return null;
  const states=match[3].split("->").map(s=>s.trim().normalize("NFC"));
  if(states.length<2||states.length>12||states.some(s=>!s||s.length>80||! /^[\p{L}\p{N} _-]+$/u.test(s))||new Set(states.map(norm)).size!==states.length)return null;
  used.add(key);
  workflows.push({pageId:page.id,fieldId:field.id,initial:states[0],states,transitions:states.slice(1).map((to,i)=>({from:states[i],to}))});
 }
 return {version:"1.0",executable:false,sideEffects:false,workflows};
}
