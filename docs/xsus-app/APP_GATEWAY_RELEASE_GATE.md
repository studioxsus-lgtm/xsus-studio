# XSUS App gateway release gate

Status: deployment observed; functional production certification pending.
Scope: feature/xsus-ai-core only. Do not modify either core or main.

## Preconditions
- Confirm full CI for the exact release SHA.
- Confirm HTTPS frontend origin serves or securely proxies /api/xsus-app/intelligence. Static hosting alone is insufficient.
- Verify Supabase URL and public key configuration without logging credentials.
- Review AI response projection, memory isolation, request quotas and retrieval corpus availability before activation.
- Obtain explicit production activation approval.

## Controlled activation
Server flag: XSUS_APP_INTELLIGENCE_GATEWAY_ENABLED=true.
Frontend build flag: VITE_XSUS_APP_REMOTE_GATEWAY_ENABLED=true.
Both default off. Verify frontend configuration runs before bridge initialization.
Enable only in an authorized test environment first.
Test unauthenticated POST (401), invalid request (400), authenticated AI and knowledge requests (200), SQ/EN/FR, expired session, timeout and oversized body behavior. Confirm no cross-user data exposure. Empty retrieval is not evidence of a populated knowledge corpus.

## Rollback
Disable both flags and rebuild/redeploy the frontend and server as applicable.
Verify local behavior and disabled endpoint (503).
Never use automatic fallback to local intelligence for failed remote calls.

## Evidence
Render deployment dep-dc9ueakipgvc739ot760 reported live for a0a22d9858f26e1f1ee7bc6b582731ae6815714e.
No CI runs were returned for that SHA during the release check. Do not treat deployment status as CI success.
No live authenticated request has been certified.
