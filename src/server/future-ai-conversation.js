/** Bounded conversational intent resolution, no cross-session memory or user profiling. */
import { resolveFutureIntent } from './future-ai-intent.js';

const SUPPORTED=new Set(['proofread','explain','analyze','summarize','professionalize','calculate','infer','solve_problem','ask_source']);
const semanticForms=[
  ['explain','en','sq',/^(?:më\s+)?(?:shpjego korrigjimet|shpjego gabimet në anglisht)\s*[:—–]\s*/i],
  ['explain','en','en',/^(?:please\s+)?explain (?:the )?corrections\s*[:—–]\s*/i],
  ['proofread','en','sq',/^(?:a mund të|a mundesh të|të lutem)\s+(?:ma\s+|më\s+)?(?:korrigjosh|rregullosh)\s+(?:këtë\s+)?(?:fjali|fjalinë|tekst|tekstin)\s+në\s+anglisht\s*[:—–]\s*/i],
  ['analyze','sq','sq',/^(?:a mund të|a mundesh të|të lutem)\s+(?:ma\s+|më\s+)?(?:analizosh|shpjegosh)\s+(?:këtë\s+)?(?:fjali|fjalinë|tekst|tekstin)\s+në\s+shqip\s*[:—–]\s*/i],
  ['summarize','sq','sq',/^(?:a mund të|a mundesh të|të lutem)\s+(?:ma\s+|më\s+)?përmbledhësh\s+(?:këtë\s+)?(?:tekst|tekstin|dokument|dokumentin)\s*[:—–]\s*/i],
  ['summarize','en','en',/^(?:give me|write|provide)\s+(?:a\s+)?(?:brief\s+)?summary\s+of\s+(?:this|the following)(?:\s+(?:text|document|paragraph))?\s*[:—–]\s*/i],
  ['proofread','en','en',/^(?:can you|could you|please)\s+(?:check|correct|fix)\s+(?:this|the following)\s+(?:English\s+)?(?:sentence|text)\s+for\s+(?:grammar|grammatical errors)\s*[:—–]\s*/i],
  ['professionalize','en','en',/^(?:can you|could you|please)\s+make\s+(?:this|the following)\s+(?:text|sentence)\s+sound\s+more\s+professional\s*[:—–]\s*/i],
];
const missingForms=[
  ['summarize','sq','sq',/^(?:më\s+)?përmblidh\s+(?:këtë\s+)?(?:tekst|tekstin|dokument|dokumentin)[.!?]?$/i],
  ['summarize','en','en',/^(?:please\s+)?summari[sz]e\s+(?:this|the following)\s+(?:text|document|paragraph)[.!?]?$/i],
  ['professionalize','sq','sq',/^(?:ma\s+)?bëj\s+(?:këtë\s+tekst\s+)?më\s+profesional\s+në\s+shqip[.!?]?$/i],
  ['professionalize','en','sq',/^(?:ma\s+)?bëj\s+(?:këtë\s+tekst\s+)?më\s+profesional\s+në\s+anglisht[.!?]?$/i],
  ['solve_problem','sq','sq',/^(?:më\s+)?zgjidh\s+këtë\s+problem\s+matematikor[.!?]?$/i],
  ['solve_problem','en','en',/^(?:please\s+)?solve\s+this\s+math\s+problem[.!?]?$/i]
];
const contextForms=[
  {mode:'source_question',locale:'sq',pattern:/^(?:sipas tekstit|nga teksti)\s*[:—–]\s*/i},
  {mode:'source_question',locale:'en',pattern:/^(?:according to the text|based on the text)\s*[:—–]\s*/i},
  {mode:'explain',locale:'sq',pattern:/^(?:pse e korrigjove|pse e ndryshove|shpjego korrigjimin)[.!?]?$/i},
  {mode:'explain',locale:'en',pattern:/^(?:why did you correct it|why did you change it|explain the correction)[.!?]?$/i},
  {mode:'reuse',locale:'sq',pattern:/^(?:bëje|bëj)\s+(?:edhe\s+)?me\s+këtë\s+tekst\s*[:—–]\s*/i},
  {mode:'reuse',locale:'en',pattern:/^(?:do the same|repeat that operation)\s+(?:with|on)\s+this(?:\s+text)?\s*[:—–]\s*/i},
  {mode:'complete',locale:'sq',pattern:/^(?:ja teksti|ja fjalia|ja problemi)\s*[:—–]\s*/i},
  {mode:'complete',locale:'en',pattern:/^here is (?:the|my) (?:text|sentence|problem)\s*[:—–]\s*/i},
  {mode:'refine',locale:'sq',intent:'professionalize',pattern:/^(?:ma\s+)?bëje\s+më\s+profesional(?:e)?[.!?]?$/i},
  {mode:'refine',locale:'en',intent:'professionalize',pattern:/^(?:please\s+)?make it more professional[.!?]?$/i},
  {mode:'refine',locale:'sq',intent:'summarize',pattern:/^(?:ma\s+)?përmblidhe[.!?]?$/i},
  {mode:'refine',locale:'en',intent:'summarize',pattern:/^(?:please\s+)?summari[sz]e it[.!?]?$/i},
  {mode:'refine',locale:'sq',intent:'proofread',pattern:/^(?:ma\s+)?korrigjoje[.!?]?$/i},
  {mode:'refine',locale:'en',intent:'proofread',pattern:/^(?:please\s+)?proofread it[.!?]?$/i}
];
export function resolveConversationIntent(query){
  if(typeof query!=='string')return null;
  const clean=query.trim();
  const lesson=/^(?:(?<sq>më jep një mësim në anglisht mbi|gjenero një mësim në anglisht mbi)|(?<en>generate an english writing lesson (?:on|about)|give me an english writing lesson (?:on|about)))\s*:?\s*(?<topic>[^\n]+)$/i.exec(clean);
  if(lesson)return {intent:'lesson',language:'en',locale:lesson.groups.sq?'sq':'en',text:lesson.groups.topic.trim(),previous:false};
  const sourceQuestion=/^(?<label>teksti|text|source)\s*:\s*(?<source>[\s\S]+?)\s*\n\s*(?:pyetja|question)\s*:\s*(?<question>[\s\S]+)$/i.exec(clean);
  if(sourceQuestion){const language=sourceQuestion.groups.label.toLowerCase()==='teksti'?'sq':'en';return {intent:'ask_source',language,locale:language,text:sourceQuestion.groups.source.trim(),question:sourceQuestion.groups.question.trim(),previous:false};}
  const base=resolveFutureIntent(clean);
  if(base)return base;
  for(const [intent,language,locale,pattern] of semanticForms){const m=pattern.exec(clean);if(m)return {intent,language,locale,text:clean.slice(m[0].length).trim(),previous:false};}
  for(const [intent,language,locale,pattern] of missingForms)if(pattern.test(clean))return {intent,language,locale,text:'',previous:false};
  for(const rule of contextForms){const m=rule.pattern.exec(clean);if(m)return {...rule,intent:'contextual',requestedIntent:rule.intent,text:clean.slice(m[0].length).trim(),previous:false};}
  return null;
}
export function resolveContextualRequest(command,previous){
  if(!command||command.intent!=='contextual'||typeof previous!=='string')return null;
  const prior=resolveConversationIntent(previous);
  return applyContext(command,prior);
}
function applyContext(command,prior){
  // Never reuse an earlier conversational pointer or an unrecognized message as a command.
  if(!prior||prior.previous||!SUPPORTED.has(prior.intent)||!['sq','en'].includes(prior.language))return null;
  if(command.mode==='source_question')return ['ask_source','summarize','analyze'].includes(prior.intent)&&prior.text&&command.text?{intent:'ask_source',language:prior.language,locale:command.locale,text:prior.text,question:command.text,previous:false}:null;
  if(prior.intent==='ask_source')return null;
  if(command.mode==='explain')return ['proofread','explain'].includes(prior.intent)&&prior.language==='en'&&prior.text?{intent:'explain',language:'en',locale:command.locale,text:prior.text,previous:false}:null;
  if(command.mode==='complete'&&prior.text!=='')return null;
  if(command.mode==='reuse'&&(!prior.text||!command.text))return null;
  if(command.mode==='refine'){
    if(!prior.text||!['proofread','analyze','summarize','professionalize'].includes(prior.intent))return null;
    if(command.requestedIntent==='proofread'&&prior.language!=='en')return null;
    return {intent:command.requestedIntent,language:prior.language,locale:command.locale,text:prior.text,previous:false};
  }
  return command.text?{intent:prior.intent,language:prior.language,locale:command.locale,text:command.text,previous:false}:null;
}

/** Replay only a contiguous chain of up to six explicitly recognized user turns.
 * History is newest first; an unrelated or invalid turn is a hard boundary.
 */
export function resolveContextualHistory(command,history){
  if(!command||command.intent!=='contextual'||!Array.isArray(history)||history.length>6)return null;
  const pending=[];
  for(const text of history){
    if(typeof text!=='string'||text.length>8000)return null;
    const prior=resolveConversationIntent(text);
    if(!prior||prior.previous)return null;
    if(prior.intent==='contextual'){pending.push(prior);continue;}
    if(!SUPPORTED.has(prior.intent))return null;
    let active=prior;
    for(const entry of pending.reverse()){
      active=applyContext(entry,active);
      if(!active)return null;
    }
    return applyContext(command,active);
  }
  return null;
}
