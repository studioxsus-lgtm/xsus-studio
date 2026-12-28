# V11.6 — Automatic crash recovery
On a single-writer persistent disk, startup classifies all abandoned running and queued
allocations as interrupted, freeing generation capacity. No request is automatically
replayed. Newly allocated generation artifacts are staged under the job UUID and the
registry completion is the commit boundary. Only explicitly marked terminal staging
allocations are removed; existing completed, trashed and legacy projects are preserved.
Cleanup is idempotent and retried by maintenance if it fails. Backup recovery cleanup
retains its own existing allocation boundary.
Committed-project version locks are reconciled at startup only, after validating the
authoritative history. Uncommitted temporary files are never promoted. Corrupt histories
and associated evidence are retained rather than guessed or overwritten. Startup
reports aggregate counts (no owner identifiers or content). No new database or service,
no automatic publishing, no payments. The guarantee requires exclusive single-writer
startup (Render persistent disk); distributed writers are not supported.
HTTP POST responses sent before consuming the body close the connection rather than
reusing it; body readers reject already-ended or disconnected streams. This hardens
request recovery; it does not presume the cause of the earlier intermittent CI timeout.
Tests kill an isolated child process using SIGKILL, verify durable prior source,
owner boundaries, reclaimed capacity and new generation, plus corrupt and legacy
state preservation. Production verification uses ordinary service deployment and
private saved projects; no production crash injection.
