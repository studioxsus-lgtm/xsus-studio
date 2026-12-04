# Future XSUS AI bridge — Phase 2: Natural Language Gateway

The production pilot handles verified language operations in authenticated private chat. The existing feature flag stays unchanged. No public chat, other modules, model registry or main branch changes.

Examples:
- Could you correct the grammar of this sentence: They writes.
- Më korrigjo këtë fjali: They writes.
- Të lutem, analizo këtë fjali në shqip: Unë lexoj.
- Please proofread this sentence “They writes.”
- Correct the grammar of my previous sentence.

Routing is conservative and deterministic, not a general semantic model. An ambiguous correction request asks for clarification. A previous-text request reads only the immediately prior user message with the authenticated user's token, verified owner/conversation scope and a strict earlier timestamp. Ordinary messages do not trigger this read or leave the existing pipeline. The upstream receives only the explicitly requested text and verified token, never the entire chat history. English proofreading and Albanian analysis return bounded, localized results and explicit uncertainty. Both Future endpoints remain stateless. Normal private chat stores the reply through its existing authorization boundary.

No new generations, autonomous learning, or unsupported translations are enabled. Any upstream or context authorization error fails closed. Keep experimental models outside the active registry.

## Phase 3 — text intelligence

- Bilingual extractive summaries select literal source spans, verified again by the gateway (Unicode code point offsets).
- Controlled professionalization expands reviewed colloquial contractions and reconstructs output from audited edit spans. Protected text or unsupported style changes are not silently rewritten.
- Albanian analysis displays subject, predicate, object, negation and agreement for supported structures.
- Existing owner-scoped context is available for explicitly requested previous-text operations.

Examples: `Përmblidh këtë tekst: ...`, `Ma bëj më profesional në anglisht: FYI, I can't attend.`, `Make this text more professional: ...`. No open-domain generative claims.

## Phase 4 — bounded reasoning

Natural arithmetic and percentage requests route to the exact rational engine. Explicit formal premises route to replay-verified symbolic inference. The gateway rejects nonconforming results, distinguishes abstention from disproof, and never authorizes tools. Examples: `Sa bëjnë 25 + 17?`, `Sa është 20% e 150?`, `Arsyeto logjikisht: Faktet: a; Rregullat: a -> b; Qëllimi: b`. No open-domain causal or generative reasoning claim.

## Phase 5 — verified word problems

Bilingual natural-language word problems and one-variable linear equations route to the independent V5 solver. The gateway preserves units, steps and verified status; unsupported or inconsistent problems abstain. Explicit previous-problem requests reuse the existing owner-scoped context boundary. No arbitrary execution or general problem-solving claims.

## Phase 6 — bounded conversational intent

Bilingual paraphrases, missing-input clarification and explicit contextual references are recognized without sending ordinary chat upstream. Example: `Proofread` then `Here is the text: They writes.`; or `Proofread: They writes.` then `Bëje edhe me këtë tekst: She write.`. A refinement such as `Bëje më profesional.` applies to the preceding explicit user text, not an assistant reply. Unrecognized or nested references ask for clarification. Only the authenticated same-conversation previous user message is read, and only for explicit contextual requests. No general semantic model, hidden persistent memory or open-domain generation claim.

## Phase 7 — multi-turn contextual continuity

Explicit contextual chains can resolve across up to six earlier user turns in the same authenticated conversation. The latest explicit supported operation anchors the chain; unrelated messages and unresolved references terminate it. The gateway forwards only the final selected text, never the history. No new memory storage or unrestricted generation.

## Phase 8 — contextual correction explanations

Explicit questions such as `Pse e korrigjove?` resolve to the latest supported proofreading source. Future Core returns verified edits with character offsets and rule codes. The gateway reconstructs the corrected text before presenting localized explanations. This is a bounded grammar explanation, not general generative reasoning.

## Phase 9 — source-relative questions

Explicit bilingual source and question pairs and followup questions resolve to the original supplied text. The core locates a unique passage by exact term matching; ambiguous or missing evidence abstains. The gateway validates literal character offsets before presenting a relevant passage. No external-world truth or unrestricted question-answering claim.

## Phase 10 — native checkpoint generation pilot

Explicit English writing lesson requests use the bundled `written-v5` checkpoint. Generation is accepted only when the generated output matches the existing reviewed lesson reference; unsupported topics and mismatches abstain. No reference is passed into generation, no experimental checkpoint is activated, and no open-domain or Albanian generative capability is claimed.
