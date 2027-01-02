import {mountBusinessEditor,validBusinessProposal} from './business-editor-view.mjs?v=193';
import {mountAutomationView,validAutomationData} from './automation-view.mjs?v=117';
import {mountAdministrationView,validAdministrationData} from './administration-view.mjs?v=115';
import {mountCrmView,validCrmData} from './crm-view.mjs?v=114';
import {mountOfflinePaymentsView,validPaymentData} from './offline-payments-view.mjs?v=113';
import {mountInvoicingView,validBillingData} from './invoicing-view.mjs?v=113';
import {defaultSchedule,validZone,validSchedule,validUtcMinute,localDisplay,weekDay,hourLabel,scheduleDisplay,timeZones} from './booking-time-view.mjs?v=36';
import {checkMediaResponse} from './media-source.mjs?v=102';
import {mountWebsiteStatistics} from './statistics-view.mjs?v=138';
// Trusted owner-only operational panel. Generated HTML remains in a scriptless sandbox.
const labels={
 'AI Business Editor':['Editori AI i biznesit','Éditeur IA métier'],
 'Business proposal expired. Analyze again.':['Propozimi skadoi. Analizo përsëri.','La proposition a expiré. Analysez à nouveau.'],
 'Business automation':['Automatizimi i biznesit','Automatisation métier'],
 'Customers (CRM)':['Klientët (CRM)','Clients (CRM)'],
 'Check the customer fields.':['Kontrollo fushat e klientit.','Vérifiez les champs du client.'],
 'CRM email already exists.':['Ky email ekziston tashmë në CRM.','Ce courriel existe déjà dans le CRM.'],
 'Unlink CRM records before changing email.':['Hiq lidhjet e rekordeve përpara ndryshimit të email-it.','Déliez les données CRM avant de modifier le courriel.'],
 'CRM record does not match email.':['Rekordi nuk përputhet me email-in e klientit.','La donnée ne correspond pas au courriel client.'],
 'CRM record already linked.':['Rekordi është lidhur tashmë.','La donnée est déjà liée.'],

 'Offline payments':['Pagesat offline','Paiements hors ligne'],
 'Check the offline payment fields.':['Kontrollo fushat e pagesës offline.','Vérifiez les champs du paiement hors ligne.'],
 'Payment exceeds outstanding balance.':['Pagesa tejkalon shumën e mbetur.','Le paiement dépasse le solde restant.'],
 'Payment exceeds refundable balance.':['Shuma tejkalon arkëtimin e mbetur.','Le montant dépasse la réception restante.'],
 'Duplicate payment reference.':['Referenca e pagesës ekziston tashmë.','La référence de paiement existe déjà.'],
 'Resolve offline payments first.':['Rakordo fillimisht pagesat offline.','Rapprochez d’abord les paiements hors ligne.'],

 'Billing documents':['Dokumentet e faturimit','Documents de facturation'],
 'Check the billing fields.':['Kontrollo fushat e faturimit.','Vérifiez les champs de facturation.'],
 'Order not billable.':['Porosia nuk është e përshtatshme për faturim.','La commande ne peut pas être facturée.'],
 'Billing document already exists.':['Dokumenti i faturimit ekziston tashmë.','Le document de facturation existe déjà.'],
 'Inventory':['Inventari','Inventaire'],
 'Order-enabled websites use current stock. Read-only catalogues show the last published stock.':['Website-et me porosi përdorin stokun aktual. Katalogët vetëm për lexim shfaqin stokun e publikimit të fundit.','Les sites avec commandes utilisent le stock actuel. Les catalogues en lecture seule affichent le dernier stock publié.'],
 'Inventory is private. Available stock excludes active orders.':['Inventari është privat. Stoku i disponueshëm nuk përfshin porositë aktive.','L’inventaire est privé. Le stock disponible exclut les commandes actives.'],
 'Physical stock (recorded)':['Stoku fizik (i regjistruar)','Stock physique (enregistré)'],
 'Reserved stock':['Stoku i rezervuar','Stock réservé'],
 'Low stock':['Stok i ulët','Stock faible'],
 'Low-stock threshold':['Pragu i stokut të ulët','Seuil de stock faible'],
 'No threshold configured':['Pa prag të konfiguruar','Aucun seuil configuré'],
 'Save alert threshold':['Ruaj pragun e njoftimit','Enregistrer le seuil d’alerte'],
 'Leave empty to turn off this alert.':['Lëre bosh për të çaktivizuar këtë sinjalizim.','Laissez vide pour désactiver cette alerte.'],
 'Select product':['Zgjidh artikullin','Choisir un article'],
 'Receive stock':['Regjistro furnizimin','Réceptionner le stock'],
 'Received units':['Njësitë e furnizuara','Unités reçues'],
 'Reference or reason':['Referenca ose arsyeja','Référence ou motif'],
 'Adjust available stock':['Korrigjo stokun e disponueshëm','Corriger le stock disponible'],
 'New available stock':['Stoku i ri i disponueshëm','Nouveau stock disponible'],
 'Stock movements':['Lëvizjet e stokut','Mouvements de stock'],
 'Recent movements only. Legacy history is not reconstructed.':['Vetëm lëvizjet e regjistruara së fundmi. Historiku i mëparshëm nuk rindërtohet.','Mouvements récents uniquement. L’historique ancien n’est pas reconstitué.'],
 'Older movements omitted':['Lëvizje të vjetra jashtë historikut','Mouvements anciens non affichés'],
 'No inventory movements yet.':['Ende nuk ka lëvizje të stokut.','Aucun mouvement de stock pour le moment.'],
 'Stock reconciliation required. Check available and reserved stock.':['Kërkohet rakordimi i stokut. Kontrollo stokun e lirë dhe të rezervuar.','Rapprochement nécessaire. Vérifiez le stock disponible et réservé.'],
 'catalog.create':['Artikull i krijuar','Article créé'],'catalog.update':['Stok i ndryshuar','Stock modifié'],'catalog.remove':['Artikull i hequr','Article supprimé'],
 'inventory.receive':['Furnizim','Réception'],'inventory.adjust':['Korrigjim','Correction'],'order.reserve':['Rezervim porosie','Réservation de commande'],'order.cancelled':['Porosi e anuluar','Commande annulée'],'order.fulfilled':['Porosi e përfunduar','Commande exécutée'],

 'Events & support':['Evente dhe mbështetje','Événements et soutien'],
 'Manage public event listings':['Menaxho eventet publike','Gérer les événements publics'],
 'Event title':['Titulli i eventit','Titre de l’événement'],
 'Event date':['Data e eventit','Date de l’événement'],
 'Event location (optional)':['Vendndodhja (opsionale)','Lieu (facultatif)'],
 'Add event':['Shto event','Ajouter un événement'],
 'Update event':['Përditëso eventin','Modifier l’événement'],
 'Edit event':['Modifiko eventin','Modifier l’événement'],
 'Managed events replace the original event listing when saved. Changes appear publicly only after you publish again.':['Eventet e menaxhuara zëvendësojnë listën fillestare pasi ruhen. Ndryshimet bëhen publike vetëm pasi të publikosh përsëri.','Les événements gérés remplacent la liste initiale après enregistrement. Les changements ne deviennent publics qu’après republication.'],
 'No managed events yet.':['Ende nuk ka evente të menaxhuara.','Aucun événement géré pour le moment.'],
 'Donation progress (offline)':['Progresi i donacioneve (offline)','Progression des dons (hors ligne)'],
 'Donation goal (EUR)':['Objektivi i donacioneve (EUR)','Objectif des dons (EUR)'],
 'Received offline (EUR)':['Mbledhur jashtë website-it (EUR)','Reçu hors ligne (EUR)'],
 'Support description (optional)':['Përshkrimi i mbështetjes (opsional)','Description du soutien (facultative)'],
 'Save donation progress':['Ruaj progresin e donacioneve','Enregistrer la progression des dons'],
 'Clear donation progress':['Hiq progresin e donacioneve','Effacer la progression des dons'],
 'Clear the public donation goal and totals?':['Të heqim objektivin dhe shumat publike të donacioneve?','Effacer l’objectif et les montants publics des dons ?'],
 'Enter only real amounts received outside XSUS Web. No payment is processed. Publish again to display the updated totals.':['Vendos vetëm shumat reale të mbledhura jashtë XSUS Web. Nuk përpunohet asnjë pagesë. Publiko përsëri për të shfaqur shumat e përditësuara.','Saisissez uniquement les montants réellement reçus hors de XSUS Web. Aucun paiement n’est traité. Republiez pour afficher les montants actualisés.'],
 'No managed donation totals yet.':['Ende nuk ka shuma donacionesh të menaxhuara.','Aucun montant de dons géré pour le moment.'],
 'Donation goal cleared.':['Objektivi i donacioneve është hequr.','Objectif de dons effacé.'],
 'Owner-reported as of':['Raportuar nga pronari më','Déclaré par le propriétaire le'],

 'Booking settings':['Cilësimet e rezervimeve','Paramètres des réservations'],
 'Business time zone':['Zona kohore e biznesit','Fuseau horaire de l’établissement'],
 'Opening days':['Ditët e hapjes','Jours d’ouverture'],
 'Opening hour':['Ora e hapjes','Heure d’ouverture'],
 'Closing hour (exclusive)':['Ora e mbylljes','Heure de fermeture (exclue)'],
 'Capacity per hour':['Kapaciteti për një orë','Capacité par heure'],
 'Save booking settings':['Ruaj cilësimet e rezervimeve','Enregistrer les paramètres'],
 'Requested local hour':['Ora lokale e kërkuar','Heure locale demandée'],
 'Requests are pending until the owner confirms an available hour.':['Kërkesat janë në pritje derisa pronari të konfirmojë një orë të disponueshme.','Les demandes restent en attente jusqu’à confirmation d’un créneau disponible.'],
 'Use the saved business time zone and a full hour, not the device time zone.':['Përdor zonën kohore të ruajtur të biznesit dhe orë të plotë, jo orën e pajisjes.','Utilisez le fuseau enregistré de l’établissement et une heure entière, pas celui de l’appareil.'],
 'Republish after changing booking settings. Existing reservations keep their original time.':['Pas ndryshimit të cilësimeve, publiko përsëri. Rezervimet ekzistuese ruajnë orën origjinale.','Republiez après modification. Les réservations existantes conservent leur heure d’origine.'],
 'Booking hours':['Oraret e rezervimeve','Horaires de réservation'],
 'Choose at least one opening day and a closing hour after opening.':['Zgjidh të paktën një ditë dhe orën e mbylljes pas hapjes.','Choisissez au moins un jour et une fermeture après l’ouverture.'],
 'Resolve upcoming reservations before changing their time zone or closing their hours.':['Zgjidh rezervimet e ardhshme para ndryshimit të zonës ose mbylljes së orareve të tyre.','Traitez les réservations à venir avant de modifier leur fuseau ou fermer leurs créneaux.'],
 'The requested hour is outside business hours.':['Ora e kërkuar është jashtë orarit të biznesit.','L’heure demandée est en dehors des horaires.'],
 'Choose a future, unambiguous full hour in the business time zone.':['Zgjidh një orë të plotë të ardhshme dhe pa paqartësi në zonën e biznesit.','Choisissez une heure entière future et non ambiguë dans le fuseau de l’établissement.'],
 'Booking settings changed. Refresh before retrying.':['Cilësimet e rezervimeve ndryshuan. Rifresko para se të riprovosh.','Les paramètres ont changé. Actualisez avant de réessayer.'],

 'Statistics':['Statistikat','Statistiques'],
 'Category':['Kategoria','Catégorie'],
 'All categories':['Të gjitha kategoritë','Toutes les catégories'],
 'Uncategorized':['Pa kategori','Sans catégorie'],
 'Product photo (from image library)':['Foto e artikullit (nga biblioteka)','Photo de l’article (bibliothèque)'],
 'No product photo':['Pa foto','Sans photo'],
 'Upload photos in Image library, then refresh data here. Only linked photos are included when catalog publication is approved.':['Ngarko fotot te Biblioteka e imazheve, pastaj rifresko të dhënat këtu. Vetëm fotot e lidhura përfshihen kur miraton publikimin e katalogut.','Importez les photos dans la bibliothèque, puis actualisez les données ici. Seules les photos associées sont incluses si la publication du catalogue est approuvée.'],
 'Photos could not be loaded. Refresh data before changing photos.':['Fotot nuk u ngarkuan. Rifresko të dhënat para se të ndryshosh fotot.','Photos non chargées. Actualisez les données avant de modifier les photos.'],
 'Loading photos…':['Po ngarkohen fotot…','Chargement des photos…'],
 'The selected photo no longer exists. Refresh and choose again.':['Fotoja e zgjedhur nuk ekziston më. Rifresko dhe zgjidh përsëri.','La photo sélectionnée n’existe plus. Actualisez et sélectionnez à nouveau.'],
 'Catalog photo size limit reached. Remove a photo link or choose a smaller image.':['U arrit kufiri i madhësisë së fotove të katalogut. Hiq një lidhje ose zgjidh foto më të vogël.','Limite de taille des photos du catalogue atteinte. Retirez une association ou choisissez une image plus petite.'],
 'Publish the catalog again to update its public photos and categories.':['Publiko katalogun përsëri për të përditësuar fotot dhe kategoritë publike.','Republiez le catalogue pour actualiser les photos et catégories publiques.'],

 'Business dashboard':['Paneli i administrimit','Tableau de bord'],
 'Overview':['Përmbledhje','Vue d’ensemble'],
 'Messages':['Mesazhet','Messages'],
 'Unread messages':['Mesazhe të palexuara','Messages non lus'],
 'Pending reservations':['Rezervime në pritje','Réservations en attente'],
 'Confirmed reservations':['Rezervime të konfirmuara','Réservations confirmées'],
 'Catalog items':['Artikuj në katalog','Articles du catalogue'],
 'Out of stock':['Pa stok','En rupture de stock'],
 'Pending orders':['Porosi në pritje','Commandes en attente'],
 'Confirmed orders':['Porosi të konfirmuara','Commandes confirmées'],
 'Total records':['Gjithsej rekorde','Total des enregistrements'],
 'Private business data':['Të dhëna private të biznesit','Données privées de l’entreprise'],
 'Showing saved records from the server.':['Shfaqen rekordet e ruajtura në server.','Les enregistrements sauvegardés sur le serveur sont affichés.'],
 'No verified data yet. Refresh to load the dashboard.':['Ende nuk ka të dhëna të verifikuara. Rifresko për të ngarkuar panelin.','Aucune donnée vérifiée. Actualisez pour charger le tableau de bord.'],
 'Data may be outdated. Refresh before making changes.':['Të dhënat mund të jenë të vjetruara. Rifresko para ndryshimeve.','Les données peuvent être obsolètes. Actualisez avant toute modification.'],
 'Add message manually':['Shto mesazh manualisht','Ajouter un message manuellement'],
 'Configure capacity (UTC)':['Konfiguro kapacitetin (UTC)','Configurer la capacité (UTC)'],
 'Add reservation manually':['Shto rezervim manualisht','Ajouter une réservation manuellement'],
 'Add or edit catalog item':['Shto ose modifiko artikull','Ajouter ou modifier un article'],
 'Enter the reservation hour in UTC, not device local time.':['Vendos orën e rezervimit në UTC, jo orën lokale të pajisjes.','Saisissez l’heure de réservation en UTC, pas l’heure locale de l’appareil.'],
 'Capacity not configured':['Kapaciteti nuk është konfiguruar','Capacité non configurée'],
 'Filter by status':['Filtro sipas statusit','Filtrer par statut'],
 'All statuses':['Të gjitha statuset','Tous les statuts'],
 'No matching records.':['Nuk ka rekorde që përputhen.','Aucun enregistrement correspondant.'],
 'Snapshot only; not revenue or payments.':['Vetëm të dhënat e ruajtura; jo xhiro apo pagesa.','Données enregistrées uniquement ; ni chiffre d’affaires ni paiements.'],
 'Orders':['Porositë','Commandes'],
 'Orders reserve available stock until fulfilled or cancelled. No online payment is collected.':['Porositë rezervojnë stokun deri në përmbushje ose anulim. Nuk mblidhen pagesa online.','Les commandes réservent le stock jusqu’à exécution ou annulation. Aucun paiement en ligne.'],
 'Confirm order':['Konfirmo porosinë','Confirmer la commande'],'Fulfill order':['Përfundo porosinë','Exécuter la commande'],'Cancel order':['Anulo porosinë','Annuler la commande'],
 'Cancel this order and return reserved quantities to available stock?':['Anulo këtë porosi dhe rikthe sasitë e rezervuara në stok?','Annuler cette commande et remettre les quantités en stock ?'],
 'Available stock':['Stoku i disponueshëm','Stock disponible'],'Order total':['Totali i porosisë','Total de la commande'],'Order reference':['Referenca e porosisë','Référence de commande'],
 'Active orders reserve this product; cancel or fulfill them first.':['Porositë aktive rezervojnë këtë produkt; anuloji ose përfundoji fillimisht.','Des commandes actives réservent ce produit ; annulez-les ou exécutez-les d’abord.'],
 fulfilled:['Përfunduar','Exécutée'],

 'Website functions':['Funksionet e website-it','Fonctions du site'],
 'Private workspace. Records are saved on the server. Public visitors can submit requests only after publication. Email delivery and payments are not enabled.':['Hapësirë private. Të dhënat ruhen në server. Vizitorët publikë mund të dërgojnë kërkesa vetëm pas publikimit. Dërgimi i email-eve dhe pagesat nuk janë aktivizuar.','Espace privé. Les données sont enregistrées sur le serveur. Les visiteurs publics peuvent envoyer des demandes seulement après publication. L’envoi de courriels et les paiements ne sont pas activés.'],
 'Refresh data':['Rifresko të dhënat','Actualiser les données'],'Contact inbox':['Mesazhet e kontaktit','Messages de contact'],'Contact name':['Emri i kontaktit','Nom du contact'],'Contact email':['Email-i i kontaktit','Courriel du contact'],'Message':['Mesazhi','Message'],'Save contact message':['Ruaj mesazhin e kontaktit','Enregistrer le message'],'Mark read':['Shëno si të lexuar','Marquer comme lu'],
 'Reservations':['Rezervimet','Réservations'],'Capacity per UTC hour':['Kapaciteti për një orë UTC','Capacité par heure UTC'],'Save capacity':['Ruaj kapacitetin','Enregistrer la capacité'],'Reservation name':['Emri i rezervimit','Nom de réservation'],'Reservation email':['Email-i i rezervimit','Courriel de réservation'],'Requested hour (UTC)':['Ora e kërkuar (UTC)','Heure demandée (UTC)'],'Party size':['Numri i personave','Nombre de personnes'],'Save reservation request':['Ruaj kërkesën e rezervimit','Enregistrer la demande'],'Confirm reservation':['Konfirmo rezervimin','Confirmer la réservation'],'Decline reservation':['Refuzo rezervimin','Refuser la réservation'],'Cancel reservation':['Anulo rezervimin','Annuler la réservation'],'Requests are pending until the owner confirms a configured available UTC hour.':['Kërkesat janë në pritje derisa pronari të konfirmojë një orë UTC me kapacitet të disponueshëm.','Les demandes restent en attente jusqu’à confirmation par le propriétaire d’un créneau UTC disponible.'],
 'Catalog':['Katalogu','Catalogue'],'Item name':['Emri i artikullit','Nom de l’article'],'Description':['Përshkrimi','Description'],'Price':['Çmimi','Prix'],'Currency':['Monedha','Devise'],'Stock':['Stoku','Stock'],'Add catalog item':['Shto artikull në katalog','Ajouter au catalogue'],'Update catalog item':['Përditëso artikullin','Modifier l’article'],'Edit item':['Modifiko artikullin','Modifier l’article'],'Cancel edit':['Anulo modifikimin','Annuler la modification'],'Search catalog':['Kërko në katalog','Rechercher dans le catalogue'],'Delete record':['Fshi rekordin','Supprimer la donnée'],'Delete this record permanently?':['Ta fshijmë këtë rekord përgjithmonë?','Supprimer définitivement cette donnée ?'],
 'No records yet.':['Nuk ka ende të dhëna.','Aucune donnée pour le moment.'],'No supported website functions on these saved pages.':['Në faqet e ruajtura nuk ka funksione të mbështetura.','Aucune fonction compatible sur les pages enregistrées.'],'Loading data…':['Po ngarkohen të dhënat…','Chargement des données…'],'Saving data…':['Po ruhen të dhënat…','Enregistrement des données…'],'Saved on server.':['U ruajt në server.','Enregistré sur le serveur.'],'Data loaded.':['Të dhënat u ngarkuan.','Données chargées.'],'Data changed. Refresh before retrying.':['Të dhënat ndryshuan. Rifresko para se të riprovosh.','Les données ont changé. Actualisez avant de réessayer.'],'Not enough capacity for that hour.':['Nuk ka kapacitet të mjaftueshëm për atë orë.','Capacité insuffisante pour cette heure.'],'Configure capacity first.':['Konfiguro kapacitetin fillimisht.','Configurez d’abord la capacité.'],'Check the fields and try again.':['Kontrollo fushat dhe riprovo.','Vérifiez les champs et réessayez.'],'Operation not verified. Refresh before retrying.':['Veprimi nuk u verifikua. Rifresko para se të riprovosh.','Opération non vérifiée. Actualisez avant de réessayer.'],
 unread:['Pa lexuar','Non lu'],read:['Lexuar','Lu'],pending:['Në pritje','En attente'],confirmed:['Konfirmuar','Confirmée'],declined:['Refuzuar','Refusée'],cancelled:['Anuluar','Annulée']
};
const priceMinor=value=>{const s=String(value).trim().replace(',','.');if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))throw Error('Invalid price');const [whole,fraction='']=s.split('.');const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));if(n>100000000)throw Error('Invalid price');return n};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const record=(r,keys)=>r&&keys.every(k=>typeof r[k]==='string')&&typeof r.id==='string';
const validCommunity=d=>{
 if(!d)return false;
 if(d.community===undefined&&d.communityFeatures===undefined)return true;
 const c=d.community,f=d.communityFeatures,uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v,txt=(v,max)=>typeof v==='string'&&v.length<=max;
 return !!c&&typeof f?.events==='boolean'&&typeof f?.support==='boolean'&&(c.events===null||Array.isArray(c.events)&&c.events.length<=50&&new Set(c.events.map(e=>e.id)).size===c.events.length&&c.events.every(e=>uuid(e.id)&&txt(e.title,150)&&day(e.date)&&txt(e.description,1000)&&txt(e.venue,160)))&&(c.support===null||c.support&&day(c.support.asOf)&&txt(c.support.description,600)&&(c.support.goalMinor===null?c.support.receivedMinor===null:integer(c.support.goalMinor,1,100000000)&&integer(c.support.receivedMinor,0,100000000)));
};
const validInventory=d=>{
 const q=d?.inventory;if(q===undefined)return true;
 const id=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),bound=v=>integer(v,0,1000000),balance=v=>v===null||v&&bound(v.available)&&bound(v.reserved)&&v.available+v.reserved<=1000000;
 return q?.version===1&&Array.isArray(d.catalog)&&Array.isArray(q.products)&&q.products.length===d.catalog.length&&new Set(q.products.map(r=>r.id)).size===q.products.length&&q.products.every(r=>id(r.id)&&d.catalog.some(c=>c.id===r.id&&c.stock===r.available)&&bound(r.available)&&bound(r.reserved)&&bound(r.onHand)&&r.onHand===r.available+r.reserved&&(r.threshold===null||bound(r.threshold))&&r.low===(r.threshold!==null&&r.available<=r.threshold))&&Array.isArray(q.movements)&&q.movements.length<=150&&integer(q.omitted,0,Number.MAX_SAFE_INTEGER)&&q.movements.every(m=>id(m.id)&&typeof m.name==='string'&&m.name.length<=120&&['catalog.create','catalog.update','catalog.remove','inventory.receive','inventory.adjust','order.reserve','order.cancelled','order.fulfilled'].includes(m.kind)&&typeof m.at==='string'&&Number.isFinite(Date.parse(m.at))&&balance(m.before)&&balance(m.after)&&(m.before!==null||m.after!==null)&&(m.reference===null||typeof m.reference==='string'&&m.reference.length<=120));
};
const validData=(d,s)=>validAutomationData(d)&&validAdministrationData(d)&&validCrmData(d)&&validPaymentData(d)&&validBillingData(d)&&validInventory(d)&&validCommunity(d)&&d?.publicAccess===false&&d.sourceRevision===s.revision&&Number.isSafeInteger(d.revision)&&d.revision>=0&&['contact','booking','catalog'].every(k=>typeof d.features?.[k]==='boolean')&&['contacts','reservations','catalog'].every(k=>Array.isArray(d[k])&&d[k].length<=100)&&(d.capacity===null||integer(d.capacity,1,10000))&&(d.bookingTimeZone===undefined||validZone(d.bookingTimeZone))&&(d.bookingSchedule===undefined||validSchedule(d.bookingSchedule))&&d.contacts.every(r=>record(r,['name','email','message'])&&['unread','read'].includes(r.status))&&d.reservations.every(r=>record(r,['name','email','slot'])&&validUtcMinute(r.slot)&&(r.timeZone===undefined||validZone(r.timeZone))&&integer(r.quantity,1,100)&&['pending','confirmed','declined','cancelled'].includes(r.status))&&d.catalog.every(r=>record(r,['name','description'])&&['EUR','USD','GBP'].includes(r.currency)&&integer(r.priceMinor,0,100000000)&&integer(r.stock,0,1000000)&&(r.category===undefined||typeof r.category==='string'&&r.category.length<=80)&&(r.photoId===undefined||r.photoId===null||typeof r.photoId==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(r.photoId)))&&(d.orders===undefined||Array.isArray(d.orders)&&d.orders.length<=100&&d.orders.every(o=>o&&record(o,['name','email'])&&['pending','confirmed','fulfilled','cancelled'].includes(o.status)&&['EUR','USD','GBP'].includes(o.currency)&&Number.isSafeInteger(o.totalMinor)&&Array.isArray(o.items)&&o.items.length<=20&&o.items.every(i=>typeof i.name==='string'&&Number.isSafeInteger(i.quantity)&&Number.isSafeInteger(i.priceMinor))));
export function mountWebsiteOperations({document,container,app,onMutation=()=>{},inlineContainer=null,isInlineBlocked=()=>false,runInlineApply=fn=>fn(),onInlineSaved=()=>{}}){
 if(!app?.operations)return {translate(){},dispose(){},clearInline(){},redrawInline(){},async proposeInline(){return false}};
 const movementNames={'catalog.create':'Item created','catalog.update':'Stock edited','catalog.remove':'Item removed','inventory.receive':'Stock received','inventory.adjust':'Stock adjusted','order.reserve':'Order reserved','order.cancelled':'Order cancelled','order.fulfilled':'Order fulfilled'};
 const t=key=>(document.documentElement.lang==='sq'?labels[key]?.[0]:document.documentElement.lang==='fr'?labels[key]?.[1]:movementNames[key]??key)??key;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.opsCopy=copy;e.textContent=t(copy)}return e};
 const root=make('details');root.className='studio-operations';root.hidden=true;
 const status=make('p');status.setAttribute('role','status');
 const refresh=make('button','Refresh data');refresh.type='button';
 const regions=make('div');regions.className='studio-ops-regions';
 root.append(make('summary','Business dashboard'),make('p','Private workspace. Records are saved on the server. Public visitors can submit requests only after publication. Email delivery and payments are not enabled.'),refresh,status,regions);container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 const nav=make('div');nav.className='studio-ops-nav';nav.setAttribute('role','group');nav.setAttribute('aria-label',t('Business dashboard'));root.insertBefore(nav,regions);
 const overview=make('section');overview.className='studio-ops-overview';overview.dataset.opsPanel='overview';regions.append(overview);
 const intro=make('p','Showing saved records from the server.');overview.append(intro);
 const metrics=make('div');metrics.className='studio-ops-metrics';overview.append(metrics);
 const note=make('p','Snapshot only; not revenue or payments.');overview.append(note);
 const unavailable=make('p','No verified data yet. Refresh to load the dashboard.');overview.append(unavailable);
 const administration=mountAdministrationView({document,container:overview,navigate(key,filter){if(filters[key])filters[key].value=filter??'';tabs[key]?.click();const heading=panels[key]?.querySelector('h3');if(heading){heading.tabIndex=-1;heading.focus();}}});
 const stale=make('p','Data may be outdated. Refresh before making changes.');stale.className='studio-ops-stale';root.insertBefore(stale,regions);
 const makeRegion=title=>{const section=make('section');section.className='studio-ops-region';section.append(make('h3',title));regions.append(section);return section};
 const contact=makeRegion('Contact inbox'),booking=makeRegion('Reservations'),catalog=makeRegion('Catalog'),inventory=makeRegion('Inventory'),orders=makeRegion('Orders'),billing=makeRegion('Billing documents'),payments=makeRegion('Offline payments'),crm=makeRegion('Customers (CRM)'),community=makeRegion('Events & support'),automation=makeRegion('Business automation'),editor=makeRegion('AI Business Editor');
 orders.append(make('p','Orders reserve available stock until fulfilled or cancelled. No online payment is collected.'));const orderRows=make('div');orderRows.className='studio-ops-rows';orders.append(orderRows);
 const empty=make('p','No supported website functions on these saved pages.');regions.append(empty);
 let data=null,verified=false,busy=false,disposed=false,epoch=0,workspaceKey=null,request=null,editing=null,statusKey='',active='overview',needsLoad=false,photos=null,photosBusy=false,photoError=false,photoChoice='',categoryChoice='*',editingEvent=null;
 const crmView=mountCrmView({document,container:crm,mutate,setError:key=>setStatus(key)});
 const paymentsView=mountOfflinePaymentsView({document,container:payments,mutate,setError:key=>setStatus(key)});
 const billingView=mountInvoicingView({document,container:billing,mutate,setError:key=>setStatus(key)});
 const stats=make('section');stats.className='studio-ops-region studio-statistics';regions.append(stats);const statsView=mountWebsiteStatistics({document,container:stats,app});
 const automationView=mountAutomationView({document,container:automation,mutate,navigate(key){if(filters[key])filters[key].value='';tabs[key]?.click();panels[key]?.querySelector('h3')?.scrollIntoView?.({block:'nearest'})}});
 const editorView=mountBusinessEditor({document,container:editor,propose:proposeBusiness,mutate});
 let inlineRequest=null;
 const inlineEditor=inlineContainer?mountBusinessEditor({document,container:inlineContainer,inline:true,propose:proposeBusiness,canApply:()=>!isInlineBlocked(),mutate(action,payload){
  const submitted=inlineRequest;inlineRequest=null;
  if(!submitted||isInlineBlocked())return;
  void runInlineApply(async()=>{const saved=await mutate(action,payload);if(disposed||app.workspace.snapshot().id!==submitted.id)return;if(saved){inlineEditor.notify('saved');onInlineSaved(submitted)}else inlineEditor.notify('uncertain')});
 }}):null;
 async function proposeInline(prompt){
  if(!inlineEditor)return false;
  inlineRequest=null;inlineEditor.notify(null);
  const s=app.workspace.snapshot();
  if(!s.id||!s.revision||s.busy||s.dirty||s.proposal||busy||!(await load())){inlineEditor.notify('unavailable');return false}
  if(disposed||app.workspace.snapshot().id!==s.id||app.workspace.snapshot().revision!==s.revision||data?.businessEditorVersion!==1){inlineEditor.notify('unavailable');return false}
  inlineRequest={id:s.id,revision:s.revision,prompt};
  return inlineEditor.analyze(prompt)
 }
 const panels={overview,contact,booking,catalog,inventory,orders,billing,payments,crm,automation,editor,community,stats},tabs={};
 for(const [key,label] of Object.entries({overview:'Overview',contact:'Messages',booking:'Reservations',catalog:'Catalog',inventory:'Inventory',orders:'Orders',billing:'Billing documents',payments:'Offline payments',crm:'Customers (CRM)',automation:'Business automation',editor:'AI Business Editor',community:'Events & support',stats:'Statistics'})){
  const button=make('button',label);button.type='button';button.dataset.opsTab=key;panels[key].dataset.opsPanel=key;nav.append(button);tabs[key]=button;
  button.addEventListener('click',()=>{active=key;render();if(key==='catalog')void loadPhotos();if(key==='stats')void statsView.refresh()});
 }
 const catalogAi=make('button','AI Business Editor');catalogAi.type='button';catalogAi.addEventListener('click',()=>{tabs.editor.click();editor.querySelector('textarea')?.focus()});catalog.append(catalogAi);
 const filters={};
 function filter(parent,key,states){
  const label=make('label'),select=make('select');select.dataset.opsFilter=key;label.className='studio-ops-filter';label.append(make('span','Filter by status'),select);
  for(const [value,copy] of [['','All statuses'],...states.map(s=>[s,s])]){const opt=make('option',copy);opt.value=value;select.append(opt)}parent.append(label);filters[key]=select;select.addEventListener('change',render);
 }
 filter(contact,'contact',['unread','read']);filter(booking,'booking',['pending','confirmed','declined','cancelled']);filter(orders,'orders',['pending','confirmed','fulfilled','cancelled']);
 const filtered=(key,records)=>[...records].reverse().filter(r=>!filters[key].value||r.status===filters[key].value);
 function manual(parent,copy,element){const details=make('details');details.className='studio-ops-manual';details.append(make('summary',copy),element);parent.append(details);return details}
 function metric(label,count,detail,detailCount){
  const item=make('article');item.className='studio-ops-metric';item.dataset.opsMetric=label;
  const number=make('strong');number.textContent=String(count);
  const caption=make('span',label);
  item.append(caption,number);
  if(detail){const p=make('p');p.textContent=t(detail)+': '+detailCount;item.append(p)}
  metrics.append(item);
 }
 function dashboard(available){
  if(!available[active])active='overview';
  for(const key of Object.keys(panels)){panels[key].hidden=!available[key]||active!==key;tabs[key].hidden=!available[key];tabs[key].setAttribute('aria-pressed',String(active===key))}
  stale.hidden=!data||verified;
  metrics.replaceChildren();intro.hidden=!data;note.hidden=!data||!!data.administration;unavailable.hidden=!!data||busy;
  administration.render(data,verified,available);
  if(!data)return;
  if(available.contact)metric('Unread messages',data.contacts.filter(r=>r.status==='unread').length,'Total records',data.contacts.length);
  if(available.booking)metric('Pending reservations',data.reservations.filter(r=>r.status==='pending').length,'Confirmed reservations',data.reservations.filter(r=>r.status==='confirmed').length);
  if(available.catalog)metric('Catalog items',data.catalog.length,'Out of stock',data.catalog.filter(r=>r.stock===0).length);
  if(available.inventory)metric('Low stock',data.inventory.products.filter(r=>r.low).length);
  if(available.community&&Array.isArray(data.community?.events))metric('Manage public event listings',data.community.events.length);
  if(available.orders)metric('Pending orders',(data.orders??[]).filter(r=>r.status==='pending').length,'Confirmed orders',(data.orders??[]).filter(r=>r.status==='confirmed').length);
 }
 const setStatus=key=>{statusKey=key;status.textContent=t(key)};
 const form=(parent,key)=>{const f=make('form');f.dataset.opsForm=key;f.className='studio-ops-form';parent.append(f);return f};
 function field(parent,name,label,type='text',options={}){
  const l=make('label'),span=make('span',label),input=make(type==='textarea'?'textarea':type==='select'?'select':'input');input.name=name;
  if(type!=='textarea'&&type!=='select')input.type=type;
  for(const [k,v] of Object.entries(options))input[k]=v;
  if(type==='select')for(const val of ['EUR','USD','GBP']){const o=make('option');o.value=val;o.textContent=val;input.append(o)}
  l.append(span,input);parent.append(l);return input;
 }
 function submit(f,key){const b=make('button',key);b.type='submit';f.append(b);return b}
 const cf=form(contact,'contact');const cn=field(cf,'name','Contact name','text',{required:true,maxLength:100}),ce=field(cf,'email','Contact email','email',{required:true,maxLength:254}),cm=field(cf,'message','Message','textarea',{required:true,maxLength:2000,rows:3});submit(cf,'Save contact message');
 const contactRows=make('div');contactRows.className='studio-ops-rows';contact.append(contactRows);
 booking.append(make('p','Requests are pending until the owner confirms an available hour.'));
 const bf=form(booking,'capacity');const capacity=field(bf,'capacity','Capacity per hour','number',{required:true,min:'1',max:'10000',step:'1'});
 const zone=field(bf,'timeZone','Business time zone','select',{required:true});zone.replaceChildren(...timeZones().map(z=>{const o=make('option');o.value=z;o.textContent=z.replaceAll('_',' ');return o}));zone.value='UTC';
 const openHour=field(bf,'startHour','Opening hour','select',{required:true}),closeHour=field(bf,'endHour','Closing hour (exclusive)','select',{required:true});
 for(const [select,min,max] of [[openHour,0,23],[closeHour,1,24]])select.replaceChildren(...Array.from({length:max-min+1},(_,i)=>{const o=make('option');o.value=String(i+min);o.textContent=hourLabel(i+min);return o}));
 const daysBox=make('fieldset');daysBox.className='studio-booking-days';daysBox.append(make('legend','Opening days'));const dayFields=[];
 for(const day of [1,2,3,4,5,6,0]){const label=make('label'),input=make('input'),caption=make('span');input.type='checkbox';input.name='day';input.value=String(day);input.checked=input.defaultChecked=true;label.append(input,caption);daysBox.append(label);dayFields.push({day,input,caption})}
 bf.append(daysBox,make('p','Republish after changing booking settings. Existing reservations keep their original time.'));submit(bf,'Save booking settings');
 function updateDays(){for(const item of dayFields)item.caption.textContent=weekDay(item.day,document.documentElement.lang||'en','long')}
 updateDays();openHour.value='0';closeHour.value='24';
 const rf=form(booking,'reservation');const rn=field(rf,'name','Reservation name','text',{required:true,maxLength:100}),re=field(rf,'email','Reservation email','email',{required:true,maxLength:254}),rs=field(rf,'slot','Requested local hour','datetime-local',{required:true,step:'3600'}),rq=field(rf,'quantity','Party size','number',{required:true,min:'1',max:'100',step:'1'});submit(rf,'Save reservation request');
 const bookingRows=make('div');bookingRows.className='studio-ops-rows';booking.append(bookingRows);
 const pf=form(catalog,'catalog');const pn=field(pf,'name','Item name','text',{required:true,maxLength:120}),pd=field(pf,'description','Description','textarea',{required:true,maxLength:1000,rows:2}),pp=field(pf,'price','Price','number',{required:true,min:'0',max:'1000000',step:'.01'}),pc=field(pf,'currency','Currency','select'),ps=field(pf,'stock','Stock','number',{required:true,min:'0',max:'1000000',step:'1'});const category=field(pf,'category','Category','text',{maxLength:80}),photo=make('select');photo.name='photoId';const photoLabel=make('label');photoLabel.append(make('span','Product photo (from image library)'),photo);pf.append(photoLabel);
 const photoHelp=make('p','Upload photos in Image library, then refresh data here. Only linked photos are included when catalog publication is approved.'),photoStatus=make('p'),photoPreview=make('img');photoPreview.className='studio-catalog-photo-preview';photoPreview.hidden=true;pf.append(photoHelp,photoStatus,photoPreview);
 photo.addEventListener('change',()=>{photoChoice=photo.value;renderPhotoPreview()});
 const saveItem=submit(pf,'Add catalog item'),cancelEdit=make('button','Cancel edit');cancelEdit.type='button';cancelEdit.hidden=true;pf.append(cancelEdit);
 catalog.append(make('p','Orders reserve available stock until fulfilled or cancelled. No online payment is collected.'));
 catalog.append(make('p','Publish the catalog again to update its public photos and categories.'));
 const search=field(catalog,'search','Search catalog','search',{maxLength:200});
 const categoryFilter=make('select');categoryFilter.name='catalogCategory';const categoryFilterLabel=make('label');categoryFilterLabel.className='studio-ops-filter';categoryFilterLabel.append(make('span','Category'),categoryFilter);catalog.append(categoryFilterLabel);categoryFilter.addEventListener('change',()=>{categoryChoice=categoryFilter.value;renderCatalog()});
 const catalogRows=make('div');catalogRows.className='studio-ops-rows';catalog.append(catalogRows);
 inventory.append(make('p','Inventory is private. Available stock excludes active orders.'),make('p','Order-enabled websites use current stock. Read-only catalogues show the last published stock.'));
 const invRows=make('div');invRows.className='studio-ops-rows';inventory.append(invRows);
 const product=field(inventory,'inventoryProduct','Select product','select');product.replaceChildren();
 const invBalance=make('p');inventory.append(invBalance);
 const receive=form(inventory,'inventory-receive'),receiveQty=field(receive,'quantity','Received units','number',{required:true,min:'1',max:'1000000',step:'1'}),receiveRef=field(receive,'reference','Reference or reason','text',{required:true,maxLength:120});submit(receive,'Receive stock');
 const adjust=form(inventory,'inventory-adjust'),adjustQty=field(adjust,'stock','New available stock','number',{required:true,min:'0',max:'1000000',step:'1'}),adjustRef=field(adjust,'reference','Reference or reason','text',{required:true,maxLength:120});submit(adjust,'Adjust available stock');
 const thresholdForm=form(inventory,'inventory-threshold'),threshold=field(thresholdForm,'threshold','Low-stock threshold','number',{min:'0',max:'1000000',step:'1'});thresholdForm.append(make('p','Leave empty to turn off this alert.'));submit(thresholdForm,'Save alert threshold');
 inventory.append(make('h4','Stock movements'),make('p','Recent movements only. Legacy history is not reconstructed.'));
 const omitted=make('p'),invHistory=make('div');invHistory.className='studio-ops-rows';inventory.append(omitted,invHistory);
 let inventorySelection='',inventoryRevision=null;
 function renderInventory(){
  const q=data?.inventory,s=app.workspace.snapshot(),blocked=busy||!verified||s.busy||s.dirty||!!s.proposal||!data?.features.catalog;
  invRows.replaceChildren();invHistory.replaceChildren();product.replaceChildren();
  for(const r of q?.products??[]){
   const c=data.catalog.find(c=>c.id===r.id),o=make('option');o.value=r.id;o.textContent=c.name;product.append(o);
   row(invRows,c.name,[t('Available stock')+': '+r.available+' · '+t('Reserved stock')+': '+r.reserved+' · '+t('Physical stock (recorded)')+': '+r.onHand,r.threshold===null?t('No threshold configured'):t('Low-stock threshold')+': '+r.threshold+(r.low?' · '+t('Low stock'):'')]);
  }
  if(!(q?.products??[]).some(r=>r.id===inventorySelection))inventorySelection=q?.products[0]?.id??'';
  product.value=inventorySelection;const chosen=q?.products.find(r=>r.id===inventorySelection);product.disabled=blocked||!chosen;
  if(inventoryRevision!==data?.revision+':'+inventorySelection){inventoryRevision=data?.revision+':'+inventorySelection;threshold.value=chosen?.threshold??''}
  invBalance.textContent=chosen?t('Available stock')+': '+chosen.available+' · '+t('Reserved stock')+': '+chosen.reserved:'';
  for(const f of [receive,adjust,thresholdForm]){f.hidden=!chosen||!data?.features.catalog;for(const b of f.querySelectorAll('button'))b.disabled=blocked||!chosen}
  for(const m of [...(q?.movements??[])].reverse()){
   const balance=b=>b===null?'—':t('Available stock')+': '+b.available+' / '+t('Reserved stock')+': '+b.reserved;
   row(invHistory,m.name,[t(m.kind)+' · '+new Date(m.at).toLocaleString(document.documentElement.lang||'en'),balance(m.before)+' → '+balance(m.after),...(m.reference?[m.reference]:[])]);
  }
  if(!invHistory.children.length)invHistory.append(make('p','No inventory movements yet.'));
  omitted.textContent=q?.omitted?t('Older movements omitted')+': '+q.omitted:'';
 }
 product.addEventListener('change',()=>{inventorySelection=product.value;receive.reset();adjust.reset();renderInventory()});
 const eventsPanel=make('section');eventsPanel.append(make('h4','Manage public event listings'),make('p','Managed events replace the original event listing when saved. Changes appear publicly only after you publish again.'));
 const ef=form(eventsPanel,'event'),et=field(ef,'title','Event title','text',{required:true,maxLength:150}),ed=field(ef,'date','Event date','date',{required:true,min:'1900-01-01',max:'2100-12-31'}),ev=field(ef,'venue','Event location (optional)','text',{maxLength:160}),eb=field(ef,'description','Description','textarea',{required:true,maxLength:1000,rows:3});
 const saveEvent=submit(ef,'Add event'),cancelEvent=make('button','Cancel edit');cancelEvent.type='button';cancelEvent.hidden=true;ef.append(cancelEvent);
 const eventsRows=make('div');eventsRows.className='studio-ops-rows';eventsPanel.append(eventsRows);
 const supportPanel=make('section');supportPanel.append(make('h4','Donation progress (offline)'),make('p','Enter only real amounts received outside XSUS Web. No payment is processed. Publish again to display the updated totals.'));
 const sf=form(supportPanel,'support'),sg=field(sf,'goal','Donation goal (EUR)','number',{required:true,min:'.01',max:'1000000',step:'.01'}),sr=field(sf,'received','Received offline (EUR)','number',{required:true,min:'0',max:'1000000',step:'.01'}),sd=field(sf,'description','Support description (optional)','textarea',{maxLength:600,rows:2});submit(sf,'Save donation progress');
 const supportStatus=make('p'),supportActions=make('div');supportPanel.append(supportStatus,supportActions);community.append(eventsPanel,supportPanel);
 function resetEvent(){editingEvent=null;ef.reset();saveEvent.dataset.opsCopy='Add event';saveEvent.textContent=t('Add event');cancelEvent.hidden=true}cancelEvent.addEventListener('click',resetEvent);
 function renderCommunity(){
  const s=app.workspace.snapshot(),c=data?.community,f=data?.communityFeatures,blocked=busy||!verified||s.busy||s.dirty||!!s.proposal;
  eventsPanel.hidden=!f?.events&&!c?.events?.length;supportPanel.hidden=!f?.support&&c?.support==null;
  ef.hidden=!f?.events;sf.hidden=!f?.support;for(const form of [ef,sf])for(const button of form.querySelectorAll('button'))button.disabled=blocked;
  eventsRows.replaceChildren();supportActions.replaceChildren();for(const e of [...(c?.events??[])].sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title))){
   const item=row(eventsRows,e.title,[e.date,...(e.venue?[e.venue]:[]),e.description]);
   action(item,'Edit event',()=>{editingEvent=e.id;et.value=e.title;ed.value=e.date;ev.value=e.venue;eb.value=e.description;saveEvent.dataset.opsCopy='Update event';saveEvent.textContent=t('Update event');cancelEvent.hidden=false;et.focus()},!f?.events||blocked);
   action(item,'Delete record',()=>{if(document.defaultView.confirm(t('Delete this record permanently?')))void mutate('event.remove',{id:e.id},()=>{if(editingEvent===e.id)resetEvent()})},blocked);
  }if(!eventsRows.children.length)eventsRows.append(make('p','No managed events yet.'));
  const p=c?.support,money=n=>new Intl.NumberFormat(document.documentElement.lang||'en',{style:'currency',currency:'EUR'}).format(n/100);
  supportStatus.textContent=!p?t('No managed donation totals yet.'):p.goalMinor===null?t('Donation goal cleared.'):money(p.receivedMinor)+' / '+money(p.goalMinor)+' · '+t('Owner-reported as of')+' '+p.asOf;
  if(p&&p.goalMinor!==null)action(supportActions,'Clear donation progress',()=>{if(document.defaultView.confirm(t('Clear the public donation goal and totals?')))void mutate('support.clear',{})},blocked);
 }
 const contactForm=manual(contact,'Add message manually',cf);
 const capacityForm=manual(booking,'Booking settings',bf);
 const reservationForm=manual(booking,'Add reservation manually',rf);reservationForm.insertBefore(make('p','Use the saved business time zone and a full hour, not the device time zone.'),rf);
 const catalogForm=manual(catalog,'Add or edit catalog item',pf);
 const capacityStatus=make('p');booking.insertBefore(capacityStatus,bookingRows);
 // A list is the primary workflow; owner entry forms stay available without taking over the screen.
 contact.insertBefore(filters.contact.parentElement,contactRows);
 booking.insertBefore(filters.booking.parentElement,bookingRows);
 orders.insertBefore(filters.orders.parentElement,orderRows);
 function resetEdit(){editing=null;pf.reset();photoChoice='';renderPhotoSelect();saveItem.dataset.opsCopy='Add catalog item';saveItem.textContent=t('Add catalog item');cancelEdit.hidden=true}
 cancelEdit.addEventListener('click',resetEdit);
 function resetForms(){editorView.reset();crmView.reset();paymentsView.reset();billingView.reset();inventorySelection='';inventoryRevision=null;receive.reset();adjust.reset();thresholdForm.reset();cf.reset();bf.reset();rf.reset();resetEdit();resetEvent();sf.reset();search.value='';categoryChoice='*';request=null;active='overview';Object.values(filters).forEach(f=>f.value='');for(const form of [contactForm,capacityForm,reservationForm,catalogForm])form.open=false}
 function action(parent,copy,fn,disabled=false){const b=make('button',copy);b.type='button';const s=app.workspace.snapshot();b.disabled=busy||!verified||s.busy||s.dirty||disabled;b.addEventListener('click',fn);parent.append(b);return b}
 function row(parent,heading,lines){const el=make('article');el.className='studio-ops-record';const title=make('strong');title.textContent=heading;el.append(title);for(const line of lines){const p=make('p');p.textContent=line;el.append(p)}parent.append(el);return el}
 function blank(parent,hasFilter=false){if(!parent.children.length)parent.append(make('p',hasFilter?'No matching records.':'No records yet.'))}
 function remove(actionName,id){if(document.defaultView.confirm(t('Delete this record permanently?')))void mutate(actionName,{id})}
 function makePhoto(item,className){const img=make('img');img.className=className;img.src=item.data;img.alt=item.alt;img.width=item.width;img.height=item.height;img.loading='lazy';return img}
 function renderPhotoPreview(){const selected=photos?.items.find(i=>i.id===photoChoice);photoPreview.hidden=!selected;if(selected){photoPreview.src=selected.data;photoPreview.alt=selected.alt}else{photoPreview.removeAttribute('src');photoPreview.alt=''}}
 function renderPhotoSelect(){const s=app.workspace.snapshot();const none=make('option','No product photo');none.value='';photo.replaceChildren(none,...(photos?.items??[]).map(i=>{const o=make('option');o.value=i.id;o.textContent=i.alt;return o}));
  if(photoChoice&&!photos?.items.some(i=>i.id===photoChoice)){const missing=make('option');missing.value=photoChoice;missing.textContent=t('Photos could not be loaded. Refresh data before changing photos.');photo.append(missing)}
  photo.value=photoChoice;photo.disabled=!photos||photosBusy||busy||!verified||s.busy||s.dirty;if(photosBusy)saveItem.disabled=true;photoStatus.textContent=photosBusy?t('Loading photos…'):photoError?t('Photos could not be loaded. Refresh data before changing photos.'):'';
  renderPhotoPreview();
 }
 async function loadPhotos(){
  const s=app.workspace.snapshot();if(disposed||!app.media||photosBusy||!s.id||!s.revision||s.busy||s.dirty)return;const key=epoch;photosBusy=true;photoError=false;renderPhotoSelect();
  try{const result=checkMediaResponse(await app.media.get(s.id),s.id);if(!disposed&&epoch===key){photos=result;photoError=false}}
  catch{if(!disposed&&epoch===key){photos=null;photoError=true}}
  finally{if(!disposed&&epoch===key){photosBusy=false;render()}}
 }
 function renderCatalog(){catalogRows.replaceChildren();if(!data)return;
 const categories=[...new Set(data.catalog.map(r=>r.category??''))].sort((a,b)=>a.localeCompare(b,document.documentElement.lang||'en'));const all=make('option','All categories');all.value='*';categoryFilter.replaceChildren(all,...categories.map(c=>{const o=make('option');o.value=':'+c;o.textContent=c||t('Uncategorized');return o}));if(![...categoryFilter.options].some(o=>o.value===categoryChoice))categoryChoice='*';categoryFilter.value=categoryChoice;
 const q=search.value.trim().toLocaleLowerCase();for(const r of [...data.catalog].reverse().filter(r=>(categoryChoice==='*'||categoryChoice===':'+(r.category??''))&&(!q||(r.name+' '+r.description+' '+(r.category??'')).toLocaleLowerCase().includes(q)))){
  const item=row(catalogRows,r.name,[r.category||t('Uncategorized'),r.description,new Intl.NumberFormat(document.documentElement.lang||'en',{style:'currency',currency:r.currency}).format(r.priceMinor/100)+' · '+t('Stock')+': '+r.stock]);const image=photos?.items.find(i=>i.id===r.photoId);if(image)item.prepend(makePhoto(image,'studio-catalog-photo'));
  action(item,'Edit item',()=>{editing=r.id;pn.value=r.name;pd.value=r.description;pp.value=(r.priceMinor/100).toFixed(2);pc.value=r.currency;ps.value=String(r.stock);category.value=r.category??'';photoChoice=r.photoId??'';renderPhotoSelect();saveItem.dataset.opsCopy='Update catalog item';saveItem.textContent=t('Update catalog item');cancelEdit.hidden=false;catalogForm.open=true;pn.focus()},!data.features.catalog);
  action(item,'Delete record',()=>remove('catalog.remove',r.id));
 }blank(catalogRows,!!q||categoryChoice!=='*');renderPhotoSelect()}
 search.addEventListener('input',renderCatalog);
 function render(){
  const s=app.workspace.snapshot();root.hidden=!s.id||!s.revision;refresh.disabled=busy||!s.id||s.busy||s.dirty;
  const has=k=>!!data?.features[k];
  const available={overview:true,contact:!!(has('contact')||data?.contacts.length),booking:!!(has('booking')||data?.reservations.length),catalog:!!(has('catalog')||data?.catalog.length),inventory:!!(data?.inventory&&(has('catalog')||data?.catalog.length||data?.inventory.movements.length)),orders:!!(has('catalog')||data?.orders?.length),billing:!!(data?.billing&&(has('catalog')||data?.orders?.length||data?.billing.documents.length)),payments:!!(data?.payments&&(has('catalog')||data?.billing?.documents.length)),crm:!!data?.crm,automation:!!data?.automation,editor:data?.businessEditorVersion===1,community:!!(data?.communityFeatures?.events||data?.communityFeatures?.support||data?.community?.events?.length||data?.community?.support),stats:statsView.available};
  catalogAi.hidden=!available.editor||!has('catalog');catalogAi.disabled=busy||!verified||s.busy||s.dirty||!!s.proposal;
  dashboard(available);
  empty.hidden=active==='stats'||!data||Object.keys(available).some(k=>k!=='overview'&&k!=='stats'&&available[k]);
  const savedZone=data?.bookingTimeZone??'UTC',savedSchedule=data?.bookingSchedule??defaultSchedule();
  capacityStatus.textContent=(data?.capacity==null?t('Capacity not configured'):t('Capacity per hour')+': '+data.capacity)+' · '+savedZone+' · '+t('Booking hours')+': '+scheduleDisplay(savedSchedule,document.documentElement.lang||'en');
  rs.parentElement.querySelector('span').textContent=t('Requested local hour')+' ('+savedZone+')';
  for(const [f,wrap,k] of [[cf,contactForm,'contact'],[bf,capacityForm,'booking'],[rf,reservationForm,'booking'],[pf,catalogForm,'catalog']]){wrap.hidden=!has(k);f.hidden=!has(k);for(const b of f.querySelectorAll('button'))b.disabled=busy||!verified||s.busy||s.dirty}
  contactRows.replaceChildren();bookingRows.replaceChildren();catalogRows.replaceChildren();orderRows.replaceChildren();renderCommunity();renderInventory();billingView.render(data,busy||!verified||s.busy||s.dirty||!!s.proposal);paymentsView.render(data,busy||!verified||s.busy||s.dirty||!!s.proposal);crmView.render(data,busy||!verified||s.busy||s.dirty||!!s.proposal);automationView.render(verified?data:null,busy||!verified||s.busy||s.dirty||!!s.proposal);editorView.render(verified?data:null,busy||!verified||s.busy||s.dirty||!!s.proposal,s.id);inlineEditor?.render(verified?data:null,busy||!verified||s.busy||s.dirty||!!s.proposal,s.id);if(!data)return;
  for(const r of filtered('contact',data.contacts)){const item=row(contactRows,r.name,[r.email,r.message,t(r.status)]);if(r.status==='unread')action(item,'Mark read',()=>mutate('contact.read',{id:r.id}));action(item,'Delete record',()=>remove('contact.remove',r.id))}
  blank(contactRows,!!filters.contact.value);
  for(const r of filtered('booking',data.reservations)){const item=row(bookingRows,r.name,[r.email,localDisplay(r.slot,r.timeZone??'UTC')+' · '+r.quantity+' · '+t(r.status)]);
   if(r.status==='pending'){action(item,'Confirm reservation',()=>mutate('booking.status',{id:r.id,status:'confirmed'}),data.capacity===null||!has('booking'));action(item,'Decline reservation',()=>mutate('booking.status',{id:r.id,status:'declined'}))}
   if(['pending','confirmed'].includes(r.status))action(item,'Cancel reservation',()=>mutate('booking.status',{id:r.id,status:'cancelled'}));
   if(['cancelled','declined'].includes(r.status))action(item,'Delete record',()=>remove('booking.remove',r.id));
  }blank(bookingRows,!!filters.booking.value);renderCatalog();
  for(const order of filtered('orders',data.orders??[])){
   const money=n=>new Intl.NumberFormat(document.documentElement.lang||'en',{style:'currency',currency:order.currency}).format(n/100);
   const item=row(orderRows,order.name,[order.email,t('Order reference')+': '+order.id,t(order.status),...order.items.map(i=>i.quantity+' × '+i.name+' · '+money(i.priceMinor*i.quantity)),t('Order total')+': '+money(order.totalMinor)]);
   if(order.status==='pending')action(item,'Confirm order',()=>mutate('order.status',{id:order.id,status:'confirmed'}));
   if(order.status==='confirmed')action(item,'Fulfill order',()=>mutate('order.status',{id:order.id,status:'fulfilled'}));
   if(['pending','confirmed'].includes(order.status))action(item,'Cancel order',()=>{if(document.defaultView.confirm(t('Cancel this order and return reserved quantities to available stock?')))void mutate('order.status',{id:order.id,status:'cancelled'})});
  }blank(orderRows,!!filters.orders.value);
 }
 function check(key,s,result){if(disposed||epoch!==key||app.workspace.snapshot().id!==s.id||app.workspace.snapshot().revision!==s.revision)return false;if(!validData(result,s))throw Error('Invalid operations response');return true}
 function apply(result){data=result;verified=true;const support=result.community?.support;sg.value=support?.goalMinor==null?'':(support.goalMinor/100).toFixed(2);sr.value=support?.receivedMinor==null?'':(support.receivedMinor/100).toFixed(2);sd.value=support?.description??'';capacity.value=result.capacity===null?'':String(result.capacity);const z=result.bookingTimeZone??'UTC',schedule=result.bookingSchedule??defaultSchedule();if(![...zone.options].some(o=>o.value===z)){const o=make('option');o.value=z;o.textContent=z;zone.append(o)}zone.value=z;openHour.value=String(schedule.startHour);closeHour.value=String(schedule.endHour);for(const d of dayFields)d.input.checked=schedule.days.includes(d.day)}
 function err(error){return ['Proposal expired','Proposal mismatch'].includes(error?.code)?'Business proposal expired. Analyze again.':['CRM email already exists','Unlink CRM records before changing email','CRM record does not match email','CRM record already linked'].includes(error?.code)?error.code+'.':['Payment exceeds outstanding balance','Payment exceeds refundable balance','Duplicate payment reference','Resolve offline payments first'].includes(error?.code)?error.code+'.':error?.code==='Order not billable'?'Order not billable.':error?.code==='Billing document already exists'?'Billing document already exists.':error?.code==='Stock reconciliation required'?'Stock reconciliation required. Check available and reserved stock.':error?.code==='Booking configuration has active reservations'?'Resolve upcoming reservations before changing their time zone or closing their hours.':error?.code==='Outside booking hours'?'The requested hour is outside business hours.':error?.code==='Booking settings changed'?'Booking settings changed. Refresh before retrying.':['Invalid booking hour','Ambiguous or nonexistent booking hour'].includes(error?.code)?'Choose a future, unambiguous full hour in the business time zone.':error?.code==='Catalog image not found'?'The selected photo no longer exists. Refresh and choose again.':error?.code==='Catalog image quota exceeded'?'Catalog photo size limit reached. Remove a photo link or choose a smaller image.':error?.code==='Active orders exist'?'Active orders reserve this product; cancel or fulfill them first.':error?.code==='Insufficient capacity'?'Not enough capacity for that hour.':error?.code==='Booking capacity not configured'?'Configure capacity first.':error?.status===409?'Data changed. Refresh before retrying.':error?.status===400?'Check the fields and try again.':'Operation not verified. Refresh before retrying.'}
 async function load(){
  const s=app.workspace.snapshot();if(disposed||busy||!s.id||!s.revision||s.busy||s.dirty)return;const key=epoch;busy=true;needsLoad=false;setStatus('Loading data…');render();
  try{const result=await app.operations.get(s.id);if(check(key,s,result)){apply(result);setStatus('Data loaded.');if(result.features.catalog)void loadPhotos();return true}}
  catch(e){if(epoch===key&&!disposed){verified=false;setStatus(err(e))}}
  finally{if(epoch===key&&!disposed){busy=false;render()}}
 }
 async function proposeBusiness(prompt){
  const s=app.workspace.snapshot();if(disposed||busy||!data||!verified||!s.id||s.busy||s.dirty||s.proposal||data.businessEditorVersion!==1)return null;
  const key=epoch,expected=data;busy=true;render();
  try{const response=await app.operations.mutate(s.id,{action:'business.propose',payload:{prompt},requestId:document.defaultView.crypto.randomUUID(),expectedRevision:expected.revision,sourceRevision:s.revision});
   if(disposed||key!==epoch||app.workspace.snapshot().id!==s.id||app.workspace.snapshot().revision!==s.revision||app.workspace.snapshot().dirty||!validBusinessProposal(response,expected,s.id))return null;
   return response;
  }catch(e){if(epoch===key&&!disposed){setStatus(err(e));if(e?.status===409)verified=false}return null}
  finally{if(epoch===key&&!disposed){busy=false;render()}}
 }
 async function mutate(actionName,payload,reset){
  const s=app.workspace.snapshot();if(disposed||busy||!data||!verified||!s.id||s.busy||s.dirty||s.proposal)return;const key=epoch;
  const signature=JSON.stringify([actionName,payload]);if(request?.signature!==signature)request={signature,id:document.defaultView.crypto.randomUUID()};
  busy=true;setStatus('Saving data…');render();
  try{
   const result=await app.operations.mutate(s.id,{action:actionName,payload,requestId:request.id,expectedRevision:data.revision,sourceRevision:s.revision});
   if(check(key,s,result)){apply(result);request=null;reset?.();setStatus('Saved on server.');onMutation();return true}
  }catch(e){if(epoch===key&&!disposed){verified=false;setStatus(err(e))}}
  finally{if(epoch===key&&!disposed){busy=false;render()}}
 }
 const onSubmit=(f,handler)=>f.addEventListener('submit',event=>{event.preventDefault();if(!f.checkValidity())return;try{handler()}catch{setStatus('Check the fields and try again.')}});
 onSubmit(ef,()=>mutate(editingEvent?'event.update':'event.create',{...(editingEvent?{id:editingEvent}:{}),title:et.value,date:ed.value,description:eb.value,venue:ev.value},resetEvent));
 onSubmit(sf,()=>mutate('support.configure',{goalMinor:priceMinor(sg.value),receivedMinor:priceMinor(sr.value),description:sd.value}));
 onSubmit(cf,()=>mutate('contact.create',{name:cn.value,email:ce.value,message:cm.value},()=>cf.reset()));
 onSubmit(bf,()=>{const schedule={days:dayFields.filter(d=>d.input.checked).map(d=>d.day).sort((a,b)=>a-b),startHour:Number(openHour.value),endHour:Number(closeHour.value)};if(!validSchedule(schedule)){setStatus('Choose at least one opening day and a closing hour after opening.');return}if(!validZone(zone.value)){setStatus('Check the fields and try again.');return}void mutate('booking.configure',{capacity:Number(capacity.value),timeZone:zone.value,schedule})});
 onSubmit(rf,()=>mutate('booking.request',{name:rn.value,email:re.value,slot:rs.value,quantity:Number(rq.value),timeZone:data?.bookingTimeZone??'UTC'},()=>rf.reset()));
 onSubmit(receive,()=>mutate('inventory.receive',{id:inventorySelection,quantity:Number(receiveQty.value),reference:receiveRef.value},()=>receive.reset()));
 onSubmit(adjust,()=>mutate('inventory.adjust',{id:inventorySelection,stock:Number(adjustQty.value),reference:adjustRef.value},()=>adjust.reset()));
 onSubmit(thresholdForm,()=>mutate('inventory.configure',{id:inventorySelection,threshold:threshold.value===''?null:Number(threshold.value)}));
 onSubmit(pf,()=>mutate(editing?'catalog.update':'catalog.create',{...(editing?{id:editing}:{}),name:pn.value,description:pd.value,priceMinor:priceMinor(pp.value),currency:pc.value,stock:Number(ps.value),category:category.value,...(photos&&!photosBusy?{photoId:photoChoice||null}:{})},resetEdit));
 root.addEventListener('toggle',()=>{if(root.open){void load();if(active==='stats')void statsView.refresh()}});refresh.addEventListener('click',()=>{void load();if(active==='stats')void statsView.refresh()});
 function observe(s){const key=s.id+':'+s.revision;if(key!==workspaceKey){workspaceKey=key;epoch++;inlineRequest=null;inlineEditor?.notify(null);data=null;verified=false;busy=false;photos=null;photosBusy=false;photoError=false;needsLoad=true;statsView.reset();resetForms();setStatus('')}if(root.open&&needsLoad&&!s.busy&&!s.dirty)void load();render()}
 const off=app.workspace.subscribe(observe);observe(app.workspace.snapshot());
 return Object.freeze({proposeInline,refreshAfterExternalMutation(){verified=false;needsLoad=true;photos=null;photoError=false;render();if(root.open)void load()},clearInline(){inlineRequest=null;inlineEditor?.notify(null)},redrawInline(){inlineEditor?.redraw()},translate(){for(const el of root.querySelectorAll('[data-ops-copy]'))el.textContent=t(el.dataset.opsCopy);status.textContent=statusKey?t(statusKey):'';nav.setAttribute('aria-label',t('Business dashboard'));statsView.translate();billingView.translate();paymentsView.translate();crmView.translate();updateDays();render()},dispose(){disposed=true;epoch++;off();editorView.dispose();inlineEditor?.dispose();statsView.dispose();root.remove()}});
}
