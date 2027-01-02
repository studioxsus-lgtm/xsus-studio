import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveImageIntelligence,stockImagePlan} from '../image-intelligence.mjs';
import {recognizeCreativeBusiness} from '../creative-content.mjs';
import {completionTransport} from './fixtures/page-completion-fixtures.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {websiteFeatures} from '../website-operations.mjs';
const seed={colorSeed:'architecture',imageSeed:'architecture',typographySeed:'architecture',brandSeed:'architecture',animationSeed:'architecture',depthSeed:'architecture',componentSeed:'architecture'};
const cases=[
 ['sq',`Krijo një website modern për një studio arkitekture dhe dizajni të brendshëm me emrin "NOVA ARCHITECTS".
Emri i projektit: NOVA ARCHITECTS
Ngjyra e sfondit: #F5F2EB
Ngjyra e tekstit: #202820
Ngjyra e theksit: #52654C
Faqet: Kreu, Rreth nesh, Shërbimet, Projektet, Galeria dhe Kontakt.
Plotëso çdo faqe me përmbajtje profesionale, imazhe ilustruese arkitekture dhe navigim funksional.
Gjuhë shqip. Pa pagesa online.`,'galeria.html'],
 ['en',`Create a modern website for an architecture studio and interior design named "NOVA ARCHITECTS".
Project name: NOVA ARCHITECTS
Background color: #F5F2EB
Text color: #202820
Accent color: #52654C
Pages: Home, About, Services, Projects, Gallery and Contact.
No online payments.`,'gallery.html'],
 ['fr',`Créez un site professionnel pour un cabinet d’architecture nommé "NOVA ARCHITECTS".
Nom du projet: NOVA ARCHITECTS
Couleur de fond: #F5F2EB
Couleur du texte: #202820
Couleur de marque: #52654C
Pages: Accueil, À propos, Services, Projets, Galerie et Contact.
Sans paiements en ligne.`,'galerie.html']
];
for(const [language,prompt,gallery] of cases)test('architecture contextual home and gallery '+language,async()=>{
 assert.equal(recognizeCreativeBusiness(prompt)?.id,'architecture');
 const r=await generateFromPrompt({name:'NOVA ARCHITECTS',language,prompt,...seed},completionTransport());
 assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
 assert.equal(r.visualIntelligence.imageIntelligence.id,'architecture-exterior');assert(r.visualIntelligence.imageIntelligence.applied);assert(!r.visualIntelligence.depthIntelligence.applied);
 const files=r.result.project.files;
 assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,6);
 assert(files['index.html'].includes(stockImagePlan('architecture-exterior',language).alt));
 assert(files[gallery].includes(stockImagePlan('architecture-interior',language,'compact').alt));
 assert.match(files['design.css'],/--bg:#F5F2EB/i);assert.match(files['design.css'],/--fg:#202820/i);assert.match(files['design.css'],/--accent:#52654C/i);
 assert.deepEqual(websiteFeatures(files),{contact:true,booking:false,catalog:false});
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(files,path).ok,path);
 const none=await generateFromPrompt({name:'NOVA ARCHITECTS',language,prompt:prompt+'\nImages: none',...seed},completionTransport());assert.equal(none.status,'draft',JSON.stringify(none.questions));assert(!Object.entries(none.result.project.files).filter(([p])=>p.endsWith('.html')).some(([,v])=>v.includes('xs-ai-stock')));
});
test('architecture avoids unrelated or misleading image selection',()=>{
 const opts={seed:'architecture',language:'en'};
 for(const prompt of ['Create a website for an architecture studio and a restaurant','Create a website for an architecture studio and travel agency','Create a website, not an architecture studio','Create a website with title "architecture studio"','Create a website for an architecture studio with our actual photos','Create a website for an architecture studio.\nPages: Home, Gallery.\nNo photos.','Create a website for an architecture studio\nImages: pizza'])assert.equal(resolveImageIntelligence(prompt,opts).status,'retain',prompt);
 assert.equal(resolveImageIntelligence('Create a website for an architecture studio\nImages: modern interior',opts).id,'architecture-interior');
});
