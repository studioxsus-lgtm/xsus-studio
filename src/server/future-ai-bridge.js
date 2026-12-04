// Server-only adapter for explicitly requested, stateless Future XSUS language work.
const ORIGIN = 'https://future-xsus-core-api.onrender.com';
const COMMANDS = [
  { pattern: /^(?:proofread|correct the grammar|korrigjo anglishten):\s*/i, path: '/v1/language/proofread', language: 'en' },
  { pattern: /^(?:analyze albanian|analizo shqipen):\s*/i, path: '/v1/language/analyze/sq', language: 'sq' }
];

export function createFutureAIAdapter({ enabled = false, fetchImpl = globalThis.fetch } = {}) {
  return async ({ query, token }) => {
    if (!enabled || typeof query !== 'string') return null;
    const command = COMMANDS.find(c => c.pattern.test(query));
    if (!command) return null;
    const text = query.replace(command.pattern, '').trim();
    if (!text || [...text].length > 4096) return { answer: 'Future XSUS Core: kërkohet tekst me 1–4096 karaktere.' };
    if (typeof token !== 'string' || !/^[A-Za-z0-9._~-]{1,8192}$/.test(token)) throw new Error('Authenticated token required');
    const response = await fetchImpl(ORIGIN + command.path, {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text, language: command.language }), signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Future language service unavailable');
    const data = await response.json();
    if (!data || data.language !== command.language || data.persisted !== false) throw new Error('Invalid Future language response');
    if (command.language === 'en') {
      if (!['corrected', 'unchanged', 'partial', 'review_required'].includes(data.status) || typeof data.text !== 'string' || !data.text.trim() || data.text.length > 16384 || data.review_required !== ['partial', 'review_required'].includes(data.status)) throw new Error('Invalid proofreading response');
      return { answer: `Future XSUS Core — English proofreading (${data.status})\n\n${data.text}${data.review_required ? '\n\nHuman review required.' : ''}` };
    }
    const tokens = data.analysis?.tokens;
    if (!Array.isArray(tokens) || tokens.length > 4096 || tokens.some(t => !t || typeof t.token !== 'string' || (t.lexical_pos !== null && typeof t.lexical_pos !== 'string'))) throw new Error('Invalid Albanian analysis');
    const summary = tokens.slice(0, 100).map(t => `${t.token}: ${t.lexical_pos ?? 'e papërcaktuar'}`).join('\n');
    return { answer: `Future XSUS Core — Analiza e shqipes (mbulim i kufizuar)\n\n${summary || 'Nuk u gjetën fjalë të analizueshme.'}${tokens.length > 100 ? '\n…' : ''}\n\n${data.analysis.clause ? 'Strukturë e mbështetur e identifikuar.' : 'Struktura kërkon shqyrtim.'}` };
  };
}
