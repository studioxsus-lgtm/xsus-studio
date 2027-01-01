import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseScopedAnimation,adaptivePageMotion,verifyScopedAnimation,scopedAnimationCss} from '../scoped-animation.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {motionCases} from './fixtures/v19-scoped-animation-fixtures.mjs';
import {compositionCases} from './fixtures/v19-media-composition-fixtures.mjs';
const seeds={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const gen=(c,prompt=c.prompt)=>generateFromPrompt({...c,...seeds,prompt},c.transport);
test('scoped motion directives in SQ/EN/FR preserve prompts and reject conflicts',()=>{
 for(const c of motionCases){const pref=parseScopedAnimation(c.prompt,c.language);assert(pref.requests.length>0);assert(!pref.prompt.includes('Motion on page')&&!pref.prompt.includes('Animacionet në faqen')&&!pref.prompt.includes('Animations sur la page'))}
 for(const prompt of [
 'Motion on page Home: subtle','Motion on page "Home": unlimited','Motion on page "Home": <script>',
 'Motion on page "Home": minimal\nMotion on page "HOME": lively',
 'Animation style: none\nMotion on page "Home": cinematic',
 'No animations.\nMotion on page "Home": cinematic',
 'PAGES:\n1. Home\nAnimation style: none\nMotion on page "Home": cinematic',
 Array.from({length:9},(_,i)=>'Motion on page "P'+i+'": auto').join('\n')
 ])assert.equal(parseScopedAnimation('Create a website.\n'+prompt).status,'clarification_required',prompt);
 assert.equal(parseScopedAnimation('Create a website.\nText: Motion on page "X": cinematic').requests.length,0);
 assert.equal(parseScopedAnimation('Create a website.\nAnimation style: auto\nMotion on page "Home": subtle').requests.length,1);
});
test('adaptive motion depends on source roles instead of content keywords',()=>{
 assert.equal(adaptivePageMotion('<main><h1>Reservation information</h1></main>','test.html'),'minimal');
 assert.equal(adaptivePageMotion('<main><section class="xs-data-collection"><h2>Requests</h2></section></main>','index.html'),'none');
 assert.equal(adaptivePageMotion('<main><form><input></form></main>','index.html'),'none');
 assert.equal(adaptivePageMotion('<main><figure class="xs-v193-scoped"></figure></main>','index.html'),'cinematic');
 assert.equal(adaptivePageMotion('<main><figure class="xs-v193-scoped"></figure></main>','menu.html'),'subtle');
});
for(const c of motionCases)test('page motion source/manifest verification; media/functional contracts intact: '+c.name,async()=>{
 const r=await gen(c);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const f=r.result.project.files,pref=parseScopedAnimation(c.prompt,c.language),pages=r.result.plan.pages,report=r.visualIntelligence.scopedAnimation;
 assert.deepEqual(Object.fromEntries(report.map(x=>[x.path,x.style])),c.expectedMotion);assert(verifyScopedAnimation(f,pref,pages,report));assert(r.visualIntelligence.animationIntelligence.applied);
 assert(f['design.css'].includes(scopedAnimationCss));assert(f['design.css'].includes('prefers-reduced-motion:reduce'));
 for(const m of report){assert(f[m.path].includes('xs-motion-'+m.style));assert(inspectPublicationSource(f,m.path).ok);assert(!verifyScopedAnimation({...f,[m.path]:f[m.path].replace('xs-motion-'+m.style,'xs-motion-bogus')},pref,pages,report));}
 assert(!verifyScopedAnimation({...f,'design.css':f['design.css'].replace(scopedAnimationCss,'')},pref,pages,report));
 assert(!verifyScopedAnimation(f,pref,pages,report.map(x=>x.path==='index.html'?{...x,style:'none'}:x)));
 const before=await gen(c,pref.prompt);assert.equal(before.status,'draft');const b=before.result.project.files;assert.deepEqual(websiteFeatures(f),websiteFeatures(b));
 const records=x=>collectionSourceState(x).records.map(({index,...rest})=>rest);assert.deepEqual(records(f),records(b));
 for(const path of Object.keys(b).filter(x=>/\.(?:js|json)$/.test(x)))assert.equal(f[path],b[path],path);
 assert.deepEqual(Object.fromEntries(r.visualIntelligence.scopedMedia.map(x=>[x.path,x.id])),Object.fromEntries(before.visualIntelligence.scopedMedia.map(x=>[x.path,x.id])));
});
test('unknown page and alias collision fail closed; legacy motion unchanged',async()=>{
 const c=compositionCases[0];
 for(const d of ['Motion on page "Unknown": subtle','Motion on page "Home": minimal\nMotion on page "index.html": lively'])assert.equal((await gen(c,c.prompt+'\n'+d)).status,'clarification_required');
 const old=await gen(c);assert.equal(old.status,'draft');assert(!old.visualIntelligence.scopedAnimation);assert(!old.result.project.files['design.css'].includes(scopedAnimationCss));
});
