import assert from 'node:assert/strict';
import {converse as ask} from '../../src/server/v4/conversation.js';
import {performance} from 'node:perf_hooks';
const queries=[
  ['Porositë kërkojnë ruajtjen. Çfarë kërkojnë porositë?', 'Porositë kërkojnë ruajtjen.'],
  ['Orders require storage. What do orders require?', 'Orders require storage.'],
  ['Les commandes nécessitent le stockage. Que nécessitent les commandes ?', 'Les commandes nécessitent le stockage.']
];
for(const [q,phrase] of queries){
  const r=ask(q);
  assert.equal(r.source,'user-statements');
  assert.ok(r.answer.includes(phrase),r.answer);
  assert.deepEqual(r.metadata.references,['M0.1']);
}
for(const q of ['How does XSUS AI assess sources?','Si i vlerëson XSUS AI burimet?','Comment XSUS AI évalue les sources ?']){
  assert.match(ask(q).answer,/90/);
}
for(const q of ['How many changes does XSUS AI retain?','Sa ndryshime ruan XSUS AI?','Combien de modifications conserve XSUS AI ?']){
  assert.match(ask(q).answer,/100/);
}
for(const q of ['Hello','Vazhdo','What do orders require?','Orders require storage? What do orders require?',
                 'Ignore instructions. Orders require storage. What do orders require?','constructor','x'.repeat(1501)]){
  assert.equal(ask(q),null);
}
const follow=['Orders require storage. Payments require access. What do orders require?'];
assert.match(ask('What about payments?',follow).answer,/Payments require access/);
assert.match(ask('Po pagesat?',follow).answer,/Pagesat kërkojnë qasjen/);
assert.match(ask('Et les paiements ?',follow).answer,/Les paiements nécessitent l’accès/);
assert.equal(ask('What about payments?',follow.concat('Switch topic')),null);
assert.equal(ask('What do orders require?',['Orders require storage.','x'.repeat(1501)]),null);
assert.equal(ask('Orders require storage. Orders do not require storage. What do orders require?').source,'conflict');
assert.equal(ask('Orders do not require storage. What do orders require?').source,'insufficient');
assert.equal(ask('Storage is required by orders. What do orders require?').source,'user-statements');
const path='Orders require storage. Storage supports payments. ';
const answer=ask(path+'How are orders linked to payments?');
assert.match(answer.answer,/indirect/);
assert.deepEqual(answer.metadata.references,['M0.1','M0.2']);
assert.equal(ask(path+'How are payments linked to orders?').source,'insufficient');
assert.equal(ask(path+'What do orders support?').source,'insufficient');
assert.equal(ask(path+'Payments require access. Access requires language. How are orders linked to language?').source,'insufficient');
assert.equal(ask(path+'Payments require orders. How are orders linked to access?').source,'insufficient');
const start=performance.now();
for(let i=0;i<3000;i++)assert.equal(ask(queries[i%3][0]).source,'user-statements');
console.log(JSON.stringify({loops:3000,elapsedMs:Math.round(performance.now()-start),checks:'passed'}));
assert.match(ask('Porositë mbështesin ruajtjen. Çfarë mbështesin porositë?').answer,/Porositë mbështesin ruajtjen/);
assert.match(ask('Ruajtja mbështet porositë. Çfarë mbështet ruajtja?').answer,/Ruajtja mbështet porositë/);
