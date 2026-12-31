# XSUS Web V18.1 — author-centred natural request intelligence

The existing V17 scenario compiler accepts explicit third-person or user-story
forms. This phase adds first-person author requests (such as "I want visitors
to ... while the owner needs to ...", "Dua që vizitorët të ... ndërsa pronari
të ...", and "Je souhaite que les visiteurs puissent ... tandis que le
propriétaire puisse ..."), including comma-separated actions and explicit
prohibitions.

The transformation is bounded to explicit actors and permission expressions;
it reuses the established scenario contracts, existing core APIs, verified
routing, and server-owned authorization. Quoted labels and labelled copy are
preserved, and established numeric quantity-input declarations stay with the
numeric compiler. Unsupported roles, contradictory grants, ambiguous page
scopes, unknown actions, and unknown named targets still require clarification.
It is not arbitrary natural-language support, raw code execution, or a new
authorization system. No payments, public publication, external delivery, or
other side effect is enabled by inference.

Run `node --test tests/v18-author-narrative.test.mjs` from the engine directory.
The focused suite exercises SQ/EN/FR in scoped and unscoped paragraphs, negative
cases, quoted titles and an isolated actual HTTP generation/publication/
withdrawal and contact/booking workflow per language (fixture upstream cores).
Run the existing regression suite before deployment.
