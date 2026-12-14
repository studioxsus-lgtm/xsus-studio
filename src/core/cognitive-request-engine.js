/**
 * XSUS AI V4 — Phase I: bounded, deterministic request understanding.
 * These are lexical signals, not model predictions or execution authority.
 * Unknown/ambiguous requests retain the existing contextual pipeline.
 */
export const COGNITIVE_REQUEST_VERSION = "1.0.0";
const MAX_QUERY = 8000;
const MAX_HISTORY = 20;
const RULES = Object.freeze({
  sq: {
    followup: /^(?:vazhdo(?:je)?|sukses vazhdo|më shumë|me shume|shpjegoje më shumë|shpjegoje me shume|përsërite|perserite|më jep më shumë detaje|me jep me shume detaje)$/,
    definition: /^(?:çfarë është|cfare eshte|çfarë janë|cfare jane|ç'është|c'eshte|çka është|cka eshte)\s+(.+)$/u,
    reference: /(?:^|[\s,])(?:ai|ajo|ata|ato|ky|kjo|këto|keto|këtë|kete|atë|ate|i mëparshëm|e mëparshme|më sipër|me siper)(?:$|[\s,])/u,
    operations: [[/^(?:përmblidh|permblidh)\b/u,"summarize"],[/^(?:përkthe|perkthe)\b/u,"translate"],[/^(?:llogarit|zgjidh)\b/u,"reason"],[/^(?:shkruaj|krijo)\b/u,"compose"],[/^(?:analizo|shpjego)\b/u,"explain"]],
    clarification: "Çfarë dëshiron të vazhdoj ose të shpjegoj më hollësisht? Më jep temën ose kërkesën e mëparshme."
  },
  en: {
    followup: /^(?:continue|go on|keep going|more details|tell me more|explain further|repeat that)$/,
    definition: /^(?:what is|what are|what does the term)\s+(.+)$/u,
    reference: /(?:^|[\s,])(?:it|this|that|these|those|they|he|she|previous|above|earlier|same)(?:$|[\s,])/u,
    operations: [[/^summarize\b/u,"summarize"],[/^translate\b/u,"translate"],[/^(?:calculate|solve)\b/u,"reason"],[/^(?:write|create|draft)\b/u,"compose"],[/^(?:analyze|analyse|explain)\b/u,"explain"]],
    clarification: "What would you like me to continue or explain in more detail? Please provide the topic or previous request."
  },
  fr: {
    followup: /^(?:continue|continuez|poursuis|poursuivez|plus de détails|plus de details|explique davantage|expliquez davantage|répète|répétez)$/,
    definition: /^(?:qu'est-ce que|qu'est-ce qu'|c'est quoi|que signifie)\s*(.+)$/u,
    reference: /(?:^|[\s,])(?:il|elle|ils|elles|ceci|cela|ça|ca|celui-ci|celle-ci|précédent|précédente|ci-dessus|même)(?:$|[\s,])/u,
    operations: [[/^(?:résume|resume|résumez)\b/u,"summarize"],[/^(?:traduis|traduisez)\b/u,"translate"],[/^(?:calcule|résous|resous)\b/u,"reason"],[/^(?:écris|ecris|rédige|redige|crée|cree)\b/u,"compose"],[/^(?:analyse|explique)\b/u,"explain"]],
    clarification: "Que souhaitez-vous que je poursuive ou explique plus en détail ? Indiquez le sujet ou la demande précédente."
  }
});
function languageKey(language) {
  const key = typeof language === "string" ? language.toLowerCase().split("-")[0] : "";
  return Object.hasOwn(RULES,key) ? key : null;
}
function hasContext(history) {
  return Array.isArray(history) && history.slice(-MAX_HISTORY).some(message =>
    message && ["user","assistant"].includes(message.role) &&
    typeof message.content === "string" && message.content.length <= MAX_QUERY &&
    message.content.trim().length > 0);
}
export function analyzeCognitiveRequest({query,language,history=[]}={}) {
  const key = languageKey(language);
  const contextual = hasContext(history);
  const result = (intent, retrievalMode="contextual", requiresClarification=false) =>
    Object.freeze({version:COGNITIVE_REQUEST_VERSION,intent,retrievalMode,requiresClarification,hasContext:contextual});
  if (!key || typeof query !== "string" || query.length > MAX_QUERY || !query.trim()) return result("unknown");
  const rules = RULES[key];
  const text = query.normalize("NFC").trim().toLowerCase().replace(/’/g,"'").replace(/[^\S\r\n]+/gu," ");
  const short = text.replace(/[.!?…]+$/u,"").trim();
  if (rules.followup.test(short)) return result("follow_up", "contextual", !contextual);
  // Only short, explicit definition requests with an independent subject use isolated retrieval.
  // Never isolate questions containing references, multiple sentences, quoted content or instructions.
  const definition = short.match(rules.definition);
  if (definition && short.length <= 160 && /^[\p{L}\p{N}][\p{L}\p{N}\s'-]{0,100}$/u.test(definition[1]) &&
      !rules.reference.test(definition[1]) && !/[\n\r]/u.test(short) &&
      !/(?:^|\s)(?:and|or|but|et|ou|mais|dhe|ose|por)(?:\s|$)/u.test(definition[1])) {
    return result("definition","current_query");
  }
  for (const [pattern,intent] of rules.operations) if (pattern.test(short)) return result(intent);
  return result("unknown");
}
export function cognitiveClarification({analysis,language}={}) {
  const key = languageKey(language);
  return key && analysis?.requiresClarification === true && analysis.intent === "follow_up"
    ? RULES[key].clarification : null;
}
