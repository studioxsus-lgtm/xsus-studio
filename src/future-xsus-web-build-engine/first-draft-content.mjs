// Concrete editorial suggestions, not claimed business offerings. Localized
// draft content shown on the most important business page only. No prices,
// availability, project credentials, customer reviews or stock are invented.
const rows={
 cleaning:{services:[
 ['Home cleaning','Pastrimi i banesave','Nettoyage des logements','Discuss rooms, kitchen, bathrooms and the level of cleaning needed.','Diskuto dhomat, kuzhinën, banjat dhe nivelin e pastrimit që kërkon.','Précisez les pièces, la cuisine, les salles de bains et le niveau de nettoyage souhaité.'],
 ['Office cleaning','Pastrimi i zyrave','Nettoyage des bureaux','Specify shared areas, workstations and convenient times.','Përcakto ambientet e përbashkëta, vendet e punës dhe kohën e përshtatshme.','Précisez les espaces partagés, les postes de travail et les créneaux adaptés.'],
 ['Window and deep cleaning','Pastrimi i dritareve dhe pastrimi i thellë','Vitres et nettoyage approfondi','Describe access, surface types and areas needing extra attention.','Përshkruaj aksesin, llojet e sipërfaqeve dhe zonat që kërkojnë kujdes të veçantë.','Décrivez les accès, les surfaces et les zones nécessitant une attention particulière.']]},
 auto:{services:[
 ['Maintenance','Mirëmbajtja','Entretien','Discuss oil, filter and maintenance requirements for the vehicle.','Diskuto vajin, filtrat dhe nevojat e mirëmbajtjes së automjetit.','Échangez sur l’huile, les filtres et les besoins d’entretien du véhicule.'],
 ['Diagnostics','Diagnostikimi','Diagnostic','Describe unusual sounds, warning lights and changes in vehicle behavior.','Përshkruaj zhurmat e pazakonta, sinjalet në panel dhe ndryshimet gjatë drejtimit.','Décrivez les bruits inhabituels, témoins et changements de comportement.'],
 ['Repair estimate','Preventivi i riparimit','Devis de réparation','Ask for an assessment and a confirmed estimate before authorising work.','Kërko një kontroll dhe preventiv të konfirmuar para autorizimit të punës.','Demandez une évaluation et un devis confirmé avant d’autoriser les travaux.']]},
 architecture:{services:[
 ['Design consultation','Konsultimi i projektimit','Consultation de conception','Discuss the site, intended use and spatial needs.','Diskuto vendin, përdorimin e synuar dhe nevojat hapësinore.','Échangez sur le site, son usage prévu et les besoins spatiaux.'],
 ['Architectural concept','Koncepti arkitektonik','Concept architectural','Explore layout, circulation, light and the relationship between spaces.','Eksploro planimetrinë, qarkullimin, dritën dhe marrëdhënien mes hapësirave.','Explorez l’agencement, la circulation, la lumière et le lien entre les espaces.'],
 ['Interior design','Dizajni i brendshëm','Aménagement intérieur','Discuss materials, finishes, furniture and the desired atmosphere.','Diskuto materialet, përfundimet, mobilimin dhe atmosferën e dëshiruar.','Discutez des matériaux, finitions, mobilier et de l’ambiance souhaitée.']],projects:[
 ['Residential concept','Koncept banimi','Concept résidentiel','Consider everyday living, privacy and natural light.','Mendo për jetesën e përditshme, privatësinë dhe dritën natyrale.','Réfléchissez au quotidien, à l’intimité et à la lumière naturelle.'],
 ['Interior concept','Koncept interieri','Concept d’intérieur','Explore textures, furniture arrangement and the flow between rooms.','Eksploro teksturat, organizimin e mobiljeve dhe lëvizjen mes dhomave.','Explorez les textures, le mobilier et la circulation entre les pièces.'],
 ['Renovation concept','Koncept rinovimi','Concept de rénovation','Identify existing constraints and the changes to discuss with the studio.','Identifiko kufizimet ekzistuese dhe ndryshimet që do të diskutosh me studion.','Identifiez les contraintes existantes et les modifications à discuter avec le cabinet.']]},
 restaurant:{menu:[
 ['Starters','Pjatat hyrëse','Entrées','Ask for the current selection and ingredient information.','Pyet për përzgjedhjen aktuale dhe informacionin mbi përbërësit.','Renseignez-vous sur la sélection actuelle et les ingrédients.'],
 ['Main dishes','Pjatat kryesore','Plats principaux','Compare dishes and ask about dietary requirements before ordering.','Krahaso pjatat dhe pyet për kërkesat ushqimore para porosisë.','Comparez les plats et précisez vos besoins alimentaires avant de commander.'],
 ['Desserts and drinks','Ëmbëlsirat dhe pijet','Desserts et boissons','Explore possible meal combinations; confirm the actual menu and prices.','Eksploro kombinimet e mundshme të vaktit; konfirmo menunë dhe çmimet reale.','Explorez les associations possibles ; confirmez la carte et les tarifs réels.']]},
 hospitality:{rooms:[
 ['Double room','Dhomë dyshe','Chambre double','Ask about bed configuration, occupancy and facilities.','Pyet për konfigurimin e krevatit, kapacitetin dhe pajisjet.','Renseignez-vous sur la literie, la capacité et les équipements.'],
 ['Family room','Dhomë familjare','Chambre familiale','Discuss the number of guests and sleeping arrangements.','Diskuto numrin e mysafirëve dhe organizimin e fjetjes.','Précisez le nombre de voyageurs et les couchages.'],
 ['Suite','Suitë','Suite','Compare living space and amenities; confirm availability and price.','Krahaso hapësirën dhe komoditetet; konfirmo disponueshmërinë dhe çmimin.','Comparez l’espace et les équipements ; confirmez la disponibilité et le tarif.']]},
 travel:{destinations:[
 ['Coastal escape','Pushime bregdetare','Séjour en bord de mer','Compare beaches, travel season and accommodation preferences.','Krahaso plazhet, sezonin dhe preferencat e akomodimit.','Comparez plages, saisons et préférences d’hébergement.'],
 ['City break','Udhëtim urban','Escapade urbaine','Consider museums, local transport and places you wish to visit.','Mendo për muzetë, transportin lokal dhe vendet që dëshiron të vizitosh.','Pensez aux musées, transports locaux et lieux que vous souhaitez visiter.'],
 ['Mountain retreat','Pushime malore','Séjour en montagne','Discuss route difficulty, weather, transport and suitable dates.','Diskuto vështirësinë e rrugës, motin, transportin dhe datat e përshtatshme.','Discutez de la difficulté des itinéraires, de la météo, du transport et des dates.']]},
 photography:{services:[
 ['Portrait session','Seancë portretesh','Séance portrait','Discuss your preferred setting, style and visual references.','Diskuto ambientin, stilin dhe referencat vizuale që preferon.','Discutez du lieu, du style et des références visuelles souhaités.'],
 ['Event photography','Fotografi eventesh','Photographie événementielle','Share the event schedule, location and important moments.','Ndaj programin e eventit, vendin dhe momentet e rëndësishme.','Partagez le programme, le lieu et les moments importants.'],
 ['Commercial images','Fotografi komerciale','Photographie commerciale','Define the subject, required formats and intended use before agreeing on a shoot.','Përcakto subjektin, formatet dhe përdorimin para dakordësimit të fotografimit.','Définissez le sujet, les formats et l’utilisation avant de convenir de la prise de vue.']]}
};
const index={en:0,sq:1,fr:2};
export function firstDraftCards(sector,role,language){
 const i=index[language],set=rows[sector]?.[role];if(i===undefined||!set)return null;
 return {heading:{en:'Examples to discuss with the business',sq:'Modele për t’u diskutuar me biznesin',fr:'Exemples à discuter avec le professionnel'}[language],items:set.map(r=>({title:r[i],body:r[i+3]}))};
}
