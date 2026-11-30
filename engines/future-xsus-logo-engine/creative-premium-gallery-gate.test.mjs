import test from 'node:test';import assert from 'node:assert/strict';import {premiumGalleryGate} from './graphic-v3/premium-gallery-gate.mjs';
test('sculpted gallery cannot pass with missing measurements',()=>{const v={document:{creative:{architecture:'swept-axis'}}};const r=premiumGalleryGate([v]);assert.equal(r.acceptable,false);assert.equal(r.rejected.length,1);});
test('repeated sculpted families are flagged',()=>{const v={document:{creative:{architecture:'fluid-cross'}}};assert.equal(premiumGalleryGate([v,v]).duplicate,true);});
test('legacy galleries keep existing quality contract',()=>assert.equal(premiumGalleryGate([{document:{creative:{architecture:'axis'}}}]),null));

import {interpret} from './creative-v2/intent.mjs';
test('artistic exclusions in Albanian and English do not require symbol clarification',()=>{for(const prompt of ['Logo AXION. Shmang format gjenerike dhe kompozimet e zakonshme.','Logo AXION. Avoid generic shapes and ordinary compositions.'])assert.deepEqual(interpret(prompt,{name:'AXION',industry:'technology'},{version:'2.0.0'}).unknown,[]);});
test('unknown concrete exclusions still require clarification',()=>{assert.equal(interpret('Logo AXION. Avoid xyzzyquux.',{name:'AXION',industry:'technology'},{version:'2.0.0'}).unknown.length,1);});

test('explicit blue and silver palette is understood in three languages',()=>{for(const prompt of ['AXION electric blue and metallic silver','AXION blu elektrike me argjend','AXION bleu et argent métallique'])assert.deepEqual(interpret(prompt,{name:'AXION',industry:'technology'},{version:'2.0.0'}).colors,['blue','silver']);});

import {professionalLayout,customTypography} from './graphic-v3/professional-layout.mjs';
test('professional monogram composition respects manual layout and artboard aspect',()=>{assert.equal(professionalLayout('diagonal',{domain:'monogram',width:900,height:400}),'horizontal');assert.equal(professionalLayout('diagonal',{domain:'monogram',width:900,height:400,locked:true}),'diagonal');assert.equal(professionalLayout('central',{domain:'monogram',width:400,height:900}),'vertical');});
test('custom letterform requests preserve explicit font selection',()=>{for(const prompt of ['bespoke wordmark','lettrage personnalisé','shkronja të personalizuara']){assert.equal(customTypography(prompt),true);assert.equal(customTypography(prompt,{font:'dm-sans'}),false);}});
