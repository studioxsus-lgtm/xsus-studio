import {cases as baseline} from './v6-workflow-fixtures.mjs';
export const cases={
 en:{...baseline.en,prompt:`Create a professional website for a furniture workshop with three pages: Home, Orders, Dispatches. No online payments.
Create a private data collection called Requests.
Record Code as required text.
Record Product as a required reference to Products by Code.
Record Quantity as a required integer from one to fifty.
Make Code unique.
Limit the collection to thirty records.
Manage the collection on the Home page.
Create a private data collection called Orders.
Record Request as a required reference to Requests by Code.
Record Code as required text.
Record Product as a required reference to Products by Code.
Record Quantity as a required integer from one to ten.
Derive Unit price from Price through Product.
Make Code unique.
Reserve Quantity from Product using Stock.
Limit the collection to thirty records.
Calculate Total by multiplying Quantity by Unit price.
After approval of Request, create this record.
Copy Code from Code.
Copy Product from Product.
Copy Quantity from Quantity.
Manage the collection on the Orders page.
Create a private data collection called Dispatches.
Record Order as a required reference to Orders by Code.
Record Amount as a required decimal number from one to 10000.
Record Quantity as a required integer from one to ten.
Limit the collection to thirty records.
After approval of Order, create this record.
Copy Amount from Total.
Copy Quantity from Quantity.
Manage the collection on the Dispatches page.
Create a private data collection called Products.
Record Code as required text.
Record Stock as a required integer from zero to one hundred.
Record Price as a required decimal number from one to one hundred.
Make Code unique.
Limit the collection to thirty records.
Manage the collection on the Home page.`},
 sq:{...baseline.sq,prompt:`Krijo website profesional për një punishte druri me tri faqe: Kreu, Porositë, Dërgesat. Pa pagesa online.
Krijo një koleksion privat me emrin Kërkesat.
Regjistro Kodi si tekst të detyrueshëm.
Regjistro Produkti si lidhje të detyrueshme me Produktet sipas Kodi.
Regjistro Sasia si numër i plotë të detyrueshëm nga një deri në pesëdhjetë.
Bëje Kodi unik.
Kufizo koleksionin në tridhjetë regjistra.
Menaxho koleksionin në faqen Kreu.
Krijo një koleksion privat me emrin Porositë.
Regjistro Kërkesa si lidhje të detyrueshme me Kërkesat sipas Kodi.
Regjistro Kodi si tekst të detyrueshëm.
Regjistro Produkti si lidhje të detyrueshme me Produktet sipas Kodi.
Regjistro Sasia si numër i plotë të detyrueshëm nga një deri në dhjetë.
Merr Çmimi njësi nga Çmimi përmes Produkti.
Bëje Kodi unik.
Rezervo Sasia nga Produkti sipas Stoku.
Kufizo koleksionin në tridhjetë regjistra.
Llogarit Totali duke shumëzuar Sasia me Çmimi njësi.
Pas miratimit të Kërkesa, krijo këtë regjistër.
Kopjo Kodi nga Kodi.
Kopjo Produkti nga Produkti.
Kopjo Sasia nga Sasia.
Menaxho koleksionin në faqen Porositë.
Krijo një koleksion privat me emrin Dërgesat.
Regjistro Porosia si lidhje të detyrueshme me Porositë sipas Kodi.
Regjistro Shuma si numër dhjetor të detyrueshëm nga një deri në 10000.
Regjistro Sasia si numër i plotë të detyrueshëm nga një deri në dhjetë.
Kufizo koleksionin në tridhjetë regjistra.
Pas miratimit të Porosia, krijo këtë regjistër.
Kopjo Shuma nga Totali.
Kopjo Sasia nga Sasia.
Menaxho koleksionin në faqen Dërgesat.
Krijo një koleksion privat me emrin Produktet.
Regjistro Kodi si tekst të detyrueshëm.
Regjistro Stoku si numër i plotë të detyrueshëm nga zero deri në njëqind.
Regjistro Çmimi si numër dhjetor të detyrueshëm nga një deri në njëqind.
Bëje Kodi unik.
Kufizo koleksionin në tridhjetë regjistra.
Menaxho koleksionin në faqen Kreu.`},
 fr:{...baseline.fr,prompt:`Créez un site professionnel pour un atelier de couture avec trois pages : Accueil, Commandes, Expéditions. Sans paiements en ligne.
Créez une collection de données privée nommée Demandes.
Enregistrez Code comme texte obligatoire.
Enregistrez Produit comme une référence obligatoire vers Produits par Code.
Enregistrez Quantité comme nombre entier obligatoire de un à cinquante.
Rendez Code unique.
Limitez la collection à trente dossiers.
Gérez la collection sur la page Accueil.
Créez une collection de données privée nommée Commandes.
Enregistrez Demande comme une référence obligatoire vers Demandes par Code.
Enregistrez Code comme texte obligatoire.
Enregistrez Produit comme une référence obligatoire vers Produits par Code.
Enregistrez Quantité comme nombre entier obligatoire de un à dix.
Dérivez Prix unitaire de Prix via Produit.
Rendez Code unique.
Réservez Quantité depuis Produit selon Stock.
Limitez la collection à trente dossiers.
Calculez Total en multipliant Quantité par Prix unitaire.
Après approbation de Demande, créez ce dossier.
Copiez Code depuis Code.
Copiez Produit depuis Produit.
Copiez Quantité depuis Quantité.
Gérez la collection sur la page Commandes.
Créez une collection de données privée nommée Expéditions.
Enregistrez Commande comme une référence obligatoire vers Commandes par Code.
Enregistrez Montant comme nombre décimal obligatoire de un à 10000.
Enregistrez Quantité comme nombre entier obligatoire de un à dix.
Limitez la collection à trente dossiers.
Après approbation de Commande, créez ce dossier.
Copiez Montant depuis Total.
Copiez Quantité depuis Quantité.
Gérez la collection sur la page Expéditions.
Créez une collection de données privée nommée Produits.
Enregistrez Code comme texte obligatoire.
Enregistrez Stock comme nombre entier obligatoire de zéro à cent.
Enregistrez Prix comme nombre décimal obligatoire de un à cent.
Rendez Code unique.
Limitez la collection à trente dossiers.
Gérez la collection sur la page Accueil.`}
};
