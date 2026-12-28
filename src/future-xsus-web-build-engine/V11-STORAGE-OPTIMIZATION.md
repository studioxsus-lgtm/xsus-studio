# XSUS Web V11.4 — Storage and data access

The existing single-instance Render persistent volume remains authoritative.
There is no database migration, new service, paid dependency, data deletion,
or change to the on-disk format. Retention and quotas remain enforced.

- Registry: bounded in-memory indexes by global project ID and owner, plus
  precomputed status counts. Reads wait for the existing serialized mutation
  chain. Indexes are rebuilt only from a successfully committed snapshot.
  Owner checks, lifecycle state, capacity, and revision conflicts are preserved.
  Visual comparison candidates scan only the authorized owner's records.
- Version history: an LRU of at most eight validated histories and 4 MB of
  serialized input (configurable from zero to 8 MB). This is an input-size
  bound, not a claim about exact JavaScript heap usage. Each access still reads
  and hashes the actual disk bytes after authentication; a cache entry is scoped
  to the complete owner/project path and exact content digest. Changed bytes,
  missing files, writes, and recovery invalidation cannot bypass normal integrity
  checks. Callers receive detached copies. Large histories are not cached.
- Artifact quota: file metadata reads are grouped into batches of at most 16,
  counting every regular physical file (including unfinished temporary files)
  on every save. The existing serialized write lock and actual byte quotas remain.
  No time-based quota estimate or stale disk index is used.

## Comparative local measurement

Synthetic fixtures, same machine and workload, five alternating trials per
implementation, median wall-clock; these are not production latency guarantees.

| Workload | Previous | V11.4 |
| --- | ---: | ---: |
| 1,500 projects; 63,000 owner/ID/list reads | 620.2 ms | 142.6 ms |
| 12 saved versions (each ~35 KB); 80 history reads | 339.6 ms | 106.6 ms |
| 500 files; 10 artifact saves/removes with quota scan | 305.4 ms | 108.0 ms |

The registry still persists its complete JSON snapshot per mutation, and the
history cache still reads the disk on every access. This phase optimizes the
existing storage system, not horizontal database scaling. V11.5 covers abuse
protection separately and V11.6 covers failure recovery.

Regression tests exercise owner-specific indexes after creation, trash,
restoration, rejection and restart; cache isolation after caller mutation,
authorization revocation, same-size corruption, external writes/deletion,
bounded/disabled caches; and physical quota across multiple metadata batches.
