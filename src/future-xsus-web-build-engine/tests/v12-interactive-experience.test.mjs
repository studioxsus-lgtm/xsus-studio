import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseExperience,applyPremiumExperience} from '../premium-experience.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {galleryScript} from '../gallery-runtime.mjs';
import {createHash} from 'node:crypto';
import {websiteFeatures} from '../website-operations.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const directives=['Interactive experience: immersive','Përvoja interaktive: immersive','Expérience interactive : immersive'];
const styles=['premium and minimalist','mikpritës dhe revistore','élégant et chaleureux'];
test('localized interaction options do not leak to core planning, conflicts and unknown modes are rejected',()=>{
 for(const [language,label] of [['en','Interactive experience'],['sq','Përvoja interaktive'],['fr','Expérience interactive']]){
  const base='Website brief.',p=parseExperience(base+'\n'+label+': immersive',language);
  assert.deepEqual(p,{status:'ready',prompt:base,mode:'immersive'});
  assert.equal(parseExperience(base+'\n'+label+': nonsense',language).status,'clarification_required');
  assert.equal(parseExperience(base+'\n'+label+': guided\n'+label+': none',language).status,'clarification_required');
  assert.equal(parseExperience(base+'\n'+label+': none',language).mode,'none');
 }
 for(const [language,request] of [['en','Add interactive page navigation and image zoom.'],['sq','Shto navigim interaktiv në faqe dhe zmadhim imazhesh.'],['fr','Ajoutez une navigation interactive dans la page et un zoom des images.']])assert.deepEqual(parseExperience('Website brief.\n'+request,language),{status:'ready',prompt:'Website brief.',mode:'immersive'});
 assert.equal(parseExperience('Build a website without interactive navigation.\nInteractive experience: guided').status,'clarification_required');
 assert.equal(parseExperience('Build a site.\nWebsite structure:\nInteractive experience: none').mode,null);
});
test('existing headings, routes, forms, collections, images and source remain intact in all languages',async()=>{
 for(let i=0;i<3;i++){
  const c=visualCases[i],base=c.prompt.replace(/\n(?:Data collection|Koleksion të dhënash|Collection de données):/,'\nDESIGN STYLE: '+styles[i]+'\nImages: pizza$&');
  // Keep the experience directive out of the structured collection block.
  const prompt=base.replace('\nDESIGN STYLE:','\n'+directives[i]+'\nDESIGN STYLE:');
  const input={...c,imageSeed:'fixed'};
  const a=await generateFromPrompt({...input,prompt:base},visualTransport);
  const b=await generateFromPrompt({...input,prompt},visualTransport);
  assert.equal(a.status,'draft',JSON.stringify(a.questions));assert.equal(b.status,'draft',JSON.stringify(b.questions));
  const af=a.result.project.files,bf=b.result.project.files,meta=b.visualIntelligence.interactiveExperience;
  assert(meta.applied&&meta.mediaPages.includes('index.html'),JSON.stringify(meta));
  assert.deepEqual(Object.keys(bf).sort(),Object.keys(af).sort());assert.deepEqual(websiteFeatures(bf),websiteFeatures(af));
  assert.deepEqual(collectionSourceState(bf).records.map(({index,...x})=>x),collectionSourceState(af).records.map(({index,...x})=>x));
  assert.equal(bf['index.html'].match(/src="data:image\/jpeg;base64,[^"]+"/)?.[0],af['index.html'].match(/src="data:image\/jpeg;base64,[^"]+"/)?.[0]);
  for(const path of meta.pages){const html=bf[path];assert(html.includes('xs-v12-guided-contents'));for(const m of html.matchAll(/<li><a href="#([^"]+)">([^<]+)<\/a><\/li>/g))assert(html.includes('id="'+m[1]+'"'))}
  for(const path of Object.keys(bf).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(bf,path).ok,path);
  assert(!b.publicationAuthorized);assert(b.result.project.validation.valid);
 }
});
test('guided navigation fixes only missing heading IDs, skips protected sections and respects unsupported sparse pages',()=>{
 const make=(body)=>({status:'draft',files:{'design.css':'body{color:#111}@media(max-width:600px){body{padding:1rem}}','index.html':'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>QA</title><link rel="stylesheet" href="design.css"></head><body><main><h1>QA</h1>'+body+'</main></body></html>'}});
 const original=make('<section><h2 id="already">Alpha</h2><p>First</p></section><section><h2>Beta &amp; Gamma</h2><p>Second</p></section>');
 const r=applyPremiumExperience(original,{mode:'guided'},'en');assert(r.applied,JSON.stringify(r.questions));assert(r.project.files['index.html'].includes('<a href="#already">Alpha</a>'));assert(r.project.files['index.html'].includes('<a href="#xs-v12-section-1">Beta &amp; Gamma</a>'));assert(!original.files['index.html'].includes('xs-v12'));
 assert.equal(applyPremiumExperience(make('<section><h2>Alpha</h2></section>'),{mode:'guided'},'en').applied,false);
 assert.equal(applyPremiumExperience(original,{mode:'none'},'en').project,original);
 assert(publicCsp.includes(createHash('sha256').update(galleryScript).digest('base64')));
});
