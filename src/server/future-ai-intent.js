/** Conservative bilingual routing. Only explicit language work leaves XSUS AI. */
const definitions = [
  {intent:'solve_problem',language:'sq',locale:'sq',pattern:/^(?:më\s+)?zgjidh\s+(?:këtë\s+problem(?:\s+matematikor)?|problemin\s+matematikor|ekuacionin)\s*(?::|[—–]|\n)\s*/i},
  {intent:'solve_problem',language:'en',locale:'en',pattern:/^(?:please\s+)?solve\s+(?:this\s+(?:math\s+)?problem|the\s+equation|this\s+equation)\s*(?::|[—–]|\n)\s*/i},
  {intent:'infer',language:'sq',locale:'sq',pattern:/^(?:më\s+)?(?:arsyeto logjikisht|provo logjikisht|zgjidh problemin logjik)\s*(?::|[—–]|\n)\s*/i},
  {intent:'infer',language:'en',locale:'en',pattern:/^(?:please\s+)?(?:reason logically|prove logically|solve the logic problem)\s*(?::|[—–]|\n)\s*/i},
  {intent:'summarize',language:'en',locale:'en',pattern:/^(?:(?:can you|could you)\s+)?(?:please\s+)?summari[sz]e\s+(?:(?:this|the following)\s+)?(?:text|paragraph|document)(?:\s+in\s+English)?\s*(?::|[—–]|\n)\s*/i},
  {intent:'summarize',language:'sq',locale:'sq',pattern:/^(?:të lutem\s*,?\s*)?(?:më\s+)?përmblidh\s+(?:(?:këtë|kete)\s+)?(?:tekst|tekstin|paragraf|paragrafin|dokument|dokumentin)(?:\s+në\s+shqip)?\s*(?::|[—–]|\n)\s*/i},
  {intent:'summarize',language:'en',locale:'sq',pattern:/^(?:më\s+)?përmblidh\s+(?:(?:këtë|kete)\s+)?(?:tekst|tekstin|paragraf|paragrafin|dokument|dokumentin)\s+në\s+anglisht\s*(?::|[—–]|\n)\s*/i},
  {intent:'professionalize',language:'en',locale:'en',pattern:/^(?:(?:can you|could you)\s+)?(?:please\s+)?(?:make (?:this|the following)(?: text| sentence| paragraph)? more professional|rewrite (?:this|the following)(?: text| sentence| paragraph)? professionally|formalize (?:this|the following)(?: text| sentence| paragraph)?)\s*(?::|[—–]|\n)\s*/i},
  {intent:'professionalize',language:'en',locale:'sq',pattern:/^(?:ma\s+|më\s+)?(?:bëj(?:e)?\s+(?:më\s+)?profesional(?:e)?|riformulo(?:je)?\s+(?:në mënyrë\s+)?profesional(?:e|isht)?)(?:\s+(?:këtë\s+tekst|tekstin))?\s+në\s+anglisht\s*(?::|[—–]|\n)\s*/i},
  {intent:'professionalize',language:'sq',locale:'sq',pattern:/^(?:ma\s+|më\s+)?(?:bëj(?:e)?\s+(?:më\s+)?profesional(?:e)?|riformulo(?:je)?\s+(?:në mënyrë\s+)?profesional(?:e|isht)?)(?:\s+(?:këtë\s+tekst|tekstin))?(?:\s+në\s+shqip)?\s*(?::|[—–]|\n)\s*/i},
  { intent: 'proofread', language: 'en', locale: 'en', pattern: /^(?:please\s+)?(?:proofread|correct the grammar(?: of)?|fix (?:the )?grammar(?: in)?)(?:\s+(?:this|the following)(?:\s+(?:sentence|text|paragraph))?)?\s*(?::|[—–]|\n)\s*/i },
  { intent: 'proofread', language: 'en', locale: 'en', pattern: /^(?:can you|could you|would you)\s+(?:please\s+)?(?:proofread|correct the grammar of|fix the grammar in)\s+(?:this|the following)(?:\s+(?:sentence|text|paragraph))?\s*(?::|[—–]|\n)\s*/i },
  { intent: 'proofread', language: 'en', locale: 'sq', pattern: /^(?:të lutem\s*,?\s*)?(?:më\s+|ma\s+)?(?:korrigjo|rregullo|kontrollo)\s+(?:anglishten|(?:gramatikën|fjalinë|tekstin|paragrafin)\s+(?:në\s+)?anglisht)(?:\s+(?:e|këtë|kete))?\s*(?::|[—–]|\n)\s*/i },
  { intent: 'analyze', language: 'sq', locale: 'sq', pattern: /^(?:të lutem\s*,?\s*)?(?:më\s+|ma\s+)?(?:analizo|shpjego)\s+(?:shqipen|(?:gramatikën|strukturën)(?:\s+e)?\s+(?:kësaj\s+)?fjalie\s+në\s+shqip|(?:këtë|kete)\s+(?:fjali|tekst)\s+në\s+shqip|(?:fjalinë|tekstin)\s+në\s+shqip)\s*(?::|[—–]|\n)\s*/i },
  { intent: 'analyze', language: 'sq', locale: 'en', pattern: /^(?:(?:can you|could you)\s+)?(?:please\s+)?analy[sz]e\s+(?:albanian|(?:this|the following)\s+albanian\s+(?:sentence|text))\s*(?::|[—–]|\n)\s*/i }
];
const followups = [
  {intent:'solve_problem',language:'sq',locale:'sq',pattern:/^zgjidh\s+(?:problemin|ekuacionin)\s+(?:e\s+)?mëparshëm[.!?]?$/i},
  {intent:'solve_problem',language:'en',locale:'en',pattern:/^(?:please\s+)?solve\s+(?:my |the )?(?:previous|last)\s+(?:math problem|equation|problem)[.!?]?$/i},
  {intent:'summarize',language:'en',locale:'en',pattern:/^(?:please\s+)?summari[sz]e\s+(?:my |the )?(?:previous|last)\s+(?:text|message|paragraph)[.!?]?$/i},
  {intent:'summarize',language:'sq',locale:'sq',pattern:/^(?:më\s+)?përmblidh(?:e|je)?\s+(?:tekstin|mesazhin|paragrafin)\s+(?:e\s+)?mëparshëm[.!?]?$/i},
  {intent:'professionalize',language:'en',locale:'en',pattern:/^(?:please\s+)?make\s+(?:my |the )?(?:previous|last)\s+(?:text|message|sentence)\s+more professional[.!?]?$/i},
  {intent:'proofread',language:'en',locale:'en',pattern:/^(?:please\s+)?(?:proofread|correct the grammar of)\s+(?:my |the )?(?:previous|last)\s+(?:sentence|text|message)[.!?]?$/i},
  {intent:'proofread',language:'en',locale:'sq',pattern:/^(?:më\s+|ma\s+)?(?:korrigjo|rregullo)\s+(?:fjalinë|tekstin|mesazhin)\s+(?:e\s+)?(?:mëparshëm|mëparshme|e fundit|e funditën)\s+në\s+anglisht[.!?]?$/i},
  {intent:'analyze',language:'sq',locale:'sq',pattern:/^(?:më\s+|ma\s+)?analizo\s+(?:fjalinë|tekstin|mesazhin)\s+(?:e\s+)?(?:mëparshëm|mëparshme|e fundit)\s+në\s+shqip[.!?]?$/i},
  {intent:'analyze',language:'sq',locale:'en',pattern:/^analy[sz]e\s+(?:my |the )?(?:previous|last)\s+albanian\s+(?:sentence|text|message)[.!?]?$/i}
];
const clarification = [
  {intent:'proofread',language:'en',locale:'en',pattern:/^(?:(?:please|can you|could you)\s+)*(?:proofread|correct the grammar(?: of this sentence)?|fix the grammar)[.!?]?$/i},
  {intent:'proofread',language:'en',locale:'sq',pattern:/^(?:më\s+|ma\s+)?(?:korrigjo|rregullo)\s+(?:anglishten|fjalinë\s+në\s+anglisht)[.!?]?$/i},
  {intent:'analyze',language:'sq',locale:'sq',pattern:/^(?:më\s+|ma\s+)?analizo\s+(?:shqipen|fjalinë\s+në\s+shqip)[.!?]?$/i},
  {intent:'analyze',language:'sq',locale:'en',pattern:/^analy[sz]e\s+albanian[.!?]?$/i}
];
const genericCorrection = /^(?:(?:a mund të|a mundesh të)\s+)?(?:të lutem\s*,?\s*)?(?:më\s+|ma\s+)?(?:korrigjo(?:sh)?|rregullo(?:sh)?)\s+(?:këtë|kete)\s+(?:fjali|tekst|paragraf)\s*(?::|[—–]|\n)\s*/i;
const englishMarkers = /\b(?:i|you|he|she|we|they|the|is|are|was|were|has|have|this|that|my|your|our|their)\b/i;
const albanianMarkers = /[ëç]|\b(?:unë|une|ti|ai|ajo|ne|ju|ata|ato|është|eshte|janë|jane|një|nje|dhe|nuk)\b/i;
function result(rule, fields) { return Object.freeze({intent:rule.intent,language:rule.language,locale:rule.locale,...fields}); }
export function resolveFutureIntent(query) {
  if(typeof query !== 'string' || !query.trim()) return null;
  const clean=query.trim();
  const equation=/^(?:(?<sq>zgjidh ekuacionin)|(?<en>solve (?:the )?equation))\s*:?\s*(?<equation>[+-]?\d+(?:\.\d+)?x\s*[+-]\s*\d+(?:\.\d+)?\s*=\s*[+-]?\d+(?:\.\d+)?)\s*\??$/i.exec(clean);
  if(equation)return result({intent:'solve_problem',language:equation.groups.sq?'sq':'en',locale:equation.groups.sq?'sq':'en'},{text:equation.groups.equation,previous:false});
  // Only obvious quantitative question forms are admitted without an explicit request prefix.
  if(/^(?:kam \d|një produkt kushton \d|çdo kuti ka \d|ndaj \d)[\s\S]+\bsa\s+[\s\S]+\?$/i.test(clean))return result({intent:'solve_problem',language:'sq',locale:'sq'},{text:clean,previous:false});
  if(/^(?:i have \d|one item costs \d|each box contains \d|divide \d)[\s\S]+\b(?:how many|how much|what is the price)\s+[\s\S]+\?$/i.test(clean))return result({intent:'solve_problem',language:'en',locale:'en'},{text:clean,previous:false});
  const percent=/^(?:(?<sq>sa është|sa bëjnë|llogarit)|(?<en>what is|calculate|compute))\s*:?\s*(?<amount>\d+(?:\.\d+)?)\s*%\s*(?:e|of)\s*(?<base>\d+(?:\.\d+)?)\s*\??$/i.exec(clean);
  if(percent) return result({intent:'calculate',language:percent.groups.sq?'sq':'en',locale:percent.groups.sq?'sq':'en'},{text:`${percent.groups.amount}/100*${percent.groups.base}`,previous:false});
  // Admission is limited to complete arithmetic expressions, never arbitrary prose.
  const arithmetic=/^(?:(?<sq>llogarit(?:e)?|sa bën|sa bëjnë|sa është)|(?<en>calculate|compute|what is))\s*:?\s*(?<expression>[0-9.()+*/^\-\s×÷−]+)\s*\??$/i.exec(clean);
  if(arithmetic&&arithmetic.groups.expression.trim()) return result({intent:'calculate',language:arithmetic.groups.sq?'sq':'en',locale:arithmetic.groups.sq?'sq':'en'},{text:arithmetic.groups.expression.trim(),previous:false});
  // Quoted text is another explicit boundary, so ordinary conversation is not intercepted.
  const quoted=/^(.+?)\s+["“]([\s\S]+)["”]$/.exec(clean);
  if(quoted && !quoted[1].endsWith(':')) {
    const parsed=resolveFutureIntent(`${quoted[1]}: ${quoted[2]}`);
    if(parsed) return parsed;
  }
  for(const rule of definitions) {
    const match=rule.pattern.exec(clean);
    if(match) return result(rule,{text:clean.slice(match[0].length).trim(),previous:false});
  }
  const generic=genericCorrection.exec(clean);
  if(generic) {
    const text=clean.slice(generic[0].length).trim();
    if(englishMarkers.test(text) && !albanianMarkers.test(text)) return result({intent:'proofread',language:'en',locale:'sq'},{text,previous:false});
    return result({intent:'clarify',language:null,locale:'sq'},{text:'',previous:false});
  }
  for(const rule of followups) if(rule.pattern.test(clean)) return result(rule,{text:null,previous:true});
  for(const rule of clarification) if(rule.pattern.test(clean)) return result(rule,{text:'',previous:false});
  return null;
}
