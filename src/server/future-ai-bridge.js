// Server-only adapter for explicitly requested, stateless Future XSUS language work.
import { resolveConversationIntent, resolveContextualRequest, resolveContextualHistory } from './future-ai-conversation.js';
const ORIGIN = 'https://future-xsus-core-api.onrender.com';
const PATHS = Object.freeze({ proofread: '/v1/language/proofread', explain:'/v8/language/explain', analyze: '/v1/language/analyze/sq', summarize:'/v3/language/text', professionalize:'/v3/language/text', calculate:'/v4/intelligence/reason', infer:'/v4/intelligence/reason', solve_problem:'/v5/intelligence/problem',ask_source:'/v9/language/question',lesson:'/v10/language/lesson' });
function renderLesson(data,command){
 const sq=command.locale==='sq';
 if(data.contractVersion!=='10.0.0'||!['generated','abstained'].includes(data.status))throw Error('Invalid generation contract');
 if(data.status==='abstained'){
  if(!['unsupported_lesson','quality_gate_failed'].includes(data.reason))throw Error('Invalid generation abstention');
  return {answer:sq?'Future XSUS Core — Nuk kam një mësim gjenerativ të verifikuar për këtë temë.':'Future XSUS Core — I do not have a verified generated lesson for this topic.'};
 }
 if(data.profile!=='written-v5'||data.model_revision!=='sha256-911134441ed81f2fafb63aba624dc39191095781c9835e826da25e9c8586bad5'||data.quality_gate!=='matched_reviewed_lesson_reference'||data.experimental!==false||typeof data.text!=='string'||!data.text.trim()||data.text.length>2048)throw Error('Invalid verified generation result');
 return {answer:`Future XSUS Core — ${sq?'Mësim i gjeneruar nga modeli XSUS (mbulim i kufizuar)':'XSUS model-generated lesson (limited scope)'}\n\n${data.text}`};
}
function renderSourceQuestion(data,command,source){
 const sq=command.locale==='sq';
 if(data.contractVersion!=='9.0.0'||!['located','abstained'].includes(data.status))throw Error('Invalid source question contract');
 if(data.status==='abstained'){
  if(!['missing_evidence','ambiguous_passage','insufficient_question_terms'].includes(data.reason))throw Error('Invalid source abstention');
  return {answer:sq?'Future XSUS Core — Nuk gjeta një fragment të vetëm që mbështet qartë pyetjen. Jep më shumë kontekst ose një pyetje më specifike.':'Future XSUS Core — I could not locate one passage that clearly matches the question. Please provide more context or a more specific question.'};
 }
 const e=data.evidence,chars=Array.from(source);
 if(data.method!=='exact_term_match'||data.external_truth_verified!==false||!e||!Number.isSafeInteger(e.start)||!Number.isSafeInteger(e.end)||e.start<0||e.end<=e.start||e.end>chars.length||typeof e.text!=='string'||chars.slice(e.start,e.end).join('')!==e.text)throw Error('Invalid source evidence');
 return {answer:`Future XSUS Core — ${sq?'Fragmenti përkatës nga teksti':'Relevant source passage'}\n\n${e.text}\n\n${sq?'Fragment i identifikuar nga teksti i dhënë; jo verifikim i pavarur i faktit.':'Passage identified in the supplied text; not independently verified fact.'}`};
}
const EDIT_EXPLANATIONS=Object.freeze({subject_verb_agreement:['Përputhja e kryefjalës me foljen.','Subject–verb agreement.'],auxiliary_verb_form:['Forma e foljes pas foljes ndihmëse.','Verb form required by the auxiliary.'],pronoun_case:['Trajta gramatikore e përemrit.','Pronoun case.'],determiner_number:['Përputhja e përcaktorit me numrin e emrit.','Determiner–noun number agreement.'],comma_splice:['Ndarja e dy fjalive të pavarura me pikëpresje.','Separation of independent clauses with a semicolon.'],finite_verb_required:['Kërkohet një formë e shtjelluar e foljes.','A finite verb is required.']});
function renderExplanation(data,command,source){
 const sq=command.locale==='sq';
 if(data.contractVersion!=='8.0.0'||!['corrected','unchanged','partial','review_required'].includes(data.status)||data.review_required!==['partial','review_required'].includes(data.status)||typeof data.text!=='string'||!Array.isArray(data.edits)||data.edits.length>128)throw Error('Invalid explanation contract');
 const chars=Array.from(source);let cursor=0,rebuilt='';const lines=[];
 for(const e of data.edits){if(!e||!Number.isSafeInteger(e.start)||!Number.isSafeInteger(e.end)||e.start<cursor||e.end<=e.start||e.end>chars.length||chars.slice(e.start,e.end).join('')!==e.original||typeof e.replacement!=='string'||!Object.hasOwn(EDIT_EXPLANATIONS,e.code))throw Error('Invalid edit evidence');rebuilt+=chars.slice(cursor,e.start).join('')+e.replacement;cursor=e.end;lines.push(`${e.original} → ${e.replacement}: ${EDIT_EXPLANATIONS[e.code][sq?0:1]}`);}
 rebuilt+=chars.slice(cursor).join('');if(rebuilt!==data.text||(['corrected','partial'].includes(data.status))!==Boolean(lines.length))throw Error('Explanation reconstruction mismatch');
 return {answer:`Future XSUS Core — ${sq?'Shpjegimi i korrigjimeve':'Correction explanation'}\n\n${data.text}\n\n${lines.join('\n')|| (sq?'Nuk u gjetën korrigjime të verifikuara.':'No verified edits found.')}${data.review_required?(sq?'\n\nKërkohet shqyrtim njerëzor.':'\n\nHuman review required.'):''}`};
}
const POS = Object.freeze({ PRON:['përemër','pronoun'], VERB:['folje','verb'], NOUN:['emër','noun'], ADJ:['mbiemër','adjective'], ADV:['ndajfolje','adverb'], AUX:['folje ndihmëse','auxiliary verb'], ADP:['parafjalë','adposition'], CCONJ:['lidhëz','conjunction'], SCONJ:['lidhëz nënrenditëse','subordinating conjunction'], INTJ:['pasthirrmë','interjection'], DET:['përcaktor','determiner'], NUM:['numëror','numeral'], PART:['pjesëz','particle'] });
const rational=/^-?\d{1,1235}(?:\/[1-9]\d{0,1234})?$/;
const atom=/^[a-z][a-z0-9_]{0,63}$/;
function renderProblem(data,command){
  const sq=command.locale==='sq';
  if(data.contractVersion!=='5.0.0'||data.execution_authorized!==false||!['resolved','abstained'].includes(data.status))throw Error('Invalid problem contract');
  if(data.status==='abstained'){
    if(!['unsupported_problem','zero_coefficient','inconsistent_quantity','zero_divisor','indivisible_quantity','invalid_discount'].includes(data.reason))throw Error('Invalid abstention');
    return {answer:sq?'Future XSUS Core — Nuk mund ta zgjidh me siguri këtë problem në formën e dhënë. Kontrollo të dhënat ose riformuloje me sasi dhe marrëdhënie të qarta.':'Future XSUS Core — I cannot solve this problem reliably as provided. Check the quantities or restate the relationships clearly.'};
  }
  if(data.verified!==true||!['addition','subtraction','price','discount','division','multiplication','linear_equation'].includes(data.kind)||typeof data.result!=='string'||!rational.test(data.result)||typeof data.unit!=='string'||!/^\p{L}{1,32}$/u.test(data.unit)||!Array.isArray(data.steps)||data.steps.length<1||data.steps.length>3||data.steps.some(s=>typeof s!=='string'||s.length>512||!/^[0-9 .()+\-×÷/=]+$/.test(s)))throw Error('Invalid problem solution');
  const result=data.kind==='linear_equation'?`x = ${data.result}`:`${data.result} ${data.unit}`;
  return {answer:`Future XSUS Core — ${sq?'Zgjidhja e verifikuar':'Verified solution'}\n\n${data.steps.join('\n')}\n\n${sq?'Përgjigjja':'Answer'}: ${result}`};
}
function renderReasoning(data,command){
  const sq=command.locale==='sq';
  if(data.contractVersion!=='4.0.0'||data.operation!==command.intent||data.execution_authorized!==false)throw Error('Invalid reasoning contract');
  if(command.intent==='calculate'){
    if(data.status!=='resolved'||data.method!=='rational_arithmetic'||data.exact!==true||typeof data.result!=='string'||!rational.test(data.result)||!Array.isArray(data.steps)||data.steps.length>65)throw Error('Invalid arithmetic result');
    const steps=data.steps.map(s=>{
      if(!s||![s.left,s.right,s.result].every(v=>typeof v==='string'&&rational.test(v))||!['+','-','×','÷','^'].includes(s.operator))throw Error('Invalid arithmetic step');
      return `${s.left} ${s.operator} ${s.right} = ${s.result}`;
    });
    return {answer:`Future XSUS Core — ${sq?'Llogaritje e saktë':'Exact calculation'}\n\n${sq?'Rezultati':'Result'}: ${data.result}${steps.length?'\n\n'+steps.join('\n'):''}`};
  }
  if(data.method!=='formal_horn_inference'||data.external_truth_verified!==false||!['resolved','abstained'].includes(data.status)||typeof data.goal!=='string'||!atom.test(data.goal)||data.verified_derivation!==(data.status==='resolved')||!Array.isArray(data.proof)||data.proof.length>128)throw Error('Invalid formal inference');
  if(data.status==='abstained'){
    if(data.proof.length)throw Error('Invalid abstention');
    return {answer:sq?'Future XSUS Core — Nuk mund ta provoj përfundimin nga premisat e dhëna. Kjo nuk do të thotë se përfundimi është i rremë.':'Future XSUS Core — The conclusion cannot be derived from the supplied premises. This is not a disproof.'};
  }
  if(!data.proof.length||data.proof.at(-1)?.conclusion!==data.goal)throw Error('Invalid proof goal');
  const steps=data.proof.map(s=>{
    if(!s||typeof s.conclusion!=='string'||!atom.test(s.conclusion)||!Array.isArray(s.premises)||s.premises.length>8||s.premises.some(p=>typeof p!=='string'||!atom.test(p))||(s.rule_index!==null&&(!Number.isSafeInteger(s.rule_index)||s.rule_index<0||s.rule_index>=64)))throw Error('Invalid proof step');
    return s.rule_index===null?`${sq?'Premisë':'Premise'}: ${s.conclusion}`:`${s.premises.join(' + ')} → ${s.conclusion}`;
  });
  return {answer:`Future XSUS Core — ${sq?'Arsyetim formal i verifikuar':'Verified formal inference'}\n\n${steps.join('\n')}\n\n${sq?'Përfundimi':'Conclusion'}: ${data.goal}\n${sq?'Vlen vetëm për premisat e dhëna.':'Valid only for the supplied premises.'}`};
}
function renderTextOperation(data, command, original) {
  const sq=command.locale==='sq';
  if(data.contractVersion!=='3.0.0'||data.operation!==command.intent||!['completed','unchanged','review_required'].includes(data.status)||typeof data.text!=='string'||!data.text.trim()||data.text.length>16384||data.review_required!==(data.status==='review_required'))throw Error('Invalid text operation response');
  const chars=Array.from(original);let end=0;
  function verifyRange(e){if(!e||!Number.isSafeInteger(e.start)||!Number.isSafeInteger(e.end)||e.start<end||e.end<=e.start||e.end>chars.length)throw Error('Invalid source span');end=e.end;return chars.slice(e.start,e.end).join('');}
  if(command.intent==='summarize'){
    if(data.method!=='extractive'||data.review_required||!Array.isArray(data.evidence)||data.evidence.length<1||data.evidence.length>3)throw Error('Invalid summary evidence');
    const text=data.evidence.map(e=>{if(verifyRange(e)!==e.text)throw Error('Source span mismatch');return e.text;}).join('\n');
    if(text!==data.text)throw Error('Summary text mismatch');
    return {answer:`Future XSUS Core — ${sq?'Përmbledhje ekstraktive':'Extractive summary'}\n\n${text}`};
  }
  if(data.method!=='controlled_rewrite'||!Array.isArray(data.changes)||data.changes.length>4096)throw Error('Invalid rewrite changes');
  let rebuilt='',cursor=0;
  for(const edit of data.changes){const source=verifyRange(edit);if(source!==edit.before||typeof edit.after!=='string'||!edit.after)throw Error('Invalid rewrite evidence');rebuilt+=chars.slice(cursor,edit.start).join('')+edit.after;cursor=edit.end;}
  rebuilt+=chars.slice(cursor).join('');if(rebuilt!==data.text||(data.status==='completed')!==Boolean(data.changes.length))throw Error('Rewrite reconstruction mismatch');
  const heading=sq?(data.status==='completed'?'Riformulim i kontrolluar':data.status==='unchanged'?'Nuk u gjetën shprehje për riformulim':'Kërkohet shqyrtim'):(data.status==='completed'?'Controlled professional rewrite':data.status==='unchanged'?'No supported changes found':'Review required');
  return {answer:`Future XSUS Core — ${heading}\n\n${data.text}`};
}

export function createFutureAIAdapter({ enabled = false, fetchImpl = globalThis.fetch } = {}) {
  return async ({ query, token, getPrevious, getHistory }) => {
    if (!enabled || typeof query !== 'string') return null;
    let command = resolveConversationIntent(query);
    if (!command) return null;
    if(command.intent === 'clarify') return {answer:'Future XSUS Core — A është teksti në anglisht apo shqip? Korrigjimi automatik mbështet anglishten; për shqipen mund të bëj analizë gramatikore.'};
    if (typeof token !== 'string' || !/^[A-Za-z0-9._~-]{1,8192}$/.test(token)) throw new Error('Authenticated token required');
    if(command.intent==='contextual') {
      const resolved=typeof getHistory==='function'
        ? resolveContextualHistory(command,await getHistory())
        : resolveContextualRequest(command,typeof getPrevious==='function'?await getPrevious():null);
      if(!resolved)return {answer:command.locale==='sq'?'Future XSUS Core — Nuk është e qartë cilin tekst ose veprim dëshiron. Dërgo përsëri tekstin dhe llojin e përpunimit.':'Future XSUS Core — The referenced text or operation is unclear. Please provide the text and what you want done.'};
      command=resolved;
    }
    let text=command.text;
    if(command.previous) {
      const previous=typeof getPrevious === 'function' ? await getPrevious() : null;
      const prior=resolveConversationIntent(previous);
      // Reuse only the immediately prior user message; never send an earlier instruction itself.
      text=prior ? (prior.previous || prior.intent==='contextual' ? '' : prior.text) : previous;
    }
    if(typeof text !== 'string' || !text.trim() || [...text].length > 4096) return {answer:command.locale==='sq'?'Future XSUS Core — Dërgo tekstin që dëshiron të analizoj (1–4096 karaktere).':'Future XSUS Core — Please provide the text (1–4096 characters).'};
    text=text.trim();
    if(command.intent==='lesson'&&[...text].length>128)return {answer:command.locale==='sq'?'Future XSUS Core — Jep një temë deri në 128 karaktere.':'Future XSUS Core — Provide a topic of at most 128 characters.'};
    if(command.intent==='ask_source'&&(typeof command.question!=='string'||!command.question.trim()||[...command.question].length>512))return {answer:command.locale==='sq'?'Future XSUS Core — Jep një pyetje deri në 512 karaktere.':'Future XSUS Core — Provide a question of at most 512 characters.'};
    const textOperation=['summarize','professionalize'].includes(command.intent);
    const reasoning=['calculate','infer'].includes(command.intent);
    const response = await fetchImpl(ORIGIN + PATHS[command.intent], {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(command.intent==='lesson'?{topic:text,language:'en'}:{ text, language: command.language, ...(textOperation||reasoning?{operation:command.intent}:{}), ...(command.intent==='ask_source'?{question:command.question}:{}) }), signal: AbortSignal.timeout(10000)
    });
    if(reasoning&&response.status===422)return {answer:command.locale==='sq'?'Future XSUS Core — Kërkesa nuk mbështetet. Jep një shprehje aritmetike të vlefshme ose premisa dhe rregulla formale.':'Future XSUS Core — Unsupported input. Provide valid arithmetic or explicit formal facts and rules.'};
    if (!response.ok) throw new Error('Future language service unavailable');
    const data = await response.json();
    if (!data || data.language !== command.language || data.persisted !== false) throw new Error('Invalid Future language response');
    if(textOperation) return renderTextOperation(data,command,text);
    if(reasoning) return renderReasoning(data,command);
    if(command.intent==='solve_problem')return renderProblem(data,command);
    if(command.intent==='explain')return renderExplanation(data,command,text);
    if(command.intent==='ask_source')return renderSourceQuestion(data,command,text);
    if(command.intent==='lesson')return renderLesson(data,command);
    if (command.language === 'en') {
      if (!['corrected', 'unchanged', 'partial', 'review_required'].includes(data.status) || typeof data.text !== 'string' || !data.text.trim() || data.text.length > 16384 || data.review_required !== ['partial', 'review_required'].includes(data.status)) throw new Error('Invalid proofreading response');
      const messages={corrected:'Teksti i korrigjuar',unchanged:'Nuk u gjetën gabime në rregullat e mbështetura',partial:'Korrigjim i pjesshëm',review_required:'Kërkohet shqyrtim'};
      return { answer: command.locale==='sq' ? `Future XSUS Core — ${messages[data.status]}\n\n${data.text}${data.review_required?'\n\nKërkohet shqyrtim njerëzor.':''}` : `Future XSUS Core — English proofreading (${data.status})\n\n${data.text}${data.review_required ? '\n\nHuman review required.' : ''}` };
    }
    const tokens = data.analysis?.tokens;
    if (!Array.isArray(tokens) || tokens.length > 4096 || tokens.some(t => !t || typeof t.token !== 'string' || (t.lexical_pos !== null && typeof t.lexical_pos !== 'string'))) throw new Error('Invalid Albanian analysis');
    const sq=command.locale==='sq';
    const words=tokens.filter(t=>/[\p{L}\p{N}]/u.test(t.token));
    const summary = words.slice(0, 100).map(t => `- ${t.token}: ${Object.hasOwn(POS,t.lexical_pos) ? POS[t.lexical_pos][sq?0:1] : (sq?'e papërcaktuar':'unclassified')}`).join('\n');
    let structure=sq?'Struktura kërkon shqyrtim.':'The structure requires review.';
    const clause=data.analysis.clause;
    if(clause!==null&&clause!==undefined){
      if(!Array.isArray(clause.clauses)||clause.clauses.length<1||clause.clauses.length>2||!Array.isArray(clause.negated)||clause.negated.length!==clause.clauses.length||clause.negated.some(v=>typeof v!=='boolean'))throw Error('Invalid clause structure');
      structure=clause.clauses.map((c,i)=>{
        if(!c||typeof c.subject!=='string'||typeof c.predicate!=='string'||(c.object!==null&&typeof c.object!=='string')||typeof c.agreement!=='boolean'||!['SV','SVO'].includes(c.pattern))throw Error('Invalid clause');
        return sq?`Kryefjala: ${c.subject}\nKallëzuesi: ${clause.negated[i]?'nuk ':''}${c.predicate}${c.object?`\nKundrinori: ${c.object}`:''}\nPërputhja kryefjalë–folje: ${c.agreement?'në rregull':'kërkon korrigjim'}`:`Subject: ${c.subject}\nPredicate: ${clause.negated[i]?'nuk ':''}${c.predicate}${c.object?`\nObject: ${c.object}`:''}\nSubject–verb agreement: ${c.agreement?'consistent':'requires correction'}`;
      }).join('\n\n');
    }
    return { answer: sq ? `Future XSUS Core — Analiza e shqipes (mbulim i kufizuar)\n\n${summary || 'Nuk u gjetën fjalë të analizueshme.'}${words.length > 100 ? '\n…' : ''}\n\n${structure}` : `Future XSUS Core — Albanian analysis (limited coverage)\n\n${summary || 'No analyzable words found.'}${words.length > 100 ? '\n…' : ''}\n\n${structure}` };
  };
}
