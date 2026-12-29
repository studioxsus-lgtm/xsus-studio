// V13.2: explicit, multilingual, branching visitor journeys. The reviewed
// routes remain authoritative; a graph cannot grant permissions or create
// a route. Unlike the heuristic journey, only requested edges are rendered.
import {posix} from 'node:path';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const label=/^\s*(?:visitor (?:journey|path)|rrug[eë]timi i vizitorit|rruga e vizitorit|parcours (?:du visiteur|visiteur))\s*:/iu;
const strings={
 en:{syntax:'Specify each visitor journey as an ordered list of existing pages, for example: Visitor journey: Home → Services → Contact.',graph:'The visitor journeys contain a loop, conflicting instructions, or too many destinations. Specify up to three next pages per page, without cycles.',missing:'A visitor journey names a missing or ambiguous page. Use the exact title of an existing page.',next:'Continue to',choose:'Choose your next step'},
 sq:{syntax:'Përcakto çdo rrugëtim si listë faqesh ekzistuese sipas radhës, p.sh. Rrugëtimi i vizitorit: Kreu → Shërbimet → Kontakti.',graph:'Rrugëtimet kanë përsëritje ciklike, udhëzime në konflikt ose shumë destinacione. Përcakto deri në tri faqe pasuese për faqe, pa cikle.',missing:'Rrugëtimi emërton një faqe që mungon ose nuk është e qartë. Përdor titullin e saktë të një faqeje ekzistuese.',next:'Vazhdo te',choose:'Zgjidh hapin e radhës'},
 fr:{syntax:'Indiquez chaque parcours sous forme de pages existantes dans l’ordre, par exemple : Parcours du visiteur : Accueil → Services → Contact.',graph:'Les parcours contiennent une boucle, des instructions contradictoires ou trop de destinations. Indiquez au plus trois pages suivantes par page, sans cycle.',missing:'Un parcours mentionne une page absente ou ambiguë. Utilisez le titre exact d’une page existante.',next:'Poursuivre vers',choose:'Choisissez votre prochaine étape'}
};
const issue=(language,key)=>({questions:[strings[language][key]]});
const noExtra=/\b(?:no (?:additional|extra) sections|without (?:additional|extra) sections|only (?:the )?specified sections|do not add (?:any )?sections|pa seksione shtese|mos shto seksione|vetem seksionet e kerkuara|sans sections supplementaires|uniquement les sections demandees|n ajoutez pas de sections|no navigation|no links|without links|without navigation|pa navigim|pa lidhje|mos shto lidhje|sans navigation|sans liens)\b/u;
const scopedStory=/^\s*(?:on (?:the )?page|n[eë] faqen|sur la page)\s+["“«][^"”»\n]+["”»]\s*,?\s*(?:(?:present|introduce|explain|prezanto|shpjego|pr[eé]sentez|expliquez)\s+["“«]|(?:create|add|krijo|shto|cr[eé]ez|ajoutez)\s+(?:a section|section|nj[eë] seksion|seksionin|une section|la section))/imu;
export function parseDynamicArchitecture(prompt,language='en'){
 if(typeof prompt!=='string'||!Object.hasOwn(strings,language))throw TypeError('Invalid architecture input');
 const lines=prompt.split(/\r?\n/),routes=[],rest=[];
 for(const line of lines){
  if(!label.test(line)){rest.push(line);continue}
  const chain=line.replace(label,'').trim().split(/\s*(?:→|->|,\s+(?:then|pastaj|puis)\b)\s*/iu).map(x=>x.trim());
  if(chain.length<2||chain.length>12||chain.some(x=>!x||x.length>120||/[\u0000-\u001f<>:/\\]/u.test(x))||routes.length>=8)return issue(language,'syntax');
  if(new Set(chain.map(fold)).size!==chain.length)return issue(language,'graph');
  routes.push(chain);
 }
 const clean=rest.join('\n');
 if(!routes.length)return {prompt,routes};
 if(!clean.trim())return issue(language,'syntax');
 if(noExtra.test(fold(clean))||scopedStory.test(clean))return issue(language,'graph');
 return {prompt:clean,routes};
}
// A strict declared page list lets us refuse missing titles before either
// core request or persistent job allocation. Explicit file paths are resolved
// only against the reviewed actual route set, never guessed from page titles.
export function preflightDynamicArchitecture(declaration,pageList,language='en'){
 if(!declaration.routes.length)return null;
 const titles=declaration.routes.flat();
 if(pageList?.strict&&Array.isArray(pageList.names)&&!titles.some(x=>/\.html$/i.test(x))){
  const result=compileDynamicArchitecture(declaration,pageList.names.map((title,i)=>({title,path:'page-'+i+'.html'})),language);
  if(result.questions)return result;
 }
 return null;
}
export function compileDynamicArchitecture(declaration,pages,language='en'){
 const c=strings[language],map=new Map(),edges=new Map();
 function resolve(name){
  const n=fold(name),matches=pages.filter(p=>fold(p.title)===n||fold(p.path)===n);
  return matches.length===1?matches[0]:null;
 }
 for(const chain of declaration.routes){
  const nodes=chain.map(resolve);
  if(nodes.some(p=>!p))return issue(language,'missing');
  if(new Set(nodes.map(p=>p.path)).size!==nodes.length)return issue(language,'graph');
  for(const node of nodes)map.set(node.path,node);
  for(let i=0;i<nodes.length-1;i++){
   const from=nodes[i].path,to=nodes[i+1].path;
   if(!edges.has(from))edges.set(from,new Set());
   edges.get(from).add(to);
   if(edges.get(from).size>3)return issue(language,'graph');
  }
 }
 // Validate the merged graph, not just individual paths.
 const visiting=new Set(),done=new Set();
 function cycle(path){
  if(visiting.has(path))return true;if(done.has(path))return false;
  visiting.add(path);
  for(const next of edges.get(path)??[])if(cycle(next))return true;
  visiting.delete(path);done.add(path);return false;
 }
 if([...map.keys()].some(cycle))return issue(language,'graph');
 const sections=Object.create(null);
 for(const [path,next] of edges)sections[path]=[{kind:next.size===1?'action':'cards',heading:next.size===1?c.next:c.choose,body:null,links:[...next].map(to=>({path:to,label:map.get(to).title,summary:null}))}];
 return {version:1,pages:sections};
}
// Verify after every downstream compiler. The base renderer owns these links;
// use the actual relative hrefs, not merely the planned node count.
export function verifyDynamicArchitecture(files,plan){
 const expected=Object.entries(plan.pages);
 for(const [path,groups] of expected){
  if(typeof files[path]!=='string')return false;
  const html=files[path],actual=[...html.matchAll(/<a\b[^>]*\bclass="xs-journey-link"[^>]*\bhref="([^"]+)"[^>]*>/gu)].map(m=>m[1]);
  const links=groups.flatMap(g=>g.links.map(l=>posix.relative(posix.dirname(path),l.path)));
  if(actual.length!==links.length||links.some((l,i)=>actual[i]!==l)||groups.some(g=>g.links.some(l=>typeof files[l.path]!=='string')))return false;
 }
 // Terminal nodes must not acquire inferred journey edges.
 for(const [path,html] of Object.entries(files))if(path.endsWith('.html')&&!Object.hasOwn(plan.pages,path)&&/\bclass="xs-journey-link"/u.test(html))return false;
 return true;
}
