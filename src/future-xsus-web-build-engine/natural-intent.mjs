// Extract only explicitly expressed creative preferences from an instruction's
// opening, never from quoted website copy or the structured content below it.
// These are bounded language patterns, not newly inferred business facts.
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const boundary=/^\s*(?:(?:website structure|website sections|sections|pages|website pages|seksionet|struktura(?: e website-it)?|faqet(?: e website-it)?|structure du site|sections du site|pages du site)|(?:heading|headline|text|title|item|card|button|titulli|teksti|artikull|karte|buton|titre|texte|element|carte|bouton))\s*:/im;
const clause='([^.;!\\n]{1,160})';
const lead={
 style:[
  '(?:i want (?:it|the site|the website) to (?:look|feel|be)|we want (?:it|the site|the website) to (?:look|feel|be)|i want|we want|give (?:it|the website|the site)|make (?:it|the site|the website)|the (?:site|website|design|look) should (?:be|feel|look)|use)\\s+(?:a |an |the |more |very )?',
  '(?:dua qe (?:faqja|website-i|dizajni) te (?:duket|jete)|dua|deshiroj|e dua|beje (?:faqen|website-in|dizajnin)?|faqja duhet te jete|dizajni duhet te jete|perdore|perdor)\\s+(?:nje |me |shume |te |i |e )?',
  '(?:je veux que le site (?:soit|paraisse)|je souhaite que le site soit|je veux|je souhaite|donnez (?:au site|lui)|rendez (?:le site|la page)|le site doit etre|le design doit etre|utilisez)\\s+(?:un |une |plus |tres )?'
 ],
 audience:[
  '(?:designed for|intended for|aimed at|target(?:ed|ing) (?:at|towards)|audience is|target audience is)',
  '(?:i drejtohet|drejtohet (?:tek|te)|synon|audienca eshte|publiku eshte|i destinuar per|e destinuar per)',
  '(?:destine(?:e)? (?:a|aux)|s.adresse (?:a|aux)|public cible est|cible principale est)'
 ],
 goal:[
  '(?:the (?:main|primary) goal is(?: to)?|the (?:main|primary) objective is(?: to)?|the priority is(?: to)?|i want visitors to|we want visitors to)',
  '(?:qellimi kryesor eshte(?: qe| te)?|objektivi kryesor eshte(?: qe| te)?|prioriteti eshte(?: qe| te)?|dua qe vizitoret te|dua qe klientet te)',
  '(?:l.objectif principal est(?: de| que)?|la priorite est(?: de| que)?|je veux que les visiteurs|je veux que les clients)'
 ]
};
const styleStart=/^(?:(?:website|site|design|look|style|dizajn|stil|faqe)\s+(?:me |te |i |e |de |plus )?)?(?:luxur\w*|premium|elegant\w*|luksoz\w*|luxe|haut de gamme|welcoming|friendly|warm|family[- ]friendly|mikprites\w*|ngroht\w*|chaleureux|accueillant\w*|technical|industrial|precision|teknik\w*|technique|industriel\w*|bold|energetic|dynamic|guximsh\w*|energjik\w*|audacieu\w*|dynamique|minimal\w*|clean and simple|epure\w*|editorial\w*|magazine|revistore|cinematic|cinematograph\w*|cinematique|kinematograf\w*)\b/u;
const negated=(s,index)=>/\b(?:not|no|without|avoid|don.t|do not|mos|jo|pa|nuk|sans|pas de|ne veux pas|eviter)\s+(?:[\w'-]+\s+){0,3}$/u.test(s.slice(Math.max(0,index-54),index));
export function naturalCreativeIntent(prompt){
 const scope=fold(prompt).split(boundary)[0].slice(0,1200)
  .replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ').replace(/^\s*[-*]\s+.*$/gmu,' ');
 return Object.fromEntries(Object.entries(lead).map(([field,patterns])=>{
  const hits=[];
  for(const p of patterns){const re=new RegExp('\\b(?:'+p+')'+(field==='style'?'':'\\s+')+clause,'gu');for(const m of scope.matchAll(re))if(!negated(scope,m.index)&&(field!=='style'||styleStart.test(m[1].trim())))hits.push(m[1].trim())}
  return [field,[...new Set(hits)].join(' ; ')];
 }));
}
