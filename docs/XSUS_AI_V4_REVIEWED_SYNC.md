# XSUS AI reviewed graph synchronization

Run one worker alongside the trusted decision process, against its existing production SQLite store. Only that process can establish reviewed evidence. Never point the worker at fixtures, an arbitrary uploaded database or a second writer's copy. Scope names must be the canonical UUIDs of an authorized user and their conversation. The composite foreign key in Supabase checks the mapping.

The worker needs Python 3.11+, psycopg 3, a trusted TLS root and XSUS_AI_PUBLISH_DATABASE_URL from the host secret manager. Use a dedicated publisher role restricted to the reviewed graph table. Keep it out of the web client. From the repository root, use the actual store path in XSUS_AI_STORE.

```sh
python training/xsus/sync_conversation_v4.py --store "$XSUS_AI_STORE" --once
python training/xsus/sync_conversation_v4.py --store "$XSUS_AI_STORE"
```

The first invocation reconciles once. The second runs under a process supervisor and repeats at 60 second intervals. A change to the revision or eligible edges, including an empty graph after clearing, causes publication. The worker refreshes unchanged graphs on the next UTC day. A failed PostgreSQL commit leaves the local acknowledgement unchanged for retry. A missing input store stops startup. A missing conversation or stale revision fails the scope without changing the remote row.

A successful scan with zero publications does not establish that a real conversation has been verified. Reconcile the owning store before validating authenticated retrieval. There is no automatic creation of approvals from chat messages. The private read endpoint keeps the user and conversation filters and its current-day visibility rule.
