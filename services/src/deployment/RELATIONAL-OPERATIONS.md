# Relational deployment
Keep XSUS_RELATIONAL_DATA_ENABLED=false until all gates pass.
- Install the pinned pg runtime using the existing root installation.
- Provision the dedicated xsus_relational_login identity through a secure administrator workflow. Never use postgres or service_role credentials.
- Set XSUS_RELATIONAL_DATABASE_URL as a Render secret, with a verified TLS endpoint and no URL query parameters. Do not commit credentials.
- Verify the reviewed specification and snapshot tables, RLS, FORCE RLS, and role privileges. Apply the approval audit schema only after review.
- Use the existing Supabase publishable key and per-request verified user token for ownership checks.
- Provision an independently authorized approval writer before registering reviewed specifications.
- Test authenticated read, insert, stale revision, restricted deletion, cross-owner denial, revocation, and persistence after reload on an isolated test project.
- Enable the flag only after these gates pass. If startup fails, disable the flag and redeploy the last verified version.
- Do not claim production readiness from mocked tests alone.
