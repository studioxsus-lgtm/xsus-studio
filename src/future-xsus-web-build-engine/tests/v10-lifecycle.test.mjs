import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
import {platformHead} from '../website-monitoring.mjs';

// Cross-feature integration against the actual gateway and disk stores;
// the core response and DNS/transport binding are controlled locally.
const host='https://future-xsus-web-build-engine.onrender.com', owner='owner';
const cases={en:'Create a professional bicycle repair website with Home and Contact. Receive contact requests. No online payments.',sq:'Krijo një website për servis biçikletash me Ballina dhe Kontakt. Prano kërkesa kontakti. Pa pagesa online.',fr:'Crée un site professionnel pour un atelier de réparation de vélos avec Accueil et Contact. Recevoir les demandes de contact. Sans paiement en ligne.'};
const labels={en:['Home','Contact'],sq:['Ballina','Kontakt'],fr:['Accueil','Contact']};
for(const [language,prompt] of Object.entries(cases)) test('V10 reconciles publication, backup, recovery, monitoring, SEO and analytics in '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v10-lifecycle-'));let base;
 const config={directory,verifyIdentity:async token=>[owner,'other'].includes(token)?{id:token}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'V10 QA '+language,language,design:{visualProfile:'professional'},pages:['index','contact'].map((path,i)=>({path:path+'.html',title:labels[language][i],sections:[{kind:'hero',title:labels[language][i],body:prompt}]}))})}}),publicOrigin:host,monitorAdapters:{platform:scope=>platformHead(scope,{fetchImpl:(url,opts)=>fetch(base+url.pathname,opts)})}};
 const rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt,allowedOrigins:['https://xsusstudio.com']});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate(owner,{name:'V10 QA '+language,language,prompt})).job.id,files=importArchive((await rt.download(owner,id)).archive).files;await rt.saveVersion(owner,id,files,0);
 const api=async(project,path,{method='GET',body,token=owner,status=200}={})=>{const r=await fetch(base+'/projects/'+project+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data};
 const get=(path)=>api(id,path),post=(path,body,status=200)=>api(id,path,{method:'POST',body,status});
 const filePaths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),publicPath=p=>base+'/sites/'+id+'/'+p;
 assert(filePaths.length>=2);assert.equal((await fetch(publicPath('index.html'))).status,404);
 const domain=await get('/domain');assert.equal(domain.stage,'unbound');assert.equal(domain.managedSubdomain.stage,'unbound');
 const seo=await get('/seo-intelligence');assert.equal(seo.pages.length,filePaths.length);assert.equal(seo.publication.published,false);
 for(const path of ['/publication','/domain','/backups','/monitoring','/analytics','/seo-intelligence']){await api(id,path,{token:null,status:401});await api(id,path,{token:'other',status:404})}
 const options={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 const checks=await post('/publication/check',{...options,smartPublish:true});assert.equal(checks.ready,true);assert(checks.smartPublication);
 let receipt;for(let i=0;i<filePaths.length;i+=4){const preview=await post('/publication/preview',{...options,paths:filePaths.slice(i,i+4),smartPublicationId:checks.smartPublication.id});receipt=preview.smartPreviewReceipt??receipt}
 assert(receipt);const publish={...options,action:'smart-publish',approved:true,smartPublicationId:checks.smartPublication.id,smartPreviewReceipt:receipt};
 const pub=await post('/publication',publish);assert.equal(pub.published,true);assert.equal(pub.indexable,false);assert.equal(pub.verification.smartPublishing.renderedPages,filePaths.length);
 for(const path of filePaths){const r=await fetch(publicPath(path),{method:'HEAD'});assert.equal(r.status,200);assert.equal(r.headers.get('x-xsus-release'),pub.release);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');assert(r.headers.get('content-security-policy'));assert(r.headers.get('strict-transport-security'))}
 const monitor=await post('/monitoring',{action:'check',expectedRevision:0,expectedRelease:pub.release});assert.equal(monitor.status,'healthy');assert(monitor.latest.checks.length>=2);assert.equal((await get('/analytics')).advanced.firstDay,null);
 for(const p of filePaths){const r=await fetch(publicPath(p));assert.equal(r.status,200);await r.text()}
 await rt.flushTraffic();assert.equal((await get('/analytics')).advanced.periods[7].views,filePaths.length);
 const ops=await rt.getOperations(owner,id);await rt.mutateOperations(owner,id,{action:'contact.create',payload:{name:'Synthetic QA',email:'qa@example.invalid',message:'Private QA'},expectedRevision:ops.revision,sourceRevision:1,requestId:randomUUID()});
 const backup=await post('/backups',{action:'create',expectedRevision:0,expectedSourceRevision:1}),entry=backup.backups[0];assert.equal(entry.sections,9);assert.equal(entry.summary.records,1);assert.equal(entry.summary.published,true);
 const copy=await post('/backups',{action:'recover',expectedRevision:backup.revision,backupId:entry.id,sha256:entry.sha256,approved:true});const clone=copy.project.id;assert.notEqual(clone,id);
 assert.equal((await api(clone,'/publication')).published,false);assert.equal((await api(clone,'/domain')).stage,'unbound');assert.equal((await api(clone,'/domain')).managedSubdomain.stage,'unbound');assert.equal((await api(clone,'/analytics')).advanced.firstDay,null);assert.equal((await api(clone,'/monitoring')).status,'not_published');assert.equal((await rt.getOperations(owner,clone)).contacts.length,1);assert.deepEqual((await rt.getVersion(owner,clone,1)).files,files);assert.equal((await fetch(base+'/sites/'+clone+'/index.html')).status,404);
 assert.equal((await get('/publication')).release,pub.release);assert.equal((await get('/analytics')).advanced.periods[7].views,filePaths.length);
 await post('/publication',{action:'unpublish',expectedRelease:pub.release});for(const p of filePaths)assert.equal((await fetch(publicPath(p))).status,404);
 assert.equal((await get('/monitoring')).status,'not_published');assert.equal((await get('/monitoring')).history.length,1);assert.equal((await get('/analytics')).advanced.periods[7].views,filePaths.length);
 const restarted=await createPersistentRuntime(config);assert.equal((await restarted.getPublication(owner,id)).published,false);assert.equal((await restarted.getAnalytics(owner,id)).advanced.periods[7].views,filePaths.length);assert.deepEqual((await restarted.getVersion(owner,clone,1)).files,files);
});
