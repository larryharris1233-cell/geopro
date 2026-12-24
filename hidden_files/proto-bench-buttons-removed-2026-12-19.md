# Proto — bench buttons removed (Dec 19, 2026)

Austin's ask (Dec 19, ~7:20 AM CT, while driving): remove the two yellow
bench buttons from the PROTO card so he can run the Proto side-by-side in
split screen on his next route. Built-but-unproven — his split-screen test
is the verdict.

## What changed (geopro-proto only; main geopro untouched)

`components/GoogleNavProto.tsx`:
- Removed BOTH yellow buttons: "BENCH: SIMULATE KC LOOP" and
  "BENCH: PLAIN ROUTE (NO TOKEN)".
- Removed the dead code they invoked: `runBench` / `runPlainBench`
  handlers, the bench-token state (`benchToken`/`benchBusy`/`plainBusy`),
  the plain-session ref, the simulator kick inside the session effect,
  the BENCH corridor/truck constants, the `fetchGoogleRoute` and
  `Waypoint` imports, the button styles, and the now-dead `benchApiKey`
  prop (also dropped from the call site in `app/(tabs)/map.tsx`).
- The "PROTO · GOOGLE LANES" card itself STAYS (title + status line
  only) — its removal belongs to the bigger approved-conditions Proto
  rework, which has not been recapped yet.
- Local commit on branch `proto/google-lanes`: **cff044b**
  (2 files changed, 15 insertions, 230 deletions).

## Real-route shadow session — INTACT

The bench buttons were never the session's only start path. The session
effect still runs on `activeToken = navActive && routeToken`, where
`routeToken` is the applied route's LVR token passed by the Map screen
(`protoRouteToken` from the normal Google route plan). Flow unchanged:
terms → init → SDK audio SILENT → `setDestinationsWithToken` →
`startGuidance`, teardown on trip end. The benches only fed that same
effect a token of their own; that feed is gone, the real-route feed is
untouched.

## Gates

- `npx tsc --noEmit`: clean (exit 0).
- `npx expo lint`: 0 errors, 4 warnings — the documented proto baseline.

## Build

- ONE EAS build (preview profile, Android APK), pay-as-you-go.
- Build ID: **5b3678a8-b137-4c79-8438-97da800e0e2e** — status FINISHED
  (per `eas build:view`/build:list, not the poller).
- APK: https://expo.dev/artifacts/eas/v8tHhyb_pJUNxZCgzorb53GOjOQO3eWBtD4TB4JskJE.apk
- Verified: range GET returned HTTP 206, Content-Range total
  **257,365,953 bytes**, first bytes `50 4B 03 04` (PK zip header).
- Package: **com.geopro.app.proto** (app.json) — installs BESIDE the
  main Hammer Lane app, never overwrites it.

## GitHub backup

The Proto has **no GitHub backup routine of its own**. Prior Proto
builds were recorded as local commits on the `proto/google-lanes`
branch plus topic-memory notes — done here the same way (commit
cff044b). The GitHub backup scripts under geopro/hidden_files snapshot
the MAIN app's HEAD tree and force-update the remote `master` ref;
running one for the Proto would push the wrong tree, so none was run
and `master` was not touched.
