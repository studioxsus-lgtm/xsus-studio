import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {completionSector} from '../page-completion.mjs';
import {analyzeVisualBusiness} from '../visual-intelligence.mjs';
import {inferVisualProfile,inferPresentationProfile,presentationSectorConflict} from '../adaptive-design.mjs';
import {suggestProjectIdentity,normalizeProjectIdentity} from '../project-identity.mjs';
import {resolveColorIntelligence} from '../color-intelligence.mjs';
import {completionTransport} from './fixtures/page-completion-fixtures.mjs';
import {websiteFeatures} from '../website-operations.mjs';
const seed={colorSeed:'hotel',imageSeed:'hotel',typographySeed:'hotel',brandSeed:'hotel',animationSeed:'hotel',componentSeed:'hotel',depthSeed:'hotel'};
const original=`Krijo një website modern dhe elegant për një hotel butik.

Emri i projektit: AURELIA HOTEL
Faqet: Kreu, Rreth nesh, Dhomat, Galeria, Rezervime dhe Kontakt.

Plotëso çdo faqe me përmbajtje të përshtatshme, foto ilustruese dhe butona funksionalë. Paraqit modele dhomash me përshkrime dhe çmime provizore për natë.

Ngjyra e sfondit: #F7F4EE
Ngjyra e tekstit: #172D29
Ngjyra e theksit: #B89A60

Gjuhë shqip. Pa pagesa online.`;
const cases=[
 ['sq','Krijo një website për një hotel butik.','Hoteli','Krijo një website për një hotel butik dhe dyqan online.',original.replace('#B89A60','#80601F'),'dhomat.html','galeria.html'],
 ['en','Create a website for a boutique hotel.','Hotel','Create a website for a boutique hotel and clothing shop.','Create a website for a boutique hotel.\nProject name: AURELIA HOTEL\nPages: Home, About, Rooms, Gallery, Reservations and Contact.\nBackground color: #F7F4EE\nText color: #172D29\nAccent color: #80601F\nNo online payments.','rooms.html','gallery.html'],
 ['fr','Créez un site professionnel pour un hôtel boutique.','Hôtel','Créez un site pour un hôtel boutique et un magasin de vêtements.','Créez un site professionnel pour un hôtel boutique.\nNom du projet: AURELIA HOTEL\nPages: Accueil, À propos, Chambres, Galerie, Réservations et Contact.\nCouleur de fond: #F7F4EE\nCouleur du texte: #172D29\nCouleur de marque: #80601F\nSans paiements en ligne.','chambres.html','galerie.html']
];
for(const [language,opening,label,mixed,prompt,rooms,gallery] of cases)test('hotel boutique phrase and late global colors preserve real pages '+language,async()=>{
 assert.equal(suggestProjectIdentity(opening,language),label);
 assert.equal(inferVisualProfile(opening),null);
 assert.equal(inferPresentationProfile(opening),'hospitality');
 assert(!presentationSectorConflict(opening));assert(presentationSectorConflict(mixed));
 assert.equal(completionSector(opening),'hospitality');assert.equal(completionSector(mixed),'generic');
 assert.equal(analyzeVisualBusiness(opening).sector,'hospitality');assert.equal(analyzeVisualBusiness(mixed).confidence,'ambiguous');
 assert.equal(normalizeProjectIdentity('Dyqani',prompt,language),'AURELIA HOTEL');
 const r=await generateFromPrompt({name:'Dyqani',prompt,language,...seed},completionTransport());assert.equal(r.status,'draft',JSON.stringify(r.questions));
 const files=r.result.project.files;assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,6);
 assert.match(files['index.html'],/<title>AURELIA HOTEL<\/title>/);
 assert.match(files['index.html'],/<figure[^>]*class="[^"]*xs-ai-stock/);
 assert.match(files[gallery],/<figure[^>]*class="[^"]*xs-ai-stock/);
 assert.match(files[rooms],/<h3\b/);assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:false});
 assert.match(files['design.css'],/--bg:#F7F4EE/i);assert.match(files['design.css'],/--fg:#172D29/i);assert.match(files['design.css'],/--accent:#80601F/i);
 assert(!r.publicationAuthorized);
});
test('original failed prompt gets a clear contrast clarification instead of an unrelated style',async()=>{
 const r=await generateFromPrompt({name:'Dyqani',prompt:original,language:'sq',...seed},completionTransport());assert.equal(r.status,'clarification_required');assert.match(r.questions.join(' '),/kontrast/);
});
test('late colors conflict or detailed section copy cannot override a global declaration',()=>{
 const opt={profile:'hospitality',seed:'hotel'};
 const simple='Create a hotel.\nPages: Home, Rooms, Contact.\nBackground color: #F7F4EE\nText color: #172D29\nAccent color: #80601F';
 assert.equal(resolveColorIntelligence(simple+'\nAccent color: #000000',opt).status,'clarification_required');
 const detailed='Create a hotel.\nPages: Home, Rooms, Contact.\nPage: Home\nText: Color examples\nBackground color: #777777\nText color: #888888';
 assert.equal(resolveColorIntelligence(detailed,opt).mode,'sector-harmony');
});
