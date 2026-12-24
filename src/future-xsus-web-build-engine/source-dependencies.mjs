// Evidence-based static project graph: local literal references only. No source
// is executed, no external URLs or visitor/owner records are fetched or exposed.
import {posix} from 'node:path';
const filePath=/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-zA-Z0-9_-]+$/;
const maxEdges=50000,maxFiles=500,maxDisplay=100,maxRefs=30;
const has=(o,k)=>Object.hasOwn(o,k);
const uniqueSorted=a=>[...new Set(a)].sort();
const decode=s=>s.replace(/&(?:amp|quot|apos|#39|lt|gt);/g,m=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'",'&lt;':'<','&gt;':'>'}[m]));
const attrs=s=>Object.fromEntries([...s.matchAll(/\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)].map(m=>[m[1].toLowerCase(),decode(m[2]??m[3]??m[4]??'')]));
const noComments=s=>s.replace(/<!--[\s\S]*?-->/g,' ');
function markupInfo(html){
 const clean=noComments(html),inlines=[];
 const visible=clean.replace(/<(script|style|template)\b((?:"[^"]*"|'[^']*'|[^'"<>])*)>([\s\S]*?)<\/\1\s*>/gi,(_,tag,a,body)=>{if(tag.toLowerCase()!=='template')inlines.push({tag:tag.toLowerCase(),a:attrs(a),body});return '<'+tag+a+'></'+tag+'>'});
 const tags=[...visible.matchAll(/<([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>/gi)].map(m=>({tag:m[1].toLowerCase(),a:attrs(m[2])}));
 return {tags,inlines,ids:new Set(tags.map(t=>t.a.id).filter(Boolean))};
}
function classify(from,raw,kind){
 const ref=raw.trim();if(!ref)return {type:'ignored'};
 // Never return raw external URLs, query strings, data URLs or unsafe references.
 if(/^data:/i.test(ref))return {type:'embedded'};
 if(/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref))return {type:'external'};
 const hash=ref.indexOf('#'),base=hash>=0?ref.slice(0,hash):ref,fragment=hash>=0?ref.slice(hash+1):null,pathPart=base.split('?')[0];
 let path=pathPart?posix.normalize(pathPart.startsWith('/')?pathPart.slice(1):posix.join(posix.dirname(from),pathPart)):from;
 // Only literal file references are resolved. Bare JS package names and
 // extensionless routing cannot be equated to an existing local file.
 if(kind==='module'&&pathPart&&!/^(?:\.\.?\/|\/)/.test(pathPart))return {type:'dynamic'};
 if(!filePath.test(path)||path.length>200||fragment!==null&&fragment.length>120)return {type:'unresolved'};
 let anchor=null;if(fragment){try{anchor=decodeURIComponent(fragment)}catch{return {type:'unresolved'}}if(!/^[\p{L}\p{N}_:.-]+$/u.test(anchor))return {type:'unresolved'}}
 return {type:'local',path,fragment:kind==='page'?anchor:null};
}
function jsTokens(source){
 // Bounded lexical extraction (not a general JS parser): ignore comments and
 // templates; preserve quoted literal strings for imports and require calls.
 const out=[];let i=0;
 while(i<source.length){const c=source[i],n=source[i+1];if(/\s/.test(c)){i++;continue}if(c==='/'&&n==='/'){i=source.indexOf('\n',i+2);if(i<0)break;continue}if(c==='/'&&n==='*'){const end=source.indexOf('*/',i+2);if(end<0)break;i=end+2;continue}
 if(c==='/'&&(!out.length||['=','(','[','{',',',':',';','!','?','return','case','=>'].includes(out.at(-1)?.value))){let j=i+1,inClass=false,closed=false;while(j<source.length&&source[j]!=='\n'){const z=source[j++];if(z==='\\'){j++;continue}if(z==='[')inClass=true;if(z===']')inClass=false;if(z==='/'&&!inClass){closed=true;break}}if(closed){while(/[a-z]/i.test(source[j]??''))j++;out.push({kind:'unknown',value:'regex'});i=j;continue}}
 if(c==='"'||c==="'"||c==='`'){const quote=c;let raw='',escaped=false,closed=false;i++;while(i<source.length){const ch=source[i++];if(ch==='\\'){escaped=true;i++;continue}if(ch===quote){closed=true;break}raw+=ch}out.push({kind:quote==='`'||escaped||!closed?'unknown':'string',value:raw});continue}
 if(/[a-zA-Z_$]/.test(c)){let j=i+1;while(j<source.length&&/[\w$]/.test(source[j]))j++;out.push({kind:'word',value:source.slice(i,j)});i=j;continue}
 out.push({kind:'punct',value:c});i++;
 }
 return out;
}
function moduleReferences(source,add,unknown){const t=jsTokens(source);for(let i=0;i<t.length;i++){const a=t[i];if(a.kind!=='word'||!['import','export','require','fetch'].includes(a.value)||t[i-1]?.value==='.')continue;const b=t[i+1];
 if(a.value==='fetch'&&b?.value==='('){unknown();continue}
 if(a.value==='import'&&b?.value==='.' )continue; // import.meta
 if((a.value==='require'||a.value==='import')&&b?.value==='('){if(t[i+2]?.kind==='string'&&t[i+3]?.value===')')add(t[i+2].value,'module');else unknown();continue}
 if(a.value==='import'&&b?.kind==='string'){add(b.value,'module');continue}
 if(a.value!=='import'&&a.value!=='export')continue;
 // ES import/export declarations: only the bounded declaration prefix.
 let j=i+1;for(;j<Math.min(t.length,i+80);j++){const v=t[j].value;if(v===';'||v==='='||v==='('||['import','export','function','class','const','let','var','return'].includes(v))break;if(v==='from'&&t[j].kind==='word'){if(t[j+1]?.kind==='string')add(t[j+1].value,'module');else unknown();break}}
 }}
function cssReferences(source,add,unknown){
 // Inspect literal @import and url() tokens outside quoted CSS copy/comments.
 const reImport=/^@import\s+(?:url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)|"([^"]*)"|'([^']*)')/i;
 const reUrl=/^url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/i;
 let i=0;while(i<source.length){const c=source[i],n=source[i+1];if(c==='/'&&n==='*'){const end=source.indexOf('*/',i+2);if(end<0)break;i=end+2;continue}if(c==='"'||c==="'"){i++;while(i<source.length){const z=source[i++];if(z==='\\'){i++;continue}if(z===c)break}continue}if(c==='\\'){i+=2;continue}
  if(c==='@'&&source.slice(i,i+7).toLowerCase()==='@import'){const m=reImport.exec(source.slice(i));if(m){add(m[1]??m[2]??m[3]??m[4]??m[5],'stylesheet');i+=m[0].length;continue}unknown()}
  if((c==='u'||c==='U')&&!/[\w-]/.test(source[i-1]??'')&&source.slice(i,i+4).toLowerCase()==='url('){const m=reUrl.exec(source.slice(i));if(m){add(m[1]??m[2]??m[3],'asset');i+=m[0].length;continue}unknown()}
  i++;
 }
}
export function analyzeSourceDependencies(files){
 const paths=Object.keys(files).sort();if(paths.length>maxFiles)throw TypeError('Too many files');
 const pages=paths.filter(p=>p.endsWith('.html')),info=new Map(pages.map(p=>[p,markupInfo(files[p])]));
 const edgeMap=new Map(),issues=new Map();let externalCount=0,embeddedCount=0,dynamicCount=0,overflow=false;
 const issue=(code,from,to=null,fragment=null)=>{const entry={code,from,...(to?{to}:{}),...(fragment?{fragment}:{})};const key=JSON.stringify(entry);if(!issues.has(key)){if(issues.size>=maxEdges)overflow=true;else issues.set(key,entry)}};
 const collect=(from,raw,kind)=>{const ref=classify(from,raw,kind);if(ref.type==='external'){externalCount++;return}if(ref.type==='embedded'){embeddedCount++;return}if(ref.type==='dynamic'){dynamicCount++;return}if(ref.type==='ignored')return;if(ref.type==='unresolved'){dynamicCount++;return}
 const {path:to,fragment}=ref,entry={from,to,kind,...(fragment?{fragment}:{})};const key=JSON.stringify(entry);if(!edgeMap.has(key)){if(edgeMap.size>=maxEdges){overflow=true;return}edgeMap.set(key,entry)}
 if(!has(files,to)){issue('missing-file',from,to);return}
 if(fragment&&(!info.has(to)||!info.get(to).ids.has(fragment)))issue('missing-anchor',from,to,fragment);
 };
 for(const path of paths){const add=(r,k)=>collect(path,r,k),unknown=()=>dynamicCount++;if(info.has(path)){const {tags,inlines}=info.get(path);for(const {tag,a} of tags){if(a.href!==undefined&&tag==='a')add(a.href,'page');if(tag==='link'&&a.href!==undefined)add(a.href,a.rel?.toLowerCase()==='stylesheet'?'stylesheet':'asset');if(tag==='script'&&a.src!==undefined)add(a.src,'script');if(['img','source','video','audio','iframe','embed'].includes(tag)&&a.src!==undefined)add(a.src,'asset');if(tag==='form'&&a.action)unknown();if(a.srcset!==undefined)unknown()}for(const item of inlines){if(item.tag==='style')cssReferences(item.body,add,unknown);else if(!item.a.src)moduleReferences(item.body,add,unknown)}}else if(path.endsWith('.css'))cssReferences(files[path],add,unknown);else if(/\.m?js$/.test(path))moduleReferences(files[path],add,unknown)}
 const edges=[...edgeMap.values()],resourceAdj=new Map(paths.map(p=>[p,new Set()])),linkedBy=new Map(paths.map(p=>[p,new Set()])),outgoing=new Map(paths.map(p=>[p,new Set()]));
 for(const {from,to,kind} of edges){outgoing.get(from).add(to);if(has(files,to)){if(kind==='page'){if(from!==to)linkedBy.get(to).add(from)}else resourceAdj.get(from).add(to)}}
 const usedBy=new Map(paths.map(p=>[p,new Set()]));for(const page of pages){const seen=new Set([page]),queue=[page];for(let i=0;i<queue.length;i++)for(const dest of resourceAdj.get(queue[i])??[]){if(!seen.has(dest)){seen.add(dest);queue.push(dest);usedBy.get(dest).add(page)}}}
 const rows=paths.map(path=>({path,kind:path.endsWith('.html')?'page':path.endsWith('.css')?'stylesheet':/\.m?js$/.test(path)?'script':'asset',references:uniqueSorted([...outgoing.get(path)]),linkedBy:uniqueSorted([...linkedBy.get(path)]),usedByPages:uniqueSorted([...usedBy.get(path)])}));
 const display=rows.slice(0,maxDisplay).map(r=>({path:r.path,kind:r.kind,referenceCount:r.references.length,references:r.references.slice(0,maxRefs),linkedByCount:r.linkedBy.length,linkedBy:r.linkedBy.slice(0,maxRefs),usedByCount:r.usedByPages.length,usedByPages:r.usedByPages.slice(0,maxRefs)}));
 const allIssues=[...issues.values()],truncated=overflow||rows.length>maxDisplay||allIssues.length>maxRefs||rows.some(r=>r.references.length>maxRefs||r.linkedBy.length>maxRefs||r.usedByPages.length>maxRefs);
 return {summary:{version:1,method:'static-literal',fileCount:paths.length,edgeCount:edges.length,missingCount:allIssues.length,externalCount,embeddedCount,dynamicCount,files:display,issues:allIssues.slice(0,maxRefs),truncated,scanComplete:!overflow},edges,issues:allIssues,rows,scanComplete:!overflow};
}
export function compareSourceDependencies(before,after){
 const old=analyzeSourceDependencies(before),next=analyzeSourceDependencies(after),changed=uniqueSorted([...Object.keys(before),...Object.keys(after)].filter(p=>before[p]!==after[p])),oldIssues=new Set(old.issues.map(x=>JSON.stringify(x))),newIssues=next.issues.filter(x=>!oldIssues.has(JSON.stringify(x))),direct=changed.filter(p=>p.endsWith('.html'));
 const oldRows=new Map(old.rows.map(r=>[r.path,r])),nextRows=new Map(next.rows.map(r=>[r.path,r]));const dependent=new Set(),linked=new Set();for(const p of changed)for(const r of [oldRows.get(p),nextRows.get(p)]){for(const page of r?.usedByPages??[])dependent.add(page);for(const page of r?.linkedBy??[])if(page.endsWith('.html'))linked.add(page)}
 for(const p of direct){dependent.delete(p);linked.delete(p)}
 return {version:1,method:'static-literal',changedPaths:changed.slice(0,maxDisplay),changedCount:changed.length,directPages:direct.slice(0,maxDisplay),dependentPages:uniqueSorted([...dependent]).slice(0,maxDisplay),linkedPages:uniqueSorted([...linked]).slice(0,maxDisplay),newIssueCount:newIssues.length,beforeIssueCount:old.issues.length,afterIssueCount:next.issues.length,scanComplete:old.scanComplete&&next.scanComplete,truncated:changed.length>maxDisplay||direct.length>maxDisplay||dependent.size>maxDisplay||linked.size>maxDisplay};
}
