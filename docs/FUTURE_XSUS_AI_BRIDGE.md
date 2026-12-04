# Future XSUS AI bridge — Phase 1

Opt-in server-side integration for authenticated private chat. Set XSUS_FUTURE_AI_BRIDGE_ENABLED=true on the AI Core service only after checking that the independent Future XSUS Core service accepts the same Supabase identity. Existing private-chat and persistence gates remain required. Albanian analysis requires XSUS_SQ_ANALYSIS_ENABLED=true on Future Core. No public chat, other modules, model registry or main branch changes.

Commands:
- Proofread: They writes.
- Analizo shqipen: Unë lexoj.

Only explicit commands forward the supplied text and verified user token to the fixed Future Core HTTPS origin. Future endpoints report persisted=false; the normal private chat history still stores the result under the existing owner authorization. Unsupported ordinary chat continues through the existing pipeline. Bridge errors fail closed. No experimental generative model is activated, no automatic learning takes place. Do not enable until authenticated staging and error tests pass.
