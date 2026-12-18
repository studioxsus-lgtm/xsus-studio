# XSUS AI V4 — VIII.33 Multilingual Semantic Formalization

## Scope and governance
Experimental, independent XSUS AI research on `feature/xsus-ai-core`.
No external model, translation API, production routing, modification of XSUS AI
runtime, Hyper XSUS Core, Future XSUS Core, App Build Engine or main.
This is a deterministic compositional **controlled-language contract**; it is
not a trained multilingual language model or assessment of unrestricted text.

## Native formalization and reasoning
- EN, SQ, FR sentence-level grammars plus explicit auto/mixed mode. Exact
  language-specific predicates and connectives; no guessed language.
- 12 unary properties, 6 directed binary relations, explicit positive and
  negative forms, selected Albanian/French grammatical variants, NFC and
  apostrophe normalization without accent stripping. Name identifiers are
  case-sensitive single Latin tokens; X/Y denote variables only inside rules.
  Names are invariant symbolic identifiers (no Albanian case declension or
  general named-entity resolution); reserved pronouns/quantifiers are rejected.
- Ground facts and range-restricted Horn rules, up to 6 conjunctive premises,
  two independently bound variables, constants, repeated variables and cycles.
  Negation is explicit; absence of evidence is unknown. A contradiction is
  returned as conflict; it never implies arbitrary conclusions.
- SHA-256 identity for canonical source-indexed IR and separate identity for
  original input + language. Translated parallel theories share the same formal
  hash while their input-bound certificates differ.
- Inference expands bounded finite-domain rules and constructs topological
  provenance DAGs. Verifier reparses the original text, independently grounds
  rules, recomputes the least fixed point and checks exact closure, all source
  references, variable substitutions, premises, and root(s). Verification
  certifies conditional logical derivation, not truth of supplied premises.
- Fail closed on unsupported syntax, unresolved consequent variables, unknown
  predicate, ambiguity, invalid certificate, incomplete search or bounds.
  Bounds: 64 sentences, 20 entities, 8,192 grounded rules/atoms, 512 proof
  nodes, 2,000,000 rule examinations; no arbitrary nested quantifiers,
  disjunction, modality, tense, coreference or cross-language within-sentence
  code-switching. Query is a controlled proposition ending in ? or .
- Case and identifier restrictions are a contract, not general linguistic
  recognition. A capitalized unreserved word could be interpreted as an
  identifier; no inference of real-world entity identity.

## Reproducible evaluation
`formalization_study.py` creates 800 original synthetic formal graph worlds
(seed 830331), 100 worlds in each of 8 structural families, equal distribution
of true/false/unknown/conflict (200 each). It independently renders each graph
into EN/SQ/FR and mixed-language statements; gold closure is computed by
relational joins over atoms, not parsing or the production grounding routine.
Comparisons check exact source-indexed IR, complete closure, label, independently
verified certificates, identical formal hash and proof DAG across translations.
No training records or prior held-out datasets used.

| Metric | Result |
|---|---:|
| Exact IR and verified closure/label (EN) | 800 / 800 |
| Exact IR and verified closure/label (SQ) | 800 / 800 |
| Exact IR and verified closure/label (FR) | 800 / 800 |
| Exact IR and verified closure/label (mixed) | 800 / 800 |
| Four-way IR/proof invariance | 800 / 800 worlds |
| Generated and independently verified polarity proofs | 3,200 |
| Malformed/out-of-contract authored controls rejected | 39 / 39 |
| Counterfactual unknown → true → conflict triplets | 120 / 120 |
| Certificate mutations rejected | 5,600 / 5,600 |

The adversarial controls are development/regression cases: one initial failure
caused "Everyone" to be treated as a name; this was corrected by explicit
reserved-name rejection and tested with parallel pronouns. They are not an
untouched external holdout. The graph generator shares the documented grammar
contract but is independently authored; generated cases are not evidence of
general human natural-language comprehension. No human evaluation or
large-scale corpus, tokenizer, neural training or production claims.

Reproduce:
```sh
python -S -m unittest discover -s training/xsus -p 'test_formalization.py' -v
PYTHONHASHSEED=0 python training/xsus/formalization_study.py --output artifacts/xsus-formalization-v23
cmp data/xsus-formalization-v23/comparison-report.json artifacts/xsus-formalization-v23/comparison-report.json
```
JSON report includes world inventory digest, distributions, per-mode counts,
mutation attempts/rejections and proof node histogram. Sample certificates
are retained as experimental artifacts, not deployed weights.
