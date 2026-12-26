import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {actualVisualIdentity,chooseDiverseAxes,designAxes,designCandidates} from '../design-diversity.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {openJobRegistry} from '../job-registry.mjs';
import {randomUUID} from 'node:crypto';
import {visualCases,visualTransport,translatedBriefs} from './fixtures/v7-visual-intelligence-fixtures.mjs';
test('one sector has at least 100 structurally distinct compatible choices; deterministic with same context',()=>{
 const base=resolveCreativeDirection('A restaurant with a tasting menu for special occasions');
 const history=[];assert(designCandidates(base).length>=100);
 for(let i=0;i<100;i++){const axes=chooseDiverseAxes(base,{seed:'same business brief',history});assert(!history.some(x=>x.join('|')===axes.join('|')));assert.deepEqual(axes,chooseDiverseAxes(base,{seed:'same business brief',history}));history.push(axes)}
});
test('translations are not counted as originality; same selection context retains same design',()=>{
 const results=translatedBriefs.map(p=>chooseDiverseAxes(resolveCreativeDirection(p),{seed:'same business'}));assert.deepEqual(results[0],results[1]);assert.deepEqual(results[1],results[2]);
});
test('explicit style, hero, font, no graphics and ambiguous sector do not invoke diversity',async()=>{
 for(const extra of ['\nDESIGN STYLE: minimal','\nHERO LAYOUT: compact','\nTYPOGRAPHY: monospace','\nNo decorative graphics.','\nI want it to look elegant.']){
  const c=visualCases[0];const r=await generateFromPrompt({...c,prompt:c.brief+extra+'\n'+c.prompt.slice(c.brief.length+1),selectVisualVariant:()=>{throw Error('Explicit style overridden')}},visualTransport);assert.equal(r.status,'draft',extra);
 }
});
test('atomic reservations avoid duplicates across concurrent generation, persist across restart, never inspect other owners',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-diversity-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const registry=await openJobRegistry({directory});const base=resolveCreativeDirection('A family restaurant'),family='restaurant';
 async function running(owner){const j=await registry.create(owner,{name:'Same brief',language:'en'});return registry.transition(owner,j.id,0,'running')}
 const a=await running('owner-a'),b=await running('owner-a'),other=await running('owner-b');
 const [x,y,z]=await Promise.all([registry.selectVisual('owner-a',a.id,family,base),registry.selectVisual('owner-a',b.id,family,base),registry.selectVisual('owner-b',other.id,family,base)]);
 assert.notDeepEqual(x,y);assert.deepEqual(z,chooseDiverseAxes(base,{seed:other.id,history:[]}));
 await registry.transition('owner-a',a.id,1,'completed',randomUUID(),{family,axes:x});
 await registry.transition('owner-a',b.id,1,'failed');await registry.transition('owner-b',other.id,1,'failed');
 const reopened=await openJobRegistry({directory});const c=await reopened.create('owner-a',{name:'Same brief',language:'en'});await reopened.transition('owner-a',c.id,0,'running');
 const chosen=await reopened.selectVisual('owner-a',c.id,family,base);assert.deepEqual(chosen,chooseDiverseAxes(base,{seed:c.id,history:[x]}));assert.notDeepEqual(chosen,x);
 assert((await reopened.list('owner-a')).every(j=>!Object.hasOwn(j,'visualIdentity')));
});
test('persistent production entry point renders different actual saved source for the same request and preserves each project after restart',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-diversity-runtime-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,visualTransport)};
 let runtime=await createPersistentRuntime(config);const input=visualCases[0];
 const a=await runtime.generate('owner',input),b=await runtime.generate('owner',input);
 const read=async id=>importArchive((await runtime.download('owner',id)).archive);
 const one=await read(a.job.id),two=await read(b.job.id);
 const first=actualVisualIdentity(one.files),second=actualVisualIdentity(two.files);assert(first&&second);assert.notDeepEqual(first.axes,second.axes);
 runtime=await createPersistentRuntime(config);const c=await runtime.generate('owner',input),three=await read(c.job.id);
 assert(![first,second].some(v=>JSON.stringify(v.axes)===JSON.stringify(actualVisualIdentity(three.files).axes)));
 assert.deepEqual((await read(a.job.id)).files,one.files);assert.equal(a.publicationAuthorized,false);
});
