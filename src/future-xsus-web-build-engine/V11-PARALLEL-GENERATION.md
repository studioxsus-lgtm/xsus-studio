# XSUS Web V11.2 — coordinated parallel generation
Production uses a process-local bounded queue shared by new builds and AI regeneration.
The existing synchronous API (201 completed private project / 200 edit proposal) is unchanged.
At most min(2, configured maximum) heavy generations run concurrently, sharing the
V11.1 measured resource governor with other expensive operations. Under constrained
resources only one heavy operation is admitted. Resource saturation waits for a slot;
critical resource shortages fail safely without creating a registry entry.
Up to four waiting requests globally and two waiting per authenticated owner are
accepted, in FIFO order within each owner, with fair rotation away from the last
admitted owner. The 12-second queue deadline is separate from the existing 60-second
generation deadline; excess or expired requests return 429 with Retry-After.
A disconnected queued request is removed before allocation, and shutdown rejects
waiting requests. Running jobs are not replayed or cancelled by client disconnect;
the slot stays occupied until both the HTTP operation and the underlying work settle,
including after timeout. A queued edit rechecks the saved revision before generating
and again before issuing its proposal. The queue is not durable across restart;
there is no automatic replay or guarantee of immediate admission. No new Render
service, database, external queue, or public publishing is introduced.
Only aggregate counters are emitted in XSUS_GENERATION_DIAGNOSTIC; no prompts,
tokens, owner IDs, or project IDs. Verify with generation-scheduler.test.mjs,
production-e2e.test.mjs and persistent-runtime.test.mjs.
