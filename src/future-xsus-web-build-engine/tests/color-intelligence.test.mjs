import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolveColorIntelligence,validColorTheme,colorProfiles} from '../color-intelligence.mjs';
import {contrastRatio} from '../brand.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createDesignSystem} from '../design.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {layoutCases,layoutTransport} from './fixtures/v7-dynamic-layout-fixtures.mjs';
const tokens=css=>Object.fromEntries([...css.matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/gi)].map(m=>[m[1],m[2].toUpperCase()]));
const proof=t=>{assert(validColorTheme(t));for(const bg of ['bg','surface'])for(const fg of ['fg','accent'])assert(contrastRatio(t[bg],t[fg])>=4.5)};
test('all semantic profile families synthesize 100 valid palettes each, deterministic from the same seed',()=>{
 let total=0;const same=new Set();
 for(const positioning of colorProfiles)for(let i=0;i<100;i++){
  const opt={positioning,seed:String(i)},result=resolveColorIntelligence('Create a website',opt);assert.equal(result.status,'generated',positioning);proof(result.palette);
  assert.deepEqual(result,resolveColorIntelligence('Create a website',opt));total++;if(positioning==='family-dining')same.add(JSON.stringify(result.palette));
 }
 assert.equal(total,colorProfiles.length*100);assert.equal(colorProfiles.length,34);assert(colorProfiles.includes("travel-agency"));assert.equal(same.size,100);
});
test('SQ/EN/FR same brand and intent produce equivalent requested hue; explicit exact palettes and brand accent are preserved',()=>{
 const opt={positioning:'family-dining',seed:'same-brand'};
 const result=['Create a family restaurant with blue colors','Krijo restorant familjar me ngjyra blu','Créez un restaurant familial avec des couleurs bleues'].map(p=>resolveColorIntelligence(p,opt));for(const r of result){proof(r.palette);assert.deepEqual(r,result[0])}
 const expected={bg:'#0B0B0F',fg:'#FFFFFF',accent:'#D4AF37'};
 for(const label of ['COLORS','NGJYRAT','COULEURS']){const r=resolveColorIntelligence('Create a site.\n'+label+':\n- #0B0B0F\n- #FFFFFF\n- #D4AF37',opt);proof(r.palette);assert.deepEqual(Object.fromEntries(['bg','fg','accent'].map(k=>[k,r.palette[k]])),expected)}
 for(const label of ['Brand color','Ngjyra e markës','Couleur de marque']){const r=resolveColorIntelligence('Create a site.\n'+label+': #D4AF37',opt);proof(r.palette);assert.equal(r.palette.accent,expected.accent)}
});
test('insufficient contrast, invalid hex, negation, and ambiguous color requests do not silently replace exact choices',()=>{
 const opt={profile:'restaurant',seed:'a'};
 for(const p of ['COLORS: #777777, #888888, #999999','COLORS: #abc','COLORS: blue and green','COLORS: dark, #111111','Create a restaurant without blue colors','Background color: #FFFFFF\nText color: #EEEEEE\nAccent color: #DDDDDD']){
  assert.equal(resolveColorIntelligence(p,opt).status,'clarification_required',p);
 }
 const copy=resolveColorIntelligence('Create a restaurant.\nWEBSITE SECTIONS:\n1. Hero\n- Text: Colors: #777777, #888888, #999999',opt);assert.equal(copy.status,'generated');assert.equal(copy.mode,'sector-harmony');
 assert.equal(resolveColorIntelligence('Create a research portal',{seed:'a'}).status,'retain');
 assert.throws(()=>createDesignSystem({colorTheme:{bg:'#FFFFFF',fg:'#EEEEEE',accent:'#DDDDDD',surface:'#FFFFFF'}}),/Invalid color theme/);
});
test('12 multilingual same-sector real generated files have distinct root palettes, keep structure and server rules',async()=>{
 const seen=new Set();for(const c of visualCases){
  const r=await generateFromPrompt({...c,colorSeed:c.name},visualTransport);assert.equal(r.status,'draft',c.name);const palette=tokens(r.result.project.files['design.css']);proof(palette);assert.deepEqual(palette,r.visualIntelligence.colorIntelligence.palette);assert(!seen.has(JSON.stringify(palette)));seen.add(JSON.stringify(palette));
  const files=r.result.project.files;assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,3);assert(collectionSourceState(files).ok);assert.equal(r.publicationAuthorized,false);
 }
 assert.equal(seen.size,12);
});
test('production persistent generation applies a new palette, survives reload and keeps subsequent owner recolor working atomically',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-color-intelligence-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,layoutTransport)};
 let runtime=await createPersistentRuntime(config);const input=layoutCases[0],created=await runtime.generate('owner',input),read=async()=>importArchive((await runtime.download('owner',created.job.id)).archive).files;
 const files=await read(),before=tokens(files['design.css']);proof(before);
 // Structured pages inherit one validated root palette, so later color edits
 // update actual output rather than leaving a conflicting body override.
 assert.equal((files['design.css'].match(/--bg:#[a-f0-9]{6}/gi)??[]).length,1);
 runtime=await createPersistentRuntime(config);assert.deepEqual(await read(),files);
 const result=editWebsiteContextually('Change colors to blue',files,'en');
 const changed=tokens(result.files['design.css']);assert.notDeepEqual(changed,before);proof(changed);
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))assert.equal(result.files[p],files[p]);
 assert.deepEqual(collectionSourceState(result.files),collectionSourceState(files));
 const check=await runtime.checkPublication('owner',created.job.id,{sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(check.ready);assert.equal(check.backendVerification.status,'passed');
});
test('explicit exact owner colors in structured pages use one actual palette; invalid colors produce a clarification',async()=>{
 const c=layoutCases[0],prompt=c.prompt.replace('\nWEBSITE PAGES:','\nCOLORS:\n#0B0B0F\n#FFFFFF\n#D4AF37\nWEBSITE PAGES:');
 const r=await generateFromPrompt({...c,prompt,colorSeed:'a'},layoutTransport);assert.equal(r.status,'draft');const palette=tokens(r.result.project.files['design.css']);assert.equal(palette.bg,'#0B0B0F');assert.equal(palette.fg,'#FFFFFF');assert.equal(palette.accent,'#D4AF37');proof(palette);
 assert.equal((r.result.project.files['design.css'].match(/--bg:#[a-f0-9]{6}/gi)??[]).length,1);
 const bad=await generateFromPrompt({...c,prompt:prompt.replace('#0B0B0F','#777777').replace('#FFFFFF','#888888').replace('#D4AF37','#999999'),colorSeed:'a'},layoutTransport);assert.equal(bad.status,'clarification_required');
});
