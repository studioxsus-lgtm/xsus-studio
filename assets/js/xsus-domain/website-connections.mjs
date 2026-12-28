import {checkedSecurityAudit} from './security-audit-contract.mjs?v=19';
import {checkedManagedSubdomain,checkedHostingRenewal,validSubdomainLabel,suggestSubdomainLabel,managedBase} from './managed-subdomain-contract.mjs?v=20';
import {checkedDomainPublication,checkedDomainReleaseBatch} from './domain-release-view.mjs?v=17';
import {createSessionAdapter} from '../xsus-web/workspace/auth-session.mjs?v=8';
import {projectPreferences} from '../xsus-web/workspace/project-preferences.mjs';
import {createWebClient} from '../xsus-web/workspace/browser-client.mjs?v=133';
const L={
 'Automatic hosting renewal':['Rinovim automatik i hostimit','Renouvellement automatique de l’hébergement'],
 'Enabled after verified activation':['Aktiv pas verifikimit të lidhjes','Activé après vérification de la connexion'],
 'Not enabled; verify and activate first':['Jo aktiv; verifiko dhe aktivizo fillimisht','Non activé ; vérifiez et activez d’abord'],
 'Next check':['Kontrolli i ardhshëm','Prochain contrôle'],
 'Last check':['Kontrolli i fundit','Dernier contrôle'],
 'Route proof valid until':['Prova e lidhjes vlen deri','Preuve de routage valide jusqu’au'],
 'Consecutive failed checks':['Kontrolle të dështuara radhazi','Contrôles consécutifs échoués'],
 'Retry scheduled; an expired proof cannot serve the site.':['Riprova është planifikuar; prova e skaduar nuk lejon shërbimin e website-it.','Nouvel essai planifié ; une preuve expirée ne permet pas de servir le site.'],
 'Owner approval is required after TXT verification is lost.':['Kërkohet miratimi i pronarit pas humbjes së verifikimit TXT.','L’accord du propriétaire est requis après la perte de la vérification TXT.'],
 'SSL & Security':['SSL dhe siguria','SSL et sécurité'],
 'Check the real HTTPS certificate, HTTP redirect and security headers. Private drafts are never published by this check.':['Kontrollo certifikatën reale HTTPS, ridrejtimin HTTP dhe mbrojtjen e faqeve. Projektet private nuk publikohen nga ky kontroll.','Vérifiez le certificat HTTPS réel, la redirection HTTP et les en-têtes de sécurité. Ce contrôle ne publie jamais les projets privés.'],
 'Security target':['Adresa për kontroll sigurie','Adresse à contrôler'],
 'Standard XSUS hosting':['Hostimi standard XSUS','Hébergement standard XSUS'],
 'Custom domain':['Domen i personalizuar','Domaine personnalisé'],
 'Managed subdomain':['Nëndomen XSUS','Sous-domaine XSUS'],
 'Check SSL and security':['Kontrollo SSL dhe sigurinë','Vérifier SSL et sécurité'],
 'Checking live transport and security headers…':['Po kontrollohet transporti real dhe siguria…','Vérification du transport en direct et de la sécurité…'],
 'Security audit passed':['Kontrolli i sigurisë kaloi','Contrôle de sécurité réussi'],
 'Transport verified; no public release checked.':['Transporti u verifikua; asnjë version publik nuk u kontrollua.','Transport vérifié ; aucune version publique contrôlée.'],
 'Security audit incomplete':['Kontrolli i sigurisë nuk përfundoi','Contrôle de sécurité incomplet'],
 'Certificate issuer':['Lëshuesi i certifikatës','Émetteur du certificat'],
 'Certificate expires':['Certifikata skadon','Expiration du certificat'],
 'Certificate expires within 14 days.':['Certifikata skadon brenda 14 ditëve.','Le certificat expire dans moins de 14 jours.'],
 'Trusted HTTPS certificate':['Certifikatë HTTPS e besuar','Certificat HTTPS approuvé'],
 'HTTP redirects to HTTPS':['HTTP ridrejtohet në HTTPS','HTTP redirige vers HTTPS'],
 'Strict HTTPS transport (HSTS)':['Transport i detyruar HTTPS (HSTS)','Transport HTTPS strict (HSTS)'],
 'Security checks on published pages':['Kontrollet e sigurisë në faqet publike','Contrôles de sécurité des pages publiques'],
 'Not passed':['Nuk kaloi','Non réussi'],
 'HTTP status':['Statusi HTTP','Statut HTTP'],
 'HTML response':['Përgjigje HTML','Réponse HTML'],
 'Exact published release':['Versioni i saktë i publikuar','Version publiée exacte'],
 'Content Security Policy':['Politika e sigurisë së përmbajtjes','Politique de sécurité du contenu'],
 'Frame protection':['Mbrojtje nga vendosja në iframe','Protection contre l’encadrement'],
 'MIME protection':['Mbrojtje MIME','Protection MIME'],
 'Referrer protection':['Mbrojtje e referuesit','Protection du référent'],
 'Sensitive browser permissions blocked':['Lejet e ndjeshme të shfletuesit të bllokuara','Permissions sensibles du navigateur bloquées'],
 'No-store cache policy':['Politika e mosruajtjes në cache','Politique de cache no-store'],
 'Search indexing policy':['Politika e indeksimit','Politique d’indexation'],
 'TLS validation failed':['Verifikimi TLS dështoi','Échec de la validation TLS'],
 'HTTP redirect not verified':['Ridrejtimi HTTP nuk u verifikua','Redirection HTTP non vérifiée'],
 'HSTS header missing':['Mungon mbrojtja HSTS','En-tête HSTS manquant'],
 'HTTPS not available':['HTTPS nuk është i disponueshëm','HTTPS indisponible'],
 'XSUS managed subdomain':['Nëndomen i menaxhuar nga XSUS','Sous-domaine géré par XSUS'],
 'Reserve a unique XSUS address. A reserved name is not a live website until hosting is verified and the project is published.':['Rezervo një adresë unike XSUS. Emri i rezervuar nuk është website aktiv pa verifikim të hostimit dhe publikim të projektit.','Réservez une adresse XSUS unique. Un nom réservé ne devient un site actif qu’après vérification de l’hébergement et publication du projet.'],
 'Subdomain name':['Emri i nëndomenit','Nom du sous-domaine'],
 'Reserve subdomain':['Rezervo nëndomenin','Réserver le sous-domaine'],
 'No managed subdomain reserved':['Asnjë nëndomen i rezervuar','Aucun sous-domaine réservé'],
 'Subdomain reserved; hosting verification pending':['Nëndomeni u rezervua; verifikimi i hostimit në pritje','Sous-domaine réservé ; vérification de l’hébergement en attente'],
 'Subdomain hosting verified':['Hostimi i nëndomenit u verifikua','Hébergement du sous-domaine vérifié'],
 'Subdomain needs renewed verification':['Nëndomeni kërkon rikonfirmim','Le sous-domaine doit être revérifié'],
 'Verify and activate subdomain':['Verifiko dhe aktivizo nëndomenin','Vérifier et activer le sous-domaine'],
 'This button approves routing the verified address to this project. A private project stays private. No DNS records or paid services are changed.':['Ky buton miraton lidhjen e adresës së verifikuar me këtë projekt. Projekti privat mbetet privat. Nuk ndryshohen rekordet DNS ose shërbimet me pagesë.','Ce bouton approuve le routage de l’adresse vérifiée vers ce projet. Un projet privé reste privé. Aucun DNS ni service payant n’est modifié.'],
 'Hosting administrator must configure the platform wildcard DNS and TLS before a managed address can become active.':['Administratori duhet të konfigurojë wildcard DNS dhe TLS të platformës përpara aktivizimit të adresës.','L’administrateur doit configurer le DNS wildcard et TLS de la plateforme avant l’activation.'],
 'Open managed subdomain':['Hap nëndomenin XSUS','Ouvrir le sous-domaine XSUS'],
 'Verify public pages on this subdomain':['Verifiko faqet publike në këtë nëndomen','Vérifier les pages publiques sur ce sous-domaine'],
 'Release subdomain':['Liro nëndomenin','Libérer le sous-domaine'],
 'Releasing stops this route. A previously activated name cannot be reassigned to another project.':['Lirimi ndalon këtë lidhje. Një emër i aktivizuar më parë nuk i kalon një projekti tjetër.','La libération arrête cette route. Un nom précédemment activé ne peut être attribué à un autre projet.'],
 'Subdomain already reserved':['Nëndomeni është rezervuar tashmë','Sous-domaine déjà réservé'],
 'Invalid or reserved subdomain name.':['Emër nëndomeni i pavlefshëm ose i rezervuar.','Nom de sous-domaine invalide ou réservé.'],
 'Subdomain released.':['Nëndomeni u lirua.','Sous-domaine libéré.'],
 'Subdomain saved.':['Nëndomeni u ruajt.','Sous-domaine enregistré.'],
 'Subdomain operation failed. Refresh and retry.':['Veprimi i nëndomenit dështoi. Rifresko dhe riprovo.','Échec de l’opération du sous-domaine. Actualisez et réessayez.'],
 'Subdomain release verified':['Versioni publik në nëndomen u verifikua','Version publique du sous-domaine vérifiée'],
 'Subdomain release verification incomplete':['Verifikimi i versionit në nëndomen nuk përfundoi','Vérification de la version du sous-domaine incomplète'],
 'Linked project unavailable. Select another project explicitly.':['Projekti i lidhur nuk është i disponueshëm. Zgjidh vetë një projekt tjetër.','Le projet lié est indisponible. Sélectionnez explicitement un autre projet.'],
 'Select a website project':['Zgjidh një projekt website-i','Sélectionner un projet de site'],
 'Website publication':['Publikimi i website-it','Publication du site'],
 'Saved project is private.':['Projekti i ruajtur është privat.','Le projet enregistré est privé.'],
 'Published version':['Versioni i publikuar','Version publiée'],
 'Open standard public website':['Hap website-in publik standard','Ouvrir le site public standard'],
 'Open this project in XSUS Web':['Hap këtë projekt në XSUS Web','Ouvrir ce projet dans XSUS Web'],
 'Domain connected; actual public release not checked yet.':['Domeni është lidhur; versioni publik ende nuk është kontrolluar.','Domaine relié ; la version publique n’a pas encore été contrôlée.'],
 'Publish or republish a verified version in XSUS Web to check the custom domain.':['Publiko ose ripubliko një version të verifikuar në XSUS Web për të kontrolluar domenin.','Publiez ou republiez une version vérifiée dans XSUS Web pour contrôler le domaine.'],
 'Verify public pages on this domain':['Verifiko faqet publike në këtë domen','Vérifier les pages publiques sur ce domaine'],
 'Checking HTTPS and the exact published version…':['Po kontrollohet HTTPS dhe versioni i saktë i publikuar…','Vérification HTTPS et de la version publiée exacte…'],
 'Domain release verified':['Versioni publik në domen u verifikua','Version publique du domaine vérifiée'],
 'Domain release verification incomplete':['Verifikimi i versionit në domen nuk përfundoi','Vérification de la version du domaine incomplète'],
 'Publication changed. Refresh and check again.':['Publikimi ndryshoi. Rifresko dhe kontrollo përsëri.','Publication modifiée. Actualisez et contrôlez à nouveau.'],
 'Passed':['Kaloi','Réussi'],
 'Not checked':['Pa kontrolluar','Non contrôlé'],
 'Wrong published version':['Version i gabuar i publikuar','Mauvaise version publiée'],
 'DNS unavailable or unsafe':['DNS i padisponueshëm ose i pasigurt','DNS indisponible ou non sûr'],
 'HTTPS or connection unavailable':['HTTPS ose lidhja nuk është gati','HTTPS ou connexion indisponible'],
 'Invalid response':['Përgjigje e pavlefshme','Réponse non valide'],
 'Check timed out':['Kontrollit i mbaroi koha','Délai de contrôle dépassé'],
 'Connect a website':['Lidh një website','Connecter un site'],
 'Connect a domain you own to an XSUS Web project. No domain is bought, transferred or automatically added to a hosting plan.':['Lidh një domain që zotëron me një projekt XSUS Web. Nuk blihet apo transferohet domain dhe nuk shtohet automatikisht në një plan hostimi.','Connectez un domaine que vous possédez à un projet XSUS Web. Aucun domaine n’est acheté, transféré ou ajouté automatiquement à un hébergement.'],
 'Sign in to connect your XSUS Web projects.':['Identifikohu për të lidhur projektet e XSUS Web.','Connectez-vous pour relier vos projets XSUS Web.'],
 'Sign in':['Identifikohu','Se connecter'],'Website project':['Projekti i website-it','Projet de site'],'Refresh':['Rifresko','Actualiser'],'Domain you own':['Domain-i që zotëron','Domaine que vous possédez'],'Create TXT verification':['Krijo verifikimin TXT','Créer la vérification TXT'],'Verify domain ownership':['Verifiko pronësinë e domain-it','Vérifier la propriété du domaine'],'Renew TXT challenge':['Rinovo kodin TXT','Renouveler le défi TXT'],
 'Not connected':['I palidhur','Non connecté'],'Waiting for DNS ownership verification':['Në pritje të verifikimit të pronësisë me DNS','En attente de vérification DNS'],'DNS ownership verified; hosting setup pending':['Pronësia DNS u verifikua; hostimi në pritje','Propriété DNS vérifiée ; hébergement en attente'],'Domain connected over HTTPS':['Domain-i u lidh me HTTPS','Domaine connecté en HTTPS'],'Domain needs re-verification':['Domain-i kërkon verifikim përsëri','Le domaine doit être revérifié'],
 'At your DNS provider, add this TXT record and keep it while the domain is connected.':['Te ofruesi yt i DNS, shto këtë rekord TXT dhe mbaje sa kohë domain-i është i lidhur.','Chez votre fournisseur DNS, ajoutez cet enregistrement TXT et conservez-le tant que le domaine est connecté.'],'TXT record name':['Emri i rekordit TXT','Nom de l’enregistrement TXT'],'TXT value':['Vlera TXT','Valeur TXT'],'Challenge expires':['Kodi skadon','Défi expire'],
 'After ownership verification, the XSUS hosting administrator must add this exact hostname to the Web Engine in Render and verify DNS/TLS. Additional hosting charges may apply; no changes have been made automatically.':['Pas verifikimit, administratori i hostimit XSUS duhet të shtojë këtë domain të saktë te Web Engine në Render dhe të verifikojë DNS/TLS. Mund të ketë kosto shtesë; asnjë ndryshim nuk bëhet automatikisht.','Après vérification, l’administrateur XSUS doit ajouter ce nom exact au Web Engine sur Render et vérifier DNS/TLS. Des frais supplémentaires peuvent s’appliquer ; aucune modification automatique.'],
 'For a subdomain use CNAME; for a root domain use ALIAS/ANAME if supported, otherwise the Render A record. Review existing records before changing anything.':['Për nëndomain përdor CNAME; për domain rrënjë përdor ALIAS/ANAME nëse mbështetet, përndryshe rekordin A të Render. Kontrollo rekordet ekzistuese para ndryshimit.','Pour un sous-domaine utilisez CNAME ; pour un domaine racine utilisez ALIAS/ANAME si possible, sinon l’enregistrement A Render. Vérifiez les enregistrements existants avant toute modification.'],
 'CNAME / ALIAS target':['Destinacioni CNAME / ALIAS','Cible CNAME / ALIAS'],'Root A record (if needed)':['Rekordi A rrënjë (nëse duhet)','Enregistrement A racine (si nécessaire)'],'Render hosting settings (administrator)':['Cilësimet Render (administratori)','Paramètres Render (administrateur)'],
 'I approve connecting this verified domain to this project and have configured hosting.':['Miratoj lidhjen e këtij domain-i të verifikuar me projektin dhe kam konfiguruar hostimin.','J’approuve la connexion de ce domaine vérifié au projet et j’ai configuré l’hébergement.'],
 'Verify HTTPS and connect':['Verifiko HTTPS dhe lidhe','Vérifier HTTPS et connecter'],'Open connected website':['Hap website-in e lidhur','Ouvrir le site connecté'],'Publish the project in XSUS Web to make the connected website accessible.':['Publiko projektin në XSUS Web që website-i i lidhur të jetë i hapur.','Publiez le projet dans XSUS Web pour rendre le site connecté accessible.'],
 'Disconnect domain':['Shkëput domain-in','Déconnecter le domaine'],'Disconnecting removes the XSUS route only, not DNS, Render configuration or registration.':['Shkëputja heq vetëm lidhjen XSUS, jo DNS, konfigurimin Render ose regjistrimin.','La déconnexion retire uniquement la route XSUS, pas le DNS, Render ni l’enregistrement.'],
 'No completed website projects. Create one in XSUS Web.':['Nuk ka projekte të përfunduara. Krijo një në XSUS Web.','Aucun projet terminé. Créez-en un dans XSUS Web.'],
 'Loading…':['Po ngarkohet…','Chargement…'],'Checking DNS or hosting…':['Po kontrollohet DNS ose hostimi…','Vérification DNS ou hébergement…'],'Domain operation failed. Refresh and retry.':['Veprimi i domain-it dështoi. Rifresko dhe riprovo.','Échec de l’opération. Actualisez et réessayez.'],'Domain already reserved':['Domain-i është rezervuar tashmë','Domaine déjà réservé'],'Disconnect domain first':['Shkëput domain-in e mëparshëm','Déconnectez d’abord le domaine'],'Domain challenge expired':['Kodi TXT ka skaduar; rinovoje','Défi TXT expiré ; renouvelez-le'],'TXT record not verified.':['Rekordi TXT nuk u verifikua.','Enregistrement TXT non vérifié.'],'DNS unavailable. Try again.':['DNS nuk përgjigjet. Riprovo.','DNS indisponible. Réessayez.'],'Hosting route or HTTPS is not ready.':['Hostimi ose HTTPS nuk është gati.','L’hébergement ou HTTPS n’est pas prêt.'],'Invalid domain or action.':['Domain ose veprim i pavlefshëm.','Domaine ou action non valide.'],'Domain saved.':['Domain-i u ruajt.','Domaine enregistré.'],'Domain disconnected.':['Domain-i u shkëput.','Domaine déconnecté.'],'Open XSUS Web':['Hap XSUS Web','Ouvrir XSUS Web']
};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const validHost=v=>typeof v==='string'&&v.length<=253&&/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z][a-z0-9-]*$/i.test(v);
const reasons={txt_not_verified:'TXT record not verified.',dns_unknown:'DNS unavailable. Try again.',dns_unresolved:'Hosting route or HTTPS is not ready.',route_not_verified:'Hosting route or HTTPS is not ready.',tls_or_connection:'Hosting route or HTTPS is not ready.',connection_failed:'Hosting route or HTTPS is not ready.',timeout:'Hosting route or HTTPS is not ready.',invalid_response:'Hosting route or HTTPS is not ready.'};
export function mountDomainConnections({document,container,auth,baseUrl='https://future-xsus-web-build-engine.onrender.com',fetchImpl,initialProject=null}={}){
 const win=document.defaultView,t=k=>(document.documentElement.lang==='sq'?L[k]?.[0]:document.documentElement.lang==='fr'?L[k]?.[1]:k)??k;
 const make=(tag,label)=>{const e=document.createElement(tag);if(label){e.dataset.domainCopy=label;e.textContent=t(label)}return e};
 const field=(k,e)=>{const l=make('label');l.append(make('span',k),e);return l};const button=k=>{const b=make('button',k);b.type='button';return b};
 const root=make('section');root.className='xsus-domain-connect';const title=make('h2','Connect a website'),intro=make('p','Connect a domain you own to an XSUS Web project. No domain is bought, transferred or automatically added to a hosting plan.');
 const message=make('p'),status=make('p');status.setAttribute('role','status');
 const login=make('a','Sign in');login.href='auth.html';const web=make('a','Open XSUS Web');web.href='web.html';
 const project=make('select'),refresh=button('Refresh'),domain=make('input'),begin=button('Create TXT verification'),verifyBtn=button('Verify domain ownership'),renew=button('Renew TXT challenge'),activate=button('Verify HTTPS and connect'),disconnect=button('Disconnect domain');
 domain.type='text';domain.maxLength=253;domain.placeholder='www.example.com';domain.autocomplete='off';
 const picker=make('div');picker.className='xsus-domain-fields';picker.append(field('Website project',project),refresh);
 const create=make('div');create.className='xsus-domain-fields';create.append(field('Domain you own',domain),begin);
 const state=make('p'),customRenewal=make('div');state.className='xsus-domain-stage';
 const readOnly=()=>{const i=make('input');i.readOnly=true;return i};const txtName=readOnly(),txtValue=readOnly(),target=readOnly(),apex=readOnly(),expiry=make('span');
 const dns=make('section');dns.append(make('p','At your DNS provider, add this TXT record and keep it while the domain is connected.'),field('TXT record name',txtName),field('TXT value',txtValue),make('span','Challenge expires'),expiry,verifyBtn,renew);
 const hosting=make('section'),dashboard=make('a','Render hosting settings (administrator)');dashboard.href='https://dashboard.render.com/web/srv-dc3dqdsipgvc738dfs5g';dashboard.target='_blank';dashboard.rel='noopener noreferrer';
 const approve=make('input');approve.type='checkbox';const approveLabel=make('label');approveLabel.className='xsus-domain-check';approveLabel.append(approve,make('span','I approve connecting this verified domain to this project and have configured hosting.'));
 hosting.append(make('p','After ownership verification, the XSUS hosting administrator must add this exact hostname to the Web Engine in Render and verify DNS/TLS. Additional hosting charges may apply; no changes have been made automatically.'),make('p','For a subdomain use CNAME; for a root domain use ALIAS/ANAME if supported, otherwise the Render A record. Review existing records before changing anything.'),field('CNAME / ALIAS target',target),field('Root A record (if needed)',apex),dashboard,approveLabel,activate);
 const publication=make('section'),pubStatus=make('p'),publicLink=make('a','Open standard public website'),openProject=make('a','Open this project in XSUS Web'),releaseCheck=button('Verify public pages on this domain'),releaseStatus=make('p'),releaseRows=make('ul');
 publication.append(make('h3','Website publication'),pubStatus,publicLink,openProject,releaseCheck,releaseStatus,releaseRows);releaseStatus.setAttribute('role','status');
 publicLink.target='_blank';publicLink.rel='noopener noreferrer';
 const connected=make('a','Open connected website');connected.target='_blank';connected.rel='noopener noreferrer';
 const publishHint=make('p','Publish the project in XSUS Web to make the connected website accessible.'),end=make('section');end.append(connected,publishHint,make('p','Disconnecting removes the XSUS route only, not DNS, Render configuration or registration.'),disconnect);
 const managed=make('section'),managedTitle=make('h3','XSUS managed subdomain'),managedState=make('p'),slug=make('input'),reserve=button('Reserve subdomain'),managedActivate=button('Verify and activate subdomain'),managedRelease=button('Release subdomain'),managedCheck=button('Verify public pages on this subdomain'),managedLink=make('a','Open managed subdomain'),managedCandidate=make('p'),managedNotice=make('p'),managedRenewal=make('div'),managedStatus=make('p'),managedRows=make('ul');
 slug.type='text';slug.maxLength=40;slug.autocomplete='off';slug.placeholder='my-website';managedLink.target='_blank';managedLink.rel='noopener noreferrer';managedStatus.setAttribute('role','status');
 const managedControls=make('div');managedControls.className='xsus-domain-fields';managedControls.append(field('Subdomain name',slug),reserve);
 const activateHint=make('p','This button approves routing the verified address to this project. A private project stays private. No DNS records or paid services are changed.'),releaseHint=make('p','Releasing stops this route. A previously activated name cannot be reassigned to another project.'),adminHint=make('p','Hosting administrator must configure the platform wildcard DNS and TLS before a managed address can become active.');
 managed.append(managedTitle,make('p','Reserve a unique XSUS address. A reserved name is not a live website until hosting is verified and the project is published.'),managedControls,managedCandidate,managedState,managedNotice,managedRenewal,adminHint,activateHint,managedActivate,managedLink,managedCheck,managedStatus,managedRows,releaseHint,managedRelease);
 const security=make('section'),securityTarget=make('select'),securityButton=button('Check SSL and security'),securityStatus=make('p'),securityDetails=make('div'),securityRows=make('ul');
 security.id='security-audit';securityStatus.setAttribute('role','status');
 for(const [value,name] of [['standard','Standard XSUS hosting'],['custom','Custom domain'],['managed','Managed subdomain']]){const opt=make('option',name);opt.value=value;securityTarget.append(opt)}
 security.append(make('h3','SSL & Security'),make('p','Check the real HTTPS certificate, HTTP redirect and security headers. Private drafts are never published by this check.'),field('Security target',securityTarget),securityButton,securityStatus,securityDetails,securityRows);
 root.append(title,intro,message,login,picker,create,state,customRenewal,dns,hosting,publication,managed,security,end,web,status);container.append(root);
 let session=null,owner=null,client=null,disposed=false,epoch=0,busy=false,binding=null,projects=[],statusKey='',messageKey='',releaseResult=null,managedResult=null,securityResult=null,explicitProject=false;
 const say=k=>{statusKey=k;status.textContent=t(k)};const info=k=>{messageKey=k;message.textContent=t(k)};
 const clear=()=>{binding=null;releaseResult=null;managedResult=null;securityResult=null;securityTarget.value='standard';slug.value='';approve.checked=false;domain.value='';txtName.value=txtValue.value=target.value=apex.value='';expiry.textContent='';connected.removeAttribute('href')};
 function valid(r){checkedHostingRenewal(r?.renewal);if(r?.managedSubdomain!==undefined)checkedManagedSubdomain(r.managedSubdomain);return r&&['unbound','pending_dns','verified','active'].includes(r.stage)&&Number.isSafeInteger(r.revision)&&r.revision>=0&&(r.stage==='unbound'||validHost(r.domain)&&r.engineRevision&&typeof r.recordName==='string'&&/^xsus-verification=[a-f0-9]{64}$/.test(r.token))}
 function renderRenewal(container,bound,value){
  container.replaceChildren();let r;try{r=checkedHostingRenewal(value)}catch{return}container.hidden=!bound||!r;if(container.hidden)return;
  container.append(make('strong','Automatic hosting renewal'),make('p',r.approved?'Enabled after verified activation':'Not enabled; verify and activate first'));
  const detail=(name,value)=>{const p=make('p');p.textContent=t(name)+': '+value;container.append(p)};
  const date=v=>new Date(v).toLocaleString(document.documentElement.lang);
  if(r.validUntil!==null)detail('Route proof valid until',date(r.validUntil));
  if(r.lastAttemptAt!==null)detail('Last check',date(r.lastAttemptAt));
  if(r.nextCheckAt!==null)detail('Next check',date(r.nextCheckAt));
  if(r.failures){detail('Consecutive failed checks',String(r.failures));if(r.approved)container.append(make('p','Retry scheduled; an expired proof cannot serve the site.'));else if(r.lastFailureReason==='txt_not_verified')container.append(make('p','Owner approval is required after TXT verification is lost.'))}
 }
 function render(){if(disposed)return;const selected=!!project.value,stage=binding?.stage??'unbound',bound=stage!=='unbound';login.hidden=!!owner;picker.hidden=!owner;create.hidden=!owner||!selected||!binding||bound;state.hidden=!owner||!selected||!binding;dns.hidden=!owner||!selected||stage!=='pending_dns';hosting.hidden=!owner||!selected||!['verified','active'].includes(stage);end.hidden=!owner||!selected||!bound;
  state.textContent=t(stage==='pending_dns'?'Waiting for DNS ownership verification':stage==='verified'?'DNS ownership verified; hosting setup pending':stage==='active'?(binding.activeUrl?'Domain connected over HTTPS':'Domain needs re-verification'):'Not connected')+(bound?' · '+binding.domain:'');
  renderRenewal(customRenewal,!!owner&&selected&&bound,binding?.renewal);
  project.disabled=refresh.disabled=busy;domain.disabled=busy;begin.disabled=busy||!domain.value.trim();verifyBtn.disabled=busy||Date.now()>=(binding?.expiresAt??0);renew.disabled=busy||Date.now()<(binding?.expiresAt??0);approve.disabled=busy;activate.disabled=busy||!approve.checked;disconnect.disabled=busy;
  if(bound){txtName.value=binding.recordName;txtValue.value=binding.token;target.value=binding.dnsTarget??'';apex.value=binding.apexAddress??'';expiry.textContent=Number.isFinite(binding.expiresAt)?' '+new Date(binding.expiresAt).toLocaleString(document.documentElement.lang):''}
  const pub=binding?.publication,active=stage==='active'&&binding?.activeUrl==='https://'+binding.domain+'/',link=active&&pub?.published;
  publishHint.hidden=pub?.published===true;connected.hidden=!link;if(link)connected.href=binding.activeUrl;else connected.removeAttribute('href');
  publication.hidden=!owner||!selected||!pub;pubStatus.textContent=pub?(pub.published?t('Published version')+' '+pub.sourceRevision:t('Saved project is private.')):'';
  openProject.hidden=!pub;if(pub)openProject.href='web.html?project='+encodeURIComponent(project.value)+'#xsus-ai-workspace';else openProject.removeAttribute('href');
  publicLink.hidden=!pub?.published;if(pub?.published)publicLink.href=new URL('/sites/'+project.value+'/index.html',baseUrl).href;else publicLink.removeAttribute('href');
  releaseCheck.hidden=!active||!pub?.published;releaseCheck.disabled=busy||!pub?.verificationAvailable;
  const r=releaseResult;releaseRows.replaceChildren();if(r){releaseStatus.textContent=t(r.status)+(r.total?' · '+r.rows.filter(x=>x.passed).length+'/'+r.total:'');
    for(const row of r.rows){const li=make('li');li.textContent=(row.path==='index.html'?'/':'/'+row.path)+' · '+(row.passed?t('Passed'):row.reason.startsWith('http-')?row.reason.replace('http-','HTTP '):t(({dns_unresolved:'DNS unavailable or unsafe','release-mismatch':'Wrong published version','content-type':'Invalid response',invalid_response:'Invalid response',tls_or_connection:'HTTPS or connection unavailable',timeout:'Check timed out'})[row.reason]??'Not checked'));releaseRows.append(li)}
  }else releaseStatus.textContent=active?(pub?.verificationAvailable?t('Domain connected; actual public release not checked yet.'):t('Publish or republish a verified version in XSUS Web to check the custom domain.')):''

  const m=binding?.managedSubdomain,mBound=!!m&&m.stage!=='unbound',mActive=m?.activeUrl!==null&&m?.stage==='active';
  managed.hidden=!owner||!selected||!m;managedControls.hidden=mBound;slug.disabled=busy;reserve.disabled=busy||!validSubdomainLabel(slug.value);
  managedCandidate.textContent=!mBound&&validSubdomainLabel(slug.value)?'https://'+slug.value+'.'+managedBase+'/':'';
  managedState.textContent=m?t(m.stage==='unbound'?'No managed subdomain reserved':m.stage==='reserved'?'Subdomain reserved; hosting verification pending':mActive?'Subdomain hosting verified':'Subdomain needs renewed verification')+(mBound?' · '+m.domain:''):'';
  renderRenewal(managedRenewal,!!owner&&selected&&mBound,m?.renewal);
  managedNotice.textContent=m?.hostingReason?t(reasons[m.hostingReason]??'Hosting route or HTTPS is not ready.'):'';
  adminHint.hidden=!mBound||mActive;activateHint.hidden=managedActivate.hidden=!mBound;managedActivate.disabled=busy;releaseHint.hidden=managedRelease.hidden=!mBound;managedRelease.disabled=busy;
  managedLink.hidden=!(mActive&&pub?.published);if(!managedLink.hidden)managedLink.href=m.activeUrl;else managedLink.removeAttribute('href');
  managedCheck.hidden=!(mActive&&pub?.published);managedCheck.disabled=busy||!pub?.verificationAvailable;
  managedRows.replaceChildren();if(managedResult){managedStatus.textContent=t(managedResult.status)+(managedResult.total?' · '+managedResult.rows.filter(x=>x.passed).length+'/'+managedResult.total:'');for(const row of managedResult.rows){const li=make('li');li.textContent=(row.path==='index.html'?'/':'/'+row.path)+' · '+(row.passed?t('Passed'):row.reason.startsWith('http-')?row.reason.replace('http-','HTTP '):t(({dns_unresolved:'DNS unavailable or unsafe','release-mismatch':'Wrong published version','content-type':'Invalid response',invalid_response:'Invalid response',tls_or_connection:'HTTPS or connection unavailable',timeout:'Check timed out'})[row.reason]??'Not checked'));managedRows.append(li)}}else managedStatus.textContent=mActive?(pub?.verificationAvailable?t('Domain connected; actual public release not checked yet.'):t('Publish or republish a verified version in XSUS Web to check the custom domain.')):''

  renderSecurity(pub,binding,m);
 }
 const securityLabels={'http-status':'HTTP status','content-type':'HTML response','exact-release':'Exact published release',hsts:'Strict HTTPS transport (HSTS)',csp:'Content Security Policy','frame-denial':'Frame protection',nosniff:'MIME protection','referrer-policy':'Referrer protection','permissions-policy':'Sensitive browser permissions blocked','no-store':'No-store cache policy','indexing-policy':'Search indexing policy'};
 const securityReasons={dns_unresolved:'DNS unavailable or unsafe',tls_validation_failed:'TLS validation failed',tls_or_connection:'HTTPS or connection unavailable',http_unavailable:'HTTPS or connection unavailable',timeout:'Check timed out',https_unavailable:'HTTPS not available',redirect_not_verified:'HTTP redirect not verified',hsts_missing:'HSTS header missing'};
 function securityScope(target,b){if(target==='standard')return {domain:new URL(baseUrl).hostname,revision:0,activeUrl:new URL(baseUrl).origin+'/'};return target==='custom'?b:{...b?.managedSubdomain}}
 function renderSecurity(pub,b,m){
  security.hidden=!owner||!project.value||!pub;securityTarget.disabled=busy;
  securityTarget.querySelector('option[value="custom"]').disabled=!b?.activeUrl;securityTarget.querySelector('option[value="managed"]').disabled=!m?.activeUrl;
  if(securityTarget.selectedOptions[0]?.disabled){securityTarget.value='standard';securityResult=null}
  securityButton.disabled=busy||!pub||!securityScope(securityTarget.value,b)?.activeUrl;securityDetails.replaceChildren();securityRows.replaceChildren();
  const r=securityResult;securityStatus.textContent=r?t(r.status)+(r.total?' · '+r.rows.filter(x=>x.passed).length+'/'+r.total:''):'';
  if(!r)return;const tr=r.transport;if(tr){
   const add=(name,value)=>{const p=make('p');p.textContent=t(name)+': '+value;securityDetails.append(p)};
   if(tr.certificate){const c=tr.certificate;add('Certificate issuer',c.issuer+' · '+c.protocol);add('Certificate expires',new Date(c.validUntil).toLocaleString(document.documentElement.lang));if(c.expiresSoon)securityDetails.append(make('p','Certificate expires within 14 days.'))}
   for(const [name,ok] of [['Trusted HTTPS certificate',tr.https],['HTTP redirects to HTTPS',tr.redirect],['Strict HTTPS transport (HSTS)',tr.hsts]])add(name,t(ok?'Passed':'Not passed'));
   if(tr.reason)securityDetails.append(make('p',securityReasons[tr.reason]??'Security audit incomplete'))
  }
  for(const row of r.rows){const li=make('li');li.textContent=row.path+' · '+t(row.passed?'Passed':'Not passed')+' · '+row.checks.filter(x=>x.passed).length+'/'+row.checks.length;if(!row.passed){const list=make('ul');for(const check of row.checks.filter(x=>!x.passed))list.append(make('li',securityLabels[check.code]));li.append(list)}securityRows.append(li)}
 }
 securityTarget.addEventListener('change',()=>{securityResult=null;render()});
 securityButton.addEventListener('click',()=>void runSecurityAudit());
 async function runSecurityAudit(){
  const target=securityTarget.value,id=project.value,b=binding,pub=b?.publication,scope=securityScope(target,b);if(!client||busy||!id||!pub||!scope?.activeUrl)return;
  const e=++epoch,rows=[];let transport=null;busy=true;securityResult={status:'Checking live transport and security headers…',total:pub.paths.length,rows,transport};render();
  try{
   const batches=pub.verificationAvailable?Array.from({length:Math.ceil(pub.paths.length/8)},(_,i)=>pub.paths.slice(i*8,(i+1)*8)):[[]];
   for(const paths of batches){const raw=await client.mutateDomain(id,{action:'audit-security',target,expectedRevision:scope.revision,expectedRelease:pub.release,paths});if(disposed||e!==epoch)return;
    const r=checkedSecurityAudit(raw,{id,target,domain:scope.domain,revision:scope.revision,pub,paths});transport=r.transport;rows.push(...r.rows);securityResult.transport=transport;render();if(!transport.passed||rows.some(row=>!row.passed))break
   }
   const observed=await client.getDomain(id);if(disposed||e!==epoch)return;if(!valid(observed))throw Error();const current=checkedDomainPublication(observed.publication,id),currentScope=securityScope(target,observed);binding=observed;
   if(currentScope?.revision!==scope.revision||currentScope?.activeUrl!==scope.activeUrl||currentScope?.domain!==scope.domain||current.release!==pub.release||current.sourceRevision!==pub.sourceRevision||JSON.stringify(current.paths)!==JSON.stringify(pub.paths)){securityResult={status:'Publication changed. Refresh and check again.',rows:[],total:0,transport:null};return}
   const ok=transport?.passed&&rows.length===pub.paths.length&&rows.every(row=>row.passed);
   securityResult={status:ok?(pub.verificationAvailable?'Security audit passed':'Transport verified; no public release checked.'):'Security audit incomplete',total:pub.paths.length,rows,transport};
  }catch(error){if(!disposed&&e===epoch)securityResult={status:error?.status===409?'Publication changed. Refresh and check again.':'Security audit incomplete',rows:[],total:0,transport:null}}
  finally{if(!disposed&&e===epoch){busy=false;render()}}
 }
 async function loadProject(){if(!client||!project.value){epoch++;busy=false;clear();render();return}const e=++epoch,id=project.value;busy=true;clear();say('Loading…');render();try{const result=await client.getDomain(id);if(disposed||e!==epoch)return;if(!valid(result))throw Error();checkedDomainPublication(result.publication,id);binding=result;if(!slug.value)slug.value=suggestSubdomainLabel(projects.find(x=>x.id===id)?.name??'');say(reasons[result.hostingReason]??'')}catch{if(!disposed&&e===epoch)say('Domain operation failed. Refresh and retry.')}finally{if(!disposed&&e===epoch){busy=false;render()}}}
 async function refreshProjects(){if(!client||busy)return;const e=++epoch,previous=project.value;busy=true;clear();say('Loading…');render();try{const list=await client.list();if(disposed||e!==epoch)return;let prefs={};try{prefs=projectPreferences(win.localStorage,owner).read()}catch{}
  projects=list.filter(p=>p.status==='completed'&&uuid(p.id));const placeholder=make('option','Select a website project');placeholder.value='';project.replaceChildren(placeholder,...projects.map((p,i)=>{const opt=make('option');opt.value=p.id;opt.textContent=p.name||prefs.projects?.[p.id]?.name||('Website '+(i+1));return opt}));
  const linked=!!initialProject&&!explicitProject;
  if(linked)project.value=projects.some(p=>p.id===initialProject)?initialProject:'';
  else for(const candidate of [previous,prefs.active,projects[0]?.id])if(projects.some(p=>p.id===candidate)){project.value=candidate;break}
  if(!project.value)info(linked?'Linked project unavailable. Select another project explicitly.':'No completed website projects. Create one in XSUS Web.');else info('');say('');
 }catch{if(!disposed&&e===epoch)say('Domain operation failed. Refresh and retry.')}finally{if(!disposed&&e===epoch){busy=false;render();if(project.value)await loadProject()}}}
 async function mutate(action,extra={}){if(!binding||busy||!client||!project.value)return;const e=++epoch,id=project.value;busy=true;releaseResult=null;managedResult=null;securityResult=null;say('Checking DNS or hosting…');render();try{const result=await client.mutateDomain(id,{action,expectedRevision:binding.revision,...extra});if(disposed||e!==epoch)return;if(!valid(result))throw Error();checkedDomainPublication(result.publication,id);binding=result;approve.checked=false;say(reasons[result.hostingReason]??(result.stage==='unbound'?'Domain disconnected.':'Domain saved.'));if(result.stage==='unbound')domain.value=''
 }catch(error){if(!disposed&&e===epoch)say(['Domain already reserved','Disconnect domain first','Domain challenge expired'].includes(error?.code)?error.code:error?.status===400?'Invalid domain or action.':'Domain operation failed. Refresh and retry.')}
 finally{if(!disposed&&e===epoch){busy=false;render()}}}
 async function mutateManaged(action,extra={}){
  const m=binding?.managedSubdomain,id=project.value;if(!m||busy||!client||!id)return;const e=++epoch;busy=true;managedResult=null;releaseResult=null;securityResult=null;say('Checking DNS or hosting…');render();
  try{const result=await client.mutateDomain(id,{action,expectedRevision:m.revision,...extra});if(disposed||e!==epoch)return;if(!valid(result)||!result.managedSubdomain)throw Error();checkedDomainPublication(result.publication,id);binding=result;say(result.managedSubdomain.stage==='unbound'?'Subdomain released.':'Subdomain saved.');if(result.managedSubdomain.stage==='unbound')slug.value=suggestSubdomainLabel(projects.find(x=>x.id===id)?.name??'')}
  catch(error){if(!disposed&&e===epoch)say(error?.code==='Subdomain already reserved'?error.code:error?.status===400?'Invalid or reserved subdomain name.':'Subdomain operation failed. Refresh and retry.')}
  finally{if(!disposed&&e===epoch){busy=false;render()}}
 }
 reserve.addEventListener('click',()=>mutateManaged('reserve-subdomain',{label:slug.value}));managedActivate.addEventListener('click',()=>mutateManaged('activate-subdomain',{approved:true}));managedRelease.addEventListener('click',()=>mutateManaged('release-subdomain',{approved:true}));slug.addEventListener('input',()=>{slug.value=slug.value.toLowerCase();render()});
 managedCheck.addEventListener('click',()=>verifyManagedRelease());
 async function verifyManagedRelease(){
  const id=project.value,b=binding?.managedSubdomain,pub=binding?.publication;if(!b||!client||busy||!b.activeUrl||!pub?.published||!pub.verificationAvailable)return;
  const e=++epoch,rows=[];busy=true;securityResult=null;managedResult={status:'Checking HTTPS and the exact published version…',total:pub.paths.length,rows};render();
  try{
   for(let i=0;i<pub.paths.length;i+=8){const paths=pub.paths.slice(i,i+8),value=await client.mutateDomain(id,{action:'verify-subdomain-release',expectedRevision:b.revision,expectedRelease:pub.release,paths});if(disposed||e!==epoch)return;rows.push(...checkedDomainReleaseBatch(value,{id,binding:b,pub,paths}));render();if(rows.some(r=>!r.passed))break}
   const observed=await client.getDomain(id);if(disposed||e!==epoch)return;if(!valid(observed)||!observed.managedSubdomain)throw Error();const current=checkedDomainPublication(observed.publication,id),m=observed.managedSubdomain;binding=observed;
   if(m.revision!==b.revision||m.activeUrl!==b.activeUrl||m.domain!==b.domain||current.release!==pub.release||current.sourceRevision!==pub.sourceRevision||JSON.stringify(current.paths)!==JSON.stringify(pub.paths)){managedResult={status:'Publication changed. Refresh and check again.',rows:[],total:0};return}
   managedResult={status:rows.length===pub.paths.length&&rows.every(r=>r.passed)?'Subdomain release verified':'Subdomain release verification incomplete',total:pub.paths.length,rows}
  }catch(error){if(!disposed&&e===epoch)managedResult={status:error?.status===409?'Publication changed. Refresh and check again.':'Subdomain release verification incomplete',rows:[],total:0}}
  finally{if(!disposed&&e===epoch){busy=false;render()}}
 }
 async function verifyRelease(){
  const id=project.value,b=binding,pub=b?.publication;if(!client||busy||!b||b.stage!=='active'||b.activeUrl!=='https://'+b.domain+'/'||!pub?.published||!pub.verificationAvailable)return;
  const e=++epoch,rows=[];busy=true;securityResult=null;releaseResult={status:'Checking HTTPS and the exact published version…',total:pub.paths.length,rows};render();
  try{
   for(let i=0;i<pub.paths.length;i+=8){
    const paths=pub.paths.slice(i,i+8),value=await client.mutateDomain(id,{action:'verify-release',expectedRevision:b.revision,expectedRelease:pub.release,paths});
    if(disposed||e!==epoch)return;
    rows.push(...checkedDomainReleaseBatch(value,{id,binding:b,pub,paths}));render();
    if(rows.some(r=>!r.passed))break
   }
   const confirmed=await client.getDomain(id);if(disposed||e!==epoch)return;
   if(!valid(confirmed))throw Error();const current=checkedDomainPublication(confirmed.publication,id);
   if(confirmed.revision!==b.revision||confirmed.activeUrl!==b.activeUrl||confirmed.domain!==b.domain||current.release!==pub.release||current.sourceRevision!==pub.sourceRevision||JSON.stringify(current.paths)!==JSON.stringify(pub.paths)){binding=confirmed;releaseResult={status:'Publication changed. Refresh and check again.',rows:[],total:0};return}
   binding=confirmed;releaseResult={status:rows.length===pub.paths.length&&rows.every(r=>r.passed)?'Domain release verified':'Domain release verification incomplete',total:pub.paths.length,rows};
  }catch(error){if(!disposed&&e===epoch){releaseResult={status:error?.status===409?'Publication changed. Refresh and check again.':'Domain release verification incomplete',rows:[],total:0}}}
  finally{if(!disposed&&e===epoch){busy=false;render()}}
 }
 releaseCheck.addEventListener('click',verifyRelease);
 begin.addEventListener('click',()=>mutate('begin',{domain:domain.value.trim()}));renew.addEventListener('click',()=>mutate('begin',{domain:binding.domain}));verifyBtn.addEventListener('click',()=>mutate('verify'));activate.addEventListener('click',()=>{if(approve.checked)void mutate('activate',{approved:true})});disconnect.addEventListener('click',()=>mutate('disconnect',{approved:true}));approve.addEventListener('change',render);domain.addEventListener('input',render);project.addEventListener('change',()=>{explicitProject=true;info('');void loadProject()});refresh.addEventListener('click',refreshProjects);
 function identity(id){owner=id;explicitProject=false;epoch++;busy=false;client=null;project.replaceChildren();clear();say('');info(id?'':'Sign in to connect your XSUS Web projects.');render();if(id&&session){client=createWebClient({baseUrl,fetchImpl,getToken:async()=>{if(disposed||owner!==id)throw Error('Session changed');const token=await session.getToken();if(disposed||owner!==id)throw Error('Session changed');return token}});queueMicrotask(()=>{if(!disposed&&owner===id)void refreshProjects()})}}
 const language=document.getElementById('language-select');const translate=()=>{for(const e of root.querySelectorAll('[data-domain-copy]'))e.textContent=t(e.dataset.domainCopy);say(statusKey);info(messageKey);render()};language?.addEventListener('change',translate);
 info('Sign in to connect your XSUS Web projects.');render();
 session=createSessionAdapter({auth,onIdentityChange:identity});if(owner)identity(owner);void session.getToken().catch(()=>{});
 return {dispose(){disposed=true;epoch++;language?.removeEventListener('change',translate);session?.dispose();root.remove()},translate}
}

/** Keep the secondary tool collapsed by default; XSUS Web links still open it directly. */
export function mountDomainConnectionPanel({document,auth,mount=mountDomainConnections}={}){
 const panel=document.getElementById('website-connection-panel'),container=document.getElementById('website-connection-content'),win=document.defaultView;
 if(!panel||!container||!win)return;
 const url=new URL(win.location.href),project=url.searchParams.get('project');
 let mounted=false;
 const open=()=>{if(!panel.open||mounted)return;mounted=true;
  try{mount({document,container,auth,initialProject:uuid(project)?project:null})}
  catch{container.textContent='XSUS Domain connection service could not open.'}
 };
 const fromLink=()=>{if(win.location.hash==='#connect-website'){panel.open=true;open()}};
 panel.addEventListener('toggle',open);
 win.addEventListener('hashchange',fromLink);
 if(uuid(project)||url.hash==='#connect-website'){panel.open=true;open()}
}
