# V17.5 — conditional cross-module automation

Existing approval workflows support an optional bounded condition that routes approved source records to the appropriate private destination collections.

Within a natural collection declaration, after specifying the required predecessor reference:
- EN: After approval of Request, create this record. / Run only when Method == "Delivery" AND Quantity >= 3.
- SQ: Pas miratimit të Kërkesa, krijo këtë regjistër. / Ekzekuto vetëm kur Mënyra == "Dërgesë" DHE Sasia >= 3.
- FR: Après approbation de Demande, créez ce dossier. / Exécutez seulement lorsque Mode == "Livraison" ET Quantité >= 3.

Each destination can have one or two typed conditions using AND/OR, literal finite numeric comparisons or exact declared choice equality/inequality. Required source fields only. Explicit copy mappings, unique source references and acyclic private collection relationships are validated by the compiler. Matching destinations create pending records; nonmatching routes are untouched. Unconditional legacy destinations still run. All matching destinations, source approval and request receipt commit atomically; failure rolls back the complete operation. Employees require grants to every matching stage. Rejections never trigger automation; repeated request receipts never duplicate a stage. No external actions, messages, payments or automatic approvals.

Owner and employee UI display the conditions. Automatic QA exercises matched/unmatched branches and checks complete sibling counts, mapped values, persistence and replay. Coverage that cannot be exercised is marked inconclusive rather than passed. No changes to existing schemas without a condition.
