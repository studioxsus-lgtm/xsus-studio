# XSUS App V6: three-Core deployment

The public Android panel already selects the main-branch Deployment API. It never receives service tokens. The API checks exact HTTPS browser origins, caller authentication, project ownership and explicit debug-build approval. It rechecks the saved snapshot immediately before compilation. One job UUID is used for phase diagnostics and the authenticated Future, Hyper and worker requests. Credentials are scoped to their peer, never logged, and redirects are rejected.

- Future: `XSUS_ANDROID_PLANNING_URL` / `XSUS_ANDROID_PLANNING_TOKEN` (`/internal/android/plan`).
- Hyper: `XSUS_ANDROID_REVIEW_URL` / `XSUS_ANDROID_REVIEW_TOKEN` (`/internal/android/review`). Use the deployed authenticated Hyper adapter; the dedicated Hyper service must first enable and configure the same contract if used instead. Do not edit XSUS AI Core.
- Build Engine: `XSUS_ANDROID_BUILD_URL` / `XSUS_ANDROID_BUILD_TOKEN` (`/internal/android/build`). An isolated worker must verify APK signature, package and launcher before the API stores the debug artifact. Installation is a separate check.
- Set `XSUS_APP_ALLOWED_ORIGINS` to an exact comma-separated list (no wildcards). Production Android requires both existing Android activation flags, scoped Supabase auth and the three configured endpoint/credential pairs.
- Web saved-project review now sends an explicit, validated application specification to the existing Web build worker (`XSUS_BUILD_WORKER_URL` and `XSUS_BUILD_WORKER_SHARED_SECRET`). It does not trust browser artifact bytes, silently substitute a template or publish. Unstructured requests without a supported spec remain blocked. Public goal preview is a separate opt-in (`XSUS_BUILD_PREVIEW_PROXY_ENABLED` and `XSUS_USER_PROJECT_PREVIEW_ENABLED`).
- Jobs and debug APKs expire and are instance-local. A Render restart can interrupt an in-progress job; do not retry an uncertain build automatically.

## Evidence before production

1. Run the full Vitest and Deployment API test suites. The local HTTP integration uses fixture credentials/peers, and does not count as a real APK.
2. Run the separately authenticated Android live probe. It requires a reviewed bottom-nav plan, and verifies package, launcher, signature, digest and multi-page markers in the APK. Record the Actions run, Render versions and artifact digest together. Compiled markers are not a device navigation test.
3. Exercise the actual authenticated UI path on a disposable saved project: sign in, save an Albanian multi-page task request, explicitly approve the debug build, wait for `verified_debug_apk`, download and verify. On a device, visit Home, Tasks and Editor and reload a saved task before claiming runtime verification. An anonymous `401` is an auth check only.
4. Trigger only the reviewed Render services at the tested revisions, retain the previous deploy IDs, and repeat preflight and the signed-in smoke after deployment.
