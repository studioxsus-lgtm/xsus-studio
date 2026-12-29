import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseCreativeRedesign,prepareCreativeRedesign} from '../creative-redesign.mjs';
import {includePremiumAxes,premiumAxisToken} from '../premium-redesign-css.mjs';
import {analyzeDesignMemory,prepareHistoricalDesign} from '../design-memory.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {premiumCases} from './fixtures/v12-premium-cases.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
const targets={en:'Redesign only page "Home" with ',sq:'Redizajno vetëm faqen "Kreu" me ',fr:'Redessinez uniquement la page "Accueil" avec '};
const generate=async(i=0)=>{const c=visualCases[i],prompt=c.prompt.replace(/\n(?:Data collection|Koleksion të dhënash|Collection de données):/,'\nImages: pizza\nInteractive experience: immersive\nDESIGN STYLE: warm and editorial$&');const r=await generateFromPrompt({...c,prompt,imageSeed:'fixed'},visualTransport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
test('ten multilingual mood pairs compile independent premium composition axes',()=>{
 for(const [i,mood,hero] of premiumCases){const lang=visualCases[i].language,plan=parseCreativeRedesign(targets[lang]+mood,lang);assert.equal(plan.axes.layout,hero);assert(plan.axes.cards.startsWith('premium-'));assert(plan.axes.nav.startsWith('premium-'));assert(premiumAxisToken('xs-redesign-layout-'+hero))}
 for(const [prompt,lang,hero] of [['Make the whole website premium and minimalist','en','premium-atelier'],['Bëje website-in mikpritës dhe revistore','sq','premium-editorial-spread'],['Rendez le site élégant et chaleureux','fr','premium-salon']])assert.equal(parseCreativeRedesign(prompt,lang)?.axes.layout,hero);
 const explicit=parseCreativeRedesign('Redesign only page "Home" with premium and minimalist, dark theme and image on the left.','en');
 assert.equal(explicit.axes.layout,'split-left');assert.equal(explicit.axes.theme,'dark');assert.equal(explicit.axes.cards,'premium-plates');
 for(const bad of ['Redesign the whole website with premium and minimalist and cinematic','Redesign the whole website with premium and minimalist, dark theme and light theme','Redesign the whole website with premium and minimalist, delete all links'])assert.throws(()=>parseCreativeRedesign(bad,'en'),/Clarification required/);
});
test('all ten design recipes change only target body classes and appended stylesheet',async()=>{
 const originals=await Promise.all([generate(0),generate(1),generate(2)]);
 for(const [i,mood,hero] of premiumCases){
  const lang=visualCases[i].language,original=originals[['en','sq','fr'].indexOf(lang)],snapshot=structuredClone(original);
  const r=prepareCreativeRedesign(original,targets[lang]+mood,lang),files=r.files;
  assert.deepEqual(original,snapshot);assert.equal(strip(files['index.html']),strip(original['index.html']));assert(files['index.html'].includes('xs-redesign-layout-'+hero));
  for(const path of Object.keys(original).filter(p=>!['index.html','design.css'].includes(p)))assert.equal(files[path],original[path],path);
  assert(files['design.css'].startsWith(original['design.css']));assert(files['design.css'].includes(premiumAxisToken('xs-redesign-layout-'+hero).block));
  assert.equal(compareFunctionalImpact(original,files).changedCount,0);
  assert.deepEqual(collectionSourceState(files).records,collectionSourceState(original).records);
  assert(inspectPublicationSource(files,'index.html').ok);assert.equal(r.focus.path,'index.html');
 }
});
test('page-scoped iteration, memory and restore preserve original media and other pages',async()=>{
 const original=await generate(0),a=prepareCreativeRedesign(original,'Redesign only page "Home" with premium and minimalist, dark theme.','en');
 const b=prepareCreativeRedesign(a.files,'Redesign this page with cinematic and elegant, no animations.','en',{focus:a.focus});
 assert.equal(b.files['menu.html'],original['menu.html']);assert(b.files['index.html'].includes('xs-redesign-layout-premium-cinema'));assert(b.files['index.html'].includes('xs-redesign-theme-dark'));assert(b.files['index.html'].includes('xs-redesign-motion-off'));
 assert.equal((b.files['design.css'].match(/XSUS V12.6 premium layout foundation/g)||[]).length,1);
 assert(analyzeDesignMemory(b.files).pages.find(p=>p.path==='index.html').preferences.includes('xs-redesign-layout-premium-cinema'));
 const restored=prepareHistoricalDesign({request:{kind:'page',target:'Home',revision:2},current:b.files,previous:a.files,language:'en',revision:3});
 assert(restored.files['index.html'].includes('xs-redesign-layout-premium-atelier'));assert(!restored.files['index.html'].includes('xs-redesign-layout-premium-cinema'));assert.equal(strip(restored.files['index.html']),strip(original['index.html']));assert.equal(restored.files['design.css'],b.files['design.css']);
 assert.throws(()=>includePremiumAxes('/* XSUS V12.6 premium editor layout premium-atelier */',{layout:'premium-atelier'}),/Invalid premium editor CSS/);
});

test('large realistic source remains editable within the existing 256 KiB gateway budget',async()=>{
 const original=await generate(1),req='Bëje website-in minimalist dhe teknik.',size=files=>Buffer.byteLength(JSON.stringify({files,expectedRevision:0}));
 const enlarged={...original,'design.css':original['design.css']+'/*'+'x'.repeat(219609-size(original)-4)+'*/'};
 const edited=prepareCreativeRedesign(enlarged,req,'sq').files;
 assert(size(edited)>252000&&size(edited)<=258000,size(edited));
 assert(edited['index.html'].includes('xs-redesign-layout-premium-blueprint'));
 const tooLarge={...enlarged,'design.css':enlarged['design.css']+'/*'+'x'.repeat(10000)+'*/'};
 assert.throws(()=>prepareCreativeRedesign(tooLarge,req,'sq'),e=>e.questions?.some(q=>q.includes('tepër i madh')));
});
