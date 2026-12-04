// Server-only adapter for explicitly requested, stateless Future XSUS language work.
import { resolveFutureIntent } from './future-ai-intent.js';
const ORIGIN = 'https://future-xsus-core-api.onrender.com';
const PATHS = Object.freeze({ proofread: '/v1/language/proofread', analyze: '/v1/language/analyze/sq' });
const POS = Object.freeze({ PRON:['përemër','pronoun'], VERB:['folje','verb'], NOUN:['emër','noun'], ADJ:['mbiemër','adjective'], ADV:['ndajfolje','adverb'], AUX:['folje ndihmëse','auxiliary verb'], ADP:['parafjalë','adposition'], CCONJ:['lidhëz','conjunction'], SCONJ:['lidhëz nënrenditëse','subordinating conjunction'], INTJ:['pasthirrmë','interjection'], DET:['përcaktor','determiner'], NUM:['numëror','numeral'], PART:['pjesëz','particle'] });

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
    const response = await fetchImpl(ORIGIN + PATHS[command.intent], {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, language: command.language }), signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Future language service unavailable');
    const data = await response.json();
    if (!data || data.language !== command.language || data.persisted !== false) throw new Error('Invalid Future language response');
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
    return { answer: sq ? `Future XSUS Core — Analiza e shqipes (mbulim i kufizuar)\n\n${summary || 'Nuk u gjetën fjalë të analizueshme.'}${words.length > 100 ? '\n…' : ''}\n\n${data.analysis.clause ? 'Strukturë e mbështetur e identifikuar.' : 'Struktura kërkon shqyrtim.'}` : `Future XSUS Core — Albanian analysis (limited coverage)\n\n${summary || 'No analyzable words found.'}${words.length > 100 ? '\n…' : ''}\n\n${data.analysis.clause ? 'A supported clause structure was identified.' : 'The structure requires review.'}` };
  };
}
