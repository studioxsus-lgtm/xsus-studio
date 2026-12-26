import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveTypographyIntelligence,typographyProfiles,clearTypographyPresentation} from '../typography-intelligence.mjs';
import {typefaceIds,typefaceInfo,typefaceStylesheet,trustedTypefaceStylesheet} from '../typeface-catalog.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {layoutCases,layoutTransport} from './fixtures/v7-dynamic-layout-fixtures.mjs';
const selected=(prompt,opt={})=>resolveTypographyIntelligence(prompt,{positioning:'family-dining',creativeType:'round',seed:'stable',...opt});
test('32 semantic profiles choose compatible real heading and body pairs, preserving V7 structural type',()=>{
 assert.equal(typographyProfiles.length,32);assert.equal(typefaceIds.length,13);
 for(const positioning of typographyProfiles)for(const creativeType of ['serif','sans','round','mono'])for(let i=0;i<8;i++){
  const p=selected('Create a website',{positioning,creativeType,seed:String(i)});assert.equal(p.status,'generated');assert.equal(p.heading.type,creativeType);assert.notEqual(p.heading.family,p.body.family);assert(p.ids.length>=1&&p.ids.length<=2);assert(p.ids.every(id=>typefaceInfo(id)));assert(trustedTypefaceStylesheet(typefaceStylesheet(p.ids)));
 }
});
test('explicit multilingual and named heading/body choices, including quoted names and supported local fonts',()=>{
 for(const cue of ['TYPOGRAPHY: serif','TIPOGRAFIA: serif','TYPOGRAPHIE: serif'])assert.equal(selected('Create a website.\n'+cue).heading.type,'serif');
 const p=selected('Create a website.\nHeading font: "Lora"\nBody font: Inter');assert.equal(p.heading.id,'editorial-700');assert.equal(p.body.id,'interface-400');
 const local=selected('Create a website.\nTYPOGRAPHY: Georgia');assert.equal(local.heading.id,null);assert.match(local.heading.family,/Georgia/);
 for(const p of ['TYPOGRAPHY: imaginary random','TYPOGRAPHY: serif\nHeading font: DM Sans','Create a site without serif fonts'])assert.equal(selected('Create a site.\n'+p).status,'clarification_required',p);
 assert.equal(selected('Create a site.\nWEBSITE SECTIONS:\n1. Hero\n- Text: TYPOGRAPHY: imaginary').status,'generated');
});
test('only exact pinned embedded font CSS can pass public sanitizer; tampered data, arbitrary urls and forged font styles fail',async()=>{
 const c=visualCases[0],r=await generateFromPrompt({...c,typographySeed:'font-test',colorSeed:'a'},visualTransport);
 assert.equal(r.status,'draft');const files=r.result.project.files;
 assert(r.visualIntelligence.typographyIntelligence.applied);assert(inspectPublicationSource(files,'index.html').ok);assert(publicCsp.includes('font-src data:'));
 const canonical=files['xsus-typefaces.css'];assert(canonical.includes('SIL OPEN FONT LICENSE'));assert(canonical.includes('data:font/woff2;base64,'));
 for(const bad of [{...files,'xsus-typefaces.css':canonical.replace(/base64,[A-Za-z0-9]/,'base64,A')+'body{color:red}'},{...files,'xsus-typefaces.css':canonical+'@font-face{src:url("https://example.invalid/font")}'},{...files,'design.css':files['design.css']+'@font-face{src:url("data:font/woff2;base64,AAAA")}'},{...files,'design.css':files['design.css']+'body{background:url("https://example.invalid/a")}' }])assert(!inspectPublicationSource(bad,'index.html').ok);
});
test('12 multilingual real projects use embedded font pair assets and unchanged collection contracts',async()=>{
 for(const c of visualCases){
  const before=await generateFromPrompt(c,visualTransport),r=await generateFromPrompt({...c,typographySeed:c.name},visualTransport);
  assert.equal(r.status,'draft');assert(r.visualIntelligence.typographyIntelligence.applied);const files=r.result.project.files;assert(trustedTypefaceStylesheet(files['xsus-typefaces.css']));
  for(const path of Object.keys(before.result.project.files).filter(p=>p.endsWith('.html'))){
   const stripped=clearTypographyPresentation(files[path]).replace(/<link rel="stylesheet" href="(?:\.\.\/)*xsus-typefaces\.css">/,'');assert.equal(stripped,before.result.project.files[path],path);
  }
  assert.deepEqual(collectionSourceState(files).records.map(({index,...x})=>x),collectionSourceState(before.result.project.files).records.map(({index,...x})=>x));assert.equal(r.publicationAuthorized,false);
 }
});
test('persisted generation, private publication and manual global style remain functional',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-typefaces-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,layoutTransport)}),created=await runtime.generate('owner',layoutCases[0]);
 const files=importArchive((await runtime.download('owner',created.job.id)).archive).files;assert(trustedTypefaceStylesheet(files['xsus-typefaces.css']));
 const check=await runtime.checkPublication('owner',created.job.id,{sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(check.ready);assert.equal(check.backendVerification.status,'passed');
 const preview=await runtime.previewPublication('owner',created.job.id,{sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,path:'index.html'});assert(preview.html.includes('@font-face'));assert(preview.html.includes('font-src data:'));assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false);
 const edited=structuredClone(files);applyAssistantEdit(edited,{kind:'style',style:'composition-minimal'});assert.doesNotMatch(edited['index.html'],/xs-typography-intelligent/);assert(inspectPublicationSource(edited,'index.html').ok);
});
