// Disposable engine storage and real Chromium views. Upstream core/account
// contracts are fixtures; publication is loopback-only, never internet access.
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v124-')),out=resolve(process.argv[2]??'/tmp/xsus-v124-preview');await mkdir(out,{recursive:true});
const variants=[
 [0,'premium and minimalist','Content topics: seasonal dishes, family meals\nContent audience: parents with children\nContent tone: warm','Get to know seasonal dishes',['seasonal dishes','family meals','parents with children']],
 [0,'premium and minimalist','Content topics: vegetable dishes, shared tables\nContent audience: neighbours\nContent tone: direct','Explore vegetable dishes',['vegetable dishes','shared tables','neighbours']],
 [1,'mikpritës dhe revistore','Temat e përmbajtjes: gatime tradicionale, vakte familjare\nAudienca e përmbajtjes: familjet me fëmijë\nToni i përmbajtjes: revistore','Në fokus: gatime tradicionale',['gatime tradicionale','vakte familjare','familjet me fëmijë']],
 [1,'mikpritës dhe revistore','Temat e përmbajtjes: perime sezonale, tryeza të përbashkëta\nAudienca e përmbajtjes: banorët e lagjes\nToni i përmbajtjes: direkt','Eksploro perime sezonale',['perime sezonale','tryeza të përbashkëta','banorët e lagjes']],
 [2,'technique et audacieux','Sujets du contenu : cuisine de saison, repas en famille\nPublic du contenu : familles\nTon du contenu : éditorial','À la une : cuisine de saison',['cuisine de saison','repas en famille','familles']],
 [2,'technique et audacieux','Sujets du contenu : plats de légumes, tables conviviales\nPublic du contenu : habitants du quartier\nTon du contenu : chaleureux','Bienvenue dans notre univers : plats de légumes',['plats de légumes','tables conviviales','habitants du quartier']]
];
let report;
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async input=>{const r=await generateFromPrompt(input,visualTransport);report=r.contentIntelligence;return r},publicOrigin:'https://verified.example.test'});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,backend=0,privatePaths=0;const actualHeadlines=new Set(),contracts=new Map();
try{
 for(let k=0;k<variants.length;k++){
  const [i,style,fields,heading,topics]=variants[k],c=visualCases[i];
  const id=(await runtime.generate('owner',{name:'V12.4 Content QA '+k,language:c.language,prompt:c.prompt+'\nDESIGN STYLE: '+style+'\n'+fields})).job.id;
  const files=importArchive((await runtime.download('owner',id)).archive).files,paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  assert.equal(paths.length,3);assert(report.appliedPages.includes('index.html'));assert(files['index.html'].includes(heading));const contract={routes:paths,features:websiteFeatures(files),records:collectionSourceState(files).records.map(({index,...r})=>r)};
  if(contracts.has(i))assert.deepEqual(contract,contracts.get(i));else contracts.set(i,contract);
  await runtime.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);
  assert(proof.ready&&proof.backendVerification.status==='passed',JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
  const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
  try{
   for(const path of paths)for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'load'}))?.status(),200);
    const r=await page.evaluate(async()=>{await document.fonts.ready;const m=document.querySelector('main'),h=m?.querySelector('h2'),b=m?.querySelector('p');return {heading:h?.innerText,text:m?.innerText,overflow:document.documentElement.scrollWidth-innerWidth,main:document.querySelectorAll('main').length,h1:m?.querySelectorAll('h1').length,bodyOverflow:b&&b.scrollWidth>b.clientWidth+1,broken:[...document.images].filter(x=>!x.complete||!x.naturalWidth).length}});
    assert(r.overflow<=1&&r.main===1&&r.h1===1&&!r.bodyOverflow&&r.broken===0,JSON.stringify({k,path,width,r}));
    if(path==='index.html'){assert.equal(r.heading,heading);for(const topic of topics)assert(r.text.includes(topic),JSON.stringify({k,topic,r}));actualHeadlines.add(r.heading);if(width===390||width===1280)await page.screenshot({path:join(out,k+'-'+width+'.png'),fullPage:true,animations:'disabled'})}
    views++;
   }
  }finally{await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);privatePaths++}}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);console.log('PASS',k,c.language,heading,views,backend);
 }
 assert.equal(views,54);assert.equal(actualHeadlines.size,6);assert.equal(privatePaths,18);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,distinctHeadlines:actualHeadlines.size,backend,privatePaths},null,2));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
