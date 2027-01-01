// Examples use the real Web Engine capabilities; no generation or publication on selection.
// Instructions remain in English; only the declared destination language and
// visitor-facing page titles vary. The owner can change the project language.
const languageNames={en:'English',sq:'Albanian',fr:'French'};
const brief=(language,content,pages)=>`Website language: ${languageNames[language]} (${language}).\n${content}. Create the website with exactly five pages: ${pages.map(page=>`"${page}"`).join(', ')}. Write all visitor-facing content in ${languageNames[language]} and adapt the navigation to mobile, tablet and desktop. No online payments. Do not invent business details, prices, addresses or reviews; leave missing information for the owner.`;
const prompts=(content,pages)=>Object.fromEntries(Object.keys(languageNames).map(language=>[language,brief(language,content,pages[language])]));
export const websitePresets = Object.freeze([
 {id:'restaurant',icon:'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M17 3c-3 3-4 6-4 10h4v8M17 3v10',label:{en:'Restaurant',sq:'Restorant',fr:'Restaurant'},prompt:prompts(
  'Create a premium modern restaurant website with cinematic food imagery, warm editorial design and elegant typography. Include a catalogue for the menu. Include reservation requests only with owner confirmation. Provide clear enquiry information on the Contact page',
  {en:['Home','About','Menu','Reservations','Contact'],sq:['Kreu','Rreth nesh','Menuja','Rezervimet','Kontakti'],fr:['Accueil','À propos','Menu','Réservations','Contact']})},
 {id:'shop',icon:'M3 4h3l3 12h10l2-9H7M10 21h.01M18 21h.01',label:{en:'Online store',sq:'Dyqan online',fr:'Boutique en ligne'},prompt:prompts(
  'Create a premium modern online store website with minimalist editorial design and clean product cards. Include a product catalogue. Show available stock and a basket. Include order requests. Explain delivery and returns. Provide clear enquiry information on the Contact page',
  {en:['Home','Products','About','Delivery and returns','Contact'],sq:['Kreu','Produktet','Rreth nesh','Dërgesat dhe kthimet','Kontakti'],fr:['Accueil','Produits','À propos','Livraison et retours','Contact']})},
 {id:'booking',icon:'M7 3v4M17 3v4M4 9h16M4 5h16v16H4zM8 13h2M14 13h2M8 17h2',label:{en:'Bookings',sq:'Rezervime',fr:'Réservations'},prompt:prompts(
  'Create a modern service business website with a minimalist professional design and clear service cards. Include appointment requests only with owner confirmation. Include a booking calendar. Provide clear enquiry information on the Contact page. Leave real hours and availability for the owner',
  {en:['Home','Services','About','Appointments','Contact'],sq:['Kreu','Shërbimet','Rreth nesh','Takimet','Kontakti'],fr:['Accueil','Services','À propos','Rendez-vous','Contact']})},
 {id:'portfolio',icon:'M3 5h18v14H3zM3 15l5-5 5 5 3-3 5 5M16 9h.01',label:{en:'Portfolio',sq:'Portofol',fr:'Portfolio'},prompt:prompts(
  'Create an elegant premium photographer portfolio website with cinematic editorial composition, editable project sections and a distinctive typographic hierarchy. Include a gallery. Provide clear enquiry information on the Contact page. Leave real photographs and client identities for the owner',
  {en:['Home','About','Gallery','Projects','Contact'],sq:['Kreu','Rreth nesh','Galeria','Projektet','Kontakti'],fr:['Accueil','À propos','Galerie','Projets','Contact']})},
 {id:'museum',icon:'M3 8l9-5 9 5H3zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18',label:{en:'Museum',sq:'Muze',fr:'Musée'},prompt:prompts(
  'Create a premium modern museum website with an editorial exhibition layout and elegant serif headings. Include announcements. Present exhibition information. Include a catalogue for tickets. Include order requests. Provide clear enquiry information on the Contact page. Leave exhibition dates and ticket availability for the owner',
  {en:['Home','Announcements','Exhibitions','Tickets','Contact'],sq:['Kreu','Njoftimet','Ekspozitat','Biletat','Kontakti'],fr:['Accueil','Annonces','Expositions','Billets','Contact']})}
]);
export const presetCopy=Object.freeze({
 en:{heading:'Start with an example',replace:'Replace your current website instructions with this example?'},
 sq:{heading:'Fillo me një model',replace:'T’i zëvendësojmë udhëzimet aktuale me këtë model?'},
 fr:{heading:'Commencez avec un modèle',replace:'Remplacer vos instructions actuelles par ce modèle ?'}
});
