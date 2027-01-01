// V20.3 portable scope grammar: an explicit multi-page visual transaction.
// This file is mirrored in the Studio browser. The server independently
// replays every operation; the browser independently binds each named page.
import {readSeo} from './seo.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const heads=new Set(['visual changes on multiple pages','ndryshime vizuale ne disa faqe','modifications visuelles sur plusieurs pages']);
const header=s=>heads.has(fold(s).replace(/^##\s+/u,'').replace(/:\s*$/u,'').trim());
export const isVisualBatchRequest=prompt=>typeof prompt==='string'&&header(prompt.trim().split(/\r?\n/u)[0]);
const motion='(?:motion|animations?|animacionet?|l[eë]vizj(?:a|en)|les animations?)';
const media="(?:media layout|image layout|kompozimi?n? (?:i|e) imazhit|paraqitj(?:a|en) e imazhit|(?:la )?composition de l.image|mise en page de l.image)";
const image="(?:image|illustration|imazh(?:i|in)?|ilustrim(?:i|in)?|l.image|l.illustration)";
const verb='(?:(?:change|set|modify|ndrysho|vendos|modifiko|modifie[rz]?|changez|reglez|réglez)\\s+(?:(?:the|les?|la)\\s+)?)?';
const page='(?:on (?:the )?page|in (?:the )?page|n[eë] faqen|sur la page|dans la page)';
const ref='(?:"(?<plain>[^"<>\\u0000-\\u001f]{1,120})"|“(?<curly>[^”<>\\u0000-\\u001f]{1,120})”|«(?<french>[^»<>\\u0000-\\u001f]{1,120})»)';
const command=new RegExp('^'+verb+'(?<axis>'+motion+'|'+media+'|'+image+')\\s+'+page+'\\s+'+ref+'\\s*(?::|\\s+(?:to|n[eë]|en|à))\\s*(?<value>[^<>\\u0000-\\u001f]{1,80})[.!?]?\\s*$','iu');
const home=['home','homepage','home page','index','kreu','kryefaqja','kryefaqes','ballina','ballines','accueil','page d’accueil'];
function resolve(files,target){
 if(Object.hasOwn(files,target)&&target.endsWith('.html'))return target;
 const key=fold(target),pages=Object.keys(files).filter(p=>p.endsWith('.html')),matches=pages.filter(path=>{
  const meta=readSeo(files[path]),base=path.split('/').at(-1).slice(0,-5).replace(/[-_]/g,' ');
  const names=[meta.heading,meta.title,base,...(path==='index.html'?home:[])];
  return names.some(x=>x&&fold(x)===key);
 });
 if(matches.length!==1)throw Error('Ambiguous visual target');return matches[0];
}
export function visualBatchScopes(files,prompt){
 if(!isVisualBatchRequest(prompt))return null;
 const lines=prompt.trim().split(/\r?\n/u).slice(1).map(x=>x.trim()).filter(Boolean).map(x=>x.replace(/^[-*]\s+/u,''));
 if(lines.length<2||lines.length>8)throw Error('Invalid visual batch');
 const groups=new Map();
 for(const line of lines){
  const m=command.exec(line.replace(/[.!?]$/u,''));if(!m)throw Error('Invalid scoped operation');
  const path=resolve(files,m.groups.plain??m.groups.curly??m.groups.french);
  const axis=new RegExp('^'+motion+'$','iu').test(m.groups.axis)?'motion':new RegExp('^'+image+'$','iu').test(m.groups.axis)?'image':'media';
  const g=groups.get(path)??{path,axes:[],lines:[]};
  if(g.axes.includes(axis))throw Error('Duplicate visual axis');
  g.axes.push(axis);g.lines.push(line);groups.set(path,g);
 }
 if(groups.size<2||groups.size>4)throw Error('Invalid visual target count');
 return [...groups.values()];
}
