// Server-only adapter for explicitly requested, stateless Future XSUS language work.
import { resolveFutureIntent } from './future-ai-intent.js';
const ORIGIN = 'https://future-xsus-core-api.onrender.com';
const PATHS = Object.freeze({ proofread: '/v1/language/proofread', analyze: '/v1/language/analyze/sq', summarize:'/v3/language/text', professionalize:'/v3/language/text' });
const POS = Object.freeze({ PRON:['përemër','pronoun'], VERB:['folje','verb'], NOUN:['emër','noun'], ADJ:['mbiemër','adjective'], ADV:['ndajfolje','adverb'], AUX:['folje ndihmëse','auxiliary verb'], ADP:['parafjalë','adposition'], CCONJ:['lidhëz','conjunction'], SCONJ:['lidhëz nënrenditëse','subordinating conjunction'], INTJ:['pasthirrmë','interjection'], DET:['përcaktor','determiner'], NUM:['numëror','numeral'], PART:['pjesëz','particle'] });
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
  return async ({ query, token, getPrevious }) => {
    if (!enabled || typeof query !== 'string') return null;
    const command = resolveFutureIntent(query);
    if (!command) return null;
    if(command.intent === 'clarify') return {answer:'Future XSUS Core — A është teksti në anglisht apo shqip? Korrigjimi automatik mbështet anglishten; për shqipen mund të bëj analizë gramatikore.'};
    if (typeof token !== 'string' || !/^[A-Za-z0-9._~-]{1,8192}$/.test(token)) throw new Error('Authenticated token required');
    let text=command.text;
    if(command.previous) {
      const previous=typeof getPrevious === 'function' ? await getPrevious() : null;
      const prior=resolveFutureIntent(previous);
      // Reuse only the immediately prior user message; never send an earlier instruction itself.
      text=prior ? (prior.previous ? '' : prior.text) : previous;
    }
    if(typeof text !== 'string' || !text.trim() || [...text].length > 4096) return {answer:command.locale==='sq'?'Future XSUS Core — Dërgo tekstin që dëshiron të analizoj (1–4096 karaktere).':'Future XSUS Core — Please provide the text (1–4096 characters).'};
    text=text.trim();
    const textOperation=['summarize','professionalize'].includes(command.intent);
    const response = await fetchImpl(ORIGIN + PATHS[command.intent], {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, language: command.language, ...(textOperation?{operation:command.intent}:{}) }), signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Future language service unavailable');
    const data = await response.json();
    if (!data || data.language !== command.language || data.persisted !== false) throw new Error('Invalid Future language response');
    if(textOperation) return renderTextOperation(data,command,text);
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
