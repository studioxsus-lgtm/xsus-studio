import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {suggestProjectIdentity} from '../project-identity.mjs';
import {resolveColorIntelligence,validColorTheme} from '../color-intelligence.mjs';
import {resolveImageIntelligence,stockImageInfo} from '../image-intelligence.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {transport} from './fixtures/v9-typed-program-fixtures.mjs';
const original=`Create a premium, modern website for NOVA BLOOM, a fictional floral design and event decoration studio.

Website language: Albanian (sq).

Design: Elegant editorial style, ivory backgrounds, deep forest green, champagne gold accents, sophisticated typography, cinematic floral imagery and subtle animations.

Pages: Kreu, Rreth nesh, Shërbimet, Galeria, Rezervime, Kontakt.

Include a catalogue of floral arrangements, wedding decorations and event packages. Include booking requests and a contact form. The owner must confirm reservations.

Create responsive navigation, clear calls to action and a professional mobile design. Use distinctive layouts for each page.

No online payments. Do not invent addresses, contact details or prices. All business information must be editable by the owner.`;
test('reproduced customer brief produces six localized pages with identity, floral content, applicable palette and illustration',async()=>{
 const name=suggestProjectIdentity(original,'sq');assert.equal(name,'NOVA BLOOM');
 const r=await generateFromPrompt({name,prompt:original,language:'sq',colorSeed:'nova',typographySeed:'nova',imageSeed:'nova',brandSeed:'nova',animationSeed:'nova',componentSeed:'nova',depthSeed:'nova'},transport);
 assert.equal(r.status,'draft');const files=r.result.project.files;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),['galeria.html','index.html','kontakt.html','rezervime.html','rreth-nesh.html','sherbimet.html']);
 for(const [path,html] of Object.entries(files).filter(([p])=>p.endsWith('.html'))){assert.match(html,/<html lang="sq">/,path);assert.match(html,/NOVA BLOOM/,path);assert(!html.includes('New website'),path)}
 assert.match(files['index.html'],/Zbulo ide me lule/);
 assert.match(files['sherbimet.html'],/kompozimet me lule/);
 assert.match(files['sherbimet.html'],/paketat për evente/);
 assert.match(files['index.html'],/Imazh ilustrues i gjeneruar me AI/);assert(!files['index.html'].includes('xs-depth-scene'));
 assert.match(files['index.html'],/href="rezervime.html">Kërko rezervim/);assert.match(files['index.html'],/href="sherbimet.html">Zbulo shërbimet/);
 assert.equal(r.visualIntelligence.appliedDirection,'floral-studio');
 assert.equal(r.visualIntelligence.imageIntelligence.id,'floral-arrangement');
 assert.equal(r.visualIntelligence.imageIntelligence.applied,true);
 const palette=r.visualIntelligence.colorIntelligence.palette;
 assert.deepEqual([palette.bg,palette.fg,palette.accent],['#F9F6ED','#203C30','#80601F']);assert(validColorTheme(palette));
 assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:true});assert.equal(r.publicationAuthorized,false);
});
test('new natural named palette and brand grammar are not tied to NOVA BLOOM',()=>{
 const prompt='Create a modern website for Willow Atelier, a floral design studio.\nDesign: editorial style, cream backgrounds, navy, bronze accents.';
 assert.equal(suggestProjectIdentity(prompt,'en'),'Willow Atelier');
 const p=resolveColorIntelligence(prompt,{positioning:'floral-studio',seed:'fresh'});assert.equal(p.mode,'named-owner-color-harmony');assert.deepEqual([p.palette.bg,p.palette.fg,p.palette.accent],['#FAF4E7','#172B46','#80522B']);
 assert.equal(resolveImageIntelligence(prompt,{seed:'fresh',language:'en'}).id,'floral-arrangement');assert.equal(resolveImageIntelligence(prompt+'\nImages: none',{seed:'fresh',language:'en'}).status,'retain');
 assert.equal(suggestProjectIdentity('Créez un site pour Atelier Rosier, une boutique de fleurs.','fr'),'Atelier Rosier');
 assert.equal(suggestProjectIdentity('Krijo një website për Arta Lule, një studio dekorimi me lule.','sq'),'Arta Lule');
 assert.equal(suggestProjectIdentity('Create a website for a restaurant, a modern business.','en'),'Restaurant');
 assert(stockImageInfo('floral-arrangement','compact').bytes<stockImageInfo('floral-arrangement').bytes);
});
