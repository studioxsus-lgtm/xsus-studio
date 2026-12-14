// Advisory navigation contract. Does not publish or execute application code.
export function compileNavigationDraft(goal,spec){
 if(typeof goal!=="string"||goal.length>2000||!Array.isArray(spec?.pages)||!["en","sq","fr"].includes(spec.language)||spec.pages.length<1||spec.pages.length>12)return null;
 const norm=s=>s.normalize("NFC").trim().toLowerCase();
 const pages=spec.pages;
 if(pages.some(p=>typeof p.id!=="string"||typeof p.title!=="string")||new Set(pages.map(p=>p.id)).size!==pages.length)return null;
 const resolve=label=>{const found=pages.filter(p=>norm(p.title)===norm(label));return found.length===1?found[0]:null;};
 const lines=goal.split(/\r?\n/),groups=[],assigned=new Set();
 let home=pages.find(p=>p.kind==="dashboard")?.id??pages[0].id,explicitHome=false;
 for(const line of lines){
  const h=/^\s*(?:home|kreu|accueil)\s*:\s*(.*)$/iu.exec(line);
  if(h){const p=resolve(h[1]);if(!p||explicitHome)return null;home=p.id;explicitHome=true;continue;}
  if(!/^\s*(?:navigation|navigim)\s*:/iu.test(line))continue;
  const g=/^\s*(?:navigation|navigim)\s*:\s*([^:]+)\s*:\s*(.+)$/iu.exec(line);
  if(!g)return null;
  const label=g[1].trim();
  if(!label||label.length>80||groups.some(x=>norm(x.label)===norm(label)))return null;
  const ids=[];
  for(const name of g[2].split(",")){const p=resolve(name);if(!p||assigned.has(p.id))return null;assigned.add(p.id);ids.push(p.id);}
  groups.push({label,pageIds:ids});
 }
 const remaining=pages.filter(p=>!assigned.has(p.id)).map(p=>p.id);
 if(remaining.length)groups.push({label:null,pageIds:remaining});
 return {version:"1.0",executable:false,homePageId:home,groups};
}
