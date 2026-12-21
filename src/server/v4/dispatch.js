import {publicGuide} from './public-guide.js';
import {converse} from './conversation.js';

// The caller supplies only the validated query and server-selected context.
// Browser messages, identity fields and client-supplied graph data are never read.
export function dispatchV4(query, messages, fallback, language) {
  const prior = Array.isArray(messages) ? messages.map(m=>m?.role==='user' ? m.content : null) : [];
  return converse(query,prior) ?? publicGuide(query,language,prior) ?? fallback();
}
