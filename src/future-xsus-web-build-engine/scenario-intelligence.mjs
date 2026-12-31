// V16.1: role/outcome stories for arbitrary business sectors. Explicit
// capabilities are normalized into existing typed compilers, not guessed
// from sector keywords. An unsupported or unbound story fails closed.
import {componentState} from './component-synthesis.mjs';
import {programState} from './program-source.mjs';
import {collectionSourceState} from './collection-source.mjs';
import {websiteFeatures,pageWebsiteFeature,hasWebsiteFeature} from './website-operations.mjs';
import {ordersAllowed} from './requirement-policy.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/gu,"'").toLowerCase().trim().replace(/\s+/gu,' ');
const q=/["“«]([^"”»\n]+)["”»]/gu;
const safe=(v,n=120)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[<>\u0000-\u001f]/u.test(v);
const rolePatterns={
 en:{header:/^##\s+(?:user stories|user scenarios)\s*:?$/iu,start:/^as\s+(?:a |an |the )?/u,actor:/^(visitor|customer|client|owner|administrator),?\s+i (want to|need to|must be able to|must not be able to) (.+)$/u,visitor:['visitor','customer','client'],deny:'must not be able to'},
 sq:{header:/^##\s+(?:historit[eë] e p[eë]rdoruesve|skenar[eë]t e p[eë]rdoruesve)\s*:?$/iu,start:/^si\s+(?:nje )?/u,actor:/^(vizitor|klient|pronar|administrator),?\s+(dua te|kam nevoje te|duhet te mund te|nuk duhet te mund te) (.+)$/u,visitor:['vizitor','klient'],deny:'nuk duhet te mund te'},
 fr:{header:/^##\s+(?:histoires utilisateurs?|sc[eé]narios utilisateurs?)\s*:?$/iu,start:/^en tant que\s+(?:un |une |le |la )?/u,actor:/^(visiteur|cliente?|proprietaire|administrateur|administratrice),?\s+je (veux|souhaite|dois pouvoir|ne dois pas pouvoir) (.+)$/u,visitor:['visiteur','client','cliente'],deny:'ne dois pas pouvoir'}
};
const capabilities={
 en:{quote:/^(?:request|ask for|obtain|submit) (?:a |an )?(?:quote|quotation|estimate|price estimate|quote request|contact request)$/u,booking:/^(?:request|ask for|submit) (?:a |an )?(?:booking|reservation|appointment|consultation)(?: request)?(?: with owner confirmation)?$/u,catalog:/^(?:browse|view|explore|see|compare|consult) (?:the |our )?(?:products|catalog|catalogue|menu)(?: and (?:their )?prices)?$/u,order:/^(?:place|submit|send) (?:an? )?(?:order|order request)(?: without online payments?)?$/u,inbox:/^(?:read|review|manage) (?:the |customer )?(?:contact messages|quote requests|contact requests)$/u,reviewBooking:/^(?:approve|confirm|review|manage) (?:the |customer )?(?:booking|reservation|appointment) requests$/u,stock:/^(?:manage|track|update|control|edit) (?:the |product )?(?:stock|inventory)$/u,reviewOrders:/^(?:approve|confirm|review|manage) (?:the |customer )?(?:orders|order requests)$/u},
 sq:{quote:/^(?:kerkoj|dergoj|marr) (?:nje )?(?:oferte|preventiv|kerkese per oferte|kerkese kontakti)$/u,booking:/^(?:kerkoj|dergoj) (?:nje )?(?:rezervim|takim|konsultim|kerkese per rezervim|kerkese per takim)(?: me konfirmim nga pronari)?$/u,catalog:/^(?:shoh|shikoj|shfletoj|eksploroj|krahasoj) (?:produktet|katalogun|menune)(?: dhe cmimet)?$/u,order:/^(?:bej|dergoj|kerkoj) (?:nje )?(?:porosi|kerkese per porosi)(?: pa pagesa online)?$/u,inbox:/^(?:lexoj|shqyrtoj|menaxhoj) (?:mesazhet e kontaktit|kerkesat per oferte|kerkesat e kontaktit)$/u,reviewBooking:/^(?:miratoj|konfirmoj|shqyrtoj|menaxhoj) kerkesat per (?:rezervime|takime)$/u,stock:/^(?:menaxhoj|kontrolloj|perditesoj|ndryshoj|gjurmoj) (?:stokun|inventarin)$/u,reviewOrders:/^(?:miratoj|konfirmoj|shqyrtoj|menaxhoj) (?:porosite|kerkesat per porosi)$/u},
 fr:{quote:/^(?:demander|obtenir|envoyer|soumettre) (?:un devis|une demande de devis|une demande de contact)$/u,booking:/^(?:demander|envoyer|soumettre) (?:une reservation|un rendez-vous|une consultation|une demande de reservation|une demande de rendez-vous)(?: avec confirmation du proprietaire)?$/u,catalog:/^(?:voir|consulter|explorer|parcourir|comparer) (?:les produits|le catalogue|le menu)(?: et les prix)?$/u,order:/^(?:passer|envoyer|soumettre) (?:une commande|une demande de commande)(?: sans paiement en ligne)?$/u,inbox:/^(?:lire|examiner|gerer) les (?:messages de contact|demandes de devis|demandes de contact)$/u,reviewBooking:/^(?:approuver|confirmer|examiner|gerer) les demandes de (?:reservation|reservations|rendez-vous)$/u,stock:/^(?:gerer|suivre|controler|mettre a jour|modifier) (?:le stock|les stocks|l'inventaire)$/u,reviewOrders:/^(?:approuver|confirmer|examiner|gerer) les (?:commandes|demandes de commande)$/u}
};
const ownerKeys=new Set(['inbox','reviewBooking','stock','reviewOrders']);
const features={quote:'contact',booking:'booking',catalog:'catalog',order:'orders',inbox:'contact',reviewBooking:'booking',stock:'catalog',reviewOrders:'orders'};
const storageFeature=action=>features[action]==='orders'?'catalog':features[action];
const scopeSuffix={en:/ on (?:the )?page @1$/u,sq:/ ne faqen @1$/u,fr:/ sur la page @1$/u};
const peer={inbox:'quote',reviewBooking:'booking',stock:'catalog',reviewOrders:'order'};
const canonical={
 en:{quote:'request a quote',booking:'request a reservation with owner confirmation',catalog:'browse the products and prices',order:'submit an order request without online payments',inbox:'manage contact messages',reviewBooking:'confirm reservation requests',stock:'manage stock',reviewOrders:'manage order requests'},
 sq:{quote:'kërkojnë një ofertë',booking:'kërkojnë një rezervim me konfirmim nga pronari',catalog:'shohin produktet dhe çmimet',order:'dërgojnë një kërkesë për porosi pa pagesa online',inbox:'menaxhojë mesazhet e kontaktit',reviewBooking:'konfirmojë kërkesat për rezervime',stock:'menaxhojë stokun',reviewOrders:'menaxhojë porositë'},
 fr:{quote:'demander un devis',booking:'demander une réservation avec confirmation du propriétaire',catalog:'consulter les produits et les prix',order:'envoyer une demande de commande sans paiement en ligne',inbox:'gérer les messages de contact',reviewBooking:'confirmer les demandes de réservation',stock:'gérer le stock',reviewOrders:'gérer les commandes'}
};
const prefixes={en:{visitor:'Visitors must be able to ',owner:'The owner must be able to ',deny:'Visitors must not be able to '},sq:{visitor:'Vizitorët duhet të mund të ',owner:'Pronari duhet të mund të ',deny:'Vizitorët nuk duhet të mund të '},fr:{visitor:'Les visiteurs doivent pouvoir ',owner:'Le propriétaire doit pouvoir ',deny:'Les visiteurs ne doivent pas pouvoir '}};
const named={
 en:{program:/^(?:use|calculate with|run) (?:the )?calculator @1 on (?:the )?page @2$/u,component:/^(?:use|complete|open) (?:the )?(configurator|wizard|faq|choice|table) @1 on (?:the )?page @2$/u,collection:/^(?:manage|review) (?:the )?private collection @1 on (?:the )?page @2$/u,report:/^(?:run|view) (?:the )?private report @1 in (?:the )?collection @2$/u},
 sq:{program:/^(?:perdor|llogaris me|ekzekutoj) kalkulatorin @1 ne faqen @2$/u,component:/^(?:perdor|plotesoj|hap) (konfiguruesin|udhezuesin|faq|zgjedhjen|tabelen) @1 ne faqen @2$/u,collection:/^(?:menaxhoj|shqyrtoj) koleksionin privat @1 ne faqen @2$/u,report:/^(?:ekzekutoj|shoh) raportin privat @1 ne koleksionin @2$/u},
 fr:{program:/^(?:utiliser|calculer avec|executer) le calculateur @1 sur la page @2$/u,component:/^(?:utiliser|completer|ouvrir) (?:le |la |l')?(configurateur|assistant|faq|choix|tableau) @1 sur la page @2$/u,collection:/^(?:gerer|examiner) la collection privee @1 sur la page @2$/u,report:/^(?:executer|consulter) le rapport prive @1 dans la collection @2$/u}
};
const componentMap={configurator:'configurator',wizard:'wizard',faq:'faq',choice:'choice',table:'table',konfiguruesin:'configurator',udhezuesin:'wizard',zgjedhjen:'choice',tabelen:'table',configurateur:'configurator',assistant:'wizard',choix:'choice',tableau:'table'};
// Common motivation clauses describe why an already-defined action matters;
// never allow a second operation, permission or external effect here.
const purposePattern={
 en:/^(?:i can |we can )?(?:plan|compare|understand|decide|budget|prepare|estimate)(?: [\p{L}\p{N} '-]+)?$/u,
 sq:/^(?:une te )?(?:planifikoj|krahasoj|kuptoj|vendos|pergatis|llogaris)(?: [\p{L}\p{N} '-]+)?$/u,
 fr:/^(?:je puisse |je peux )?(?:planifier|comparer|comprendre|decider|preparer|estimer)(?: [\p{L}\p{N} '-]+)?$/u
};
const purposeSeparator={en:/\s+(?:so that|in order to)\s+/u,sq:/\s+(?:ne menyre qe te|qe te)\s+/u,fr:/\s+(?:afin de|pour que)\s+/u};
function validPurpose(value,language){return safe(value,160)&&purposePattern[language].test(value)&&!/\b(?:and|or|dhe|ose|et|ou|then|pastaj|puis|pay|payment|email|send|access|approve|paguaj|pagese|dergoj|miratoj|payer|paiement|envoyer|approuver)\b/u.test(value)}
const reason={
 en:{narrativeRole:'Specify whether each action belongs to a visitor or the owner. Other roles or owner prohibitions need an explicit authorization model.',narrativeScope:'Several actions have an ambiguous shared page or name. Specify the exact page and named function for each action separately.',syntax:'Describe each visitor or owner action explicitly, for example: Visitors should be able to request a quote. Unrecognized actions need clarification.',owner:'An owner-management story must be paired with the corresponding visitor action; this avoids enabling public features by assumption.',missing:'The story refers to a named function that has not been defined exactly. Provide its page, inputs, rules or component definition.',conflict:'Stories require and forbid the same capability. Which action should be allowed?',source:'The generated source does not cover every declared story. Review the missing page or function.'},
 sq:{narrativeRole:'Përcakto nëse çdo veprim i përket vizitorit apo pronarit. Rolet e tjera ose ndalimet për pronarin kërkojnë model autorizimi të qartë.',narrativeScope:'Disa veprime kanë faqe ose emër të përbashkët të paqartë. Përcakto faqen dhe funksionin për secilin veprim veçmas.',syntax:'Përshkruaj çdo veprim të vizitorit ose pronarit, p.sh. Vizitorët duhet të kenë mundësi të kërkojnë një ofertë. Veprimet e panjohura kërkojnë sqarim.',owner:'Skenari për menaxhim nga pronari duhet të shoqërohet me veprimin përkatës të vizitorit, që të mos aktivizohet gabimisht një funksion publik.',missing:'Skenari i referohet një funksioni me emër që nuk është përcaktuar saktësisht. Jep faqen, fushat, rregullat ose përkufizimin e komponentit.',conflict:'Skenarët kërkojnë dhe ndalojnë të njëjtin funksion. Cilin veprim lejon?',source:'Kodi i gjeneruar nuk mbulon çdo skenar të deklaruar. Rishiko faqen ose funksionin që mungon.'},
 fr:{narrativeRole:'Précisez si chaque action appartient au visiteur ou au propriétaire. Les autres rôles ou interdictions du propriétaire nécessitent un modèle d’autorisation explicite.',narrativeScope:'Plusieurs actions ont une page ou un nom commun ambigu. Indiquez la page et la fonction nommée pour chaque action séparément.',syntax:'Décrivez chaque action visiteur ou propriétaire, par exemple : Les visiteurs devraient pouvoir demander un devis. Les actions inconnues nécessitent une précision.',owner:'Un scénario de gestion du propriétaire doit être associé à l’action visiteur correspondante, afin de ne pas activer de fonction publique par hypothèse.',missing:'Le scénario renvoie à une fonction nommée qui n’a pas été définie exactement. Indiquez sa page, ses champs, ses règles ou son composant.',conflict:'Les scénarios exigent et interdisent la même fonction. Quelle action est autorisée ?',source:'Le code généré ne couvre pas tous les scénarios déclarés. Vérifiez la page ou fonction manquante.'}
};
export const scenarioQuestion=(language,key,line)=>({questions:[reason[language][key]+(line?' ('+({en:'line',sq:'rreshti',fr:'ligne'}[language])+' '+line+')':'')]});
const match=(a,b)=>fold(a)===fold(b);
// V17.1: natural third-person actor briefs, including multiple independently
// requested actions. Translate only explicit role/modal sentences, never
// arbitrary copy, and route each action through the existing verified contract.
const openNarrative={
 en:{actor:/^(?:(?:the |a |an )?)(visitors?|customers?|clients?|owners?|administrators?|employees?|staff|members?|users?)\s+(should not be able to|should be able to|need to|needs to|would like to)\s+(.+)$/iu,visitor:/^(?:visitors?|customers?|clients?)$/iu,owner:/^(?:owners?|administrators?)$/iu,deny:/^should not/iu,prefix:{visitor:'As a visitor, I want to ',owner:'As an owner, I need to ',deny:'As a visitor, I must not be able to '},join:/\s+and\s+/giu,price:/^(?:their )?prices(?:\s|$)/iu},
 sq:{actor:/^(vizitor[eë]t|vizitori|klient[eë]t|klienti|pronari|pronar[eë]t|administratori|administrator[eë]t|punonj[eë]sit|stafi|an[eë]tar[eë]t|p[eë]rdoruesit)\s+(nuk duhet t[eë] ken[eë] mund[eë]si t[eë]|nuk duhet t[eë] ket[eë] mund[eë]si t[eë]|duhet t[eë] ken[eë] mund[eë]si t[eë]|duhet t[eë] ket[eë] mund[eë]si t[eë]|kan[eë] nevoj[eë] t[eë]|ka nevoj[eë] t[eë])\s+(.+)$/iu,visitor:/^(?:vizitor[eë]t|vizitori|klient[eë]t|klienti)$/iu,owner:/^(?:pronari|pronar[eë]t|administratori|administrator[eë]t)$/iu,deny:/^nuk/iu,prefix:{visitor:'Si vizitor, dua të ',owner:'Si pronar, dua të ',deny:'Si vizitor, nuk duhet të mund të '},join:/\s+dhe\s+/giu,price:/^çmimet(?:\s|$)/iu},
 fr:{actor:/^(?:les? |la |un |une )?(visiteurs?|clients?|clientes?|propri[eé]taires?|administrateurs?|administratrices?|employ[eé]s?|personnel|membres?|utilisateurs?)\s+(ne devraient pas pouvoir|ne devrait pas pouvoir|devraient pouvoir|devrait pouvoir|souhaitent|souhaite|ont besoin de|a besoin de)\s+(.+)$/iu,visitor:/^(?:visiteurs?|clients?|clientes?)$/iu,owner:/^(?:propri[eé]taires?|administrateurs?|administratrices?)$/iu,deny:/^ne /iu,prefix:{visitor:'En tant que visiteur, je veux ',owner:'En tant que propriétaire, je veux ',deny:'En tant que visiteur, je ne dois pas pouvoir '},join:/\s+et\s+/giu,price:/^les prix(?:\s|$)/iu}
};
// SQ third-person verbs are normalized with a bounded dictionary (not a
// generic stemmer). Unsupported verbs remain unsupported and ask a question.
const sqNarrativeVerbs={kerkojne:'kërkoj',kerkoje:'kërkoj',dergojne:'dërgoj',dergoje:'dërgoj',marrin:'marr',marre:'marr',shohin:'shoh',shohe:'shoh',shikojne:'shikoj',shikoje:'shikoj',shfletojne:'shfletoj',shfletoje:'shfletoj',eksplorojne:'eksploroj',eksploroje:'eksploroj',krahasojne:'krahasoj',krahasoje:'krahasoj',bejne:'bëj',beje:'bëj',lexojne:'lexoj',lexoje:'lexoj',shqyrtojne:'shqyrtoj',shqyrtoje:'shqyrtoj',menaxhojne:'menaxhoj',menaxhoje:'menaxhoj',miratojne:'miratoj',miratoje:'miratoj',konfirmojne:'konfirmoj',konfirmoje:'konfirmoj',perditesojne:'përditësoj',perditesoje:'përditësoj',kontrollojne:'kontrolloj',kontrolloje:'kontrolloj',ndryshojne:'ndryshoj',ndryshoje:'ndryshoj',gjurmojne:'gjurmoj',gjurmoje:'gjurmoj',perdorin:'përdor',perdore:'përdor',plotesojne:'plotësoj',plotesoje:'plotësoj',hapin:'hap',hape:'hap',ekzekutojne:'ekzekutoj',ekzekutoje:'ekzekutoj'};
// Use the same typed visitor vocabulary when planning outcome journeys.
export function scenarioActionReference(value,language){
 let action=fold(value);
 if(language==='sq')action=action.replace(/^([\p{L}]+)\s+/u,(full,verb)=>fold(sqNarrativeVerbs[verb]??verb)+' ');
 return Object.keys(capabilities[language]).find(k=>!ownerKeys.has(k)&&capabilities[language][k].test(action))??null;
}
const narrativeContent=raw=>raw.trim().replace(/^[-*]\s+/u,'').replace(/[.!?;]$/u,'');
function narrativeParts(raw,language){
 const cfg=openNarrative[language],m=cfg.actor.exec(narrativeContent(raw));if(!m)return [raw];
 const [,actor,modal,body]=m,role=cfg.visitor.test(actor)?'visitor':cfg.owner.test(actor)?'owner':null,deny=cfg.deny.test(modal);
 if(!role||deny&&role==='owner')return [{issue:'narrativeRole'}];
 const masked=body.replace(q,v=>'X'.repeat(v.length)),cuts=[...masked.matchAll(cfg.join)].filter(x=>!cfg.price.test(body.slice(x.index+x[0].length)));
 const chunks=[];let pos=0;for(const cut of cuts){chunks.push(body.slice(pos,cut.index).trim());pos=cut.index+cut[0].length}chunks.push(body.slice(pos).trim());
 if(chunks.length>1&&chunks.some(c=>/["“«]/u.test(c))&&chunks.some(c=>!/["“«]/u.test(c)))return [{issue:'narrativeScope'}];
 return chunks.flatMap(chunk=>{
  if(cfg.actor.test(chunk))return narrativeParts(chunk,language);
  if(language==='sq')chunk=chunk.replace(/^t[eë]\s+/iu,'').replace(/^([\p{L}]+)\s+/u,(full,verb)=>(sqNarrativeVerbs[fold(verb)]??verb)+' ');
  return cfg.prefix[deny?'deny':role]+chunk+'.';
 });
}
// V18.1: author-centred natural requests. Normalize only explicit actors and
// permissions; never infer a role from a verb or split quoted business copy.
const authorForms={
 en:{lead:/^(?:i (?:want|would like) |(?:the )?(?:website|site) should allow )/iu,denyLead:/^i (?:do not|don't) want /iu,actor:/^((?:the |a |an )?(?:visitors?|customers?|clients?|owners?|administrators?|employees?|staff|members?|users?))\s+((?:not to |to not |to )(?:be able to )?)(.+)$/iu,deny:/\bnot\b/iu,separator:/,?\s+(?:while|whereas)\s+/giu,join:' and ',part:(a,b,d)=>a+' '+(d?'should not be able to ':'should be able to ')+b},
 sq:{lead:/^(?:dua q[eë] |d[eë]shiroj q[eë] |(?:faqja|website-i) duhet t[eë] lejoj[eë] q[eë] )/iu,denyLead:/^nuk dua q[eë] /iu,actor:/^((?:vizitor[eë]t|vizitori|klient[eë]t|klienti|pronari|pronar[eë]t|administratori|administrator[eë]t|punonj[eë]sit|stafi|an[eë]tar[eë]t|p[eë]rdoruesit))\s+(t[eë](?: mos)? (?:mund t[eë] )?)(.+)$/iu,deny:/\bmos\b/iu,separator:/,?\s+(?:nd[eë]rsa|kurse)\s+/giu,join:' dhe të ',part:(a,b,d)=>a+' '+(d?'nuk duhet të kenë mundësi të ':'duhet të kenë mundësi të ')+b},
 fr:{lead:/^(?:je (?:veux|souhaite|voudrais) que )/iu,denyLead:/^je ne (?:veux|souhaite) pas que /iu,actor:/^((?:les? |la |un |une )?(?:visiteurs?|clients?|clientes?|propri[eé]taires?|administrateurs?|administratrices?|employ[eé]s?|personnel|membres?|utilisateurs?))\s+((?:ne (?:puissent|puisse) pas |(?:puissent|puisse) ))(.+)$/iu,deny:/^ne /iu,separator:/,?\s+(?:tandis que|alors que)\s+/giu,join:' et ',part:(a,b,d)=>a+' '+(d?'ne devraient pas pouvoir ':'devraient pouvoir ')+b}
};
// Leave established quantity/typed-input declarations to the numeric parser.
// They must not be reinterpreted as public capability grants.
const numericAuthorInput={
 en:/^(?:enter|select|choose|specify|type) (?:the number of |the quantity of |how many |number of |quantity of |(?:a )?(?:whole|decimal) number of )[\p{L}\p{N} '-]+$/u,
 sq:/^(?:vendosin|shkruajne|zgjedhin|fusin|percaktojne) (?:numrin e |sasine e |sa |(?:nje |numrin e )?(?:numer )?(?:i plote|te plote|plote|dhjetor) (?:te |i )?)[\p{L}\p{N} '-]+$/u,
 fr:/^(?:saisir|indiquer|choisir|entrer) (?:le nombre d[' ]|le nombre de |la quantite d[' ]|la quantite de |combien d[' ]|combien de )[\p{L}\p{N} '-]+$/u
};
function authorOpening(raw,language){
 const f=authorForms[language],content=narrativeContent(raw),negative=f.denyLead.exec(content),prefix=negative??f.lead.exec(content),parsed=prefix&&f.actor.exec(content.slice(prefix[0].length));
 if(!parsed)return false;
 const [,actor,modal,action]=parsed;
 if(!negative&&!f.deny.test(modal)&&numericAuthorInput[language].test(fold(action))&&!/\b(?:and|or|while|whereas|dhe|ose|ndersa|kurse|et|ou|tandis|alors)\b/u.test(fold(action)))return false;
 return true;
}
function authorParts(raw,language){
 const f=authorForms[language],content=narrativeContent(raw),negative=f.denyLead.exec(content),lead=negative??f.lead.exec(content);
 if(!lead||!authorOpening(raw,language)||/\b(?:but not|por jo|mais pas)\b/u.test(fold(content.replace(q,v=>'X'.repeat(v.length)))))return [raw];
 const body=content.slice(lead[0].length),masked=body.replace(q,v=>'X'.repeat(v.length));
 const sections=[];let start=0;
 for(const cut of masked.matchAll(f.separator)){sections.push(body.slice(start,cut.index).trim());start=cut.index+cut[0].length}
 sections.push(body.slice(start).trim());if(sections.length>8||negative&&sections.length>1)return [{issue:'narrativeScope'}];
 return sections.map((section,i)=>{
  const m=f.actor.exec(section);
  // A contrast clause may also use the existing fully explicit role/modal.
  if(!m){if(i>0&&openNarrative[language].actor.test(section))return section+'.';return {issue:'narrativeRole'}}
  const [,actor,modal,action]=m,deny=f.deny.test(modal);
  if(negative&&deny)return {issue:'narrativeScope'};
  // Comma-separated actions belong to this explicit actor; preserve punctuation
  // inside quoted labels. Reject empty list segments rather than swallowing them.
  const protectedAction=action.replace(q,v=>'X'.repeat(v.length)),cuts=[...protectedAction.matchAll(/,\s+/gu)];
  let pos=0,parts=[];for(const cut of cuts){parts.push(action.slice(pos,cut.index).trim());pos=cut.index+cut[0].length}parts.push(action.slice(pos).trim());
  if(parts.some(x=>!x))return {issue:'syntax'};
  if(parts.length>1){
   const leading={en:/^and\s+/iu,sq:/^dhe\s+(?:t[eë]\s+)?/iu,fr:/^et\s+/iu}[language];
   // A conjunction after a comma is optional in natural lists. It is not a
   // permission for a different actor: explicit new actors need a contrast.
   parts=parts.map((x,j)=>j?x.replace(leading,''):x);
   if(parts.some(x=>!x||openNarrative[language].actor.test(x)||f.actor.test(x)))return {issue:'narrativeScope'};
  }
  return f.part(actor,parts.join(f.join),Boolean(negative)||deny)+'.';
 });
}
// The pre-existing business-goal parser has a broader, independently tested
// grammar for simple author desires, implicit exclusions and pricing. Invoke
// the new scenario normalizer only for a genuinely compound/scoped brief.
// This keeps established goals, localized errors and memory contracts intact.
const protectedStoryLine=raw=>/^\s*(?:[-*]\s*)?(?:[\p{L} -]+):\s*/u.test(raw)||/^\s*#/u.test(raw);
function authorNovel(raw,language){
 if(!authorOpening(raw,language))return false;
 const f=authorForms[language],content=narrativeContent(raw),lead=f.denyLead.exec(content)??f.lead.exec(content),body=content.slice(lead[0].length),masked=body.replace(q,v=>'X'.repeat(v.length)),normalized=fold(masked);
 // Inline positive/negative legacy goal clauses must retain the old parser.
 if(/\b(?:but not|por jo|mais pas)\b/u.test(normalized))return false;
 const contrast=[...masked.matchAll(f.separator)];
 if(contrast.length){const tail=body.slice(contrast[0].index+contrast[0][0].length);if(f.lead.test(tail)||f.denyLead.test(tail)||/^(?:the site should enable|the website should enable|le site doit permettre)\b/iu.test(tail))return false;return true}
 const scope={en:/\b(?:on (?:the )?page|in (?:the )?collection) x+/u,sq:/\b(?:ne faqen|ne koleksionin) x+/u,fr:/\b(?:sur la page|dans la collection) x+/u}[language];
 return scope.test(normalized)||[...masked.matchAll(/,\s+/gu)].length>=2;
}
function hasAuthorScenario(prompt,language){
 return prompt.split(/\r?\n/u).some(raw=>{
  if(protectedStoryLine(raw))return false;
  const masked=raw.replace(q,v=>'X'.repeat(v.length));let start=0;
  for(const boundary of masked.matchAll(/[.!?;]\s+/gu)){if(authorNovel(raw.slice(start,boundary.index+1),language))return true;start=boundary.index+boundary[0].length}
  return authorNovel(raw.slice(start),language);
 });
}
// Split only sentences that contain a genuine story opening. Quoted labels,
// decimal numbers, labeled copy and technical declarations remain intact.
function storyLines(prompt,language,p){
 const active=hasAuthorScenario(prompt,language);
 return prompt.split(/\r?\n/u).flatMap(raw=>{
  if(/^\s*(?:[-*]\s*)?(?:[\p{L} -]+):\s*/u.test(raw)||/^\s*#/u.test(raw))return [raw];
  const masked=raw.replace(q,m=>'X'.repeat(m.length));
  const points=[...masked.matchAll(/[.!?;]\s+/gu)].map(m=>m.index+m[0].length);
  const chunks=[];let from=0;
  for(const to of [...points,raw.length]){chunks.push(raw.slice(from,to).trimEnd());from=to}
  if(chunks.length<2||!chunks.some(c=>{const x=fold(c.replace(/^[-*]\s+/u,'')),m=p.start.exec(x);return active&&authorOpening(c,language)||openNarrative[language].actor.test(narrativeContent(c))||m&&p.actor.test(x.slice(m[0].length).replace(q,(_,v)=>v))}))return [raw];
  return chunks.filter(Boolean)
 }).flatMap(raw=>/^\s*(?:[-*]\s*)?(?:[\p{L} -]+):\s*/u.test(raw)||/^\s*#/u.test(raw)?[raw]:active?authorParts(raw,language).flatMap(part=>typeof part==='string'?narrativeParts(part,language):[part]):narrativeParts(raw,language))
}
export function parseScenarioStories(prompt,language='en'){
 const p=rolePatterns[language];if(!p||typeof prompt!=='string')throw TypeError('Invalid scenario brief');
 const keep=[],stories=[],sentences=[];let block=false,seenHeader=false,blockCount=0;
 for(const [i,raw] of storyLines(prompt,language,p).entries()){
  const line=i+1;if(typeof raw!=='string')return scenarioQuestion(language,raw.issue,line);const text=raw.trim();
  if(p.header.test(text)){if(seenHeader)return scenarioQuestion(language,'syntax',line);seenHeader=true;block=true;continue}
  if(block&&/^##\s+/u.test(text))block=false;
  const content=text.replace(/^[-*]\s+/u,'').replace(/[.!?;]$/u,'');
  // Stories can appear as standalone lines or in an optional dedicated block.
  // Quoted literal content and labeled text remain unchanged.
  const refs=[];const mask=content.replace(q,(_,v)=>{refs.push(v);return '@'+refs.length});
  const normalized=fold(mask),start=p.start.exec(normalized);
  if(!start){if(block&&text)return scenarioQuestion(language,'syntax',line);if(!block)keep.push(raw);continue}
  const parsed=p.actor.exec(normalized.slice(start[0].length));
  if(!parsed&&!block&&!/\b(?:i (?:want|need|must)|dua te|kam nevoje te|duhet te mund te|je (?:veux|souhaite|dois|ne dois))\b/u.test(normalized)){keep.push(raw);continue}
  if(!parsed||stories.length>=24||refs.some(x=>!safe(x))||/[<>\u0000-\u001f]/u.test(content))return scenarioQuestion(language,'syntax',line);
  let [,actor,modal,action]=parsed;const role=p.visitor.includes(actor)?'visitor':'owner',deny=modal===p.deny;
  if(deny&&role==='owner')return scenarioQuestion(language,'syntax',line);
  let rationale=null;
  const purpose=purposeSeparator[language].exec(action);
  if(purpose){rationale=action.slice(purpose.index+purpose[0].length);action=action.slice(0,purpose.index);if(!validPurpose(rationale,language))return scenarioQuestion(language,'syntax',line)}
  let story=null;
  const scoped=refs.length===1&&role==='visitor'&&!deny?scopeSuffix[language].exec(action):null;
  if(!refs.length||scoped){const verb=scoped?action.slice(0,scoped.index):action;const capability=Object.keys(capabilities[language]).find(k=>capabilities[language][k].test(verb));
   if(capability&&ownerKeys.has(capability)===(role==='owner')){
    story={line,role,kind:'capability',action:capability,deny,...(scoped?{target:refs[0]}:{})};
    sentences.push(prefixes[language][deny?'deny':role]+canonical[language][capability]+'.');
   }
  }else if(!deny&&refs.length===2){
   for(const kind of ['program','component','collection','report']){const m=named[language][kind].exec(action);if(!m)continue;
    if((kind==='collection'||kind==='report')!==(role==='owner'))break;
    story={line,role,kind,title:refs[0],target:refs[1],...(kind==='component'?{component:componentMap[m[1]]}:{})};break
   }
  }
  if(!story)return scenarioQuestion(language,'syntax',line);if(rationale)story.rationale=rationale;
  if(stories.some(s=>JSON.stringify({...s,line:0})===JSON.stringify({...story,line:0})))return scenarioQuestion(language,'syntax',line);
  stories.push(story);if(block)blockCount++;
 }
 if(!stories.length)return seenHeader?scenarioQuestion(language,'syntax'):{prompt,stories:[]};
 if(seenHeader&&!blockCount)return scenarioQuestion(language,'syntax');
 const caps=stories.filter(s=>s.kind==='capability');
 for(const s of caps){
  if(caps.some(x=>features[x.action]===features[s.action]&&x.deny!==s.deny))return scenarioQuestion(language,'conflict',s.line);
  if(s.role==='owner'&&!caps.some(x=>!x.deny&&x.role==='visitor'&&(x.action===peer[s.action]||s.action==='stock'&&x.action==='order')))return scenarioQuestion(language,'owner',s.line);
 }
 const bindings=scenarioFeatureBindings(stories);if(bindings===null)return scenarioQuestion(language,'conflict');
 if(Object.keys(bindings).length&&/\b(?:no (?:additional|extra) sections|without (?:additional|extra) sections|only (?:the )?specified sections|do not add (?:any )?sections|pa seksione shtese|mos shto seksione|vetem seksionet e kerkuara|sans sections supplementaires|uniquement les sections demandees)\b/u.test(fold(keep.join('\n'))))return scenarioArchitectureQuestion(language);
 const base=keep.join('\n').trim();if(!base)return scenarioQuestion(language,'syntax');
 // Insert canonical role commands before an outline, so they are not parsed as
 // page/section copy. The original prompt remains intact for generation input.
 const lines=base.split('\n'),at=lines.findIndex(x=>/^\s*##\s+/u.test(x));lines.splice(at<0?lines.length:at,0,...sentences);
 return {prompt:lines.join('\n'),stories:normalizeScenarioStories(stories)};
}
export function normalizeScenarioStories(stories){
 if(!Array.isArray(stories)||stories.length<1||stories.length>24||new Set(stories.map(s=>s.line)).size!==stories.length)throw Error('Invalid scenario stories');
 return stories.map(s=>{
  if(!s||!Number.isSafeInteger(s.line)||s.line<1||s.line>12000||!['visitor','owner'].includes(s.role))throw Error('Invalid scenario story');
  const rationale=s.rationale===undefined?{}:{rationale:s.rationale};if(s.rationale!==undefined&&!Object.keys(purposePattern).some(l=>validPurpose(s.rationale,l)))throw Error('Invalid scenario rationale');
  if(s.kind==='capability'){if(!Object.hasOwn(features,s.action)||ownerKeys.has(s.action)!==(s.role==='owner')||typeof s.deny!=='boolean'||s.deny&&s.role!=='visitor')throw Error('Invalid scenario capability');if(s.target!==undefined&&(!safe(s.target)||s.role!=='visitor'||s.deny)||s.expectedPath!==undefined&&(s.target===undefined||typeof s.expectedPath!=='string'||!/^[a-z0-9-]+\.html$/u.test(s.expectedPath)))throw Error('Invalid scoped scenario');return {line:s.line,role:s.role,kind:s.kind,action:s.action,deny:s.deny,...(s.target!==undefined?{target:s.target}:{}),...(s.expectedPath!==undefined?{expectedPath:s.expectedPath}:{}),...rationale}}
  if(!['program','component','collection','report'].includes(s.kind)||!safe(s.title)||!safe(s.target)||(s.kind==='collection'||s.kind==='report')!==(s.role==='owner')||s.kind==='component'&&!['configurator','wizard','faq','choice','table'].includes(s.component))throw Error('Invalid named scenario');
  return {line:s.line,role:s.role,kind:s.kind,title:s.title,target:s.target,...(s.kind==='component'?{component:s.component}:{}),...rationale}
 });
}
// A shared physical feature has one explicitly chosen page. Catalog and
// ordering share the same real operational surface; no invented per-page roles.
export function scenarioFeatureBindings(stories){
 const bindings=Object.create(null);
 for(const s of stories)if(s.kind==='capability'&&s.target!==undefined){
  const feature=storageFeature(s.action);if(bindings[feature]!==undefined&&!match(bindings[feature],s.target))return null;
  bindings[feature]=s.target;
 }
 return bindings;
}
export function scenarioArchitectureQuestion(language){
 return {questions:[{en:'Declare the exact pages for the website and one unique destination for each scoped visitor function. The same catalogue and order functions must share a page; existing functional sections must not conflict with the destination.',sq:'Deklaro faqet e sakta dhe një destinacion unik për çdo funksion të vizitorit. Katalogu dhe porositë duhet të ndajnë të njëjtën faqe; seksionet funksionale ekzistuese nuk duhet të bien në konflikt.',fr:'Déclarez les pages exactes et une destination unique pour chaque fonction visiteur. Le catalogue et les commandes partagent la même page ; les rubriques fonctionnelles existantes ne doivent pas contredire cette destination.'}[language]]};
}
export function applyScopedScenarioRequirements(requirements,stories,language){
 if(!stories.some(s=>s.kind==='capability'&&s.target!==undefined))return requirements;
 const required=new Set(requirements.required),disabled=new Set(requirements.disabled);
 for(const s of stories.filter(s=>s.kind==='capability')){
  const feature=features[s.action],physical=storageFeature(s.action);
  if(s.deny){
   if(required.has(feature))return {...requirements,...scenarioQuestion(language,'conflict',s.line)};
   disabled.add(feature);continue;
  }
  if([feature,physical].some(k=>disabled.has(k)||requirements.excluded.includes(k)||requirements.informationalOnly.includes(k)))return {...requirements,...scenarioQuestion(language,'conflict',s.line)};
  required.add(feature);required.add(physical);
 }
 if(required.has('catalog')&&!required.has('orders'))disabled.add('orders');
 return {...requirements,required:[...required],disabled:[...disabled]};
}
export function bindScenarioArchitecture(stories,pages,language){
 if(!stories.some(s=>s.target!==undefined&&s.kind==='capability'))return {stories};
 if(!Array.isArray(pages))return scenarioArchitectureQuestion(language);
 const bound=stories.map(s=>{
  if(s.kind!=='capability'||s.target===undefined)return s;
  const matches=pages.filter(p=>match(p.title,s.target)||p.path===s.target);
  return matches.length===1?{...s,expectedPath:matches[0].path}:null;
 });
 if(bound.some(s=>!s))return scenarioArchitectureQuestion(language);
 return {stories:normalizeScenarioStories(bound)};
}
export function preflightScenarioStories(stories,{programs=[],components=[],collections=[]},language){
 for(const s of stories){
  let hits;
  if(s.kind==='program')hits=programs.filter(p=>match(p.graph.title,s.title)&&match(p.page,s.target));
  if(s.kind==='component')hits=components.filter(p=>p.kind===s.component&&match(p.title,s.title)&&match(p.page,s.target));
  if(s.kind==='collection')hits=collections.filter(p=>p.schema.access==='private'&&match(p.schema.title,s.title)&&match(p.page,s.target));
  if(s.kind==='report')hits=collections.filter(p=>p.schema.access==='private'&&match(p.schema.title,s.target)&&p.schema.reports?.some(r=>match(r.title,s.title)));
  if(hits&&hits.length!==1)return scenarioQuestion(language,'missing',s.line);
 }
 return null
}
export function scenarioAnalysis(files,stories){
 const verified=normalizeScenarioStories(stories),featuresPresent=websiteFeatures(files),paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),collection=collectionSourceState(files);
 const rows=verified.map(s=>{
  let covered=false,route=null;
  if(s.kind==='capability'){
   const f=features[s.action],enabled=f==='orders'?featuresPresent.catalog&&ordersAllowed(files):featuresPresent[f];covered=s.deny?!enabled:enabled;if(!s.deny&&covered){const routes=paths.filter(p=>pageWebsiteFeature(p,files[p],storageFeature(s.action)));if(s.target!==undefined){route=s.expectedPath??null;covered=route!==null&&routes.length===1&&routes[0]===route&&hasWebsiteFeature(files[route].replace(/<!--[\s\S]*?-->|<(?:script|style|template)\b[^>]*>[\s\S]*?<\/(?:script|style|template)>/giu,''),storageFeature(s.action));if(!covered)route=null}else route=routes[0]??null;}
  }else if(s.kind==='report'){
   const hits=collection.records.filter(r=>r.schema.access==='private'&&match(r.schema.title,s.target)&&r.schema.reports?.some(x=>match(x.title,s.title)));
   covered=collection.ok&&hits.length===1;if(covered)route=hits[0].path;
  }else{
   try{route=resolveAssistantPage(files,s.target)}catch{route=null}
   if(route){
    if(s.kind==='program'){const state=programState(files,route);covered=state.ok&&state.records.filter(r=>match(r.graph.title,s.title)).length===1}
    if(s.kind==='component'){const state=componentState(files,route);covered=state.ok&&state.blocks.filter(r=>r.kind===s.component&&match(r.title,s.title)).length===1}
    if(s.kind==='collection')covered=collection.ok&&collection.records.filter(r=>r.path===route&&r.schema.access==='private'&&match(r.schema.title,s.title)).length===1
   }
  }
  return {...s,route,covered}
 });
 return {version:1,total:rows.length,covered:rows.filter(r=>r.covered).length,complete:rows.every(r=>r.covered),stories:rows,configurationVerified:false,publicationAuthorized:false,paymentsEnabled:false}
}
