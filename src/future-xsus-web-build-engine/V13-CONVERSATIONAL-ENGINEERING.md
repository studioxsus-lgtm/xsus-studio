# XSUS Web V13.6 — Conversational Engineering

V13.3 introduced tiered estimators, but changing a rate or boundary previously
required manually rewriting interconnected formulas and labels. V13.6 compiles
a named, conversational edit into a reviewed schedule change.

- EN: In tool "Workshop estimate", change rate of tier 2 to four and change threshold of tier 1 to 12.
- SQ: Në mjetin "Oferta e punishtes", ndrysho tarifën e nivelit 2 në katër dhe ndrysho pragun e nivelit 1 në 12.
- FR: Dans le programme "Estimation atelier", modifiez le tarif de la tranche 2 à quatre et modifiez le seuil de la tranche 1 à 12.

The saved graph is reconstructed from its typed nodes and localized labels
and must reproduce every compiled output exactly before the edit is allowed.
No inference from marketing text, random code, arbitrary JS, or unsupported
custom calculations. The existing bands, threshold order, domain, mode,
currency, other rates, inputs, output identifiers, layout and links are
retained unless explicitly addressed. The final complete schedule is checked
atomically. Missing/ambiguous targets, unsupported numbers, duplicate/no-op
mutations, unknown tiers and the open-ended tier's upper bound are refused.
Tier modifications are a separate operation from general formula edits.

After an approved edit, conversational focus allows "Change rate of tier 3
to two" without retyping the tool name. Without an existing approved focus,
the assistant requests clarification. Each proposal is replayed by the
server against the authoritative revision, requires the existing quality
receipt and owner approval, and can be reopened through version history.
Unrelated page bytes, calculations and private collection data are preserved.
No online payments or added infrastructure.
