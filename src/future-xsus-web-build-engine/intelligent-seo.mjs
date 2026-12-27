import {createHash} from 'node:crypto';
import {readSeo} from './seo.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {sourceDigest} from './project-memory.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const pathOk=v=>typeof v==='string'&&v.length<=220&&/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(v);
const sha=v=>createHash('sha256').update(v).digest('hex');
const normalize=s=>String(s??'').normalize('NFKC').replace(/\s+/gu,' ').trim();
const fold=s=>normalize(s).toLowerCase();
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>String(s??'').replace(/&(?:amp|lt|gt|quot|apos|#39|#160|nbsp|#x[0-9a-f]{1,6}|#[0-9]{1,7});/gi,m=>{const named={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'",'&#160;':' ','&nbsp;':' '};if(named[m.toLowerCase()]!==undefined)return named[m.toLowerCase()];const n=m.toLowerCase().startsWith('&#x')?parseInt(m.slice(3,-1),16):Number(m.slice(2,-1));return Number.isInteger(n)&&n>31&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):' '});
const clean=html=>String(html).replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ');
const text=html=>normalize(decode(clean(html).replace(/<[^>]*>/g,' ')));
const length=s=>Array.from(s).length;
function cut(s,n){const value=normalize(s);if(length(value)<=n)return value;const sliced=Array.from(value).slice(0,n).join(''),idx=sliced.lastIndexOf(' ');return (idx>=n*.65?sliced.slice(0,idx):sliced).trim()}
const excerpt=(s,n)=>length(s)>n?Array.from(s).slice(0,n).join('')+'…':s;
const headPattern=/<head\b[^>]*>([\s\S]*?)<\/head\s*>/gi;
const attr=(tag,name)=>{const re=new RegExp(String.raw`(?:^|\s)${name}\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>\x60=]+))`,'i'),m=re.exec(tag);return m?decode(m[1]??m[2]??m[3]):null};
const titleTags=head=>[...head.matchAll(/<title\b[^>]*>[\s\S]*?<\/title\s*>/gi)].map(m=>m[0]);
const descriptionTags=head=>[...head.matchAll(/<meta\b[^<>]*>/gi)].map(m=>m[0]).filter(t=>attr(t,'name')?.toLowerCase()==='description');
const validTitle=v=>length(v)>=10&&length(v)<=75;
const validDescription=v=>length(v)>=40&&length(v)<=170;
const stop=new Set(('the a an and or is are to of in on for by with as at from this that your you our we it be can will all about more here page home support contact learn discover new website site menu read view see no not has have how what each one two which ou et le la les un une des de du dans pour par avec sur ce cette ces votre vos nous vous il elle est sont au aux en se son sa ses plus ici qui que pas notre nos të te në ne dhe një nje për per me nga si që qe kjo ky këto keto ato ai ajo është eshte janë jane këtë kete ju ne tonë tone tuaj më me pa jo ku çfarë cf are nga edhe ka mund do faqja faqet krye rreth kontakt mëso').split(/\s+/));
const weights=Object.freeze({title:14,description:14,uniqueTitle:8,uniqueDescription:8,h1:10,viewport:8,language:6,headingOrder:6,imageAlt:6,links:8,reachable:6,content:6});
function terms(main,heading){
 const map=new Map();
 for(const [input,weight] of [[main,1],[heading,4]])for(const m of input.toLowerCase().matchAll(/[\p{L}\p{M}]{3,30}/gu)){const word=m[0];if(stop.has(word))continue;map.set(word,(map.get(word)??0)+weight)}
 return [...map].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'en')).slice(0,8).map(([v])=>v);
}
function localLink(path,href,known,ids){
 if(!href)return {target:path};if(href.startsWith('mailto:')||href.startsWith('tel:'))return {external:true};
 // Never request an outside address. Absolute and protocol-relative URLs are only counted.
 if(/^[a-z][a-z0-9+.-]*:|^\/\//i.test(href))return {external:true};
 if(href.startsWith('/'))return {broken:true,target:null}; // root-relative links are not portable under /sites/:id/
 try{const u=new URL(href,'https://xsus-private.invalid/'+path);if(u.origin!=='https://xsus-private.invalid')return {external:true};
  const target=decodeURIComponent(u.pathname.slice(1))||'index.html',fragment=decodeURIComponent(u.hash.slice(1));
  if(!known.has(target)||fragment&&!ids.get(target)?.has(fragment))return {broken:true,target:null};
  return {target}
 }catch{return {broken:true,target:null}}
}
function scan(files){
 const paths=Object.keys(files).filter(p=>pathOk(p)).sort();if(!paths.length||paths.length>100||!paths.includes('index.html'))throw Error('SEO audit limit exceeded');
 const known=new Set(paths),ids=new Map(),rows=[];for(const path of paths){
  const html=files[path],safe=clean(html),meta=readSeo(safe),headMatches=[...safe.matchAll(headPattern)],head=headMatches[0]?.[1]??'',main=/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i.exec(safe)?.[1]??'',headings=[...main.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)].map(m=>({level:Number(m[1]),text:text(m[2])})),paragraphs=[...main.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)].map(m=>text(m[1])).filter(Boolean);
  const titleCount=titleTags(head).length,descriptionCount=descriptionTags(head).length,rawHeads=[...html.matchAll(headPattern)],rawHead=rawHeads[0]?.[1]??'';
  const title=text(titleTags(head)[0]??''),description=normalize(attr(descriptionTags(head)[0]??'','content')??'');
  const body=text(main),actualHeading=headings.find(h=>h.level===1)?.text??meta.heading??'',images=[...safe.matchAll(/<img\b[^<>]*>/gi)].map(m=>m[0]);
  ids.set(path,new Set([...safe.matchAll(/<[a-z][^<>]*>/gi)].map(m=>attr(m[0],'id')).filter(Boolean)));
  rows.push({path,html,safe,title,description,titleCount,descriptionCount,meta,headings,paragraphs,body,actualHeading,images,bodyWords:(body.match(/[\p{L}\p{N}]+/gu)??[]).length,headSafe:headMatches.length===1&&rawHeads.length===1&&JSON.stringify(titleTags(head))===JSON.stringify(titleTags(rawHead))&&JSON.stringify(descriptionTags(head))===JSON.stringify(descriptionTags(rawHead)),links:[],broken:0,external:0});
 }
 for(const r of rows)for(const m of r.safe.matchAll(/<a\b[^<>]*>/gi)){const href=attr(m[0],'href');if(href===null)continue;const l=localLink(r.path,href,known,ids);if(l.external)r.external++;else if(l.broken)r.broken++;else if(l.target)r.links.push(l.target)}
 const reachable=new Set(['index.html']),queue=['index.html'],byPath=new Map(rows.map(r=>[r.path,r]));while(queue.length)for(const target of byPath.get(queue.shift()).links)if(!reachable.has(target)){reachable.add(target);queue.push(target)}
 return {rows,reachable};
}
function counts(rows,key){const result=new Map();for(const r of rows){const t=fold(r[key]);if(t)result.set(t,(result.get(t)??0)+1)}return result}
function signals(r,reachable,titles,descriptions){
 return {title:r.titleCount===1&&validTitle(r.title),description:r.descriptionCount===1&&validDescription(r.description),uniqueTitle:!!r.title&&titles.get(fold(r.title))===1,uniqueDescription:!!r.description&&descriptions.get(fold(r.description))===1,h1:r.meta.h1Count===1&&!!r.actualHeading,viewport:r.meta.viewport,language:!!r.meta.language,headingOrder:r.headings.length>0&&r.headings[0].level===1&&r.headings.every((h,i)=>i===0||h.level<=r.headings[i-1].level+1),imageAlt:r.images.every(t=>attr(t,'alt')!==null),links:r.broken===0,reachable:reachable.has(r.path),content:r.bodyWords>=20};
}
const issueFor={title:'title_quality',description:'description_quality',uniqueTitle:'duplicate_title',uniqueDescription:'duplicate_description',h1:'heading_h1',viewport:'mobile_viewport',language:'page_language',headingOrder:'heading_order',imageAlt:'missing_image_alt',links:'broken_internal_links',reachable:'unreachable_page',content:'thin_content'};
function goodCandidate(candidate,old,used,validator){const value=normalize(candidate);return value&&!/[\u0000-\u001f]/u.test(value)&&fold(value)!==fold(old)&&!used.has(fold(value))&&validator(value)?value:null}
const recognizedPageLabels=new Set(['home','about','about us','contact','menu','services','booking','reservations','gallery','shop','products','events','portfolio','ballina','kreu','rreth nesh','kontakt','menuja','shërbimet','rezervime','galeria','dyqani','produktet','evente','accueil','à propos','contact','menu','services','réservations','galerie','boutique','produits','événements']);
const usableHeading=h=>length(h)>=8||normalize(h).split(' ').length>=2||recognizedPageLabels.has(fold(h));
function proposalFor(r,s,usedTitles,usedDescriptions){
 if(!r.headSafe)return null;
 let title=null,description=null;const brand=normalize(r.meta.brand);
 if(!s.title||!s.uniqueTitle){
  const headings=[r.actualHeading,...r.headings.filter(h=>h.level===2||h.level===3).map(h=>h.text)].filter(h=>h&&usableHeading(h));
  const candidates=headings.flatMap(h=>[brand&&fold(brand)!==fold(h)?cut(h+' | '+brand,68):cut(h,68),cut(h,68)]);
  for(const candidate of candidates){title=goodCandidate(candidate,r.title,usedTitles,validTitle);if(title){usedTitles.add(fold(title));break}}
 }
 if(!s.description||!s.uniqueDescription){
  const candidates=[...r.paragraphs.map(p=>cut(p,155)),...r.paragraphs.slice(0,4).map((p,i)=>cut([p,r.paragraphs[i+1]].filter(Boolean).join(' '),155))];
  for(const candidate of candidates){description=goodCandidate(candidate,r.description,usedDescriptions,validDescription);if(description){usedDescriptions.add(fold(description));break}}
 }
 return title||description?{title,description}:null;
}
export function auditIntelligentSeo({projectId,sourceRevision,files}){
 if(!uuid(projectId)||!Number.isSafeInteger(sourceRevision)||sourceRevision<1)throw TypeError('Invalid SEO scope');
 createSourceEditor(files);const {rows,reachable}=scan(files),titles=counts(rows,'title'),descriptions=counts(rows,'description'),usedTitles=new Set(titles.keys()),usedDescriptions=new Set(descriptions.keys());
 const pages=rows.map(r=>{
  const result=signals(r,reachable,titles,descriptions),score=Object.entries(weights).reduce((sum,[key,value])=>sum+(result[key]?value:0),0),proposal=proposalFor(r,result,usedTitles,usedDescriptions);
  return {path:r.path,language:r.meta.language,title:excerpt(r.title,160),description:excerpt(r.description,300),titleLength:length(r.title),descriptionLength:length(r.description),wordCount:r.bodyWords,internalLinks:r.links.length,brokenLinks:r.broken,externalLinks:r.external,score,signals:result,issues:Object.entries(result).filter(([,v])=>!v).map(([k])=>issueFor[k]),topics:terms(r.body,r.actualHeading),proposal}
 });
 const summary={pages:pages.length,score:Math.round(pages.reduce((n,p)=>n+p.score,0)/pages.length),issues:pages.reduce((n,p)=>n+p.issues.length,0),repairablePages:pages.filter(p=>p.proposal).length};
 const digest=sourceDigest(files),planDigest=sha(JSON.stringify({version:1,projectId,sourceRevision,sourceDigest:digest,pages:pages.map(p=>({path:p.path,proposal:p.proposal}))}));
 return {version:1,projectId,sourceRevision,sourceDigest:digest,planDigest,measurement:'local-technical-content-audit',rankingGuaranteed:false,publicationAuthorized:false,summary,pages}
}
function patch(html,proposal){
 const matches=[...html.matchAll(headPattern)];if(matches.length!==1)throw Error('SEO repair blocked');const original=matches[0][0],head=matches[0][1];let next=head;
 if(proposal.title){for(const tag of titleTags(head))next=next.replace(tag,'');next+='<title>'+escape(proposal.title)+'</title>'}
 if(proposal.description){for(const tag of descriptionTags(head))next=next.replace(tag,'');next+='<meta name="description" content="'+escape(proposal.description)+'">'}
 // Do not change body, stylesheet, script, canonical, robots, viewport or any other head bytes.
 const without=(value)=>{let x=value;if(proposal.title)for(const tag of titleTags(x))x=x.replace(tag,'');if(proposal.description)for(const tag of descriptionTags(x))x=x.replace(tag,'');return x};
 if(without(head)!==without(next))throw Error('SEO repair blocked');
 const open=/^<head\b[^>]*>/i.exec(original)?.[0],close=/<\/head\s*>$/i.exec(original)?.[0];if(!open||!close)throw Error('SEO repair blocked');const newHead=open+next+close,start=matches[0].index;
 const result=html.slice(0,start)+newHead+html.slice(start+original.length);
 if((proposal.title&&text(titleTags(next)[0]??'')!==proposal.title)||(proposal.description&&normalize(attr(descriptionTags(next)[0]??'','content'))!==proposal.description))throw Error('SEO repair blocked');return result
}
export function applyIntelligentSeo({projectId,sourceRevision,files,planDigest,paths}){
 const before=auditIntelligentSeo({projectId,sourceRevision,files});
 if(planDigest!==before.planDigest)throw Error('Revision conflict');
 if(!Array.isArray(paths)||!paths.length||paths.length>100||new Set(paths).size!==paths.length||paths.some(p=>!pathOk(p)||!before.pages.find(r=>r.path===p)?.proposal))throw TypeError('Invalid SEO repair selection');
 const next={...files};for(const path of paths)next[path]=patch(files[path],before.pages.find(p=>p.path===path).proposal);
 const checked=createSourceEditor(next).snapshot().files,after=auditIntelligentSeo({projectId,sourceRevision:sourceRevision+1,files:checked});
 if(Object.keys(files).some(p=>!paths.includes(p)&&files[p]!==checked[p])||after.summary.issues>=before.summary.issues||after.pages.some((p,i)=>p.score<before.pages[i].score||p.issues.some(x=>!before.pages[i].issues.includes(x))))throw Error('SEO repair blocked');
 return {files:checked,before,after}
}
