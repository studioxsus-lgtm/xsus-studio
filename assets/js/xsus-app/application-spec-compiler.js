// Deterministic compiler for explicit requirements, not a generative model.
const types={text:"text",number:"number",date:"date",email:"email",textarea:"textarea",checkbox:"checkbox",tekst:"text",numër:"number",datë:"date",texte:"text",nombre:"number",courriel:"email"};
export function compileApplicationSpec(goal,{language="en"}={}){
 if(typeof goal!=="string"||goal.length>2000||!["en","sq","fr"].includes(language))return null;
 const lines=goal.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const titleLine=lines.find(s=>/^(?:title|titulli|titre)\s*:/i.test(s));
 if(!titleLine)return null;
 const title=titleLine.slice(titleLine.indexOf(":")+1).trim();
 if(!title||title.length>80)return null;
 const pages=[];
 for(const line of lines){
  const match=/^(?:page|faqe)\s*:\s*([^:]+)\s*:\s*(.+)$/i.exec(line);
  if(!match)continue;
  const name=match[1].trim();
  if(!name||name.length>80||pages.length>=12)return null;
  const fields=[];
  for(const entry of match[2].split(",")){
   const f=/^([^()]+)\(([^()]+)\)(!)?$/.exec(entry.trim());
   if(!f||!Object.hasOwn(types,f[2].trim().toLowerCase())||fields.length>=20)return null;
   const label=f[1].trim();
   if(!label||label.length>80)return null;
   fields.push({id:"field-"+(fields.length+1),label,type:types[f[2].trim().toLowerCase()],required:!!f[3]});
  }
  pages.push({id:"page-"+(pages.length+1),title:name,fields});
 }
 return pages.length?{version:"1.0",title,language,pages}:null;
}
