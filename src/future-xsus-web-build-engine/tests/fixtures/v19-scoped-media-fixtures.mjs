import {visualCases,visualTransport} from './v7-visual-intelligence-fixtures.mjs';
import {transport as structuredTransport} from './v13-creative-canvas-fixtures.mjs';
const suffix=[
 'Image on page "Home": bistro table\nImage on page "Menu": pizza\nImage on page "Reservations": none',
 'Imazh në faqen "Kreu": tavolinë restoranti\nImazh në faqen "Menuja": picë\nImazh në faqen "Rezervimet": asnjë',
 'Image sur la page "Accueil": table de bistrot\nImage sur la page "Menu": pizza\nImage sur la page "Réservations": aucune'
];
const cultural=[
 'Create a website for a cultural center. No online payments.\nDESIGN STYLE: premium, minimalist, cinematic and elegant\nWEBSITE PAGES:\n1. Home\n- Heading: Explore our culture\n- Text: A space to learn and share ideas.\n2. Contact\nImage on page "Home": cultural workshop\nImage on page "Contact": none',
 'Krijo website për një qendër kulturore. Pa pagesa online.\nSTILI: kinematografike, minimaliste dhe elegante\nFAQET:\n1. Kreu\n- Titulli: Zbulo kulturën\n- Teksti: Një hapësirë për të mësuar dhe ndarë ide.\n2. Kontakti\nImazh në faqen "Kreu": punëtori kulturore\nImazh në faqen "Kontakti": asnjë',
 'Créez un site professionnel pour un centre culturel. Sans paiements en ligne.\nSTYLE: cinématique, minimaliste et élégant\nPAGES DU SITE :\n1. Accueil\n- Titre: Découvrir notre culture\n- Texte: Un espace pour apprendre et partager des idées.\n2. Contact\nImage sur la page "Accueil" : atelier culturel\nImage sur la page "Contact" : aucune'
];
export const fixtures=visualCases.slice(0,3).flatMap((c,i)=>[
 {...c,name:'V193 Restaurant '+c.language,prompt:c.prompt+'\nDESIGN STYLE: editorial, minimal and technical\n'+suffix[i],basePrompt:c.prompt+'\nDESIGN STYLE: editorial, minimal and technical',transport:visualTransport,expected:{'index.html':'neighborhood-bistro','menu.html':'family-dining','reservations.html':null}},
 {language:c.language,name:'V193 Culture '+c.language,prompt:cultural[i],transport:structuredTransport,expected:{'index.html':'culture-workshop',[c.language==='sq'?'kontakti.html':'contact.html']:null}}
]);

// A structured exhibition page has no hero wrapper. Its approved H1 is the
// safe editorial anchor; the media must still be placed rather than dropped.
export const exhibition={language:'fr',name:'V193 Museum fr',prompt:'Créez un site professionnel pour un musée. Sans paiements en ligne.\nSTYLE: minimaliste\nPAGES DU SITE :\n1. Accueil\n- Titre: Découvrir la collection\n- Texte: Découvrez les informations et les œuvres présentées.\n2. Expositions\n- Titre: Explorer les expositions\n- Texte: Explorez les informations disponibles sur les expositions.\n3. Contact\nImage sur la page "Accueil": aucune\nImage sur la page "Expositions": galerie d’art\nImage sur la page "Contact": aucune',transport:structuredTransport,expected:{'index.html':null,'expositions.html':'museum-gallery','contact.html':null}};
fixtures.push(exhibition);
