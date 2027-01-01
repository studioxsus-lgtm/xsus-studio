import {checkedManagedSubdomain} from '../../xsus-domain/managed-subdomain-contract.mjs?v=18';
import {sourceDigest} from './self-repair-cycle-view.mjs?v=142';
import {checkedSmartTicket,checkedSmartBrowser,matchesSmartRelease} from './smart-publication-view.mjs?v=169';
import {checkedDeliveryOptimization} from './delivery-optimization-contract.mjs?v=128';
export {checkedDeliveryOptimization} from './delivery-optimization-contract.mjs?v=128';
import {checkedSourceIntelligence,renderErrorIntelligence} from './error-intelligence-view.mjs?v=142';
import {renderPerformanceAccessibility,performanceAccessibilityRow} from './performance-accessibility-view.mjs?v=109';
import {suggestDesignRepairs} from './design-repair-verification.mjs?v=173';
import {renderDesignQuality,designQualityRow} from './design-quality-view.mjs?v=173';
import {checkedReleaseVerification,checkedPublicationBackend} from './publication-verification.mjs?v=161';
import {defaultSchedule,validZone,validSchedule,scheduleDisplay} from './booking-time-view.mjs?v=36';
import {mountQualityAudit,qualityDevices} from './quality-audit-view.mjs?v=173';
import {mountPublicationPreview} from './publication-preview-view.mjs?v=158';
const labels={
 'Smart publishing':['Publikim inteligjent','Publication intelligente'],
 'Check and publish saved version':['Kontrollo dhe publiko versionin e ruajtur','Vérifier et publier la version enregistrée'],
 'Clicking this button approves public access to the saved version and selected options. Server and real browser checks run before publication.':['Klikimi i këtij butoni miraton aksesin publik në versionin e ruajtur dhe opsionet e zgjedhura. Kontrollet në server dhe shfletues kryhen para publikimit.','Ce clic autorise l’accès public à la version enregistrée et aux options sélectionnées. Les contrôles serveur et navigateur précèdent la publication.'],
 'Checks in progress can be cancelled. After the publication request is sent, check its actual status.':['Kontrollet në proces mund të anulohen. Pas dërgimit të kërkesës kontrollo statusin real të publikimit.','Les contrôles en cours peuvent être annulés. Après l’envoi de la demande, vérifiez l’état réel de publication.'],
 'Cancel smart publishing':['Anulo publikimin inteligjent','Annuler la publication intelligente'],
 'Smart publishing: checking saved source and backend…':['Publikimi inteligjent: po kontrollohet kodi dhe backend-i…','Publication intelligente : contrôle du code et du backend…'],
 'Smart publishing: checking all pages on three devices…':['Publikimi inteligjent: po kontrollohen faqet në tri pajisje…','Publication intelligente : contrôle des pages sur trois appareils…'],
 'Smart publishing: committing the approved version…':['Publikimi inteligjent: po publikohet versioni i miratuar…','Publication intelligente : enregistrement de la version approuvée…'],
 'Smart publishing: verifying public routes…':['Publikimi inteligjent: po verifikohen faqet publike…','Publication intelligente : vérification des routes publiques…'],
 'Smart publishing completed. Public routes verified.':['Publikimi inteligjent përfundoi. Faqet publike u verifikuan.','Publication intelligente terminée. Routes publiques vérifiées.'],
 'Smart publishing stopped before publication. Review the checks.':['Publikimi inteligjent u ndal para publikimit. Kontrollo rezultatet.','Publication intelligente arrêtée avant publication. Vérifiez les contrôles.'],
 'Smart publishing cancelled before publication.':['Publikimi inteligjent u anulua para publikimit.','Publication intelligente annulée avant publication.'],
 'Publication not confirmed. Refresh the actual status before trying again.':['Publikimi nuk u konfirmua. Rifresko statusin real para se të provosh përsëri.','Publication non confirmée. Actualisez l’état réel avant de réessayer.'],
 'Published, but public route verification is incomplete.':['Publikuar, por verifikimi i faqeve publike nuk përfundoi.','Publié, mais la vérification des routes publiques est incomplète.'],
 'Catalog excluded':['Katalogu nuk përfshihet','Catalogue exclu'],
 'Indexing off':['Indeksimi joaktiv','Indexation désactivée'],
 'Indexing allowed':['Indeksimi lejohet','Indexation autorisée'],
 'Replace existing public release':['Zëvendëso versionin aktual publik','Remplacer la version publique existante'],
 'Publish as a new public website':['Publiko si website të ri publik','Publier un nouveau site public'],
 'Run development cycle':['Ekzekuto ciklin e zhvillimit','Lancer le cycle de développement'],
 'Automatic cycle: server checks, known repair if needed, browser verification. No automatic save or publication.':['Cikli automatik: kontrolle serveri, riparim i njohur nëse duhet, verifikim në shfletues. Pa ruajtje ose publikim automatik.','Cycle automatique : contrôles serveur, réparation connue si nécessaire, vérification navigateur. Aucun enregistrement ni publication automatique.'],
 'Development cycle: checking saved source…':['Cikli i zhvillimit: po kontrollohet kodi i ruajtur…','Cycle de développement : contrôle de la source enregistrée…'],
 'Development cycle: testing all pages in the browser…':['Cikli i zhvillimit: po testohen faqet në shfletues…','Cycle de développement : test des pages dans le navigateur…'],
 'Development cycle passed. Review before publishing.':['Cikli i zhvillimit kaloi. Kontrollo para publikimit.','Cycle de développement réussi. Vérifiez avant publication.'],
 'Development cycle stopped. No changes were saved.':['Cikli i zhvillimit u ndal. Asnjë ndryshim nuk u ruajt.','Cycle de développement arrêté. Aucune modification enregistrée.'],
 'Development cycle: known repair requested. Review the independently tested proposal.':['Cikli i zhvillimit: u kërkua riparimi i njohur. Kontrollo propozimin e testuar veçmas.','Cycle de développement : réparation connue demandée. Vérifiez la proposition testée séparément.'],
 'Automatic delivery optimization':['Optimizimi automatik i ngarkimit','Optimisation automatique du chargement'],
 'HTML before → after (bytes)':['HTML para → pas (bajt)','HTML avant → après (octets)'],
 'HTML bytes saved':['Bajt HTML të kursyer','Octets HTML économisés'],
 'Unused scripts omitted':['Skripte të papërdorura të hequra','Scripts inutilisés omis'],
 'Saved source is unchanged. Byte savings are measured before HTTP compression.':['Kodi i ruajtur nuk ndryshon. Kursimi matet para kompresimit HTTP.','La source enregistrée reste inchangée. Les économies sont mesurées avant compression HTTP.'],
 'Repair and retest':['Riparo dhe ritesto','Réparer et retester'],
 'The repair candidate will be checked before approval. Your saved version stays unchanged.':['Propozimi i riparuar kontrollohet para miratimit. Versioni i ruajtur nuk ndryshon.','La réparation proposée sera vérifiée avant approbation. La version enregistrée reste inchangée.'],
 'Generated program source needs repair: run Check and propose repairs.':['Kodi i mjetit të gjeneruar kërkon riparim: përdor Kontrollo dhe propozo riparime.','La source du programme généré nécessite une réparation : lancez la vérification et les propositions.'],
 'Generated collection source needs repair: run Check and propose repairs.':['Kodi i koleksionit të gjeneruar kërkon riparim: përdor Kontrollo dhe propozo riparime.','La source de la collection générée nécessite une réparation : lancez la vérification et les propositions.'],
 'Generated component source needs repair: run Check and propose repairs.':['Kodi i komponentit të gjeneruar kërkon riparim: përdor Kontrollo dhe propozo riparime.','La source du composant généré nécessite une réparation : lancez la vérification et les propositions.'],
 'Invalid generated collection source':['Kodi i koleksionit të gjeneruar është i pavlefshëm','Source de collection générée invalide'],
 'Invalid generated program source':['Kodi i mjetit të gjeneruar është i pavlefshëm','Source du programme généré invalide'],
 'Improve measured design':['Përmirëso dizajnin e matur','Améliorer le design mesuré'],
 'The suggested repairs will be compared with the saved design on all three devices before approval.':['Korrigjimet e propozuara krahasohen me dizajnin e ruajtur në tri pajisje para miratimit.','Les réparations proposées sont comparées au design enregistré sur les trois appareils avant approbation.'],
 'Visual findings need review.':['Problemet vizuale kërkojnë kontroll.','Les constats visuels nécessitent une révision.'],
 'Clipped text: text is cut off.':['Tekst i prerë: përmbajtja nuk duket e plotë.','Texte tronqué : le contenu est coupé.'],
 'Below-fold interactive control is obstructed.':['Kontrolli interaktiv më poshtë në faqe është i bllokuar.','Un contrôle interactif en bas de page est obstrué.'],
 'Below-fold check reached its limit.':['Kontrolli i pjesës së poshtme arriti kufirin.','La vérification du bas de page a atteint sa limite.'],
 'Some below-fold controls could not be measured.':['Disa kontrolle më poshtë nuk u matën.','Certains contrôles en bas de page n’ont pas pu être mesurés.'],
 'Navigation toggle failed on mobile.':['Menuja e navigimit nuk funksionoi në telefon.','Échec du menu de navigation mobile.'],
 'Interactive control cannot receive pointer input.':['Kontrolli interaktiv nuk pranon prekje.','Le contrôle interactif ne reçoit pas le pointeur.'],
 'Pointer check reached its limit.':['Kontrolli i prekjes arriti kufirin.','La vérification du pointeur a atteint sa limite.'],
 'Pointer checks':['Kontrolle të prekjes','Vérifications du pointeur'],
 'Blocked controls':['Kontrolle të bllokuara','Contrôles bloqués'],
 'Unmeasured controls':['Kontrolle të pamatura','Contrôles non mesurés'],
 'Low contrast on known solid backgrounds.':['Kontrast i ulët në sfonde me ngjyra të matshme.','Contraste faible sur les fonds unis mesurables.'],
 'Generated illustration integrity failed.':['Integriteti i ilustrimit të gjeneruar dështoi.','L’intégrité de l’illustration générée a échoué.'],
 'Illustration measurement reached its limit.':['Matja e ilustrimeve arriti kufirin.','La mesure des illustrations a atteint sa limite.'],
 'Visual scan reached its limit.':['Kontrolli vizual arriti kufirin e matjeve.','La vérification visuelle a atteint sa limite.'],
 'Contrast checks':['Kontrolle kontrasti','Contrôles du contraste'],
 'Uncertain contrast':['Kontrast i pamatur','Contraste indéterminé'],
 'Clipped text':['Tekst i prerë','Texte tronqué'],
 'Small touch targets':['Zona të vogla prekjeje','Petites cibles tactiles'],
 'Navigation checks':['Kontrolle navigimi','Contrôles de navigation'],
 'Propose visual repairs':['Propozo korrigjime vizuale','Proposer des corrections visuelles'],
 'Only known layout corrections are proposed; review contrast and unsupported issues separately.':['Propozohen vetëm korrigjime të njohura të paraqitjes; kontrasti dhe problemet e tjera kontrollohen veçmas.','Seules les corrections de mise en page connues sont proposées ; vérifiez séparément le contraste et les autres problèmes.'],

 'Full website quality check':['Kontrolli i plotë i cilësisë','Contrôle qualité complet du site'],
 'Check all pages on 3 devices':['Kontrollo të gjitha faqet në 3 pajisje','Vérifier toutes les pages sur 3 appareils'],
 'Run the browser quality check for this saved version before publishing.':['Kryej kontrollin në shfletues për këtë version para publikimit.','Lancez le contrôle qualité dans le navigateur avant publication.'],
 'Checks actual rendered pages at 390, 768 and 1280 px. No requests are submitted; this is not a guarantee of every interaction.':['Kontrollon faqet e renderuara realisht në 390, 768 dhe 1280 px. Nuk dërgon kërkesa; nuk garanton çdo ndërveprim.','Vérifie les pages rendues à 390, 768 et 1280 px. Aucune demande n’est envoyée ; ce contrôle ne garantit pas chaque interaction.'],
 'Cross-page tests passed':['Testet ndërmjet faqeve që kaluan','Tests interpages réussis'],
 'Cross-page transfer failed: review the sender and receiving fields.':['Kalimi ndërmjet faqeve dështoi: kontrollo fushat dërguese dhe pritëse.','Échec du transfert interpages : vérifiez les champs émetteurs et récepteurs.'],
 'Functional tests passed':['Testet funksionale që kaluan','Tests fonctionnels réussis'],
 'Interactive component behavior failed: review the generated component.':['Sjellja e komponentit interaktiv dështoi: kontrollo komponentin.','Échec du fonctionnement du composant interactif : vérifiez le composant.'],
 'Interactive component source needs repair.':['Kodi i komponentit interaktiv kërkon riparim.','Le code du composant interactif nécessite une réparation.'],
 'Filter list source needs repair: run Check and propose repairs.':['Kodi i listës me filtra kërkon riparim: përdor Kontrollo dhe propozo riparime.','La liste filtrable nécessite une réparation : lancez la vérification et les propositions.'],
 'Calculator tests passed':['Testet e kalkulatorëve që kaluan','Tests des calculateurs réussis'],
 'Calculator behavior failed: review the generated calculation.':['Sjellja e kalkulatorit dështoi: kontrollo llogaritjen.','Comportement du calculateur en échec : vérifiez le calcul.'],
 'Calculator source needs repair: run Check and propose repairs.':['Kodi i kalkulatorit kërkon riparim: përdor Kontrollo dhe propozo riparime.','Le code du calculateur nécessite une réparation : lancez la vérification et les propositions.'],
 'Calculator test inconclusive: review the formula.':['Prova e kalkulatorit nuk dha rezultat të sigurt: kontrollo formulën.','Test du calculateur non concluant : vérifiez la formule.'],
 'Functional measurement unavailable; no pass recorded.':['Matja funksionale nuk është e disponueshme; nuk u shënua sukses.','Mesure fonctionnelle indisponible ; aucun succès enregistré.'],
 'Browser checks passed':['Kontrolle në shfletues që kaluan','Contrôles navigateur réussis'],
 'Rendered HTML total (KiB)':['Madhësia totale e HTML (KiB)','Taille HTML totale (Kio)'],
 'Browser quality check in progress':['Kontrolli në shfletues në proces','Contrôle navigateur en cours'],
 'Browser quality check passed':['Kontrolli në shfletues kaloi','Contrôle navigateur réussi'],
 'Browser quality check did not pass. Fix the issues and run it again.':['Kontrolli në shfletues nuk kaloi. Rregullo problemet dhe kontrollo përsëri.','Le contrôle navigateur a échoué. Corrigez les problèmes puis relancez-le.'],
 'Browser quality check incomplete. Run it again.':['Kontrolli në shfletues është i paplotë. Riprovoje.','Contrôle navigateur incomplet. Relancez-le.'],
 'Browser results by page':['Rezultatet në shfletues për çdo faqe','Résultats navigateur par page'],
 'mobile':['Telefon','Téléphone'],'tablet':['Tablet','Tablette'],'desktop':['Kompjuter','Ordinateur'],
 'Browser check unavailable':['Kontrolli në shfletues nuk është i disponueshëm','Contrôle navigateur indisponible'],
 'Horizontal overflow: review widths and spacing.':['Tejkalim horizontal: kontrollo gjerësitë dhe hapësirat.','Débordement horizontal : vérifiez les largeurs et espacements.'],
 'Browser errors: review scripts and resources.':['Gabime shfletuesi: kontrollo skriptet dhe skedarët.','Erreurs navigateur : vérifiez les scripts et ressources.'],
 'Broken image: review owner-approved photos.':['Imazh i prishur: kontrollo fotot e aprovuara.','Image cassée : vérifiez les photos approuvées.'],
 'Unlabelled field: add an accessible label.':['Fushë pa etiketë: shto një etiketë të aksesueshme.','Champ sans libellé : ajoutez un libellé accessible.'],
 'Page needs one main region and one main heading.':['Faqja duhet të ketë një rajon kryesor dhe një titull kryesor.','La page doit avoir une région principale et un titre principal.'],
 'Measurement unavailable; no pass recorded.':['Matja nuk është e disponueshme; nuk u shënua sukses.','Mesure indisponible ; aucun succès enregistré.'],
 'Small controls: consider enlarging tap areas.':['Kontrolle të vogla: zmadho zonat e prekjes.','Petits contrôles : agrandissez les zones tactiles.'],
 'Some small controls need visual review.':['Disa kontrolle të vogla kërkojnë rishikim pamor.','Certains petits contrôles nécessitent une vérification visuelle.'],

 'Technical check failed':['Kontrolli teknik dështoi','Échec du contrôle technique'],
 'Internal links checked':['Lidhje të kontrolluara','Liens internes vérifiés'],
 'Buttons checked':['Butona të kontrolluar','Boutons vérifiés'],
 'Stylesheet structures checked':['Struktura CSS të kontrolluara','Structures CSS vérifiées'],
 'Script syntax checked':['Sintaksa JS e kontrolluar','Syntaxe JS vérifiée'],
 'Responsive CSS rules':['Rregulla CSS responsive','Règles CSS adaptatives'],
 'Duplicate or empty element ID':['ID elementi bosh ose i dyfishuar','ID vide ou dupliqué'],
 'Missing section target':['Mungon seksioni i lidhur','Section cible manquante'],
 'Link without a destination':['Lidhje pa destinacion','Lien sans destination'],
 'Button without a supported action':['Buton pa veprim të mbështetur','Bouton sans action prise en charge'],
 'Unbalanced CSS structure':['Strukturë CSS e paplotë','Structure CSS déséquilibrée'],
 'Invalid JavaScript syntax':['Sintaksë JavaScript e pavlefshme','Syntaxe JavaScript invalide'],
 'Missing script file':['Mungon skedari JavaScript','Fichier JavaScript manquant'],
 'Field without a label':['Fushë pa etiketë','Champ sans libellé'],
 'No responsive width rules found':['Nuk u gjetën rregulla për gjerësinë e ekranit','Aucune règle de largeur adaptative détectée'],
 'Viewport not verified':['Viewport i paverifikuar','Viewport non vérifié'],
 'Disabled controls are intentional in drafts or previews.':['Kontrollet e çaktivizuara janë të qëllimshme në draft ose parapamje.','Les contrôles désactivés sont intentionnels dans le brouillon ou l’aperçu.'],
 'Static checks do not prove all interactions. Open real publication preview to measure layout on each device.':['Kontrollet statike nuk provojnë çdo ndërveprim. Hap parapamjen reale për të matur pamjen në çdo pajisje.','Les contrôles statiques ne prouvent pas toutes les interactions. Ouvrez l’aperçu réel pour mesurer la mise en page sur chaque appareil.'],

 'Managed events':['Eventet e menaxhuara','Événements gérés'],
 'Owner-reported donation totals':['Shumat e donacioneve të raportuara nga pronari','Montants des dons déclarés par le propriétaire'],
 'Managed event listings and offline donation totals are included when you approve publication.':['Eventet e menaxhuara dhe shumat e donacioneve offline përfshihen kur miraton publikimin.','Les événements gérés et les dons hors ligne sont inclus lorsque vous approuvez la publication.'],
 'Managed content changed; publish again to update the public website.':['Përmbajtja e menaxhuar ka ndryshuar; publiko përsëri për ta përditësuar website-in publik.','Le contenu géré a changé ; republiez pour mettre à jour le site public.'],

 'Booking settings changed; publish again to update the public reservation form.':['Cilësimet e rezervimit ndryshuan; publiko përsëri për të përditësuar formularin publik.','Les paramètres de réservation ont changé ; republiez pour mettre à jour le formulaire public.'],
 'Real publication preview':['Parapamje reale e publikimit','Aperçu réel de publication'],
 'Preview unavailable. Refresh publication checks.':['Parapamja nuk është e disponueshme. Rifresko kontrollin e publikimit.','Aperçu indisponible. Actualisez la vérification.'],
 '1. Automatic check':['1. Kontrolli automatik','1. Vérification automatique'],
 '2. Publication options':['2. Zgjedhjet e publikimit','2. Options de publication'],
 '3. Website and domain':['3. Website-i dhe domeni','3. Site et domaine'],
 'Check saved version again':['Kontrollo përsëri','Vérifier à nouveau'],
 'Checking the saved website…':['Po kontrollohet website-i i ruajtur…','Vérification du site enregistré…'],
 'Save changes before checking.':['Ruaj ndryshimet para kontrollit.','Enregistrez les modifications avant la vérification.'],
 'Publication check failed. Refresh and try again.':['Kontrolli i publikimit dështoi. Rifresko dhe riprovo.','La vérification de publication a échoué. Actualisez et réessayez.'],
 'Ready for review and publication':['Gati për shqyrtim dhe publikim','Prêt pour la vérification et la publication'],
 'Fix the issues before publishing':['Rregullo problemet para publikimit','Corrigez les problèmes avant de publier'],
 'Pages passed':['Faqe që kaluan kontrollin','Pages validées'],
 'Metadata present':['Metadata e përgatitur','Métadonnées présentes'],
 'Mobile viewport present':['Konfigurimi për ekranet mobile','Configuration mobile'],
 'Review all pages visually too. The check is not a speed or SEO ranking guarantee.':['Kontrollo edhe pamjen e çdo faqeje. Ky kontroll nuk garanton shpejtësinë apo renditjen në motorët e kërkimit.','Vérifiez aussi l’apparence de chaque page. Ce contrôle ne garantit ni vitesse ni classement SEO.'],
 'Checked pages':['Faqet e kontrolluara','Pages vérifiées'],
 'Passed':['Kaloi','Validée'],
 'Metadata will be prepared on publication':['Metadata përgatitet gjatë publikimit','Les métadonnées seront préparées lors de la publication'],
 'Missing home page':['Mungon faqja kryesore','Page d’accueil manquante'],
 'Too many pages':['Shumë faqe','Trop de pages'],
 'Page compatibility check failed':['Kontrolli i përputhshmërisë së faqes dështoi','Échec de la compatibilité des pages'],
 'Catalog page unavailable':['Faqja e katalogut mungon','Page catalogue indisponible'],
 'Orders require a public catalog':['Porositë kërkojnë katalog publik','Les commandes nécessitent un catalogue public'],
 'Order requests are excluded by the website instructions':['Kërkesat për porosi janë përjashtuar nga udhëzimet e website-it','Les demandes de commande sont exclues par les instructions du site'],
 'Catalog image unavailable':['Fotoja e katalogut mungon','Photo du catalogue indisponible'],
 'Catalog image size limit':['Kufiri i madhësisë së fotove të katalogut','Limite de taille des photos du catalogue'],
 'Publication package too large':['Paketa e publikimit është shumë e madhe','Le paquet de publication est trop volumineux'],
 'Unsupported markup':['Kod i pambështetur','Code non pris en charge'],
 'Missing internal page link':['Mungon faqja ku të çon lidhja','Page cible du lien manquante'],
 'Unsupported link':['Lidhje e pambështetur','Lien non pris en charge'],
 'Missing stylesheet':['Mungon skedari i stilit','Feuille de style manquante'],
 'Unsupported stylesheet':['Stil i pambështetur','Feuille de style non prise en charge'],
 'Invalid image or description':['Imazh ose përshkrim i pavlefshëm','Image ou description non valide'],
 'Public rendering failed':['Gjenerimi i pamjes publike dështoi','Échec du rendu public'],
 'Some metadata or mobile settings are missing. Review SEO.':['Mungojnë disa metadata ose konfigurime mobile. Kontrollo SEO.','Certaines métadonnées ou configurations mobiles manquent. Vérifiez le SEO.'],
 'Reservations remain disabled until capacity is configured.':['Rezervimet publike mbeten të çaktivizuara derisa të konfigurohet kapaciteti.','Les réservations publiques restent désactivées tant que la capacité n’est pas configurée.'],
 'The selected catalog is empty.':['Katalogu i zgjedhur është bosh.','Le catalogue sélectionné est vide.'],
 'Linked catalog photos':['Fotot e lidhura të katalogut','Photos associées au catalogue'],
 'Domain is optional; the public website gets its own link.':['Domeni është opsional; website-i publik merr lidhjen e vet.','Le domaine est facultatif ; le site public reçoit son propre lien.'],
 'Domain not connected':['Domeni nuk është lidhur','Domaine non connecté'],
 'Domain awaiting verification':['Domeni në pritje të verifikimit','Domaine en attente de vérification'],
 'Domain ownership verified, hosting not active':['Pronësia e domenit e verifikuar, hostimi joaktiv','Propriété du domaine vérifiée, hébergement non actif'],
 'Domain active according to the saved verification':['Domeni aktiv sipas verifikimit të ruajtur','Domaine actif selon la vérification enregistrée'],
 'Verify domain publication in XSUS Domain':['Verifiko publikimin e domenit në XSUS Domain','Vérifier la publication du domaine dans XSUS Domain'],
 'Reserve a managed subdomain in XSUS Domain':['Rezervo një nëndomen në XSUS Domain','Réserver un sous-domaine dans XSUS Domain'],
 'Subdomain reserved; DNS/HTTPS not ready':['Nëndomeni u rezervua; DNS/HTTPS nuk është gati','Sous-domaine réservé ; DNS/HTTPS non prêt'],
 'Managed subdomain hosting verified':['Hostimi i nëndomenit XSUS u verifikua','Hébergement du sous-domaine XSUS vérifié'],
 'Open managed subdomain':['Hap nëndomenin XSUS','Ouvrir le sous-domaine XSUS'],
 'SSL and security in XSUS Domain':['SSL dhe siguria në XSUS Domain','SSL et sécurité dans XSUS Domain'],
 'Manage domain in XSUS Domain':['Menaxho domenin në XSUS Domain','Gérer le domaine dans XSUS Domain'],
 'Open active domain':['Hap domenin aktiv','Ouvrir le domaine actif'],

 'Business data changed; publish again to approve updated catalog content.':['Të dhënat e biznesit kanë ndryshuar; publiko përsëri për të miratuar përmbajtjen e përditësuar të katalogut.','Les données métier ont changé ; republiez pour approuver le contenu actualisé du catalogue.'],
 'Catalog photo unavailable or too large. Refresh and review the catalog.':['Fotoja e katalogut mungon ose është shumë e madhe. Rifresko dhe kontrollo katalogun.','Photo du catalogue indisponible ou trop volumineuse. Actualisez et vérifiez le catalogue.'],

 'Accept order requests without online payment.':['Prano porosi pa pagesë online.','Accepter les commandes sans paiement en ligne.'],
 'Order requests enabled (no payment)':['Porositë aktive (pa pagesë)','Commandes activées (sans paiement)'],
 'Order requests disabled':['Porositë joaktive','Commandes désactivées'],

 'Connect domain in XSUS Domain':['Lidh domain-in në XSUS Domain','Connecter le domaine dans XSUS Domain'],
 'Allow search engines to index this public website (optional).':['Lejo indeksimin nga motorët e kërkimit (opsionale).','Autoriser l’indexation par les moteurs de recherche (facultatif).'],
 'Search indexing permitted; discovery is not guaranteed.':['Indeksimi lejohet, por shfaqja në rezultate nuk garantohet.','Indexation autorisée ; la présence dans les résultats n’est pas garantie.'],
 'Search indexing not permitted.':['Indeksimi nuk lejohet.','Indexation non autorisée.'],
 'Search indexing not configured for this publication.':['Indeksimi nuk është konfiguruar për këtë publikim.','Indexation non configurée pour cette publication.'],
 'Open XML sitemap':['Hap hartën XML të website-it','Ouvrir le sitemap XML'],
 'Publish website':['Publiko website-in','Publier le site'],
 'Publish only the saved website and selected public content. Private messages and reservation records stay private. Unsupported scripts are excluded.':['Publikohet vetëm website-i i ruajtur dhe përmbajtja publike e zgjedhur. Mesazhet dhe rezervimet private nuk ndahen. Skriptet e pambështetura nuk publikohen.','Seuls le site enregistré et le contenu public sélectionné sont publiés. Les messages et réservations privés restent privés. Les scripts non pris en charge sont exclus.'],
 'I approve public access to this saved website.':['Miratoj aksesin publik në këtë website të ruajtur.','J’approuve l’accès public à ce site enregistré.'],
 'Include current catalog items, prices, stock, categories and linked photos in the public website.':['Përfshi artikujt, çmimet, stokun, kategoritë dhe fotot e lidhura të katalogut në website-in publik.','Inclure les articles, prix, stocks, catégories et photos associées du catalogue sur le site public.'],
 'Publish saved version':['Publiko versionin e ruajtur','Publier la version enregistrée'],
 'Refresh publication':['Rifresko publikimin','Actualiser la publication'],
 'Unpublish website':['Hiq website-in nga publikimi','Dépublier le site'],
 'Open public website':['Hap website-in publik','Ouvrir le site public'],
 'Not published':['I papublikuar','Non publié'],
 'Published version':['Versioni i publikuar','Version publiée'],
 'Saved version':['Versioni i ruajtur','Version enregistrée'],
 'Draft changes stay private until you publish again.':['Ndryshimet mbeten private derisa të publikosh përsëri.','Les modifications restent privées jusqu’à une nouvelle publication.'],
 'Contact requests':['Kërkesat e kontaktit','Demandes de contact'],
 'Reservation requests':['Kërkesat për rezervime','Demandes de réservation'],
 'Catalog items':['Artikujt e katalogut','Articles du catalogue'],
 'Configure booking capacity in Business dashboard first.':['Konfiguro kapacitetin te Paneli i administrimit fillimisht.','Configurez d’abord la capacité dans Fonctions du site.'],
 'No online payments. Reservation requests require owner confirmation.':['Nuk ka pagesa online. Kërkesat për rezervime duhet të konfirmohen nga pronari.','Aucun paiement en ligne. Les demandes de réservation nécessitent la confirmation du propriétaire.'],
 'Loading publication…':['Po ngarkohet publikimi…','Chargement de la publication…'],
 'Saving publication…':['Po ruhet publikimi…','Enregistrement de la publication…'],
 'Backend verification failed or is inconclusive. No publication allowed.':['Verifikimi i backend-it dështoi ose nuk është përfundimtar. Publikimi bllokohet.','La vérification du backend a échoué ou reste non concluante. Publication bloquée.'],
 'Backend checks (isolated)':['Kontrollet e backend-it (të izoluara)','Contrôles du backend (isolés)'],
 'Backend checks failed':['Kontrollet e backend-it dështuan','Contrôles du backend échoués'],
 'Backend checks inconclusive':['Kontrolle të backend-it të papërcaktuara','Contrôles du backend non concluants'],
 'Backend checks not applicable':['Kontrolle të backend-it që nuk zbatohen','Contrôles du backend non applicables'],
 'No generated collection backend to test.':['Nuk ka koleksione të gjeneruara për testim të backend-it.','Aucune collection générée à tester dans le backend.'],
 'Not checked':['Pa kontrolluar','Non vérifié'],
 'Verify public website':['Verifiko website-in publik','Vérifier le site public'],
 'Checking public routes without signing in…':['Po kontrollohen faqet publike pa identifikim…','Vérification des pages publiques sans connexion…'],
 'Public routes verified':['Faqet publike të verifikuara','Pages publiques vérifiées'],
 'Published, but public route verification is incomplete. Retry verification.':['Publikuar, por verifikimi i faqeve publike nuk përfundoi. Provo përsëri.','Publié, mais la vérification des pages publiques est incomplète. Réessayez.'],
 'Saved release passed server checks. Verify public routes.':['Versioni i publikuar kaloi kontrollet e serverit. Verifiko faqet publike.','La version publiée a passé les contrôles du serveur. Vérifiez les pages publiques.'],
 'This publication predates release verification. Publish again to obtain current evidence.':['Ky publikim është më i vjetër se verifikimi i versioneve. Publiko përsëri për prova aktuale.','Cette publication précède la vérification des versions. Republiez pour obtenir des preuves actuelles.'],
 'Publication verified.':['Publikimi u verifikua.','Publication vérifiée.'],
 'Website is no longer public.':['Website-i nuk është më publik.','Le site n’est plus public.'],
 'Data changed. Refresh and review before publishing.':['Të dhënat ndryshuan. Rifresko dhe kontrollo para publikimit.','Les données ont changé. Actualisez et vérifiez avant de publier.'],
 'Publication failed. Check the saved source and refresh.':['Publikimi dështoi. Kontrollo kodin e ruajtur dhe rifresko.','Échec de la publication. Vérifiez la source enregistrée et actualisez.'],
 'Unsupported public source. Review custom markup.':['Kodi publik nuk mbështetet. Kontrollo kodin e personalizuar.','Source publique non prise en charge. Vérifiez le code personnalisé.']
};
const issues={scenario_coverage_missing:"A declared user story is missing from saved source. Restore the required function before publishing.",invalid_program:'Generated program source needs repair: run Check and propose repairs.',invalid_collection_source:'Generated collection source needs repair: run Check and propose repairs.',invalid_component:'Generated component source needs repair: run Check and propose repairs.',backend_verification_failed:'Backend verification failed or is inconclusive. No publication allowed.',invalid_filter_list:'Filter list source needs repair: run Check and propose repairs.',invalid_calculation:'Calculator source needs repair: run Check and propose repairs.',invalid_calculation_source:'Calculator source needs repair: run Check and propose repairs.',technical_check_failed:'Technical check failed',missing_home:'Missing home page',too_many_pages:'Too many pages',page_validation_failed:'Page compatibility check failed',catalog_page_missing:'Catalog page unavailable',orders_need_catalog:'Orders require a public catalog',orders_excluded:'Order requests are excluded by the website instructions',catalog_image_missing:'Catalog image unavailable',catalog_image_limit:'Catalog image size limit',publication_size_limit:'Publication package too large',unsupported_source:'Unsupported markup',missing_link:'Missing internal page link',unsupported_link:'Unsupported link',missing_stylesheet:'Missing stylesheet',unsafe_script:'Unreviewed script blocked: remove it or use a generated function.',unsafe_stylesheet:'Unsupported stylesheet',invalid_image:'Invalid image or description',public_render_failed:'Public rendering failed',metadata_or_viewport_missing:'Some metadata or mobile settings are missing. Review SEO.',booking_capacity_missing:'Reservations remain disabled until capacity is configured.',catalog_empty:'The selected catalog is empty.'};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const technicalCodes={invalid_collection_source:'Invalid generated collection source',invalid_program_source:'Invalid generated program source',duplicate_id:'Duplicate or empty element ID',missing_fragment:'Missing section target',inactive_link:'Link without a destination',unwired_control:'Button without a supported action',invalid_css_structure:'Unbalanced CSS structure',invalid_script_syntax:'Invalid JavaScript syntax',missing_script:'Missing script file',missing_link:'Missing internal page link',unsupported_link:'Unsupported link',missing_stylesheet:'Missing stylesheet',unlabelled_field:'Field without a label',viewport_not_verified:'Viewport not verified',responsive_rules_missing:'No responsive width rules found',disabled_controls:'Disabled controls are intentional in drafts or previews.'};
function validTechnical(a){return a&&['links','controls','disabledControls','stylesheets','scripts'].every(k=>integer(a[k])&&a[k]<=100000)&&a.disabledControls<=a.controls&&typeof a.viewport==='boolean'&&typeof a.responsiveCss==='boolean'&&['issues','warnings'].every(k=>Array.isArray(a[k])&&a[k].length<=20&&new Set(a[k]).size===a[k].length&&a[k].every(c=>Object.hasOwn(technicalCodes,c)))}

const pagePath=p=>typeof p==='string'&&p.length<=220&&/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(p);
function checkResult(result,id,input,requireBackend=false){
 if(!result||result.projectId!==id||result.publicAccess!==false||result.sourceRevision!==input.sourceRevision||result.operationsRevision!==input.operationsRevision||result.expectedRelease!==input.expectedRelease||typeof result.ready!=='boolean'||!['includeCatalog','includeOrders','indexable'].every(k=>result.options?.[k]===input[k])||!Array.isArray(result.pages)||result.pages.length>100||new Set(result.pages.map(p=>p.path)).size!==result.pages.length||result.pages.some(p=>!pagePath(p.path)||!['ok','metadata','viewport','metadataAdjusted'].every(k=>typeof p[k]==='boolean')||(p.ok?p.reason!==null:!Object.hasOwn(issues,p.reason)))||!['issues','warnings'].every(k=>Array.isArray(result[k])&&result[k].length<=20&&result[k].every(code=>Object.hasOwn(issues,code)))||!['contact','booking','catalog','orders'].every(k=>typeof result.features?.[k]==='boolean')||!integer(result.catalogItems)||result.catalogItems>100||!integer(result.catalogPhotos)||result.catalogPhotos>result.catalogItems||!(result.publicHtmlBytes===null||integer(result.publicHtmlBytes)))throw Error('Invalid publication check');
 if(result.pages.some(p=>p.technical!==undefined&&(!validTechnical(p.technical)||p.ok&&p.technical.issues.length||p.reason==='technical_check_failed'&&!p.technical.issues.length)))throw Error('Invalid technical check');
 if(result.ready!==(!result.issues.length&&result.pages.length>0&&result.pages.every(p=>p.ok))||result.ready&&(!result.pages.some(p=>p.path==='index.html')||!integer(result.publicHtmlBytes)))throw Error('Invalid publication check');
 const backend=checkedPublicationBackend(result.backendVerification,id,input.sourceRevision);
 if(requireBackend&&result.ready&&!backend)throw Error('Publication backend verification unavailable');
 if(backend&&result.ready&&!['passed','not_applicable'].includes(backend.status)||backend&&result.issues.includes('backend_verification_failed')&&['passed','not_applicable'].includes(backend.status)||result.issues.includes('backend_verification_failed')&&!backend)throw Error('Invalid publication backend verification');
 const d=result.domain;if(!d||!['unbound','pending_dns','verified','active'].includes(d.stage)||!(d.domain===null||typeof d.domain==='string'&&d.domain.length<=253&&/^[a-z0-9.-]+$/.test(d.domain))||!(d.activeUrl===null||d.stage==='active'&&d.domain&&d.activeUrl==='https://'+d.domain+'/'))throw Error('Invalid domain status');if(d.managed!==undefined)checkedManagedSubdomain(d.managed);
 checkedDeliveryOptimization(result.deliveryOptimization,input.sourceRevision,result.pages.map(p=>p.path),result.publicHtmlBytes);
 const intelligence=checkedSourceIntelligence(result.errorIntelligence,input.sourceRevision);return {...result,...(intelligence?{errorIntelligence:intelligence}:{})};
}
export function mountPublication({document,container,app,hasDraft=()=>false,isBlocked=()=>false,onVisualRepair}){
 if(!app?.publication)return {translate(){},dispose(){}};
 const t=k=>(document.documentElement.lang==='sq'?labels[k]?.[0]:document.documentElement.lang==='fr'?labels[k]?.[1]:k)??k;
 const make=(tag,copy)=>{const e=document.createElement(tag);if(copy){e.dataset.publishCopy=copy;e.textContent=t(copy)}return e};
 const root=make('details');root.className='studio-publication';root.hidden=true;
 const status=make('p');status.setAttribute('role','status');
 const info=make('p'),features=make('p'),communityNote=make('p','Managed event listings and offline donation totals are included when you approve publication.'),note=make('p','Publish only the saved website and selected public content. Private messages and reservation records stay private. Unsupported scripts are excluded.');
 const approve=make('input'),catalog=make('input'),orders=make('input'),indexing=make('input');approve.type=catalog.type=orders.type=indexing.type='checkbox';approve.name='approve-publication';catalog.name='include-catalog';orders.name='include-orders';indexing.name='allow-indexing';
 const approvalLabel=make('label'),catalogLabel=make('label'),ordersLabel=make('label'),orderStatus=make('p'),indexLabel=make('label'),indexStatus=make('p');indexLabel.append(indexing,make('span','Allow search engines to index this public website (optional).'));approvalLabel.append(approve,make('span','I approve public access to this saved website.'));catalogLabel.append(catalog,make('span','Include current catalog items, prices, stock, categories and linked photos in the public website.'));
 ordersLabel.append(orders,make('span','Accept order requests without online payment.'));
 const previewButton=make('button','Real publication preview');previewButton.type='button';
 const publish=make('button','Publish saved version'),refresh=make('button','Check saved version again'),unpublish=make('button','Unpublish website');publish.type=refresh.type=unpublish.type='button';
 const sitemap=make('a','Open XML sitemap');sitemap.target='_blank';sitemap.rel='noopener noreferrer';sitemap.hidden=true;
 const domainLink=make('a','Connect domain in XSUS Domain');domainLink.className='studio-domain-link';const sslLink=make('a','SSL and security in XSUS Domain');sslLink.className='studio-domain-link';
 const link=make('a','Open public website');link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;
 const checkBox=make('section');checkBox.className='studio-pub-stage';const checkStatus=make('p');checkStatus.setAttribute('role','status');const checkMetrics=make('div');checkMetrics.className='studio-pub-metrics';const checkIssues=make('ul');checkIssues.className='studio-pub-issues';const technicalNote=make('p','Static checks do not prove all interactions. Open real publication preview to measure layout on each device.');technicalNote.hidden=true;const checkedPages=make('details');checkedPages.className='studio-pub-pages';const pageRows=make('ul');checkedPages.append(make('summary','Checked pages'),pageRows);checkBox.append(make('h3','1. Automatic check'),checkStatus,checkMetrics,checkIssues,checkedPages,technicalNote,refresh,make('p','Review all pages visually too. The check is not a speed or SEO ranking guarantee.'));
 const errorPanel=make('section');errorPanel.className='studio-pub-stage';errorPanel.hidden=true;
 const qualityRequired=typeof app.publication.qualityPreview==='function',smartRequired=qualityRequired&&typeof app.publication.verifyPublicRelease==='function';
 const qualityBox=make('section');qualityBox.className='studio-pub-stage studio-pub-quality';qualityBox.hidden=!qualityRequired;
 const qualityButton=make('button','Check all pages on 3 devices');qualityButton.type='button';
 const cycleButton=make('button','Run development cycle'),cycleStatus=make('p'),cycleNote=make('p','Automatic cycle: server checks, known repair if needed, browser verification. No automatic save or publication.');cycleButton.type='button';cycleStatus.setAttribute('role','status');cycleStatus.hidden=true;checkBox.append(cycleButton,cycleNote,cycleStatus);
 const qualityStatus=make('p'),designQualityBox=make('section'),performanceAccessBox=make('section'),qualityDetails=make('details'),qualityRows=make('ul'),qualityRepairActions=make('div');qualityStatus.setAttribute('role','status');designQualityBox.className='studio-design-quality';performanceAccessBox.className='studio-performance-accessibility';qualityDetails.append(make('summary','Browser results by page'),qualityRows);qualityBox.append(make('h3','Full website quality check'),make('p','Checks actual rendered pages at 390, 768 and 1280 px. No requests are submitted; this is not a guarantee of every interaction.'),qualityStatus,qualityButton,designQualityBox,performanceAccessBox,qualityRepairActions,qualityDetails);checkBox.append(qualityBox,errorPanel);
 const smartBox=make('section'),smartButton=make('button','Check and publish saved version'),smartCancel=make('button','Cancel smart publishing'),smartStatus=make('p'),smartSummary=make('p');smartBox.className='studio-pub-stage';smartBox.hidden=!smartRequired;smartButton.type=smartCancel.type='button';smartCancel.hidden=true;smartStatus.setAttribute('role','status');
 smartBox.append(make('h4','Smart publishing'),smartSummary,make('p','Clicking this button approves public access to the saved version and selected options. Server and real browser checks run before publication.'),smartButton,smartCancel,smartStatus,make('p','Checks in progress can be cancelled. After the publication request is sent, check its actual status.'));
 const optionsBox=make('section');optionsBox.className='studio-pub-stage';optionsBox.append(make('h3','2. Publication options'),features,communityNote,catalogLabel,ordersLabel,indexLabel,smartBox,previewButton,approvalLabel,publish,make('p','No online payments. Reservation requests require owner confirmation.'));
 const liveBox=make('section');liveBox.className='studio-pub-stage';const domainStatus=make('p'),activeLink=make('a','Open active domain');activeLink.target='_blank';activeLink.rel='noopener noreferrer';activeLink.hidden=true;const subdomainStatus=make('p'),subdomainLink=make('a','Open managed subdomain');subdomainLink.target='_blank';subdomainLink.rel='noopener noreferrer';subdomainLink.hidden=true;
 const publicVerify=make('button','Verify public website'),publicVerifyStatus=make('p'),publicVerifyRows=make('ul');publicVerify.type='button';publicVerifyStatus.setAttribute('role','status');
 liveBox.append(make('h3','3. Website and domain'),link,publicVerify,publicVerifyStatus,publicVerifyRows,orderStatus,indexStatus,sitemap,make('p','Domain is optional; the public website gets its own link.'),domainStatus,subdomainStatus,domainLink,sslLink,activeLink,subdomainLink,unpublish);
 root.append(make('summary','Publish website'),note,info,checkBox,optionsBox,liveBox,status);
 container.insertBefore(root,container.querySelector('.xsus-web-workspace'));
 let qualityResult=null,smartRun=null;
 const qualityAudit=qualityRequired?mountQualityAudit({document,fetchBatch:(id,request)=>app.publication.qualityPreview(id,request),onUpdate:result=>{
  qualityResult=result;const r=smartRun;if(r?.stage==='browser'&&result.signature===JSON.stringify(r.auditInput)&&result.status!=='running'){
   if(checkedSmartBrowser(result,r)){r.stage='commit-pending';queueMicrotask(()=>void commitSmart(r,result));}
   else r.stage=result.status==='cancelled'?'cancelled':'blocked';
  }render()
 }}):null;
 const realPreview=mountPublicationPreview({document,fetchPage:(id,request)=>app.publication.preview(id,request),onClose:()=>{if(!previewButton.disabled)previewButton.focus()}});
 let publicProof=null,publicResult=null,publicBusy=false,publicError=false;
 const knownRepair=new Set(['program_transfer_markup_invalid','program_controls_markup_invalid','program_reference_invalid','program_style_reference_invalid','program_runtime_missing','program_style_missing','calculator_reference_missing','calculator_runtime_missing','filter_reference_missing','filter_runtime_missing','table_sort_reference_missing','table_sort_runtime_missing']);
 let developmentRun=null;
 let state=null,ops=null,busy=false,epoch=0,key=null,disposed=false,statusKey='',report=null,checkBusy=false,checkError=false,checkSeq=0,needsCheck=false,priorDraft=false;
 function input(s=app.workspace.snapshot()){return {expectedRelease:state?.release??null,sourceRevision:s.revision,operationsRevision:ops?.revision,includeCatalog:catalog.checked,includeOrders:orders.checked,indexable:indexing.checked}}
 const signature=JSON.stringify;
 const verified=()=>!!report&&report.ready&&report.signature===signature(input());
 const qualityVerified=()=>!qualityRequired||!!qualityResult&&qualityResult.status==='complete'&&qualityResult.passed&&qualityResult.id===app.workspace.snapshot().id&&qualityResult.signature===signature(input());
 const smartActive=()=>!!smartRun&&['checking','browser','commit-pending','committing','verifying'].includes(smartRun.stage);
 const cancelPendingSmart=()=>{if(smartRun&&['checking','browser','commit-pending'].includes(smartRun.stage)){smartRun.stage='cancelled';return true}return false};
 const smartScopeCurrent=r=>!disposed&&smartRun===r&&r.epoch===epoch&&r.id===app.workspace.snapshot().id&&signature(input())===r.signature&&!app.workspace.snapshot().busy&&!app.workspace.snapshot().dirty&&!app.workspace.snapshot().proposal&&!hasDraft()&&!isBlocked()&&root.open;
 function invalidate(){cancelPendingSmart();realPreview.close();qualityAudit?.reset();qualityResult=null;checkSeq++;report=null;checkBusy=false;checkError=false;needsCheck=true;approve.checked=false}
 function checked(){
  const s=app.workspace.snapshot();checkMetrics.replaceChildren();checkIssues.replaceChildren();pageRows.replaceChildren();checkedPages.hidden=!report?.result?.pages.length;
  const r=report?.result;technicalNote.hidden=!r?.pages.some(p=>p.technical);checkStatus.textContent=checkBusy?t('Checking the saved website…'):s.dirty||s.proposal||hasDraft()?t('Save changes before checking.'):checkError?t('Publication check failed. Refresh and try again.'):r?t(r.ready?'Ready for review and publication':'Fix the issues before publishing'):'';
  checkStatus.className=r?.ready?'studio-pub-ready':r&&!r.ready||checkError?'studio-pub-error':'';
  if(r){
   const metric=(copy,n)=>{const a=make('div');const strong=make('strong');strong.textContent=n;a.append(make('span',copy),strong);checkMetrics.append(a)};
   if(r.backendVerification){const b=r.backendVerification;metric('Backend checks (isolated)',String(b.counts.passed));metric('Backend checks failed',String(b.counts.failed));metric('Backend checks inconclusive',String(b.counts.inconclusive));metric('Backend checks not applicable',String(b.counts.notApplicable));if(b.status==='not_applicable')checkIssues.append(make('li','No generated collection backend to test.'));for(const q of b.tests.filter(x=>['failed','inconclusive'].includes(x.status))){const row=make('li');row.className='studio-pub-error';row.textContent=[q.path,q.code,q.reason].filter(Boolean).join(' · ');checkIssues.append(row)}}
   metric('Pages passed',r.pages.filter(p=>p.ok).length+'/'+r.pages.length);metric('Metadata present',r.pages.filter(p=>p.metadata).length+'/'+r.pages.length);metric('Mobile viewport present',r.pages.filter(p=>p.viewport).length+'/'+r.pages.length);if(integer(r.publicHtmlBytes))metric('Rendered HTML total (KiB)',String(Math.ceil(r.publicHtmlBytes/1024)));
   if(r.deliveryOptimization){const o=r.deliveryOptimization;const section=make('section');section.className='studio-pub-stage';section.append(make('h4','Automatic delivery optimization'));const row=(label,n)=>{const line=make('p');line.append(make('span',label),document.createTextNode(': '+n));section.append(line)};row('HTML before → after (bytes)',o.beforeBytes+' → '+o.afterBytes);row('HTML bytes saved',String(o.savedBytes)+(o.beforeBytes?' ('+(100*o.savedBytes/o.beforeBytes).toFixed(2)+'%)':''));row('Unused scripts omitted',String(o.removedScripts));section.append(make('p','Saved source is unchanged. Byte savings are measured before HTTP compression.'));checkMetrics.append(section)}
   const checked=r.pages.filter(p=>p.technical);
   if(checked.length){for(const [copy,key] of [['Internal links checked','links'],['Buttons checked','controls'],['Stylesheet structures checked','stylesheets'],['Script syntax checked','scripts']])metric(copy,String(checked.reduce((sum,p)=>sum+p.technical[key],0)));metric('Responsive CSS rules',checked.filter(p=>p.technical.responsiveCss).length+'/'+r.pages.length)}
   if(r.features.catalog){metric('Catalog items',String(r.catalogItems));metric('Linked catalog photos',String(r.catalogPhotos))}
   for(const code of [...r.issues,...r.warnings]){const li=make('li',issues[code]);li.className=r.issues.includes(code)?'studio-pub-error':'studio-pub-warning';checkIssues.append(li)}
   for(const p of r.pages){const li=make('li');li.textContent=p.path+' · '+t(p.ok?'Passed':issues[p.reason])+(p.metadataAdjusted?' · '+t('Metadata will be prepared on publication'):'');if(!p.ok){li.className='studio-pub-error';const error=make('li');error.textContent=li.textContent;error.className=li.className;checkIssues.append(error)}if(p.technical){for(const code of [...p.technical.issues,...p.technical.warnings]){const detail=make('p',technicalCodes[code]);detail.className=p.technical.issues.includes(code)?'studio-pub-error':'studio-pub-warning';li.append(detail);if(p.technical.issues.includes(code)){const error=make('li');error.textContent=p.path+' · '+t(technicalCodes[code]);error.className='studio-pub-error';checkIssues.append(error)}}}pageRows.append(li)}
  }
  checkIssues.hidden=!checkIssues.children.length;checkMetrics.hidden=!checkMetrics.children.length;
  const d=r?.domain;domainStatus.textContent=d?(d.domain?d.domain+' · ':'')+t(d.stage==='unbound'?'Domain not connected':d.stage==='pending_dns'?'Domain awaiting verification':d.activeUrl?'Domain active according to the saved verification':'Domain ownership verified, hosting not active'):'';
  domainLink.dataset.publishCopy=(d?.activeUrl||d?.managed?.activeUrl)&&state?.published?'Verify domain publication in XSUS Domain':d&&(d.stage!=='unbound'||d.managed&&d.managed.stage!=='unbound')?'Manage domain in XSUS Domain':'Connect domain in XSUS Domain';domainLink.textContent=t(domainLink.dataset.publishCopy);activeLink.hidden=!(state?.published&&d?.activeUrl);if(!activeLink.hidden)activeLink.href=d.activeUrl;else activeLink.removeAttribute('href');
  const m=d?.managed;subdomainStatus.textContent=m?t(m.stage==='unbound'?'Reserve a managed subdomain in XSUS Domain':m.activeUrl?'Managed subdomain hosting verified':'Subdomain reserved; DNS/HTTPS not ready')+(m.domain?' · '+m.domain:''):'';
  subdomainLink.hidden=!(state?.published&&m?.activeUrl);if(!subdomainLink.hidden)subdomainLink.href=m.activeUrl;else subdomainLink.removeAttribute('href');

 }
 const qualityIssues={deep_blocked_target:'Below-fold interactive control is obstructed.',deep_scan_limited:'Below-fold check reached its limit.',deep_unmeasured:'Some below-fold controls could not be measured.',scoped_media_integrity:'Generated illustration integrity failed.',scoped_media_limited:'Illustration measurement reached its limit.',cross_page_transfer_failed:'Cross-page transfer failed: review the sender and receiving fields.',interactive_behavior_failed:'Interactive component behavior failed: review the generated component.',interactive_source_problem:'Interactive component source needs repair.',calculator_behavior_failed:'Calculator behavior failed: review the generated calculation.',calculator_source_problem:'Calculator source needs repair: run Check and propose repairs.',calculator_behavior_inconclusive:'Calculator test inconclusive: review the formula.',behavior_unavailable:'Functional measurement unavailable; no pass recorded.',horizontal_overflow:'Horizontal overflow: review widths and spacing.',browser_errors:'Browser errors: review scripts and resources.',broken_images:'Broken image: review owner-approved photos.',unlabelled_fields:'Unlabelled field: add an accessible label.',semantic_structure:'Page needs one main region and one main heading.',measurement_unavailable:'Measurement unavailable; no pass recorded.',small_controls:'Small controls: consider enlarging tap areas.',clipped_text:'Clipped text: text is cut off.',navigation_failure:'Navigation toggle failed on mobile.',blocked_target:'Interactive control cannot receive pointer input.',hit_scan_limited:'Pointer check reached its limit.',low_contrast:'Low contrast on known solid backgrounds.',visual_scan_limited:'Visual scan reached its limit.'};
 function renderQuality(){
  if(!qualityRequired)return;
  const r=qualityResult,rows=r?.rows??[],passed=rows.filter(x=>x.status==='passed').length,behaviorTotal=rows.reduce((n,x)=>n+(x.behavior?.caseCount??0),0),behaviorPassed=rows.reduce((n,x)=>n+(x.behavior?.passed??0),0),transferTotal=rows.reduce((n,x)=>n+(x.transferChecks??[]).reduce((a,c)=>a+c.caseCount,0),0),transferPassed=rows.reduce((n,x)=>n+(x.transferChecks??[]).reduce((a,c)=>a+c.passed,0),0);
  qualityStatus.textContent=r?t(r.status==='running'?'Browser quality check in progress':r.status==='complete'?(r.passed?'Browser quality check passed':'Browser quality check did not pass. Fix the issues and run it again.'):'Browser quality check incomplete. Run it again.')+' · '+t('Browser checks passed')+': '+passed+'/'+r.total+(behaviorTotal?' · '+t(rows.some(x=>x.behavior?.filters||x.behavior?.components||x.behavior?.programs||x.behavior?.collectionForms)?'Functional tests passed':'Calculator tests passed')+': '+behaviorPassed+'/'+behaviorTotal:'')+(transferTotal?' · '+t('Cross-page tests passed')+': '+transferPassed+'/'+transferTotal:'')+(rows.some(x=>x.warnings?.length)?' · '+t('Visual findings need review.'):''):t('Run the browser quality check for this saved version before publishing.');
  qualityStatus.className=r?.status==='complete'?(r.passed?'studio-pub-ready':'studio-pub-error'):r&&r.status!=='running'?'studio-pub-warning':'';
  renderDesignQuality(document,designQualityBox,r);renderPerformanceAccessibility(document,performanceAccessBox,r);qualityDetails.hidden=!rows.length;qualityRows.replaceChildren();qualityRepairActions.replaceChildren();const repairTargets=[],designTargets=suggestDesignRepairs(rows);
  for(const path of [...new Set(rows.map(x=>x.path))]){
   const pageRows=rows.filter(x=>x.path===path),li=make('li');li.textContent=path+' · '+pageRows.filter(x=>x.status==='passed').length+'/'+qualityDevices.length;
   for(const row of pageRows){const detail=make('p');detail.textContent=t(row.device)+' · '+row.width+' px · '+(row.status==='passed'?t('Passed'):(row.issues??[]).map(k=>t(qualityIssues[k])).join(' '))+(row.evidence?' · '+row.evidence.width+' / '+row.evidence.scrollWidth+' px':'')+(row.behavior?.caseCount?' · '+t((row.behavior.filters||row.behavior.components||row.behavior.programs||row.behavior.collectionForms)?'Functional tests passed':'Calculator tests passed')+': '+row.behavior.passed+'/'+row.behavior.caseCount:'')+(row.transferChecks?.length?' · '+row.transferChecks.map(c=>c.path+': '+t('Cross-page tests passed')+' '+c.passed+'/'+c.caseCount+(c.failures.length?' ('+c.failures.join(', ')+')':'')).join(' · '):'')+(row.behavior?.businessCases?' · '+t('Business workflow checks')+': '+row.behavior.businessCases:'')+(row.behavior?.componentFailures?.length?' · '+row.behavior.componentFailures.join(', '):'')+(row.warnings?.length?' · '+row.warnings.map(k=>t(qualityIssues[k])).join(' '):'');if(row.status!=='passed')detail.className='studio-pub-error';li.append(detail);const design=designQualityRow(document,row.evidence);if(design)li.append(design);const perf=performanceAccessibilityRow(document,row.evidence);if(perf)li.append(perf);
    const v=row.evidence?.visual;if(v){const line=make('p');line.textContent=t('Contrast checks')+': '+(v.contrastChecked-v.contrastIssues)+'/'+v.contrastChecked+' · '+t('Uncertain contrast')+': '+v.contrastUncertain+' · '+t('Clipped text')+': '+v.clippedText+' · '+t('Small touch targets')+': '+v.smallTargets+'/'+v.targetsChecked+' · '+t('Navigation checks')+': '+(v.navigationChecks-v.navigationFailures)+'/'+v.navigationChecks;li.append(line);if(v.hitChecked!==undefined){const hit=make('p');hit.textContent=t('Pointer checks')+': '+v.hitChecked+' · '+t('Blocked controls')+': '+v.hitBlocked+' · '+t('Unmeasured controls')+': '+v.hitUncertain;li.append(hit)}}
   }
   const kinds=[];
   if(pageRows.some(x=>x.issues?.includes('horizontal_overflow')))kinds.push('overflow');
   if(pageRows.some(x=>x.evidence?.visual?.clippedText))kinds.push('clipping');
   if(pageRows.some(x=>x.evidence?.visual?.smallTargets))kinds.push('targets');
   if(pageRows.some(x=>x.evidence?.visual?.navigationFailures))kinds.push('navigation');
   if(kinds.length)repairTargets.push({path,kinds});
   qualityRows.append(li);
  }
  const current=app.workspace.snapshot();
  if((designTargets.length||repairTargets.length)&&typeof onVisualRepair==='function'&&r?.status==='complete'&&r.id===current.id&&r.signature===signature(input())&&!current.dirty&&!current.proposal&&!current.busy&&!hasDraft()&&!isBlocked()){
   const paired=designTargets.length>0,selected=paired?designTargets:repairTargets;const fix=make('button',paired?'Improve measured design':'Propose visual repairs');fix.type='button';
   fix.addEventListener('click',()=>{const now=app.workspace.snapshot();if(disposed||isBlocked()||now.busy||now.dirty||now.proposal||hasDraft()||qualityResult!==r||r.id!==now.id||r.signature!==signature(input()))return;
    const action=paired?'Improve design quality':'Repair visual issues';const command=selected.length===1?action+' on page "'+selected[0].path+'": '+selected[0].kinds.join(', ')+'.':action+': '+selected.map(t=>'"'+t.path+'": '+t.kinds.join(', ')).join('; ')+'.';onVisualRepair(command)});
   qualityRepairActions.append(fix,make('p',paired?'The suggested repairs will be compared with the saved design on all three devices before approval.':'Only known layout corrections are proposed; review contrast and unsupported issues separately.'));
  }
 }
 async function preflight(){
  const s=app.workspace.snapshot();if(disposed||busy||checkBusy||!state||!ops||!s.id||s.busy||s.dirty||s.proposal||hasDraft()||isBlocked()||!root.open)return;
  const request=input(s),seq=++checkSeq,gen=epoch;report=null;checkError=false;checkBusy=true;needsCheck=false;approve.checked=false;render();
  try{if(typeof app.publication.check!=='function')throw Error('Publication check unavailable');const result=checkResult(await app.publication.check(s.id,request),s.id,request,typeof app.publication.verifyPublicRelease==='function');if(!disposed&&gen===epoch&&seq===checkSeq&&signature(input())===signature(request))report={result,ready:result.ready,signature:signature(request)}}
  catch{if(!disposed&&gen===epoch&&seq===checkSeq)checkError=true}
  finally{if(!disposed&&gen===epoch&&seq===checkSeq){checkBusy=false;render()}}
 }
 const setStatus=k=>{statusKey=k;status.textContent=t(k)};
 const clear=()=>{developmentRun=null;cancelPendingSmart();smartRun=null;invalidate();publicProof=null;publicResult=null;publicBusy=false;publicError=false;state=null;ops=null;approve.checked=catalog.checked=orders.checked=indexing.checked=false;link.hidden=sitemap.hidden=true;link.removeAttribute('href');sitemap.removeAttribute('href')};
 function render(){
  if(disposed)return;const s=app.workspace.snapshot(),next=s.id?s.id+':'+s.revision:null;
  if(next!==key){key=next;epoch++;busy=false;clear();setStatus('');if(root.open&&key)void load()}
  root.hidden=!s.id;
  domainLink.hidden=!s.id||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s.id);if(!domainLink.hidden)domainLink.href='domain.html?project='+encodeURIComponent(s.id)+'#connect-website';else domainLink.removeAttribute('href');sslLink.hidden=domainLink.hidden;if(!sslLink.hidden)sslLink.href='domain.html?project='+encodeURIComponent(s.id)+'#connect-website';else sslLink.removeAttribute('href');
  const unsaved=s.dirty||!!s.proposal||hasDraft();if(unsaved&&!priorDraft)invalidate();priorDraft=unsaved;const blocked=busy||s.busy||unsaved||isBlocked();if((unsaved||isBlocked()||s.busy)&&smartRun&&['checking','browser','commit-pending'].includes(smartRun.stage)){cancelPendingSmart();qualityAudit?.reset();qualityResult=null}const smartLock=smartActive();
  refresh.disabled=busy||checkBusy||smartLock||!s.id;approve.disabled=blocked||checkBusy||smartLock||!state||!ops||!verified()||!qualityVerified();const optionsDisabled=blocked||smartLock||!state||!ops;catalog.disabled=optionsDisabled||!ops?.features.catalog;indexing.disabled=optionsDisabled;const allowsOrders=!Object.entries(s.source?.files??{}).some(([p,v])=>p.endsWith('.html')&&/<body\b[^>]*\bdata-xs-disabled-features="[^"]*\borders\b[^"]*"[^>]*>/i.test(v));orders.disabled=optionsDisabled||!ops?.features.catalog||!catalog.checked||!allowsOrders;if(!catalog.checked||!allowsOrders)orders.checked=false;ordersLabel.hidden=!ops?.features.catalog||!allowsOrders;orderStatus.textContent=state?.published?t(state.features?.orders===true?'Order requests enabled (no payment)':'Order requests disabled'):'';
  smartBox.hidden=!smartRequired;smartButton.disabled=blocked||checkBusy||smartLock||!state||!ops||!qualityAudit||!report?.result?.domain||report.signature!==signature(input())||qualityResult?.status==='running';
  smartCancel.hidden=!smartRun||!['checking','browser','commit-pending'].includes(smartRun.stage);
  smartSummary.textContent=state&&ops?[t(state.published?'Replace existing public release':'Publish as a new public website'),t('Saved version')+' '+s.revision,catalog.checked?t('Catalog items')+': '+ops.catalog.length:t('Catalog excluded'),t(indexing.checked?'Indexing allowed':'Indexing off'),report?.result?.domain?.activeUrl??'',report?.result?.domain?.managed?.activeUrl??''].filter(Boolean).join(' · '):'';
  const smartMessages={checking:'Smart publishing: checking saved source and backend…',browser:'Smart publishing: checking all pages on three devices…','commit-pending':'Smart publishing: checking all pages on three devices…',committing:'Smart publishing: committing the approved version…',verifying:'Smart publishing: verifying public routes…',verified:'Smart publishing completed. Public routes verified.',blocked:'Smart publishing stopped before publication. Review the checks.',cancelled:'Smart publishing cancelled before publication.',uncertain:'Publication not confirmed. Refresh the actual status before trying again.','published-unverified':'Published, but public route verification is incomplete.'};
  smartStatus.textContent=smartRun?t(smartMessages[smartRun.stage]):'';smartStatus.className=smartRun?.stage==='verified'?'studio-pub-ready':['blocked','uncertain','published-unverified'].includes(smartRun?.stage)?'studio-pub-error':'';
  previewButton.disabled=blocked||smartLock||checkBusy||!state||!ops||!verified()||typeof app.publication.preview!=='function';
  qualityButton.disabled=blocked||smartLock||checkBusy||!state||!ops||!verified()||qualityResult?.status==='running';
  cycleButton.hidden=cycleNote.hidden=!qualityRequired;if(unsaved&&developmentRun&&developmentRun.stage!=='repair')developmentRun.stage='blocked';cycleButton.disabled=blocked||smartLock||checkBusy||!state||!ops||!qualityAudit||qualityResult?.status==='running'||developmentRun?.stage==='checking';
  cycleStatus.hidden=!developmentRun;if(developmentRun){
   const stage=developmentRun.stage,result=qualityResult;
   const passed=stage==='browser'&&result?.status==='complete'&&result.passed&&result.signature===developmentRun.signature;
   const failed=stage==='browser'&&result&&result.status!=='running'&&!passed;
   cycleStatus.textContent=t(passed?'Development cycle passed. Review before publishing.':failed||stage==='blocked'?'Development cycle stopped. No changes were saved.':stage==='checking'?'Development cycle: checking saved source…':stage==='repair'?'Development cycle: known repair requested. Review the independently tested proposal.':'Development cycle: testing all pages in the browser…');
  }
  publish.disabled=blocked||smartLock||checkBusy||!state||!ops||!verified()||!qualityVerified()||!approve.checked;
  unpublish.disabled=busy||smartLock||isBlocked()||!state?.published;unpublish.hidden=!state?.published;
  info.textContent=state?(state.published?t('Published version')+' '+state.sourceRevision+' · '+t('Saved version')+' '+s.revision+(state.sourceRevision!==s.revision?' · '+t('Draft changes stay private until you publish again.'):''):t('Not published')):'';
  if(state?.published&&state.features?.booking&&ops&&((state.bookingTimeZone??'UTC')!==(ops.bookingTimeZone??'UTC')||JSON.stringify(state.bookingSchedule??defaultSchedule())!==JSON.stringify(ops.bookingSchedule??defaultSchedule())))info.textContent+=' · '+t('Booking settings changed; publish again to update the public reservation form.');
  if(state?.published&&state.features?.catalog&&ops&&state.operationsRevision!==ops.revision)info.textContent+=' · '+t('Business data changed; publish again to approve updated catalog content.');
  catalogLabel.hidden=!ops?.features.catalog;
  const eventCount=ops?.communityFeatures?.events&&Array.isArray(ops.community?.events)?ops.community.events.length:null,hasSupport=ops?.communityFeatures?.support&&ops.community?.support!==null&&ops.community?.support!==undefined;
  communityNote.hidden=eventCount===null&&!hasSupport;
  if(state?.published&&!communityNote.hidden&&state.operationsRevision!==ops.revision)info.textContent+=' · '+t('Managed content changed; publish again to update the public website.');
  features.textContent=ops?[ops.features.contact?t('Contact requests'):null,ops.features.booking?(ops.capacity===null?t('Configure booking capacity in Business dashboard first.'):t('Reservation requests')+' ('+(ops.bookingTimeZone??'UTC')+' · '+scheduleDisplay(ops.bookingSchedule??defaultSchedule(),document.documentElement.lang||'en')+')'):null,ops.features.catalog?t('Catalog items')+': '+ops.catalog.length:null,eventCount!==null?t('Managed events')+': '+eventCount:null,hasSupport?t('Owner-reported donation totals'):null].filter(Boolean).join(' · '):'';
  link.hidden=!state?.published;if(state?.published)link.href=app.publication.url(s.id,state.path);else link.removeAttribute('href');
  indexStatus.textContent=state?.published?t(state.indexable===true?'Search indexing permitted; discovery is not guaranteed.':state.indexable===false?'Search indexing not permitted.':'Search indexing not configured for this publication.'):'';
  const expectedSitemap='/sites/'+s.id+'/sitemap.xml';sitemap.hidden=!(state?.published&&state.indexable===true&&state.sitemapPath===expectedSitemap);
  if(!sitemap.hidden)sitemap.href=new URL('sitemap.xml',app.publication.url(s.id,state.path)).href;else sitemap.removeAttribute('href');
  publicVerify.hidden=!state?.published||typeof app.publication.verifyPublicRelease!=='function';publicVerify.disabled=blocked||smartLock||publicBusy||!publicProof;publicVerifyStatus.hidden=!state?.published;publicVerifyRows.replaceChildren();
  publicVerifyStatus.textContent=!state?.published?'':publicBusy?t('Checking public routes without signing in…'):publicResult?(t(publicResult.passed===publicResult.total?'Public routes verified':'Published, but public route verification is incomplete. Retry verification.')+' · '+publicResult.passed+'/'+publicResult.total):publicError?t('Published, but public route verification is incomplete. Retry verification.'):t(publicProof?'Saved release passed server checks. Verify public routes.':'This publication predates release verification. Publish again to obtain current evidence.');
  if(publicResult)for(const r of publicResult.rows){const li=make('li');li.textContent=r.path+' · '+(r.passed?t('Passed'):r.reason==='not-checked'?t('Not checked'):r.reason);if(!r.passed)li.className='studio-pub-error';publicVerifyRows.append(li)}
  checked();renderQuality();renderErrorIntelligence(document,errorPanel,{source:report?.result?.errorIntelligence,publication:report?.result,browser:qualityResult});
  const diagnosis=report?.result?.errorIntelligence;
  if(diagnosis?.complete&&diagnosis.findings.some(f=>f.stage==='source'&&knownRepair.has(f.code))&&typeof onVisualRepair==='function'&&!blocked&&!checkBusy&&report.signature===signature(input())){
   const expected=report,fix=make('button','Repair and retest');fix.type='button';
   fix.addEventListener('click',()=>{const now=app.workspace.snapshot();if(disposed||isBlocked()||now.busy||now.dirty||now.proposal||hasDraft()||report!==expected||signature(input())!==expected.signature)return;onVisualRepair('Check and repair website errors')});
   errorPanel.append(fix,make('p','The repair candidate will be checked before approval. Your saved version stays unchanged.'));
  }
  if(root.open&&needsCheck&&state&&ops&&!blocked&&!smartLock&&!checkBusy)void preflight();
 }
 async function load(){
  const s=app.workspace.snapshot();if(disposed||busy||!s.id)return;const generation=++epoch;busy=true;clear();setStatus('Loading publication…');render();
  try{const [current,data]=await Promise.all([app.publication.get(s.id),app.operations.get(s.id)]);if(disposed||epoch!==generation)return;
   if(typeof current?.published!=='boolean'||(current.published&&(!Number.isSafeInteger(current.sourceRevision)||typeof current.release!=='string'))||!data?.features||!Array.isArray(data.catalog)||(data.bookingTimeZone!==undefined&&!validZone(data.bookingTimeZone))||(data.bookingSchedule!==undefined&&!validSchedule(data.bookingSchedule))||data.sourceRevision!==s.revision||!Number.isSafeInteger(data.revision))throw Error('Invalid publication response');
   if(current.published)app.publication.url(s.id,current.path);
   publicProof=checkedReleaseVerification(current,s.id);state=current;ops=data;catalog.checked=current.features?.catalog===true;orders.checked=current.features?.orders===true;indexing.checked=current.indexable===true;setStatus('');
  }catch{if(!disposed&&epoch===generation)setStatus('Publication failed. Check the saved source and refresh.')}
  finally{if(!disposed&&epoch===generation){busy=false;render()}}
 }
 async function verifyLive(all=false){
  const s=app.workspace.snapshot();if(disposed||publicBusy||!state?.published||!publicProof||typeof app.publication.verifyPublicRelease!=='function')return false;
  const gen=epoch,current=state;let prior=publicResult?.passed<publicResult?.total?publicResult:null;publicBusy=true;publicResult=null;publicError=false;render();
  try{
   for(let batch=0;batch<(all?3:1);batch++){
    const result=await app.publication.verifyPublicRelease(s.id,current,prior);if(disposed||gen!==epoch||state?.release!==current.release)return false;
    if(!result||result.projectId!==s.id||result.release!==current.release||result.sourceRevision!==current.sourceRevision||result.total!==publicProof.paths.length||!Array.isArray(result.rows)||result.rows.length!==result.total||new Set(result.rows.map(r=>r.path)).size!==result.total||result.rows.some(r=>!publicProof.paths.includes(r.path)||typeof r.passed!=='boolean'||!r.passed&&typeof r.reason!=='string')||result.passed!==result.rows.filter(r=>r.passed).length)throw Error('Invalid route verification');
    publicResult=result;const continueAll=all&&result.passed<result.total&&result.rows.every(r=>r.passed||r.reason==='not-checked')&&result.passed>(prior?.passed??0);prior=result;
    if(!continueAll)break;render();
   }
   const ok=publicResult?.passed===publicResult?.total;if(ok&&smartRun?.stage==='published-unverified'&&matchesSmartRelease(current,smartRun))smartRun.stage='verified';setStatus(ok?'Publication verified.':'Published, but public route verification is incomplete. Retry verification.');return ok;
  }catch{if(!disposed&&gen===epoch){publicError=true;setStatus('Published, but public route verification is incomplete. Retry verification.')}return false}
  finally{if(!disposed&&gen===epoch){publicBusy=false;render()}}
 }
 publicVerify.addEventListener('click',()=>void verifyLive());
 async function commitSmart(r,result){
  if(r.stage!=='commit-pending'||!smartScopeCurrent(r)||!checkedSmartBrowser(result,r)){if(smartRun===r){r.stage='cancelled';render()}return}
  r.stage='committing';busy=true;const gen=++epoch;r.epoch=gen;render();
  const valid=state=>matchesSmartRelease(state,r)&&!!checkedReleaseVerification(state,r.id);
  let committed=null,explicitFailure=false;
  try{
   const next=await app.publication.mutate(r.id,{...r.request,action:'smart-publish',approved:true,smartPublicationId:r.ticket.id,smartPreviewReceipt:result.smartPreviewReceipt});
   if(valid(next))committed=next;
  }catch(e){explicitFailure=[400,409,422].includes(e?.status)}
  if(disposed||smartRun!==r||gen!==epoch)return;
  // A lost response must not trigger a second publication. Reconcile exact
  // persisted intent evidence before deciding whether the release exists.
  if(!committed){try{const observed=await app.publication.get(r.id);if(disposed||smartRun!==r||gen!==epoch)return;if(valid(observed))committed=observed;else if(observed?.published!==undefined&&(observed.release??null)===r.request.expectedRelease)r.stage=explicitFailure?'blocked':'uncertain'}catch{}}
  if(!committed){if(r.stage==='committing')r.stage='uncertain';busy=false;render();return}
  state=committed;publicProof=checkedReleaseVerification(committed,r.id);publicResult=null;publicError=false;approve.checked=false;catalog.checked=state.features?.catalog===true;orders.checked=state.features?.orders===true;indexing.checked=state.indexable===true;
  r.stage='verifying';needsCheck=true;report=null;busy=false;render();const ok=await verifyLive(true);if(!disposed&&smartRun===r&&gen===epoch){r.stage=ok?'verified':'published-unverified';render()}
 }
 smartButton.addEventListener('click',async()=>{
  if(smartButton.disabled||!smartRequired||disposed)return;
  const s=app.workspace.snapshot(),request=input(s),domainBefore=JSON.stringify(report.result.domain);invalidate();needsCheck=false;
  const r={id:s.id,request,signature:signature(request),epoch,stage:'checking',domainBefore};smartRun=r;checkBusy=true;render();
  try{
   const checked=checkResult(await app.publication.check(r.id,{...request,smartPublish:true}),r.id,request,true);
   if(!smartScopeCurrent(r)||r.stage!=='checking')return;
   report={result:checked,ready:checked.ready,signature:r.signature};
   if(!checked.ready||JSON.stringify(checked.domain)!==r.domainBefore){r.stage='blocked';return}
   r.ticket=checkedSmartTicket(checked.smartPublication,r.id,request,checked.pages.map(p=>p.path));if(await sourceDigest(s.source.files)!==r.ticket.sourceDigest)throw Error('Smart publication source changed');if(!smartScopeCurrent(r)||r.stage!=='checking')return;r.auditInput={...request,smartPublicationId:r.ticket.id};r.stage='browser';
   qualityAudit.start({id:r.id,input:r.auditInput,pages:r.ticket.paths});
  }catch{if(smartRun===r&&r.stage!=='cancelled'){r.stage='blocked';checkError=!report}}
  finally{if(smartRun===r&&r.epoch===epoch){checkBusy=false;render()}}
 });
 smartCancel.addEventListener('click',()=>{if(cancelPendingSmart()){qualityAudit?.reset();qualityResult=null;checkBusy=false;needsCheck=!report;render()}});
  async function mutate(action){
  const s=app.workspace.snapshot();if(disposed||busy||isBlocked()||!state||!s.id||action==='publish'&&(s.busy||s.dirty||s.proposal||hasDraft()||!approve.checked||!ops||!verified()||!qualityVerified()))return;
  const generation=++epoch;busy=true;invalidate();setStatus('Saving publication…');render();
  try{const result=await app.publication.mutate(s.id,{action,expectedRelease:state.release??null,...(action==='publish'?{approved:true,includeCatalog:catalog.checked,...(orders.checked?{includeOrders:true}:{}),indexable:indexing.checked,sourceRevision:s.revision,operationsRevision:ops.revision}:{})});
   if(disposed||epoch!==generation)return;
   if(result?.published!==(action==='publish')||typeof result.release!=='string'||action==='publish'&&result.sourceRevision!==s.revision)throw Error('Invalid publication response');
   if(result.published)app.publication.url(s.id,result.path);
   publicProof=checkedReleaseVerification(result,s.id);publicResult=null;publicError=false;state=result;smartRun=null;approve.checked=false;catalog.checked=result.features?.catalog===true;orders.checked=result.features?.orders===true;indexing.checked=result.indexable===true;setStatus(result.published?(typeof app.publication.verifyPublicRelease==='function'?(publicProof?'Saved release passed server checks. Verify public routes.':'This publication predates release verification. Publish again to obtain current evidence.'):'Publication verified.'):'Website is no longer public.');
  }catch(e){if(!disposed&&epoch===generation){clear();setStatus(['Catalog image not found','Catalog image quota exceeded'].includes(e?.code)?'Catalog photo unavailable or too large. Refresh and review the catalog.':e?.status===409?'Data changed. Refresh and review before publishing.':e?.code==='Backend publication verification failed'?'Backend verification failed or is inconclusive. No publication allowed.':e?.code==='Unsupported public source'?'Unsupported public source. Review custom markup.':'Publication failed. Check the saved source and refresh.')}}
  finally{if(!disposed&&epoch===generation){busy=false;render();if(action==='publish'&&state?.published&&publicProof)void verifyLive()}}
 }
 cycleButton.addEventListener('click',async()=>{
  if(cycleButton.disabled||disposed||!qualityAudit)return;
  const s=app.workspace.snapshot(),request=input(s),scope={id:s.id,signature:signature(request),stage:'checking'};developmentRun=scope;qualityAudit.reset();qualityResult=null;approve.checked=false;render();
  await preflight();
  const now=app.workspace.snapshot();if(disposed||developmentRun!==scope||now.id!==scope.id||now.revision!==request.sourceRevision||signature(input())!==scope.signature||now.dirty||now.proposal||now.busy||hasDraft()||isBlocked()){if(developmentRun===scope){scope.stage='blocked';render()}return}
  if(verified()){
   scope.stage='browser';try{qualityAudit.start({id:scope.id,input:request,pages:report.result.pages.filter(p=>p.ok).map(p=>p.path)})}catch{scope.stage='blocked'}render();return;
  }
  const diagnosis=report?.result?.errorIntelligence;
  if(report?.signature===scope.signature&&diagnosis?.complete&&!diagnosis.truncated&&!diagnosis.findings.some(f=>f.stage==='planning')&&diagnosis.findings.some(f=>f.stage==='source'&&knownRepair.has(f.code))&&typeof onVisualRepair==='function'){
   scope.stage='repair';render();onVisualRepair('Check and repair website errors');return;
  }
  scope.stage='blocked';render();
 });
 qualityButton.addEventListener('click',()=>{if(!qualityAudit||qualityButton.disabled||!verified())return;try{approve.checked=false;qualityAudit.start({id:app.workspace.snapshot().id,input:input(),pages:report.result.pages.filter(p=>p.ok).map(p=>p.path)})}catch{setStatus('Browser check unavailable')}});
 previewButton.addEventListener('click',()=>{if(previewButton.disabled||!verified())return;try{realPreview.open({id:app.workspace.snapshot().id,input:input(),pages:report.result.pages.filter(p=>p.ok).map(p=>p.path)})}catch{setStatus('Preview unavailable. Refresh publication checks.')}});
 root.addEventListener('toggle',()=>{if(root.open){if(!smartActive())void load()}else if(cancelPendingSmart()){qualityAudit?.reset();qualityResult=null;checkBusy=false;render()}});refresh.addEventListener('click',load);approve.addEventListener('change',render);const choose=()=>{developmentRun=null;if(!catalog.checked)orders.checked=false;invalidate();render()};catalog.addEventListener('change',choose);indexing.addEventListener('change',choose);orders.addEventListener('change',choose);publish.addEventListener('click',()=>mutate('publish'));unpublish.addEventListener('click',()=>mutate('unpublish'));
 const off=app.workspace.subscribe(render);render();
 return {render,refresh(){if(root.open)void load()},translate(){for(const e of root.querySelectorAll('[data-publish-copy]'))e.textContent=t(e.dataset.publishCopy);setStatus(statusKey);realPreview.translate();qualityAudit?.translate();render()},dispose(){disposed=true;epoch++;realPreview.dispose();qualityAudit?.dispose();off();root.remove()}};
}
