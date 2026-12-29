// V9.1: grounded, role-aware requirements, not free-form code execution.
// Strong ability modals distinguish requirements from ordinary marketing copy.
// Parse the entire claimed requirement or request clarification; never silently
// discard a constraint or convert an unsupported action into a working feature.
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/gu,"'").toLowerCase().trim().replace(/\s+/gu,' ').replace(/\bd'(?=(?:envoyer|explorer|examiner)\b)/gu,'de ');
const quoted=/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu;
// V13.1: parse an explicit desired ability independently from its wording.
// A broad "I want visitors to..." remains available to other generation
// grammars (e.g. numeric calculators); only explicit ability/permission
// commands are consumed here.
const actorNames={
 en:['(?:the )?(?:visitors|customers|clients)','(?:the )?(?:owner|administrator)'],
 sq:['(?:vizitoret|klientet)','(?:pronari|administratori)'],
 fr:['(?:les )?(?:visiteurs|clients)','(?:le |la )?(?:proprietaire|administrateur|administratrice)']
};
const build=(language,role,negative)=>{
 const actor=actorNames[language][role];
 const old={
  en:negative?'(?:must|should) not be able to':role?'(?:must|should|needs to) (?:be able to|have the ability to)':'(?:must|should|need to) (?:be able to|have the ability to)',
  sq:negative?'nuk duhet te (?:mund te|ken[e]? mundesi(?:ne)? te|kete mundesi(?:ne)? te)':role?'duhet te (?:mund te|kete mundesi(?:ne)? te)':'duhet te (?:mund te|kene mundesi(?:ne)? te)',
  fr:negative?(role?'ne (?:doit|devrait) pas pouvoir':'ne (?:doivent|devraient) pas pouvoir'):(role?'(?:doit|devrait) pouvoir':'(?:doivent|devraient) pouvoir')
 }[language];
 const added={
  en:negative?[`(?:i want|we want) ${actor} (?:not to be able to|to be unable to)`,`(?:do not|don't) (?:allow|enable) ${actor} to`,`(?:the site|the website) (?:must|should) not (?:allow|enable) ${actor} to`]:[`(?:i want|we want) ${actor} to (?:be able to|have the ability to)`,`(?:let ${actor}|(?:allow|enable) ${actor} to)`,`(?:the site|the website) (?:must|should) (?:allow|enable) ${actor} to`],
  sq:negative?[`dua qe ${actor} te mos mund te`,`mos (?:lejo|mundeso) qe ${actor} te`,`(?:faqja|website-i) nuk duhet te lejoje qe ${actor} te`]:[`dua qe ${actor} te (?:mund te|${role?'kete':'kene'} mundesi(?:ne)? te)`,`(?:lejo|mundeso) qe ${actor} te`,`(?:faqja|website-i) duhet te (?:lejoje|mundesoje) qe ${actor} te`],
  fr:negative?[`(?:je veux|nous voulons) que ${actor} ne ${role?'puisse':'puissent'} pas`,`ne (?:permettez|permettre) pas ${role?"(?:au proprietaire|a l'administrateur|a la proprietaire)":"aux (?:visiteurs|clients)"} de`]:[`(?:je veux|nous voulons) que ${actor} ${role?'puisse':'puissent'}`,`(?:(?:le site|le site web) doit permettre|permettez|permettre) ${role?"(?:au proprietaire|a l'administrateur|a la proprietaire)":"aux (?:visiteurs|clients)"} de`]
 }[language];
 return new RegExp('^(?:'+[actor+' '+old,...added].join('|')+') ','u');
};
const actors=Object.fromEntries(Object.keys(actorNames).map(l=>[l,[build(l,0,false),build(l,1,false)]]));
const negativeActors=Object.fromEntries(Object.keys(actorNames).map(l=>[l,[build(l,0,true),build(l,1,true)]]));
const exclusions={
 en:{enquiries:'No contact forms.',reservations:'No reservations.',catalogue:'No catalog.',orders:'No orders.',payments:'No online payments.'},
 sq:{enquiries:'Pa formularë kontakti.',reservations:'Pa rezervime.',catalogue:'Pa katalog.',orders:'Pa porosi.',payments:'Pa pagesa online.'},
 fr:{enquiries:'Sans formulaire de contact.',reservations:'Sans réservations.',catalogue:'Sans catalogue.',orders:'Sans commandes.',payments:'Sans paiement en ligne.'}
};
const paymentAction={en:/^(?:pay online|make online payments|pay by card)$/u,sq:/^(?:paguajne online|paguajne me karte|bejne pagesa online)$/u,fr:/^(?:payer en ligne|payer par carte|effectuer des paiements en ligne)$/u};
const paymentSuffix={en:/ without online payments?$/u,sq:/ pa pagesa online$/u,fr:/ sans paiement en ligne$/u};
const grammar={
 en:[
 {enquiries:/^(?:send|submit|fill in) (?:a |an )?(?:(?:contact )?message|contact request|quote request|request for a quote|contact form)s?$|^(?:request|ask for) (?:a )?(?:quote|price estimate)$/u,
 reservations:/^(?:request|make|submit|ask for) (?:a |an )?(?:reservation|booking|appointment)(?: request)?s?(?: (?:with|subject to|requiring) (?:manual )?owner confirmation)?$/u,
 catalogue:/^(?:view|browse|see|explore|consult) (?:the |our )?(?:products|catalogue|catalog|menu)(?: and (?:their )?prices)?$/u,
 orders:/^(?:send|submit|place) (?:an? )?(?:order requests?|orders)(?: without online payments?)?$/u},
 {inventory:/^(?:manage|track|update|control|maintain|edit) (?:the |product )?(?:stock|inventory)$/u,
 reservations:/^(?:confirm|approve|review|manage) (?:the |customer )?(?:reservation|booking|appointment) requests$/u,
 enquiries:/^(?:read|review|manage) (?:the |customer )?contact messages$/u,
 orders:/^(?:confirm|approve|review|manage|fulfill|fulfil) (?:the |customer )?(?:orders|order requests)$/u}],
 sq:[
 {enquiries:/^(?:dergojne (?:nje )?(?:mesazh kontakti|kerkese per oferte|formular kontakti)|kerkojne (?:nje )?(?:oferte|preventiv))$/u,
 reservations:/^(?:kerkojne (?:nje )?(?:rezervim|takim)|dergojne (?:nje )?kerkese per (?:rezervim|takim))(?: (?:me|vetem me) konfirmim nga pronari)?$/u,
 catalogue:/^(?:shohin|shikojne|shfletojne|eksplorojne) (?:produktet|katalogun|menune)(?: dhe cmimet)?$/u,
 orders:/^(?:dergojne (?:nje )?kerkese per porosi|bejne (?:nje )?porosi|kerkojne (?:nje )?porosi)(?: pa pagesa online)?$/u},
 {inventory:/^(?:menaxhoje|kontrolloje|perditesoje|gjurmoje|ndryshoje) (?:stokun|inventarin)$/u,
 reservations:/^(?:konfirmoje|miratoje|shqyrtoje|menaxhoje) kerkesat per (?:rezervime|takime)$/u,
 enquiries:/^(?:lexoje|shqyrtoje|menaxhoje) mesazhet e kontaktit$/u,
 orders:/^(?:konfirmoje|shqyrtoje|menaxhoje|permbushe) (?:porosite|kerkesat per porosi)$/u}],
 fr:[
 {enquiries:/^(?:envoyer|soumettre) (?:un message de contact|une demande de (?:contact|devis)|un formulaire de contact)$|^demander un devis$/u,
 reservations:/^(?:demander (?:une reservation|un rendez-vous)|(?:envoyer|soumettre) une demande de (?:reservation|rendez-vous))(?: (?:avec|sous reserve de) confirmation du proprietaire)?$/u,
 catalogue:/^(?:consulter|voir|parcourir|explorer) (?:les produits|le catalogue|le menu)(?: et les prix)?$/u,
 orders:/^(?:envoyer|soumettre) une demande de commande(?: sans paiement en ligne)?$|^passer une commande(?: sans paiement en ligne)?$/u},
 {inventory:/^(?:gerer|suivre|controler|mettre a jour|modifier) (?:le stock|les stocks|l'inventaire)$/u,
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
 en:/\s*[,;]\s*|\s+and\s+(?=(?:send|submit|fill in|request|ask for|make|view|browse|see|explore|consult|place|manage|track|update|control|maintain|edit|confirm|approve|review|read|fulfill|fulfil|pay)\b)/u,
 sq:/\s*[,;]\s*|\s+dhe\s+(?:te\s+)?(?=(?:dergojne|kerkojne|shohin|shikojne|shfletojne|eksplorojne|bejne|paguajne|menaxhoje|kontrolloje|perditesoje|gjurmoje|ndryshoje|konfirmoje|miratoje|shqyrtoje|lexoje|permbushe)\b)/u,
 fr:/\s*[,;]\s*|\s+et\s+(?=(?:envoyer|soumettre|demander|consulter|voir|parcourir|explorer|passer|payer|gerer|suivre|controler|mettre|modifier|confirmer|examiner|lire|traiter)\b)/u
};
// Keep quoted prose and labeled source content untouched. An actor sentence is
// an instruction only when it begins a logical sentence with a strong modal.
const copyLine=/^\s*[-*]?\s*(?:heading|headline|title|text|body|copy|description|subtitle|card|button|question|event|project name|content topics|content audience|content tone|row|entry|item|cta|answer|titulli|titull|teksti|tekst|pershkrim(?:i)?|nentitulli|karte|buton|pyetje|emri i projektit|temat e permbajtjes|audienca e permbajtjes|toni i permbajtjes|rreshti|artikull|pergjigje|titre|texte|description|sous-titre|carte|bouton|question|nom du projet|sujets du contenu|public du contenu|ton du contenu|ligne|element|reponse)\s*:/iu;
const reason={
 en:{alternative:'Choose one required action instead of alternatives, or specify both explicitly.',payment:'Online payment processing is not enabled. Should visitors submit unpaid requests instead?',owner:'Owner permission restrictions require a separately defined access policy. Please specify the authorized role and action.'},
 sq:{alternative:'Zgjidh veprimin e kërkuar në vend të alternativave, ose kërko të dyja qartësisht.',payment:'Pagesat online nuk janë aktive. A duhet vizitorët të dërgojnë kërkesa pa pagesë online?',owner:'Kufizimet e pronarit kërkojnë politikë të veçantë autorizimi. Përcakto rolin dhe veprimin e lejuar.'},
 fr:{alternative:'Choisissez une action obligatoire au lieu des alternatives, ou demandez explicitement les deux.',payment:'Le paiement en ligne n’est pas activé. Les visiteurs doivent-ils envoyer des demandes sans paiement ?',owner:'Les restrictions du propriétaire nécessitent une politique d’accès distincte. Précisez le rôle et l’action autorisés.'}
};
const failure=(language,key)=>({questions:[reason[language]?.[key]??q[language]]});
const contrast={en:/[,;]?\s+(?:but|and)\s+not\s+/u,sq:/[,;]?\s+(?:por|dhe)\s+(?:jo|te mos)\s+(?:te\s+)?/u,fr:/[,;]?\s+(?:mais|et)\s+pas\s+/u};
const alternatives={en:/\s+or\s+/u,sq:/\s+ose\s+/u,fr:/\s+ou\s+/u};
export function parseDeepBusinessRequirements(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000||!Object.hasOwn(actors,language))throw TypeError('Invalid deep requirements');
 const goals=[],lines=[],excluded=new Set();
 const modal=[...actors[language],...negativeActors[language]];
 for(const raw of prompt.split(/\r?\n/)){
  if(copyLine.test(fold(raw))){lines.push(raw);continue}
  const masked=raw.replace(quoted,m=>'X'.repeat(m.length));
  const boundaries=[...masked.matchAll(/[.!?](?=\s|$)/gu)].map(m=>({end:m.index+1,next:m.index+1}));
  const join={en:/(?:[,;]?\s+(?:and|but|while)\s+|;\s*)/giu,sq:/(?:[,;]?\s+(?:dhe|ndersa|ndërsa|por)\s+|;\s*)/giu,fr:/(?:[,;]?\s+(?:et|mais|tandis que)\s+|;\s*)/giu}[language];
  const desire={en:/^(?:i want|we want) /u,sq:/^dua /u,fr:/^(?:je veux|nous voulons) /u}[language];
  for(const m of masked.matchAll(join)){
   const prev=Math.max(0,...boundaries.filter(b=>b.next<=m.index).map(b=>b.next));
   const previousBoundary=boundaries.find(b=>b.next===prev);
   const previous=(previousBoundary?.inherit??'')+fold(raw.slice(prev,m.index).replace(/^\s*[-*]\s+/u,''));
   if(!modal.some(re=>re.test(previous)))continue;
   const suffix=fold(raw.slice(m.index+m[0].length));
   const inherited=desire.exec(previous)?.[0]??'';
   // An omitted common verb is accepted only at an explicit conjunction,
   // never across sentences or semicolons or ordinary marketing copy.
   const allowInheritance=!m[0].includes(';')&&/^(?:[, ]*(?:and|dhe|et)\s+)$/iu.test(m[0]);
   if(modal.some(re=>re.test(suffix)))boundaries.push({end:m.index,next:m.index+m[0].length});
   else if(allowInheritance&&inherited&&modal.some(re=>re.test(inherited+suffix)))boundaries.push({end:m.index,next:m.index+m[0].length,inherit:inherited});
  }
  boundaries.sort((a,b)=>a.end-b.end);
  if(boundaries.at(-1)?.end!==raw.length)boundaries.push({end:raw.length,next:raw.length});
  let start=0,remaining=[],inherit='';
  for(const boundary of boundaries){
   const {end,next}=boundary;
   if(end<start)continue;
   const fragment=raw.slice(start,end);start=next;
   const body=inherit+fold(fragment.replace(/^\s*[-*]\s+/u,'')).replace(/[.!?]$/u,'');inherit=boundary.inherit??'';
   const match=modal.findIndex(re=>re.test(body));
   if(match===-1){remaining.push(fragment);continue}
   const negative=match>=2,actor=match%2;
   const action=body.replace(modal[match],'');
   if(negative&&actor!==0)return failure(language,'owner');
   if(fragment.match(quoted))return failure(language);
   // A negative contrast attaches only to the same explicit actor. Once a
   // negative scope begins it stays negative, rather than silently granting
   // subsequent actions. A second contrast is ambiguous and must be clarified.
   const parts=action.split(contrast[language]);
   if(parts.length>2||negative&&parts.length>1)return failure(language);
   for(const [i,part] of parts.entries()){
    const forbidden=negative||i===1;
    if(forbidden&&actor!==0)return failure(language,'owner');
    if(!forbidden&&alternatives[language].test(part))return failure(language,'alternative');
    // Under an explicit prohibition, 'A or B' means neither is allowed.
    const negativeList={en:/\s+(?:or|nor)\s+/u,sq:/\s+(?:ose|as)\s+(?:te\s+)?/u,fr:/\s+(?:ou|ni)\s+/u}[language];
    const direct=Object.keys(grammar[language][actor]).find(k=>grammar[language][actor][k].test(part));
    const actions=direct?[part]:(forbidden?part.split(negativeList):[part]).flatMap(value=>value.split(splitActions[language]));
    for(const a of actions){
     const normalized=a.trim().replace(language==='sq'?/^te /u:/^$/u,'');
     if(paymentAction[language].test(normalized)){
      if(!forbidden)return failure(language,'payment');
      excluded.add('payments');continue;
     }
     const id=Object.keys(grammar[language][actor]).find(k=>grammar[language][actor][k].test(normalized));
     if(!id)return failure(language);
     if(forbidden){excluded.add(id);continue}
     if(paymentSuffix[language].test(normalized))excluded.add('payments');
     if(!goals.includes(id))goals.push(id);
    }
   }
  }
  lines.push(remaining.join('').trimEnd());
 }
 if(goals.some(goal=>excluded.has(goal)))return {questions:[{en:'A requested ability conflicts with an excluded ability. Which action should be allowed?',sq:'Një veprim i kërkuar bie në konflikt me një veprim të përjashtuar. Cilin veprim lejon?',fr:'Une action demandée contredit une action exclue. Quelle action doit être autorisée ?'}[language]]};
 const base=lines.join('\n').trim();
 if(!base&&(goals.length||excluded.size))return failure(language);
 return {goals,basePrompt:goals.length||excluded.size?[base,...[...excluded].map(id=>exclusions[language][id])].join('\n'):prompt};
}
