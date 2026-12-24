import {checkedDependencies} from './source-dependencies.mjs?v=50';
const pathOk=p=>typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(html|css|js|mjs)$/.test(p);
const smallText=s=>typeof s==='string'&&s.length>0&&s.length<=200&&!/[\u0000-\u001f]/u.test(s);
const int=(n,max=1000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const keys=new Set(['contact','booking','catalog','orders','payments','gallery','announcements','ticketSales','pasta','pizza','desserts']);
const kinds=new Set(['palette','accent','gallery','add-page','headline','text','title','legacy-title','card-text','card-title','card-style','add-card','section-text','section-style','add-section','rename-page','rename-section','move-section','section-layout','style','move-page','link-button','button-label','page-style','replace-copy','move-card','remove-card','duplicate-card','add-paragraph','remove-section','repair-metadata','repair-link','repair-resource','repair-accessibility']);
const validList=a=>Array.isArray(a)&&a.length<=keys.size&&a.every(k=>keys.has(k));
const bools=(o,fields)=>o&&fields.every(k=>typeof o[k]==='boolean');
export function checkedProjectMemory(raw,{id,revision,files}){
 if(raw===undefined||raw===null)return null;
 const invalid=()=>{throw Error('Invalid project memory')};
 if(!raw||raw.version!==1||raw.projectId!==id||raw.revision!==revision||raw.publicAccess!==false||typeof raw.focusManaged!=='boolean')invalid();
 const f=raw.focus;if(f!==null&&(!f||!raw.focusManaged||Object.keys(f).length!==3||!['page','section','card'].includes(f.kind)||!pathOk(f.path)||!Object.hasOwn(files,f.path)||!f.path.endsWith('.html')||!smallText(f.name)))invalid();
 const c=raw.lastChange;
 if(c!==null&&(!c||!raw.focusManaged||!['generated','manual','targeted-edit','replacement-draft','restore'].includes(c.kind)||!Array.isArray(c.operations)||c.operations.length>8||c.operations.some(x=>!x||!kinds.has(x.kind)||x.path!==undefined&&(!pathOk(x.path)||!Object.hasOwn(files,x.path)))||!Array.isArray(c.changedPaths)||c.changedPaths.length>100||c.changedPaths.some(p=>!pathOk(p))||!(c.restoredFrom===null||int(c.restoredFrom)&&c.restoredFrom>0&&c.restoredFrom<revision)))invalid();
 const a=raw.analysis;
 if(!a||!int(a.pageCount,500)||!int(a.sectionCount)||!int(a.cardCount)||!int(a.linkCount)||!int(a.issueCount)||!Array.isArray(a.pages)||a.pages.length>100||a.pages.length!==Math.min(a.pageCount,100)||new Set(a.pages.map(p=>p.path)).size!==a.pages.length||a.pages.some(p=>!p||!pathOk(p.path)||!p.path.endsWith('.html')||!Object.hasOwn(files,p.path)||!smallText(p.title)||!int(p.sectionCount)||!int(p.cardCount)||!int(p.linkCount)||!Array.isArray(p.sections)||p.sections.length>20||p.sections.some(x=>!smallText(x))||!Array.isArray(p.cards)||p.cards.length>20||p.cards.some(x=>!smallText(x))||typeof p.valid!=='boolean')||!bools(a.features,['contact','booking','catalog'])||!bools(a.community,['events','support'])||typeof a.ordersAllowed!=='boolean'||typeof a.valid!=='boolean'||typeof a.truncated!=='boolean'||!validList(a.excluded))invalid();
 const o=raw.origin;if(o!==null&&(!o||!['en','sq','fr'].includes(o.language)||!['required','excluded','informationalOnly','conditions'].every(k=>validList(o[k]))||!Array.isArray(o.declaredPages)||o.declaredPages.length>30||o.declaredPages.some(x=>!smallText(x))||!(o.declaredCount===null||int(o.declaredCount,30)&&o.declaredCount>=1)))invalid();
 const dependencies=checkedDependencies(a.dependencies,files);
 const analysis={...a};if(dependencies)analysis.dependencies=dependencies;else delete analysis.dependencies;
 // Only the known contract is kept. No arbitrary server HTML is rendered.
 return structuredClone({version:1,projectId:id,revision,focusManaged:raw.focusManaged,focus:f,lastChange:c,origin:o,analysis,publicAccess:false});
}
