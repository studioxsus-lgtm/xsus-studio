import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveFlexiblePresentation,presentationClasses} from '../flexible-presentation.mjs';
import {websiteFeatures} from '../website-operations.mjs';
const schema={pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio',flexPresentation:{style:'<script>'}}};
const adapters={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:schema})};
const briefs=[
 ['sq','Krijo website për restorant.','SEKSIONET:\n1. Kreu\n- Titulli: Shije pranë detit\n- Buton: Shiko menunë | Menuja\n2. Menuja\n- Artikull: Sallatë | Perime të freskëta\n3. Rezervimet\n4. Kontakt','hospitality','centered','serif','bistro'],
 ['fr','Créez un site professionnel pour un atelier artisanal.','PAGES DU SITE:\n1. Accueil\n- Titre: L’art de la matière\n2. Bois et matière\n- Texte: Le bois et les matériaux\n3. Contact','editorial','split','serif','sand'],
 ['en','Create a website for a repair service.','WEBSITE PAGES:\n1. Home\n- Heading: Practical repairs\n2. Safety process\n- Text: Bring the item details.\n3. FAQ\n- Question: Quote? | Ask for a quote.\n4. Contact','service','split','sans','ocean']
];
test('three sectors produce different actual CSS compositions with sector palettes and unchanged route/feature intent',async()=>{
 for(const [language,opening,body,style,hero,font,palette] of briefs){
  const r=await generateFromPrompt({language,name:'Design QA',prompt:opening+'\n'+body},adapters);
  assert.equal(r.status,'draft');const {files,validation}=r.result.project;
  assert(validation.valid);assert.equal(r.result.plan.design.palette,palette);
  for(const [path,html] of Object.entries(files).filter(([p])=>p.endsWith('.html'))){assert.match(html,new RegExp('xs-direction-'+style+' xs-hero-'+hero+' xs-type-'+font));assert.doesNotMatch(html,/<script>/);assert.match(html,/data-xs-flex/)}
  assert.match(files['index.html'],/class="xs-flex-hero-copy"/);assert.match(files['index.html'],/class="xs-brief-art"/);
  assert.equal(websiteFeatures(files).contact,true);
  assert.equal(websiteFeatures(files).booking,style==='hospitality');
  assert.equal(websiteFeatures(files).catalog,style==='hospitality');
  assert.equal(r.publicationAuthorized,false);
 }
});
test('explicit multilingual design fields override defaults, preserve three brand colors and honor reduced or disabled motion',async()=>{
 const base='WEBSITE PAGES:\n1. Home\n- Heading: Exhibition\n2. Materials\n3. Contact';
 const prompt='Create a website for a restaurant.\nDESIGN STYLE:\nPremium minimalist cinematic\nTYPOGRAPHY: sans-serif\nHERO LAYOUT: split\nDENSITY: compact\nCOLORS:\n#102018\n#FFFFFF\n#D7B97C\nNo animations.\n'+base;
 const r=await generateFromPrompt({language:'en',name:'QA brand',prompt},adapters);const {files}=r.result.project;
 assert.match(files['index.html'],/xs-direction-cinematic xs-hero-split xs-type-sans xs-density-compact/);
 assert.match(files['design.css'],/--bg:#102018;--fg:#FFFFFF;--accent:#D7B97C/);assert.doesNotMatch(files['design.css'],/@keyframes xs-brief-enter/);
 const sq=resolveFlexiblePresentation('Krijo një faqe\nSTILI: minimalist\nTIPOGRAFIA: serif\nKOMPOZIMI I KREUT: dy kolona\nHAPËSIRA: kompakt\nPa animacione.',{motion:true});
 assert.deepEqual([sq.style,sq.hero,sq.font,sq.density,sq.motion],['minimal','split','serif','compact',false]);
 const fr=resolveFlexiblePresentation('Créez un site.\nSTYLE: éditorial\nTYPOGRAPHIE: monospace\nMISE EN PAGE DU HERO: centré\nAnimations douces.',{});
 assert.deepEqual([fr.style,fr.hero,fr.font,fr.motion],['editorial','centered','mono',true]);
 const animated=await generateFromPrompt({language:'en',name:'QA motion',prompt:'DESIGN STYLE: bold\nSubtle animations.\n'+base},adapters);
 assert.match(animated.result.project.files['design.css'],/prefers-reduced-motion:no-preference[^]*@keyframes xs-brief-enter/);
});
test('untrusted declarations cannot select arbitrary CSS, content mentioning a style is not an art direction, negation is honored',()=>{
 const p=resolveFlexiblePresentation('Create a repair service website.\nWEBSITE PAGES:\n1. Home\n2. Materials\n- Text: Learn about cinematic and elegant lighting.',{});
 assert.equal(p.style,'service');
 const forged=resolveFlexiblePresentation('DESIGN STYLE: <script>alert(1)</script>\nTYPOGRAPHY: url(https://example.invalid/x)\nHERO LAYOUT: } body { display:none',{});assert.equal(forged.font,'sans');
 assert.throws(()=>presentationClasses({...forged,style:'evil" onclick="alert(1)'}),/Invalid/);
 assert.notEqual(resolveFlexiblePresentation('DESIGN STYLE: no minimalist style',{}).style,'minimal');
});
test('placed owner cover is preserved through the actual private publication preparation, unused photos remain private',async t=>{
 const {mkdtemp,readFile,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xsus-design-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,adapters)});
 const prompt='Create a website for a craft studio.\nDESIGN STYLE: editorial\nWEBSITE SECTIONS:\n1. Hero\n- Heading: Made with care\n2. Gallery\n3. Contact';
 const {id}= (await runtime.generate('owner',{prompt,name:'QA photos',language:'en'})).job;
 const fixtures=await readFile(new URL('./media-library.test.mjs',import.meta.url),'utf8');
 const first=fixtures.match(/const first='([^']+)'/)[1],second=fixtures.match(/const second='([^']+)'/)[1];
 await runtime.mutateMedia('owner',id,{action:'upload',expectedRevision:0,data:first,alt:'Approved cover'});
 await runtime.mutateMedia('owner',id,{action:'upload',expectedRevision:1,data:second,alt:'Unused'});
 const {files}=importArchive((await runtime.download('owner',id)).archive);
 files['index.html']=files['index.html'].replace('<span></span><span></span><span></span>','<figure class="xs-owner-cover"><img src="'+first+'" alt="Approved cover"></figure>');
 await runtime.saveVersion('owner',id,files,0);
 const input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 assert.equal((await runtime.checkPublication('owner',id,input)).ready,true);
 const preview=await runtime.previewPublication('owner',id,{...input,path:'index.html'});
 assert.match(preview.html,/xs-direction-editorial xs-hero-split/);assert.match(preview.html,/xs-brief-art[^]*xs-owner-cover[^]*alt="Approved cover"/);
 assert(preview.html.includes(first));assert(!preview.html.includes(second));assert.match(preview.html,/button type="submit" disabled/);
});
