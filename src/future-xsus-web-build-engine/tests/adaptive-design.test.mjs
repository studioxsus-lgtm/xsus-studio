import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveAdaptiveDesign} from '../adaptive-design.mjs';
import {createDesignSystem} from '../design.mjs';
import {contrastRatio} from '../brand.mjs';

const pages=[{path:'index.html',title:'Home',sections:[{type:'hero',title:'Welcome',text:'Original introduction'},{kind:'features',title:'Discover',items:[{title:'One',body:'Original item'},{title:'Two',body:'Second item'}]}]},{path:'nested/about.html',title:'About',sections:[{kind:'hero',title:'About',body:'Original details'}]}];
const upstream={pages,design:{palette:'ocean',layout:'grid',motion:false}};
const adapters=(specification=upstream)=>({interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification})});
const samples=[
 ['museum','sand','Krijo web për muze','Build a museum website','Créez un site pour un musée'],
 ['restaurant','bistro','Krijo website për restorant italian','Build a restaurant website','Créez un site pour un restaurant'],
 ['retail','market','Krijo faqe për dyqan','Build an online shop','Créez un site pour une boutique'],
 ['portfolio','studio','Krijo portofol për fotograf','Build a photographer portfolio','Créez un portfolio de photographe'],
 ['professional','ocean','Krijo web për klinikë','Build a website for a clinic','Créez un site pour une clinique'],
 ['education','forest','Krijo website për shkollë','Create a school website','Créez un site pour une école']
];
for(const [profile,palette,...prompts] of samples)for(const [i,prompt] of prompts.entries())test(profile+' '+['sq','en','fr'][i],async()=>{
 const out=await generateFromPrompt({name:'Test website',prompt,language:['sq','en','fr'][i]},adapters());
 assert.equal(out.status,'draft');
 assert.equal(out.result.plan.design.visualProfile,profile);
 assert.equal(out.result.plan.design.palette,palette);
 assert.deepEqual(out.result.plan.pages.map(p=>p.path),pages.map(p=>p.path));
 assert.deepEqual(out.result.plan.pages[0].sections,pages[0].sections);
 const {files,validation}=out.result.project;
 assert.equal(validation.valid,true);
 assert.match(files['design.css'],new RegExp('XSUS adaptive profile: '+profile));
 assert.match(files['index.html'],/data-section-kind="hero"/);
 assert.match(files['index.html'],/Original introduction/);
 assert.ok(files['index.html'].indexOf('Original introduction')<files['index.html'].indexOf('data-xs-search'));
 assert.match(files['nested/about.html'],/href="\.\.\/index.html"/);
 assert.equal(out.result.runtimeConnected,false);
 assert.equal(out.publicationAuthorized,false);
 const css=createDesignSystem(out.result.plan.design).css;
 const colors=Object.fromEntries([...css.matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/g)].map(m=>[m[1],m[2]]));
 for(const background of ['bg','surface'])for(const foreground of ['fg','accent'])assert.ok(contrastRatio(colors[foreground],colors[background])>=4.5,profile+' '+foreground+' '+background);
});
test('explicit palette and reviewed options survive',()=>{
 const design=resolveAdaptiveDesign('Create a restaurant website with blue colors',{palette:'sand',layout:'split',density:'compact',motion:true});
 assert.deepEqual(design,{palette:'ocean',layout:'split',density:'compact',motion:true,visualProfile:'restaurant'});
 assert.equal(resolveAdaptiveDesign('Create a restaurant website',{palette:'forest'}).palette,'forest');
});
test('unknown, ambiguous and negated requirements retain the reviewed design',()=>{
 const options={palette:'forest',layout:'stack'};
 for(const prompt of ['Create a research portal','Build a museum and a restaurant website','A community website, not a restaurant'])assert.equal(resolveAdaptiveDesign(prompt,options),options);
});
test('six distinct actual styles, not six labels for identical CSS',()=>{
 const css=samples.map(([profile,palette])=>createDesignSystem({palette,visualProfile:profile}).css.replace(/\/\* XSUS adaptive profile: \w+ \*\//,''));
 assert.equal(new Set(css).size,samples.length);
 assert.notEqual(createDesignSystem({palette:'ocean'}).css,createDesignSystem({palette:'ocean',visualProfile:'professional'}).css);
});
test('invalid upstream design cannot be hidden by inferred profile',async()=>{
 await assert.rejects(generateFromPrompt({name:'Museum',prompt:'Build a museum website with tickets'},adapters({...upstream,design:{palette:'invalid'}})),/Invalid design/);
 assert.throws(()=>createDesignSystem({visualProfile:'constructor'}),/Invalid visual profile/);
});
test('museum grounding and visual profile work together without fabricating commerce',async()=>{
 const out=await generateFromPrompt({name:'Muzeu',prompt:'Krijo web për muze me bileta dhe shitje të biletave',language:'sq'},adapters());
 assert.equal(out.result.plan.design.visualProfile,'museum');
 assert.ok(out.result.project.files['ticket-sales.html'].includes('Shitjet online nuk janë aktive'));
 assert.equal(out.result.plan.integrations.find(x=>x.engine==='commerce').wired,false);
});
