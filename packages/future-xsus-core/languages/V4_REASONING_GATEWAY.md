# V4 reasoning gateway

Authenticated, stateless POST /v4/intelligence/reason with exact fields text, language (sq/en), operation (calculate/infer). Exact rational arithmetic on a bounded allowlisted AST (no evaluation or code execution), and formal Horn-rule proofs with independent replay against user-supplied premises. Invalid input returns 422; missing derivation abstains. No external-world truth verification, general mathematical solving, arbitrary causal analysis or authorization to execute tools.
