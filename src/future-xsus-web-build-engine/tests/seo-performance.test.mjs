import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {gunzipSync,brotliDecompressSync} from 'node:zlib';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway,acceptsGzip,preferredPublicEncoding} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {readSeo,auditWebsiteSeo,writeSeo, optimizeWebsiteSeo} from '../seo.mjs';
import {importArchive} from '../archive-import.mjs';
const pages=['index','menu','reservations','contact'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p,body:'Confirmed '+p+' information for the website.'}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Bella Italia QA',pages,language:'en',design:{visualProfile:'restaurant',palette:'bistro'}})}});
const identity=async token=>token==='owner'?{id:'owner'}:null;
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'xsus-seo-'));const runtime=await createPersistentRuntime({directory,verifyIdentity:identity,generate:generation,publicOrigin:'https://verified.example.test'});
 const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'Bella Italia QA',prompt:'restaurant'});const id=created.job.id,base='http://127.0.0.1:'+server.address().port,site=base+'/sites/'+id+'/';
 const publish=input=>fetch(base+'/projects/'+id+'/publication',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({action:'publish',approved:true,includeCatalog:false,expectedRelease:null,sourceRevision:0,operationsRevision:0,...input})});
 const raw=(url,headers={},method='GET')=>new Promise((resolve,reject)=>{const r=request(url,{method,headers},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))});r.on('error',reject);r.end()});
 return {runtime,id,base,site,publish,raw}
}
test('generates distinct title and description from actual saved page content, plus mobile stylesheet',async()=>{
 const out=await generation(),files=out.result.project.files;
 for(const {path,issues} of auditWebsiteSeo(files)){assert.equal(issues.length,0,path+': '+issues);const meta=readSeo(files[path]);assert.match(meta.title,/Bella Italia QA/);assert.match(meta.description,/Confirmed/)}
 assert.match(files['design.css'],/XSUS V3 mobile and performance/);
 const legacy={...files,'index.html':files['index.html'].replace(/<meta name="description"[^>]+>/,'')};assert.ok(auditWebsiteSeo(legacy).find(p=>p.path==='index.html').issues.includes('missing_description'));
 assert.equal(auditWebsiteSeo(optimizeWebsiteSeo(legacy)).find(p=>p.path==='index.html').issues.includes('missing_description'),false);
 assert.match(writeSeo(files['index.html'],{title:'A & B',description:'<safe> & details'}),/<title>A &amp; B<\/title>/);
});
test('public HTML compression and canonical, noindex by default, sitemap explicit opt-in and unpublish reverses access',async t=>{
 const f=await fixture(t);assert.equal((await fetch(f.site+'sitemap.xml')).status,404);
 assert.equal((await f.publish({indexable:'yes'})).status,400);
 const one=await (await f.publish({indexable:false})).json();assert.equal(one.indexable,false);assert.equal(one.sitemapPath,null);
 const plain=await f.raw(f.site+'index.html',{'Accept-Encoding':'identity','Host':'untrusted.example'});
 const compressed=await f.raw(f.site+'index.html',{'Accept-Encoding':'gzip','Host':'untrusted.example'});
 assert.equal(plain.status,200);assert.equal(compressed.status,200);assert.equal(compressed.headers['content-encoding'],'gzip');assert.equal(compressed.headers.vary,'Accept-Encoding');assert.equal(compressed.headers['cache-control'],'no-store');
 assert.equal(gunzipSync(compressed.body).toString(),plain.body.toString());assert.ok(compressed.body.length<plain.body.length*.6);
 const text=plain.body.toString();assert.match(text,/name="robots" content="noindex,follow"/);assert.match(text,/name="description" content="Confirmed index information/);assert.match(text,/rel="canonical" href="https:\/\/verified.example.test\/sites\//);assert.doesNotMatch(text,/untrusted.example/);assert.match(text,/property="og:title"/);
 assert.equal((await f.raw(f.site+'index.html',{'Accept-Encoding':'gzip;q=0'})).headers['content-encoding'],undefined);
 const head=await f.raw(f.site+'index.html',{'Accept-Encoding':'gzip'},'HEAD');assert.equal(head.status,200);assert.equal(head.body.length,0);assert.equal(head.headers['content-encoding'],'gzip');
 assert.equal((await fetch(f.site+'sitemap.xml')).status,404);
 const two=await(await f.publish({expectedRelease:one.release,indexable:true})).json();assert.equal(two.indexable,true);assert.equal(two.sitemapPath,'/sites/'+f.id+'/sitemap.xml');
 const xml=await fetch(f.site+'sitemap.xml');assert.equal(xml.status,200);assert.match(xml.headers.get('content-type'),/application\/xml/);const sitemap=await xml.text();assert.equal((sitemap.match(/<loc>/g)||[]).length,4);assert.match(sitemap,/verified.example.test/);assert.doesNotMatch(sitemap,/projects\/|owner/);
 const on=await(await fetch(f.site+'index.html')).text();assert.match(on,/name="robots" content="index,follow"/);
 const robots=await(await fetch(f.base+'/robots.txt')).text();assert.match(robots,/Disallow: \/projects\//);assert.doesNotMatch(robots,new RegExp(f.id));
 await f.publish({action:'unpublish',expectedRelease:two.release});assert.equal((await fetch(f.site+'index.html')).status,404);assert.equal((await fetch(f.site+'sitemap.xml')).status,404);
});
test('cover dimensions, eager above fold and lazy on other pages, no user supplied dimensions trusted',async t=>{
 const f=await fixture(t);const jpg='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDJoooryT6Q/9k=';
 const files=importArchive((await f.runtime.download('owner',f.id)).archive).files;
 for(const p of ['index.html','menu.html'])files[p]=files[p].replace('</h1>','</h1><figure class="xs-owner-cover"><img src="'+jpg+'" alt="QA cover" loading="lazy" width="9999" height="9999"></figure>');
 await f.runtime.saveVersion('owner',f.id,files,0);const response=await f.publish({sourceRevision:1});assert.equal(response.status,200,await response.clone().text());
 const home=await(await fetch(f.site+'index.html')).text(),menu=await(await fetch(f.site+'menu.html')).text();
 assert.match(home,/width="16" height="16" decoding="async" loading="eager" fetchpriority="high"/);assert.match(menu,/width="16" height="16" decoding="async" loading="lazy"/);assert.doesNotMatch(home,/width="9999"/)
});
test('gzip negotiation respects disabled gzip and malformed quality',()=>{assert.equal(acceptsGzip('br, gzip'),true);assert.equal(acceptsGzip('br, *;q=0.5'),true);assert.equal(acceptsGzip('gzip;q=0, *;q=1'),false);assert.equal(acceptsGzip('gzip;q=bogus'),false)});

test('Brotli negotiation is exact and public responses decode to identical source without changing release or cache policy',async t=>{
 const f=await fixture(t);const pub=await(await f.publish({indexable:false})).json();
 const identity=await f.raw(f.site+'index.html',{'Accept-Encoding':'identity'}),br=await f.raw(f.site+'index.html',{'Accept-Encoding':'gzip, br'});
 assert.equal(br.status,200);assert.equal(br.headers['content-encoding'],'br');assert.equal(br.headers['cache-control'],'no-store');assert.equal(br.headers['x-xsus-release'],pub.release);assert.equal(br.headers.vary,'Accept-Encoding');
 assert.deepEqual(brotliDecompressSync(br.body),identity.body);assert(br.body.length<identity.body.length);
 const head=await f.raw(f.site+'index.html',{'Accept-Encoding':'br'},'HEAD');assert.equal(head.body.length,0);assert.equal(head.headers['content-length'],br.headers['content-length']);assert.equal(head.headers['content-encoding'],'br');
 assert.equal((await f.raw(f.site+'index.html',{'Accept-Encoding':'br;q=0,gzip;q=1'})).headers['content-encoding'],'gzip');
 assert.equal((await f.raw(f.site+'index.html',{'Accept-Encoding':'br;q=0,gzip;q=0'})).headers['content-encoding'],undefined);
 assert.equal(preferredPublicEncoding('br;q=0.4,gzip;q=0.9'),'gzip');assert.equal(preferredPublicEncoding('br;q=bogus,gzip;q=0'),null);assert.equal(preferredPublicEncoding('br;q=0,*;q=1'),'gzip');
 const content=identity.body.toString();assert.match(content,/class="xsus-skip-link" href="#xsus-main-content"/);assert.match(content,/<main id="xsus-main-content" tabindex="-1">/);assert.match(content,/:focus-visible/);assert.match(content,/prefers-reduced-motion:reduce/);
 await f.publish({action:'unpublish',expectedRelease:pub.release});assert.equal((await f.raw(f.site+'index.html',{'Accept-Encoding':'br'})).status,404);
});
