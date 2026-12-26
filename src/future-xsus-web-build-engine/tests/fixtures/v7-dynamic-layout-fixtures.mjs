import {visualTransport} from './v7-visual-intelligence-fixtures.mjs';
export const layoutTransport=visualTransport;
export const layoutCases=[
 {language:'en',name:'Museum of Local History QA',prompt:`Create a website for a museum. Reservation requests require owner confirmation. No online payments.
WEBSITE PAGES:
1. Home
- Heading: Museum of local history
- Text: A museum exploring local history.
- Section: Our story
- Text: This museum preserves documents, archival letters and local objects. The permanent collection highlights the histories of craftspeople, families and communities and gives visitors opportunities to learn how daily life has changed across generations. Explore the archive and read the material supplied by the museum owner.
- Section: Plan your visit
- Text: Opening times are provided by the owner.
- Section: Textiles
- Text: Discover local craft traditions.
- Section: Pottery
- Text: Explore ceramics and useful household objects.
- Section: Documents
- Text: Read the stories preserved in letters.
2. About
- Section: Background
- Text: Our museum highlights local culture and traditions.
- Section: Collections
- Text: Explore historic tools, documents and photographs.
- Section: Research
- Text: The archive is organised by the museum owner.
3. Reservations
- Text: Request a visit and wait for owner confirmation.
- Section: Group visits
- Text: Tell the owner about your group before visiting.
- Section: Preparation
- Text: Check the owner instructions before submitting a request.
Data collection: Visit requests
Fields: Name = text; Quantity = integer 1-10
Access: public requests
Rules: maximum 30
Business rules: Accept only if Quantity <= 5
Collection page: Home`},
 {language:'sq',name:'Restoranti Gurra QA',prompt:`Krijo website për një restorant familjar. Kërkesa për rezervime me konfirmim nga pronari. Pa pagesa online.
FAQET E WEBSITE-IT:
1. Kreu
- Titulli: Restoranti Gurra
- Teksti: Një vend për të ngrënë së bashku.
- Seksion: Vizita
- Teksti: Pyet pronarin për oraret.
- Seksion: Historia jonë
- Teksti: Restoranti prezanton mënyrën e përgatitjes së ushqimit dhe vlerat e mikpritjes. Këtu mund të lexohen përshkrimet e dhëna nga pronari rreth origjinës së recetave, përbërësve dhe traditës së përgatitjes së vakteve për familjet. Vizitorët mund të njihen me menunë dhe të kërkojnë informacion për rezervime.
- Seksion: Pjatat
- Teksti: Zbulo gatimet e përzgjedhura.
- Seksion: Përbërësit
- Teksti: Lexo informacionin nga pronari.
- Seksion: Atmosfera
- Teksti: Një hapësirë për vakte familjare.
2. Rreth nesh
- Seksion: Tradita
- Teksti: Njihu me recetat dhe informacionin për përgatitjen e ushqimit që pronari ka zgjedhur të ndajë me vizitorët.
- Seksion: Mikpritja
- Teksti: Mëso si të kontaktosh me pronarin për të organizuar vizitën dhe për të marrë informacion rreth mundësive për grupe.
3. Rezervimet
- Teksti: Kërkesa duhet të konfirmohet nga pronari.
- Seksion: Përgatitja
- Teksti: Trego numrin e personave.
- Seksion: Informacioni
- Teksti: Prit konfirmimin e pronarit përpara vizitës.
Koleksion të dhënash: Kërkesa për vizita
Fushat: Emri = tekst; Sasia = numër i plotë 1-10
Aksesi: kërkesa publike
Rregullat: maksimum 30
Rregulla biznesi: Prano vetëm nëse Sasia <= 5
Faqja e koleksionit: Rezervimet`},
 {language:'fr',name:'Atelier Horizon QA',prompt:`Créez un site professionnel pour un atelier de réparation. Demandes de réservation avec confirmation du propriétaire. Sans paiement en ligne.
PAGES DU SITE:
1. Accueil
- Titre: Atelier Horizon
- Texte: Découvrez notre atelier.
- Section: Entretien
- Texte: L’atelier présente les informations utiles concernant les différentes étapes de l’entretien, la préparation du matériel et les demandes de renseignements auprès du propriétaire.
- Section: Réparation
- Texte: Consultez les explications fournies par le propriétaire pour préparer votre visite, décrire les problèmes constatés et demander des informations sur les interventions.
- Section: Diagnostic
- Texte: Décrivez le problème au propriétaire.
- Section: Conseils
- Texte: Consultez les recommandations de l’atelier.
- Section: Préparation
- Texte: Préparez votre équipement avant la visite.
2. Informations
- Section: Détails
- Texte: Les clients peuvent lire les descriptions de chaque service, préparer les documents nécessaires et demander au propriétaire des précisions sur les modalités d’une intervention. Les services proposés sont présentés avec les informations validées par le propriétaire, sans promettre un tarif ou un délai qui n’a pas été confirmé.
- Section: Contact atelier
- Texte: Vérifiez les informations auprès du propriétaire.
3. Réservations
- Texte: Toute demande nécessite une confirmation.
- Section: Votre visite
- Texte: Préparez les informations nécessaires et décrivez vos besoins au propriétaire.
- Section: Informations pratiques
- Texte: Attendez la confirmation du propriétaire avant de vous déplacer.
Collection de données: Demandes de visite
Champs: Nom = texte; Quantité = entier 1-10
Accès: demandes publiques
Règles: maximum 30
Règles métier: Accepter seulement si Quantité <= 5
Page de la collection: Réservations`}
];
