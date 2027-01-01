// Browser integration against the actual Studio UI modules and actual
// persistent engine/gateway, with disposable synthetic account/core transport.
// Run: XSUS_ENGINE_CHECKOUT=/path/to/engine node tests/unit/xsus-web-v209-customer-journey-pilot.mjs
// XSUS_GENERATION_PROGRESS=1 holds only isolated test requests at real boundaries
// to verify each visible progress state without introducing any production delay.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
const root=resolve(process.env.XSUS_WEB_CHECKOUT??fileURLToPath(new URL('../../',import.meta.url)));
const engine=resolve(process.env.XSUS_ENGINE_CHECKOUT??'../xsus-v209-engine','src/future-xsus-web-build-engine');
const get=path=>import(pathToFileURL(join(engine,path)));
const {createPersistentRuntime}=await get('persistent-runtime.mjs'),{createPersistentGateway}=await get('persistent-gateway.mjs'),{createAdmission}=await get('admission.mjs'),{generateFromPrompt}=await get('intelligence.mjs'),{createCoreRegeneration}=await get('core-regeneration.mjs'),{importArchive}=await get('archive-import.mjs'),{cases:baseCases,transport}=await get('tests/fixtures/v9-typed-program-fixtures.mjs');
// The final release variant changes the domain, price options, instruction and
// expected result. The ordinary V20.9 regression retains its original fixtures.
const finalRelease=process.env.XSUS_V20_FINAL==='1';
const checkProgress=process.env.XSUS_GENERATION_PROGRESS==='1';
const gate=()=>{let release;const promise=new Promise(resolve=>release=resolve);return{promise,release}};
const cases=finalRelease?Object.fromEntries(Object.entries(baseCases).map(([lang,c])=>[lang,{...c,prompt:c.prompt.replace('a bicycle rental','an event lighting rental').replace('një servis biçikletash','një servis pajisjesh elektronike').replace('un atelier','un atelier de couture').replace(/=10\|Premium=20/g,'=13|Premium=27')}])):baseCases;
const projectLabel=finalRelease?'V20.10 fresh journey':'V20.9 journey';
const dir=await mkdtemp(join(tmpdir(),'xsus-v209-customer-')),owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>[owner,other].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision}),publicOrigin:'https://engine.test'});
const g=createPersistentGateway({runtime,admission:createAdmission({limit:800,maxActive:12})}),server=g.server,handler=server.listeners('request')[0];server.removeListener('request',handler);
const web=await readFile(join(root,'web.html'),'utf8'),styles=[...web.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>'<link rel="stylesheet" href="/'+m[1]+'">').join('');
server.on('request',async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/studio'){
  const lang=['en','sq','fr'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'en';
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${styles}</head><body><main><section id="xsus-ai-workspace"></section></main><script type="module">import {mountPublicWorkspace} from '/assets/js/xsus-web/workspace/public-bootstrap.mjs';let user='${owner}',observe;const session=()=>user?{user:{id:user},access_token:user}:null;const auth={getSession:async()=>({data:{session:session()}}),onAuthStateChange:fn=>{observe=fn;return {data:{subscription:{unsubscribe(){}}}}}};window.switchQAAccount=id=>{user=id;observe('SIGNED_IN',session())};mountPublicWorkspace({document,container:document.querySelector('#xsus-ai-workspace'),auth,baseUrl:'https://engine.test',fetchImpl:(url,opts)=>fetch(url.pathname,opts)});</script></body></html>`);return;
 }
 if(url.pathname.startsWith('/assets/')){
  const path=resolve(root,'.'+url.pathname);if(!path.startsWith(root+'/assets/')||!['.mjs','.js','.css','.png','.svg','.webp','.woff2'].includes(extname(path))){res.writeHead(404);res.end();return}
  try{const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[extname(path)];const data=await readFile(path);res.writeHead(200,{'Content-Type':mime});res.end(data)}catch{res.writeHead(404);res.end()}return;
 }
 handler(req,res)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await(await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true});
const counts={journeys:0,visitorRequests:0,drafts:0,proposals:0,versions:0,previewCalculations:0,exportFiles:0,backupPages:0,publishedPages:0,withdrawnPages:0,accountIsolation:0};
const expected=finalRelease?{en:'Lighting for every event',sq:'Mirë se vini te servisi i elektronikës',fr:'Bienvenue à notre atelier de couture'}:{en:'Updated rental welcome',sq:'Mirë se vini te servisi',fr:'Bienvenue à notre atelier'};
const commands={en:`Change the heading on page index.html to "${expected.en}"`,sq:`Ndrysho titullin kryesor e faqes index.html në "${expected.sq}"`,fr:`Modifiez le titre de la page index.html en "${expected.fr}"`};
const pageDeclarations={en:'\nPages: Home, Services, Contact',sq:'\nFaqet: Kreu, Shërbimet, Kontakt',fr:'\nPages : Accueil, Services, Contact'};
try{
 for(const [lang,c] of Object.entries(cases)){
  const width={sq:390,fr:768,en:1280}[lang],brief=c.prompt+pageDeclarations[lang];
  const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',acceptDownloads:true});const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const serverGate=gate(),loadGate=gate(),studioGate=gate();let generationStarted=false,loadingStarted=false,studioStarted=false;
  await ctx.route(/^https?:\/\//,async route=>{const req=route.request(),url=req.url();if(!url.startsWith(base+'/'))return route.abort();const path=new URL(url).pathname;
   if(checkProgress&&path==='/projects'&&req.method()==='POST'&&!generationStarted){generationStarted=true;await serverGate.promise}
   else if(checkProgress&&generationStarted&&path.endsWith('/versions')&&req.method()==='GET'&&!loadingStarted){loadingStarted=true;await loadGate.promise}
   else if(checkProgress&&loadingStarted&&path==='/projects'&&req.method()==='GET'&&!studioStarted){studioStarted=true;await studioGate.promise}
   return route.continue()});
  const byCopy=k=>page.locator('button[data-copy="'+k+'"]');
  const prompt=page.locator('textarea[data-label-key="Website instructions"]');
  const ready=async()=>await page.waitForFunction(()=>!document.querySelector('.studio-intelligence>textarea')?.disabled&&document.querySelector('.studio-action-status')?.dataset.tone!=='working',null,{timeout:45000});
  const waitRevision=async v=>page.waitForFunction(r=>document.querySelector('.studio-journey-state')?.dataset.state==='Saved · Version'&&document.querySelector('.studio-journey-state')?.textContent.endsWith(' '+r),v,{timeout:60000});
  const setDraft=async value=>{await prompt.fill(value);assert.equal(await prompt.inputValue(),value)};
  const open=async key=>{const el=page.locator('summary[data-copy="'+key+'"],summary[data-backup-copy="'+key+'"],summary[data-publish-copy="'+key+'"]');await el.click()};
  try{
   console.log('START',lang);await page.goto(base+'/studio?lang='+lang);await prompt.waitFor();await ready();await setDraft(brief);
   await page.reload();await prompt.waitFor();await ready();assert.equal(await prompt.inputValue(),brief,'starting draft survives reload');counts.drafts++;console.log('draft restore',lang);
   await open('Project settings');await page.locator('input[data-label-key="Project name"]').fill(projectLabel+' '+lang);await page.locator('select[data-label-key="Language"]').selectOption(lang);
   await byCopy('Generate').click();if(checkProgress){
    const card=page.locator('.studio-generation-progress');const stage=async(key,states)=>{await card.locator('[aria-current=step]').waitFor();await page.waitForFunction(k=>document.querySelector('.studio-generation-progress')?.dataset.stage===k,key);assert.deepEqual(await card.locator('li').evaluateAll(elements=>elements.map(e=>e.dataset.state)),states);assert.equal(await card.locator('.studio-generation-orb').evaluate(e=>getComputedStyle(e).animationName),'none');assert(!((await card.textContent()).includes('%')));console.log('GENERATION_PROGRESS',lang,key)};
    await stage('server',['active','waiting','waiting']);if(process.env.XSUS_GENERATION_CAPTURE&&lang==='sq')await page.screenshot({path:process.env.XSUS_GENERATION_CAPTURE});serverGate.release();await stage('load',['complete','active','waiting']);loadGate.release();await stage('studio',['complete','complete','active']);studioGate.release();await card.waitFor({state:'hidden',timeout:45000});
   }await waitRevision(1);const record=(await runtime.list(owner)).find(x=>x.name===projectLabel+' '+lang);assert(record);const id=record.id,original=(await runtime.getVersion(owner,id,1)).files,paths=Object.keys(original).filter(p=>p.endsWith('.html'));assert.equal(paths.length,3);counts.versions++;console.log('generated',lang);
   const calc=async(scope)=>{const inputs=c.keys.map(key=>scope.locator('[data-xs-program-input="'+key+'"]'));await inputs[0].fill('3');await inputs[1].selectOption(finalRelease?'27':'20');await inputs[2].fill(finalRelease?'7':'5');const result=await scope.locator('[data-xs-program-output]').allTextContents();assert.deepEqual(result.map(Number),finalRelease?[81,88]:[60,65]);counts.previewCalculations+=2};
   await calc(page.frameLocator('.studio-primary-preview iframe'));assert.equal((await runtime.getPublication(owner,id)).published,false);
   const lastPage=paths.find(path=>path!=='index.html');await page.locator('.studio-preview-toolbar select').first().selectOption(lastPage);
   await setDraft(commands[lang]);await page.reload();await prompt.waitFor();await ready();
   await waitRevision(1);assert.equal(new URL(page.url()).searchParams.get('project'),id);assert.equal(new URL(page.url()).searchParams.get('preview'),lastPage);assert.equal(await page.locator('.studio-preview-toolbar select').first().inputValue(),lastPage);assert.equal(await prompt.inputValue(),commands[lang]);counts.drafts++;console.log('reopened',lang);
   await byCopy('Propose changes').click();await page.locator('.studio-proposal-review').waitFor({state:'visible',timeout:45000});assert.deepEqual((await runtime.getVersion(owner,id,1)).files,original);await byCopy('Reject proposal').click();await waitRevision(1);assert.equal(await prompt.inputValue(),commands[lang]);counts.proposals++;
   await byCopy('Propose changes').click();await page.waitForFunction(()=>{const b=document.querySelector('[data-copy="Accept proposal"]');return b&&!b.hidden&&!b.disabled},null,{timeout:90000});await byCopy('Accept proposal').click();await waitRevision(2);counts.proposals++;counts.versions++;console.log('edited',lang);
   const updated=(await runtime.getVersion(owner,id,2)).files;assert(updated['index.html'].includes(expected[lang]));assert.deepEqual((await runtime.getVersion(owner,id,1)).files,original);assert.equal(await prompt.inputValue(),'');
   await calc(page.frameLocator('.studio-primary-preview iframe'));
   await open('Export website');const downloadWait=page.waitForEvent('download');await byCopy('Download current ZIP').click();const downloaded=await downloadWait,file=await downloaded.path();const unpacked=importArchive(await readFile(file)).files;assert.deepEqual(unpacked,updated);counts.exportFiles+=Object.keys(updated).length;console.log('exported',lang);
   await open('Project backups');const backupButton=page.locator('button[data-backup-copy="Create manual backup"]');await backupButton.click();await page.locator('button[data-backup-copy="Test recovery"]').click();await page.waitForFunction(()=>[...document.querySelectorAll('.studio-backups [role="status"]')].some(x=>/Recovery test passed|Testi i rikthimit kaloi|Test de restauration réussi/.test(x.textContent)),null,{timeout:45000});const before=await runtime.list(owner);assert.equal((await runtime.listBackups(owner,id)).backups.length,1);counts.backupPages+=paths.length;console.log('backup checked',lang);
   await open('Publish website');const smart=page.locator('button[data-publish-copy="Check and publish saved version"],button[data-copy="Check and publish saved version"]');
   // The publication UI has localized data attributes; use its actual label.
   const smartLabel={en:'Check and publish saved version',sq:'Kontrollo dhe publiko versionin e ruajtur',fr:'Vérifier et publier la version enregistrée'}[lang];
   const smartControl=await smart.count()?smart:page.getByRole('button',{name:smartLabel,exact:true});
   await smartControl.click({timeout:60000});await page.waitForFunction(()=>[...document.querySelectorAll('.studio-publication p')].some(e=>/Public routes verified|Faqet publike të verifikuara|Pages publiques vérifiées/.test(e.textContent)),null,{timeout:90000});
   const published=await runtime.getPublication(owner,id);assert(published.published);assert.equal(published.indexable,false);assert.equal(published.sourceRevision,2);assert.equal(published.features.orders,false);
   const visitor=await ctx.newPage();for(const path of paths){const res=await visitor.goto(base+'/sites/'+id+'/'+path);assert.equal(res.status(),200);assert.equal(res.headers()['x-xsus-release'],published.release);assert.equal(await visitor.locator('html').getAttribute('lang'),lang);counts.publishedPages++;if(path==='index.html'){assert((await visitor.locator('main').textContent()).includes(expected[lang]));await calc(visitor)}}
   const contactPath=paths.find(p=>/contact|kontakt/.test(p));assert(contactPath);await visitor.goto(base+'/sites/'+id+'/'+contactPath);
   const form=visitor.locator('form[data-xs-workflow-form="contact"]');await form.locator('input[name=name]').fill('Synthetic visitor');await form.locator('input[name=email]').fill('visitor@example.invalid');await form.locator('textarea[name=message]').fill('QA '+lang);await Promise.all([visitor.waitForNavigation(),form.locator('button[type=submit]').click()]);
   assert.equal((await runtime.getOperations(owner,id)).contacts[0].message,'QA '+lang);counts.visitorRequests++;await visitor.close();
   const unpubLabel={en:'Unpublish website',sq:'Hiq website-in nga publikimi',fr:'Dépublier le site'}[lang];await page.getByRole('button',{name:unpubLabel,exact:true}).click();
   await page.waitForFunction(()=>[...document.querySelectorAll('.studio-publication p')].some(e=>/Not published|I papublikuar|Non publié/.test(e.textContent)),null,{timeout:30000});
   assert.equal((await runtime.getPublication(owner,id)).published,false);for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);counts.withdrawnPages++}
   assert.deepEqual(await runtime.list(owner),before);await setDraft('QA-only unsubmitted instruction');
   await page.evaluate(id=>window.switchQAAccount(id),other);await prompt.waitFor();await ready();assert.equal(await prompt.inputValue(),'');assert.equal((await runtime.list(other)).length,0);assert.equal(new URL(page.url()).searchParams.has('project'),false);counts.accountIsolation++;
   await page.evaluate(id=>window.switchQAAccount(id),owner);await prompt.waitFor();await ready();assert.equal(await prompt.inputValue(),'');assert.equal(new URL(page.url()).searchParams.has('project'),false);assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('xsus.web.prompt-drafts.v1.')).length),0);counts.accountIsolation++;
   assert.deepEqual(errors,[]);counts.journeys++;console.log('PASS',lang,JSON.stringify(counts))
  }catch(e){console.error('FAIL',lang,e.message);console.error((await page.locator('body').innerText()).slice(0,6000));console.error('errors',errors);throw e}finally{serverGate.release();loadGate.release();studioGate.release();await ctx.close()}
 }
 console.log(finalRelease?'XSUS_V2010_FRESH_CUSTOMER':'XSUS_V209_CUSTOMER',JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
