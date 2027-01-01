# XSUS Web V20.4 — Lossless archive storage

The existing 60,000,000-byte account, 100,000,000-byte aggregate and
20,000,000-byte original ZIP limits are unchanged. Only the canonical ZIP
artifact's physical representation is compressed using gzip. The underlying
ZIP bytes, SHA-256, registry IDs, project versions, media, business data,
publication state, backup content, and recoverable trash are preserved.

New archives use a smaller verified gzip representation when it is beneficial.
The reader accepts both legacy records and gzip-v1 records, requires the owner
seal for compressed records, bounds decompression by the original ZIP size,
and verifies the original digest. Backup creation and recovery continue to use
the same original ZIP, not the physical representation. The same quota scanner
counts all physical files, including temporary files, on every save. Existing
versions and other storage categories are not represented by the archive meter.

The authenticated GET /project-storage reports only the caller's archive bytes,
account limit and physical file count. POST /project-storage accepts explicit
approval and an optional owner-scoped keyset cursor; it processes at most 16
completed or recoverable trashed project artifacts at a time. No data or
projects are deleted. Each candidate is decompressed and compared byte-for-byte
before an fsynced atomic replacement, with a disk-space guard. Failures are
reported as failures; skipped records remain unchanged. No estimated saving is
counted. Repeated optimization is idempotent. The API is behind normal account
authentication, admission and origin checks. The browser exposes actual usage
and one bounded optimization step at a time in My projects.

Rollout: this version reads all legacy data; after any compressed archive is
written, rollback requires a build that supports gzip-v1. Do not roll back to
a pre-V20.4 binary with compressed artifacts on disk. A forward fix retaining
the decoder preserves ZIP retrieval. Existing backups are independent and are
not altered by optimization.
