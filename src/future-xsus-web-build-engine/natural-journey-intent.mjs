// V18.2: lower explicit natural-language sequences and choice/merge journeys
// to the same named outcome graph used by the audited architecture compiler.
// A choice is navigation, never a business transaction or an authorization.
const quoted=/^["“«]([^"”»\n]+)["”»]$/u;
const quoteMask=/["“«][^"”»\n]+["”»]/gu;
const safe=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[<>\u0000-\u001f]/u.test(v);
const protectedLine=raw=>/^\s*(?:[-*]\s*)?(?:[\p{L} -]+):\s*/u.test(raw)||/^\s*#/u.test(raw);
const languages={
 en:{
  prefix:/^(?:for (?:the )?(?:visitor )?journey|i want (?:the )?(?:visitor )?journey)\b/iu,
  header:/^(?:for (?:the )?(?:visitor )?journey\s+["“«]([^"”»]+)["”»]\s*,?\s*(?:start|begin) on (?:the )?page|i want (?:the )?(?:visitor )?journey\s+["“«]([^"”»]+)["”»]\s+to (?:start|begin) on (?:the )?page)\s+(.+)$/iu,
  then:/[,;]?\s+then\s+/giu,choice:/^(?:either|choose between)\s+/iu,or:/,?\s+or\s+/giu,page:/^(?:visit|open|go to) (?:the )?page\s+/iu,fn:/^(?:use|open) (?:the )?function\s+/iu,action:/^to\s+/iu,fnText:'function '
 },
 sq:{
  prefix:/^(?:p[eë]r rrug[eë]timin(?: e vizitorit)?|dua q[eë] rrug[eë]timi(?: i vizitorit)?)\b/iu,
  header:/^(?:p[eë]r rrug[eë]timin(?: e vizitorit)?\s+["“«]([^"”»]+)["”»]\s*,?\s*(?:nis|fillo) nga faqja|dua q[eë] rrug[eë]timi(?: i vizitorit)?\s+["“«]([^"”»]+)["”»]\s+t[eë] (?:nis[eë]|filloj[eë]) nga faqja)\s+(.+)$/iu,
  then:/[,;]?\s+pastaj\s+/giu,choice:/^(?:ose|zgjidh midis)\s+/iu,or:/,?\s+ose\s+/giu,page:/^(?:vizito|hap|shko te) faqen\s+/iu,fn:/^(?:p[eë]rdor|hap) funksionin\s+/iu,action:/^t[eë]\s+/iu,fnText:'funksioni '
 },
 fr:{
  prefix:/^(?:pour le parcours(?: du visiteur| visiteur)?|je (?:souhaite|veux) que le parcours(?: du visiteur| visiteur)?)\b/iu,
  header:/^(?:pour le parcours(?: du visiteur| visiteur)?\s+["“«]([^"”»]+)["”»]\s*,?\s*(?:commencez|d[eé]marrez) sur la page|je (?:souhaite|veux) que le parcours(?: du visiteur| visiteur)?\s+["“«]([^"”»]+)["”»]\s+(?:commence|d[eé]marre) sur la page)\s+(.+)$/iu,
  then:/[,;]?\s+puis\s+/giu,choice:/^(?:soit|choisissez entre)\s+/iu,or:/,?\s+(?:soit|ou)\s+/giu,page:/^(?:visitez|ouvrez|aller sur) la page\s+/iu,fn:/^(?:utiliser|ouvrez) la fonction\s+/iu,action:/^de\s+/iu,fnText:'fonction '
 }
};
const mask=s=>s.replace(quoteMask,v=>'X'.repeat(v.length));
function splitAt(text,pattern){const parts=[];let start=0;for(const m of mask(text).matchAll(pattern)){parts.push(text.slice(start,m.index).trim());start=m.index+m[0].length}parts.push(text.slice(start).trim());return parts}
function step(raw,c){
 let x=raw.replace(c.action,'').trim();if(!safe(x,160))return null;
 if(c.page.test(x)){x=x.replace(c.page,'');return quoted.test(x)?x:null}
 if(c.fn.test(x)){x=x.replace(c.fn,'');return quoted.test(x)?c.fnText+x:null}
 // Do not guess an unordered branch outside an explicit choice stage.
 if([...mask(x).matchAll(c.or)].length||c.choice.test(x))return null;
 return x;
}
function parseNatural(line,c){
 const m=c.header.exec(line.replace(/\.$/u,''));if(!m)return null;
 const title=m[1]??m[2],body=m[3];if(!safe(title,100))return null;
 const [entry,...stages]=splitAt(body,c.then);
 if(!quoted.test(entry)||!safe(entry,122)||!stages.length||stages.length>11)return null;
 let chains=[[entry]];
 for(const stage of stages){
  if(!stage)return null;
  let choices;
  if(c.choice.test(stage)){
   choices=splitAt(stage.replace(c.choice,''),c.or);
   if(choices.length<2||choices.length>3)return null;
  }else choices=[stage];
  const options=choices.map(x=>step(x,c));if(options.some(x=>!x)||new Set(options).size!==options.length||chains.length*options.length>4)return null;
  chains=chains.flatMap(chain=>options.map(option=>[...chain,option]));
 }
 return {title,chains};
}
// Keep the previous line processing byte-for-byte when no author journey is
// present. If present inside a prose paragraph, split only at visible sentence
// boundaries outside quotes. Labelled text, headings and old declarations stay
// literal. Malformed recognisable declarations return an explicit failure.
export function naturalJourneyLines(prompt,language){
 const c=languages[language],lines=[];
 for(const raw of prompt.split(/\r?\n/u)){
  if(protectedLine(raw)){lines.push(raw);continue}
  const clean=raw.trim().replace(/^[-*]\s+/u,'');
  // Preserve punctuation in each final action. Split
  // a paragraph only where an explicit new author-journey opening occurs.
  const chunks=[];let start=0;for(const m of mask(clean).matchAll(/[.!?]\s+/gu)){chunks.push(clean.slice(start,m.index+1).trim());start=m.index+m[0].length}chunks.push(clean.slice(start).trim());
  if(!chunks.some(x=>c.prefix.test(x))){lines.push(raw);continue}
  for(const chunk of chunks){
   if(!chunk)continue;
   if(!c.prefix.test(chunk)){lines.push(chunk);continue}
   const value=parseNatural(chunk,c);if(!value)return null;lines.push(value);
  }
 }
 return lines;
}
