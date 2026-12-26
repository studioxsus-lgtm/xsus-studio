export const componentTransport={interpret:async r=>({contractVersion:'1.0.0',status:'ready',prompt:r.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
export const componentVisualCases=[
 {language:'en',name:'Museum Component QA',base:'Create a museum website with two pages: Home, Visits. No online payments.',styleLine:'Component style: cards\nFAQ style: editorial',style:'cards',faqStyle:'editorial',data:`Add a package selector "Tickets" on page Visits with options "Basic" with "20 EUR", "Plus" with "35 EUR" and "Family" with "50 EUR".
Add a step-by-step selector "Visit planner" on page "Visits": "Group" with options "Family", "School"; "Time" with options "Morning", "Afternoon".
FAQ component: Visitor questions
Question: Opening hours? | Ask the owner.
Question: Tickets? | Ask on arrival.
Question: Group visits? | Contact the museum.
Question: Accessibility? | Request details.
Component page: Visits
Comparison table: Tickets comparison
Columns: Type | Price
Row: Adult | 10 EUR
Row: Child | 5 EUR
Component page: Visits
Contact component: Ask the museum
Component page: Visits
Data collection: Visit requests
Fields: Name = text; Quantity = integer 1-10
Access: public requests
Rules: maximum 30
Business rules: Accept only if Quantity <= 5
Collection page: Visits`},
 {language:'sq',name:'Muze Komponentë QA',base:'Krijo website për muze me dy faqe: Kreu, Vizitat. Pa pagesa online.',styleLine:'Stili i komponentëve: kompakt\nStili FAQ: karta',style:'compact',faqStyle:'cards',data:`Shto një zgjedhës paketash "Biletat" në faqen Vizitat me opsionet "Bazë" me "20 EUR", "Plus" me "35 EUR" dhe "Familje" me "50 EUR".
Shto një udhëzues me hapa "Planifiko vizitën" në faqen "Vizitat": "Grupi" me opsionet "Familje", "Shkollë"; "Koha" me opsionet "Mëngjes", "Pasdite".
Komponent FAQ: Pyetjet
Pyetje: Orari? | Pyet pronarin.
Pyetje: Biletat? | Pyet në hyrje.
Pyetje: Grupet? | Kontakto muzeun.
Pyetje: Aksesueshmëria? | Kërko hollësi.
Faqja e komponentit: Vizitat
Tabelë krahasimi: Krahasimi i biletave
Kolonat: Lloji | Çmimi
Rreshti: I rritur | 10 EUR
Rreshti: Fëmijë | 5 EUR
Faqja e komponentit: Vizitat
Komponent kontakti: Na pyet
Faqja e komponentit: Vizitat
Koleksion të dhënash: Kërkesa për vizita
Fushat: Emri = tekst; Sasia = numër i plotë 1-10
Aksesi: kërkesa publike
Rregullat: maksimum 30
Rregulla biznesi: Prano vetëm nëse Sasia <= 5
Faqja e koleksionit: Vizitat`},
 {language:'fr',name:'Musée Composants QA',base:'Créez un site de musée avec deux pages : Accueil, Visites. Sans paiements en ligne.',styleLine:'Style des composants : doux\nStyle FAQ : éditorial',style:'soft',faqStyle:'editorial',data:`Ajoutez un sélecteur de forfaits "Billets" sur la page Visites avec les options "Base" avec "20 EUR", "Plus" avec "35 EUR" et "Famille" avec "50 EUR".
Ajoutez un assistant par étapes "Votre visite" sur la page "Visites": "Groupe" avec les options "Famille", "École"; "Heure" avec les options "Matin", "Après-midi".
Composant FAQ : Questions
Question : Horaires ? | Contactez le propriétaire.
Question : Billets ? | Demandez à l'entrée.
Question : Groupes ? | Contactez le musée.
Question : Accessibilité ? | Demandez des détails.
Page du composant : Visites
Tableau comparatif : Comparaison des billets
Colonnes : Type | Prix
Ligne : Adulte | 10 EUR
Ligne : Enfant | 5 EUR
Page du composant : Visites
Composant contact : Contactez-nous
Page du composant : Visites
Collection de données: Demandes de visite
Champs: Nom = texte; Quantité = entier 1-10
Accès: demandes publiques
Règles: maximum 30
Règles métier: Accepter seulement si Quantité <= 5
Page de la collection: Visites`}
].map(c=>({...c,prompt:c.base+'\n'+c.styleLine+'\n'+c.data}));
