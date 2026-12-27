# XSUS Web V10.5 — Project Backup Engine

An owner can create, verify, download and explicitly delete a private backup through XSUS Web → Project backups. This phase captures a backup, not a restore or a publication. V10.6 will govern recovery separately.

## Included snapshot

The per-project runtime queue holds the saved version and all business mutations while capturing a coherent snapshot. The versioned JSON/GZIP package contains nine separately checksummed sections: project metadata; original generated archive; retained version history/decision journal/current source; operational records (contacts, reservations, orders, stock, billing, CRM, offline payments, automation and receipts); private/archived collection records, relationships and receipts; media bytes and metadata; project/business access-role records; the saved publication payload/options; and safe domain-binding metadata.

The package excludes authentication credentials, API keys, DNS challenge values, hosting proof secrets, runtime temporary proofs, traffic counters and global cross-project indexes. Domains/roles/publication must not be reactivated automatically by recovery. A backup is not a full infrastructure snapshot. No payment activity or external communication occurs.

Integrity is SHA-256 for each section, manifest and compressed archive; source version hashes and original artifact digest are independently checked. The archive is verified after atomic persistence, on explicit verification and again before authenticated download. The browser also verifies the actual downloaded compressed bytes. These are corruption-detection hashes, not a signature or encryption.

## Bounded retention and private access

Existing Render persistent disk only. 48 MiB maximum uncompressed package, 16 MiB compressed archive, 80 MiB aggregate backup storage budget, at least 64 MiB free disk preserved. Oversized/full requests fail without truncating data or replacing existing backups. Up to three manual and two automatic copies per project. Manual copies are deleted only with explicit owner confirmation. Private storage files use restricted permissions and atomic writes; list, verify, download and deletion are owner/project-scoped through the authenticated API. Downloaded archives contain private records and are not password-encrypted; keep a copy outside the service in secure storage.

Automatic daily backup is opt-in. The existing hourly maintenance loop handles at most three due projects per run; each successful automatic capture schedules the next eligible run after 24 hours. Oldest automatic copy is replaced only after a new copy is saved and verified. Manual copies are never rotated. Disablement stops future automatic captures and does not delete copies. Failures are recorded and retried on the next eligible day (busy captures retry at the next hourly maintenance). Old interrupted temporary files and unreferenced archives are cleaned only after 24 hours and a valid index (unreferenced archives without a valid index are preserved).

This is a logical owner-level backup, not protection against loss of the same disk unless the owner downloads a separate copy. It does not create a new paid disk, database or third-party backup service.

## Tests

`node --test tests/project-backups.test.mjs`: actual HTTP authenticated creation/list/verify/download/delete, exact business data, media, dynamic collection/receipt state, history, restart, stale revision, corruption, quotas, manual retention and controlled daily rotation. Recovery is deliberately not exposed in V10.5.
