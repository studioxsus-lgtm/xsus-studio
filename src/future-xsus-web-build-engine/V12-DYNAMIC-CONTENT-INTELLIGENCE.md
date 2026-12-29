# XSUS Web V12.4 – Dynamic Content Intelligence

An evidence-bound local composer writes draft editorial text using the user’s declared topics, audience and tone instead of reusing identical sector copy. It handles explicit subject lines in SQ/EN/FR and recognizes bounded natural specialization clauses. It does not claim a factual price, stock level, appointment, guarantee, certification, or business achievement. It is not a general language model.

Example (each content field on its own line):
```
Create a website for a family restaurant with 3 pages: Home, Menu, Reservations.
Reservation requests require owner confirmation. No online payments.
Content topics: seasonal dishes, family meals
Content audience: parents with children
Content tone: warm
```
Albanian: `Temat e përmbajtjes:`, `Audienca e përmbajtjes:`, `Toni i përmbajtjes: direkt / i ngrohtë / revistore`.
French: `Sujets du contenu :`, `Public du contenu :`, `Ton du contenu : direct / chaleureux / éditorial`.
One to four short topics; optional audience; optional tone (editorial by default). Commas, semicolons or vertical bars separate topics.

The parser separates explicit content directives from business and visual planning; conflicting/malformed declarations request clarification. The writer operates only on eligible placeholder editorial sections; explicit owner text, headings in structured briefs, data, item prices, forms, reservation/catalog notices, source contracts and custom routes remain intact. Distinct content purposes for Home, About, Services, Menu, Products, Projects, Courses, Exhibitions and Rooms. No changes to the existing rendering/publication permissions or other XSUS modules.

Test with `node --test tests/v12-dynamic-content.test.mjs` and the standard regression suite. The local browser pilot uses fixture upstream contracts and isolated HTTP; production verification is separate.

Production follow-through: pages synthesized by the existing grounding compiler can receive the same grounded editorial treatment after their exact known default text is identified. Catalog/menu copy retains its original operational notice; flexible catalog sections keep their feature marker and notice while adding an editorial introduction. Explicit owner text is not replaced.
