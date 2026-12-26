import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveAdaptiveDesign} from '../adaptive-design.mjs';
import {contrastRatio} from '../brand.mjs';
import {createPublications,publicPage} from '../publication.mjs';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const profiles=[
 ['restaurant','bistro','menu.html','Krijo website për restorant','Build a restaurant website','Créez un site pour un restaurant'],
 ['retail','market','catalog.html','Krijo dyqan online','Build an online shop','Créez un site pour une boutique'],
 ['hospitality','coast','rooms.html','Krijo website për hotel','Create a hotel website','Créez un site pour un hôtel'],
 ['portfolio','studio','portfolio.html','Krijo portofol për fotograf','Build a photographer portfolio','Créez un portfolio de photographe'],
 ['appointments','rose','appointments.html','Krijo faqe me rezervim takimesh','Build an appointment booking website','Créez un site pour la prise de rendez-vous'],
 ['museum','sand','exhibitions.html','Krijo faqe për muze','Build a museum website','Créez un site pour un musée'],
 ['professional','ocean','services.html','Krijo web për klinikë','Build a website for a clinic','Créez un site pour une clinique'],
 ['education','forest','courses.html','Krijo website për shkollë','Create a school website','Créez un site pour une école']
];
function adapters(route,palette='studio'){
 const pages=[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Confirmed heading',body:'Confirmed copy'},{kind:'features',title:'Details',items:[{title:'First',body:'Confirmed information'},{title:'Second',body:'More information'}]}]},{path:route,title:route.replace('.html',''),sections:[{kind:'hero',title:'Confirmed details',body:'No invented facts'}]},{path:'contact.html',title:'Contact',sections:[{kind:'hero',title:'Contact',body:'Confirmed contact instructions'}]}];
 return {interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages,design:{palette,layout:'split',density:'compact',motion:false}}})};
}
for(const [profile,palette,route,...prompts] of profiles)for(const [i,prompt] of prompts.entries())test(profile+' production dark upstream '+['sq','en','fr'][i],async()=>{
 const out=await generateFromPrompt({name:'QA project',prompt,language:['sq','en','fr'][i]},adapters(route));
 assert.equal(out.status,'draft');
 const {creativeDirection,...baseDesign}=out.result.plan.design;
 assert.deepEqual(baseDesign,{palette,layout:'split',density:'compact',motion:false,visualProfile:profile});
 if(profile==='restaurant'){
  // V7 neutral restaurant presentation: the original exact palette, reviewed
  // split card layout, motion, routes and content still remain authoritative.
  assert.deepEqual(creativeDirection,{id:'restaurant-general',hero:'split-left',type:'round',cards:'inherit',nav:'masthead',motif:'frames',palette:null,goal:null,actions:true});
  assert.equal(out.visualIntelligence.confidence,'sector-only');
 }else assert.equal(creativeDirection,undefined);

 assert.deepEqual(out.result.plan.pages.map(p=>p.path),['index.html',route,'contact.html']);
 const {files,validation}=out.result.project;
 assert.equal(validation.valid,true);
 assert.match(files['index.html'],new RegExp('xs-profile-'+profile));
 assert.match(files['index.html'],new RegExp('xs-hero-art xs-art-'+profile));
 assert.ok(files['index.html'].includes('href="'+route+'"'));
 assert.match(files['index.html'],/Confirmed copy/);
 assert.match(files[route],/No invented facts/);
 assert.match(files['design.css'],new RegExp('XSUS sector composition: '+profile));
 assert.ok(!out.publicationAuthorized);
 const c=Object.fromEntries([...files['design.css'].matchAll(/--(bg|fg|accent|surface):(#[0-9a-f]{6})/g)].map(m=>[m[1],m[2]]));
 for(const bg of ['bg','surface'])for(const fg of ['fg','accent'])assert.ok(contrastRatio(c[fg],c[bg])>=4.5,profile+' '+fg+' '+bg);
});
test('explicit multilingual color preferences win over sector palette',async()=>{
 for(const [language,prompt,palette] of [['sq','Krijo website për restorant me ngjyra blu','ocean'],['fr','Créez une boutique avec un thème sombre','studio'],['en','Build a hotel website with pink colors','rose']]){
  const out=await generateFromPrompt({name:'QA project',prompt,language},adapters('contact-info.html'));
  assert.equal(out.result.plan.design.palette,palette);
 }
});
test('unknown or conflicting sectors preserve reviewed design',()=>{
 const d={palette:'studio',layout:'grid'};
 for(const prompt of ['Build a research portal','Build a museum and a restaurant website','Build a hotel and salon website','A community website, not a hotel','Build a hotel and restaurant website'])assert.equal(resolveAdaptiveDesign(prompt,d,{sectorDefaults:true}),d);
});
test('hospitality and appointment layouts use only existing routes and pass local publication validation',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-design-proof-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const pub=createPublications({directory});
 for(const [profile,palette,route,prompt] of profiles.filter(p=>['hospitality','appointments'].includes(p[0]))){
  const out=await generateFromPrompt({name:'QA project',prompt,language:'sq'},adapters(route));const id=randomUUID();
  const files=out.result.project.files;
  const release=await pub.publish('owner',id,{files,sourceRevision:1,operations:{revision:0,capacity:null,catalog:[]},expectedRelease:null,includeCatalog:false});
  assert.ok(release.release);
  const html=publicPage(await pub.get(id),'index.html');
  assert.match(html,new RegExp('xs-profile-'+profile));assert.ok(html.includes('/sites/'+id+'/'+route));assert.doesNotMatch(html,/https?:\/\/[^" ]+\.(jpg|png)/);
 }
});
