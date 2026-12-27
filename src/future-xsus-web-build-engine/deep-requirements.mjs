// V9.1: grounded, role-aware requirements, not free-form code execution.
// Strong ability modals distinguish requirements from ordinary marketing copy.
// Parse the entire claimed requirement or request clarification; never silently
// discard a constraint or convert an unsupported action into a working feature.
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/gu,"'").toLowerCase().trim().replace(/\s+/gu,' ');
const quoted=/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu;
const actors={
 en:[/^(?:the )?(?:visitors|customers|clients) (?:must|should|need to) (?:be able to|have the ability to) /u,/^(?:the )?(?:owner|administrator) (?:must|should|needs to) (?:be able to|have the ability to) /u],
 sq:[/^(?:vizitoret|klientet) duhet te (?:mund te|kene mundesi(?:ne)? te) /u,/^(?:pronari|administratori) duhet te (?:mund te|kete mundesi(?:ne)? te) /u],
 fr:[/^(?:les )?(?:visiteurs|clients) (?:doivent|devraient) pouvoir /u,/^(?:le |la )?(?:proprietaire|administrateur|administratrice) (?:doit|devrait) pouvoir /u]
};
const negativeActors={
 en:[/^(?:the )?(?:visitors|customers|clients) (?:must|should) not be able to /u,/^(?:the )?(?:owner|administrator) (?:must|should) not be able to /u],
 sq:[/^(?:vizitoret|klientet) nuk duhet te (?:mund te|kene mundesi(?:ne)? te) /u,/^(?:pronari|administratori) nuk duhet te (?:mund te|kete mundesi(?:ne)? te) /u],
 fr:[/^(?:les )?(?:visiteurs|clients) ne (?:doivent|devraient) pas pouvoir /u,/^(?:le |la )?(?:proprietaire|administrateur|administratrice) ne (?:doit|devrait) pas pouvoir /u]
};
const exclusions={
 en:{enquiries:'No contact forms.',reservations:'No reservations.',catalogue:'No catalog.',orders:'No orders.',payments:'No online payments.'},
 sq:{enquiries:'Pa formularë kontakti.',reservations:'Pa rezervime.',catalogue:'Pa katalog.',orders:'Pa porosi.',payments:'Pa pagesa online.'},
 fr:{enquiries:'Sans formulaire de contact.',reservations:'Sans réservations.',catalogue:'Sans catalogue.',orders:'Sans commandes.',payments:'Sans paiement en ligne.'}
};
const paymentAction={en:/^(?:pay online|make online payments|pay by card)$/u,sq:/^(?:paguajne online|paguajne me karte|bejne pagesa online)$/u,fr:/^(?:payer en ligne|payer par carte|effectuer des paiements en ligne)$/u};
const paymentSuffix={en:/ without online payments?$/u,sq:/ pa pagesa online$/u,fr:/ sans paiement en ligne$/u};
const grammar={
 en:[
 {enquiries:/^(?:send|submit) (?:a |an )?(?:(?:contact )?message|contact request|quote request|request for a quote)s?$|^request (?:a )?quote$/u,
 reservations:/^(?:request|make|submit) (?:a |an )?(?:reservation|booking|appointment)(?: request)?s?(?: (?:with|subject to) owner confirmation)?$/u,
 catalogue:/^(?:view|browse|see) (?:the |our )?(?:products|catalogue|catalog|menu)(?: and prices)?$/u,
 orders:/^(?:send|submit|place) (?:an? )?(?:order requests?|orders)(?: without online payments?)?$/u},
 {inventory:/^(?:manage|track|update|control) (?:the |product )?(?:stock|inventory)$/u,
 reservations:/^(?:confirm|approve|review|manage) (?:the |customer )?(?:reservation|booking|appointment) requests$/u,
 enquiries:/^(?:read|review|manage) (?:the |customer )?contact messages$/u,
 orders:/^(?:confirm|approve|review|manage|fulfill|fulfil) (?:the |customer )?(?:orders|order requests)$/u}],
 sq:[
 {enquiries:/^(?:dergojne (?:nje )?(?:mesazh kontakti|kerkese per oferte)|kerkojne (?:nje )?oferte)$/u,
 reservations:/^(?:kerkojne (?:nje )?(?:rezervim|takim)|dergojne (?:nje )?kerkese per (?:rezervim|takim))$/u,
 catalogue:/^(?:shohin|shikojne|shfletojne) (?:produktet|katalogun|menune)(?: dhe cmimet)?$/u,
 orders:/^(?:dergojne (?:nje )?kerkese per porosi|bejne (?:nje )?porosi|kerkojne (?:nje )?porosi)(?: pa pagesa online)?$/u},
 {inventory:/^(?:menaxhoje|kontrolloje|perditesoje|gjurmoje) (?:stokun|inventarin)$/u,
 reservations:/^(?:konfirmoje|miratoje|shqyrtoje|menaxhoje) kerkesat per (?:rezervime|takime)$/u,
 enquiries:/^(?:lexoje|shqyrtoje|menaxhoje) mesazhet e kontaktit$/u,
 orders:/^(?:konfirmoje|shqyrtoje|menaxhoje|permbushe) (?:porosite|kerkesat per porosi)$/u}],
 fr:[
 {enquiries:/^(?:envoyer|soumettre) (?:un message de contact|une demande de (?:contact|devis))$|^demander un devis$/u,
 reservations:/^(?:demander (?:une reservation|un rendez-vous)|(?:envoyer|soumettre) une demande de (?:reservation|rendez-vous))$/u,
 catalogue:/^(?:consulter|voir|parcourir) (?:les produits|le catalogue|le menu)(?: et les prix)?$/u,
 orders:/^(?:envoyer|soumettre) une demande de commande(?: sans paiement en ligne)?$|^passer une commande(?: sans paiement en ligne)?$/u},
 {inventory:/^(?:gerer|suivre|controler|mettre a jour) (?:le stock|les stocks|l'inventaire)$/u,
 reservations:/^(?:confirmer|examiner|gerer) les demandes de (?:reservation|reservations|rendez-vous)$/u,
 enquiries:/^(?:lire|examiner|gerer) les messages de contact$/u,
 orders:/^(?:confirmer|examiner|gerer|traiter) les (?:commandes|demandes de commande)$/u}]
};
const q={
 en:'One requested visitor or owner ability is not supported or is ambiguous. Specify contact/quote requests, reservation requests with owner confirmation, catalogue, order requests without payment, or owner stock management. Other actions need separate configuration or development.',
 sq:'Një veprim i kërkuar për vizitorin ose pronarin nuk mbështetet ose është i paqartë. Përcakto kontakt/ofertë, rezervime me konfirmim nga pronari, katalog, porosi pa pagesë ose menaxhim të stokut. Veprimet e tjera kërkojnë konfigurim ose zhvillim më vete.',
 fr:'Une action demandée pour le visiteur ou le propriétaire est ambiguë ou non prise en charge. Précisez contact/devis, réservation avec confirmation du propriétaire, catalogue, commande sans paiement ou gestion du stock. Les autres actions nécessitent une configuration ou un développement distinct.'
};
const splitActions={
 en:/\s*[,;]\s*|\s+and\s+(?=(?:send|submit|request|make|view|browse|see|place|manage|track|update|control|confirm|approve|review|read|fulfill|fulfil)\b)/u,
 sq:/\s*[,;]\s*|\s+dhe\s+(?:te\s+)?(?=(?:dergojne|kerkojne|shohin|shikojne|shfletojne|bejne|menaxhoje|kontrolloje|perditesoje|gjurmoje|konfirmoje|miratoje|shqyrtoje|lexoje|permbushe)\b)/u,
 fr:/\s*[,;]\s*|\s+et\s+(?=(?:envoyer|soumettre|demander|consulter|voir|parcourir|passer|gerer|suivre|controler|mettre|confirmer|examiner|lire|traiter)\b)/u
};
// Keep quoted prose and labeled source content untouched. An actor sentence is
// an instruction only when it begins a logical sentence with a strong modal.
const copyLine=/^\s*[-*]?\s*(?:heading|headline|title|text|body|copy|description|subtitle|card|button|question|event|project name|titulli|titull|teksti|tekst|pershkrim(?:i)?|nentitulli|karte|buton|pyetje|emri i projektit|titre|texte|description|sous-titre|carte|bouton|question|nom du projet)\s*:/iu;
const failure=language=>({questions:[q[language]]});
export function parseDeepBusinessRequirements(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000||!Object.hasOwn(actors,language))throw TypeError('Invalid deep requirements');
 const goals=[],lines=[],excluded=new Set();
 const modal=[...actors[language],...negativeActors[language]];
 for(const raw of prompt.split(/\r?\n/)){
  if(copyLine.test(fold(raw))){lines.push(raw);continue}
  const masked=raw.replace(quoted,m=>'X'.repeat(m.length));
  const boundaries=[...masked.matchAll(/[.!?](?=\s|$)/gu)].map(m=>({end:m.index+1,next:m.index+1}));
  const join={en:/(?:[,;]?\s+(?:and|but)\s+|;\s*)(?=(?:the )?(?:visitors|customers|clients|owner|administrator)\s)/giu,sq:/(?:[,;]?\s+(?:dhe|ndersa|ndërsa|por)\s+|;\s*)(?=(?:vizitoret|vizitorët|klientet|klientët|pronari|administratori)\s)/giu,fr:/(?:[,;]?\s+(?:et|mais)\s+|;\s*)(?=(?:les |le |la )?(?:visiteurs|clients|proprietaire|propriétaire|administrateur|administratrice)\s)/giu}[language];
  for(const m of masked.matchAll(join))if(modal.some(re=>re.test(fold(raw.slice(m.index+m[0].length))))&&modal.some(re=>re.test(fold(raw.slice(Math.max(0,...boundaries.filter(b=>b.next<=m.index).map(b=>b.next)),m.index).replace(/^\s*[-*]\s+/u,'')))))boundaries.push({end:m.index,next:m.index+m[0].length});
  boundaries.sort((a,b)=>a.end-b.end);
  if(boundaries.at(-1)?.end!==raw.length)boundaries.push({end:raw.length,next:raw.length});
  let start=0,remaining=[];
  for(const {end,next} of boundaries){
   if(end<start)continue;
   const fragment=raw.slice(start,end);start=next;
   const body=fold(fragment.replace(/^\s*[-*]\s+/u,'')).replace(/[.!?]$/u,'');
   const match=modal.findIndex(re=>re.test(body));
   if(match===-1){remaining.push(fragment);continue}
   const negative=match>=2,actor=match%2;
   const action=body.replace(modal[match],'');
   if(negative&&actor!==0)return failure(language);
   // Do not mistake quoted titles or a named page for an ability, and do not
   // treat conditions, alternatives, quantities, or negated actions as exact.
   if(fragment.match(quoted))return failure(language);
   const direct=Object.keys(grammar[language][actor]).find(k=>grammar[language][actor][k].test(action));
   const actions=direct?[action]:action.split(splitActions[language]);
   for(const a of actions){
    const normalized=a.trim().replace(language==='sq'?/^te /u:/^$/u,'');
    const id=Object.keys(grammar[language][actor]).find(k=>grammar[language][actor][k].test(normalized));
    if(negative&&paymentAction[language].test(normalized)){excluded.add('payments');continue}
    if(!id)return failure(language);
    if(negative){excluded.add(id);continue}
    if(paymentSuffix[language].test(normalized))excluded.add('payments');
    if(!goals.includes(id))goals.push(id);
   }
  }
  lines.push(remaining.join('').trimEnd());
 }
 const base=lines.join('\n').trim();
 if(!base&&(goals.length||excluded.size))return failure(language);
 return {goals,basePrompt:goals.length||excluded.size?[base,...[...excluded].map(id=>exclusions[language][id])].join('\n'):prompt};
}
