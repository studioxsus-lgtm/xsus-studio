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
