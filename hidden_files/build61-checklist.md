# Build #61 — checklist (Dec 12, 2026)

**Build:** ID **79de2eb7-3db6-4065-8303-4daf0413e252**, profile preview,
platform android. ONE EAS submission, FINISHED on the first try
(build message kept short — the #60 lesson). Final status/APK
verification from the EAS build RECORD (`eas build:view --json`)
— see the verification block at the end of this file.
**APK:** https://expo.dev/artifacts/eas/lVkvwjQmma_IkSsxmPf9qQGah-WMJhdMLRtYYQBR7I0.apk

**EAS cost check (before submitting):** the Dec 7, 2026 –
Jan 7, 2027 cycle stood at 13 builds after #60 (≈$13 at the
~$1-per-build rate against the cycle's $45 included credit on
the $19 Starter plan). #61 is build 14 — no overage risk;
submitted without stopping.

**Gates (all before building):**
- `npx tsc --noEmit` — CLEAN.
- `npx expo lint` — **0 errors** (4 warnings, the same
  pre-existing categories as #59/#60: require-import at
  map.tsx:303, two exhaustive-deps, one unused
  'geocodeAddress').
- Address suite (run_suite61_full.py → test_geocode_suite54.js)
  — **3 failures, exactly cases 4a/4b/4c** (Lake City FL, the
  documented Google-first exception), identical to the
  #56–#60 baseline; all source checks PASS (D1 chomp, F1 strip,
  B1 offsets, B2, C1, G1 alert dock, ARCH Google-first, H2
  weigh dataset 36).

## Per-item proof (code)

1. **Shield match fix.** ROOT CAUSE (two layers): (a) the
   face was still a styled border-box View + Text — a rounded
   rectangle that can never read as a shield silhouette next
   to the basemap's own shield-shaped signs, so even a
   perfectly captured pair looked mismatched in the field
   (#59: one slot lost its band child; #60: one rectangular
   badge vs one shield-shaped sign). (b) The two shield
   markers were the last text-bearing markers still riding a
   SINGLE static snapshot (tracksViewChanges={false}, no
   redraws) — the per-marker capture race documented in
   #49/#50 froze each slot at a different paint moment, and a
   static capture is never retaken. FIX: the interstate face
   is now `components/InterstateShield.tsx` — ONE
   react-native-svg element (true shield-silhouette path,
   white outline, blue body #003F87, red crown #C8102E
   clipped into the same path, route number as SVG text) at a
   FIXED 46×42 size. One vector element draws in a single
   pass — no child views, borders, or text layouts for a
   snapshot to catch half-drawn. BOTH render sites use it
   (googleShieldBadge for the Google display, the MapLibre
   marker in map.tsx), and the retired
   shieldBadgeInterstate / shieldTextInterstate styles are
   gone. In GoogleMapDisplay the two shield markers join the
   #50 redraw family: tracksViewChanges={true} plus two fixed
   refs with useMarkerRedraws keyed on each slot's
   id-label-kind, so a capture is retaken at 250/750/1500/
   3000 ms after any identity/label change — long after the
   face has painted. Shield placement/identity logic (#59,
   exactly 2, current interstate only) unchanged. The crown
   carries no "INTERSTATE" wordmark — at marker size it would
   snapshot as mush; the red band over the blue silhouette is
   the readable signal.
2. **Voice names.** app/(tabs)/more.tsx: module-level
   `VOICE_FRIENDLY_NAMES` — 'en-us-x-iob-local' → "Patty",
   'en-us-x-tpf-local' → "Sandy", 'en-us-x-sfg-network' →
   "Hadley", 'en-us-x-tpd-network' → "Henry" (Austin's own
   by-ear names, Dec 12 voice call). Applied at BOTH label
   paths: the strict-slot `claim` (a named voice shows his
   name whichever slot claims it) and the stem-spread
   `pushFallback` (early-return with the friendly label).
   Selection behavior is identical — picks still store the
   voice identifier as the id, the saved voiceId is untouched,
   and any voice NOT in the map keeps the existing label path
   (strict-slot label or the engine's real name, truncation
   and dedupe counters included).
3. **Tighter final zoom.** In the staged turn-zoom block
   (map.tsx): the final stage (distReal ≤ 0.25 mi) now boosts
   +4.6 (was +3.8) and caps at **18.75** (was 17.5) via a
   per-stage cap (`finalStage ? 18.75 : 17.5`). The 5 mi /
   1 mi / 0.5 mi stages keep the #58 boosts (+1.0 / +2.2 /
   +3.2) and the 17.5 cap exactly; the camera driver's easing
   toward navZoomTargetRef is unchanged, so the push-in is
   still a smooth glide, and it still eases back out to cruise
   after the maneuver.
4. **Destination flag.** renderDestFlag: the flag-checkered
   glyph grows 22 → **34**; styles.destFlagStem thickens
   (height 8 → 13, width 2 → 3.5) and the glyph's shadow
   deepens (opacity 0.65 → 0.85, radius 2 → 3) — ~47dp tall
   overall. This supersedes the SIZE half of the Nov 8
   small-flag note at Austin's direct word ("bigger and
   bolder — it's hard to see"); the no-chip / no-background
   half stands, and the ANCHOR INVARIANT is untouched: the
   stem stays the wrap's last, lowest child with nothing
   below it, so the pole's bottom tip still lands exactly on
   the destination. One renderer serves both displays
   (Google marker child + MapLibre routeDest marker).

## NOT verifiable in code (field-proof list for Austin)

- Shields: BOTH interstate markers render the identical
  red-and-blue shield (silhouette, red crown, white number)
  at all times — right after the route starts, after long
  cruise stretches, and through turn push-ins.
- Voices: More → Navigation shows Patty / Sandy / Hadley /
  Henry pills (no raw codes); tapping each still selects and
  speaks with that voice; the saved pick survives a restart.
- Final zoom: inside the last quarter mile the view sits
  noticeably tighter on the turn / building than #60; the
  earlier stages (5 mi / 1 mi / 0.5 mi) feel unchanged, and
  the camera still eases back out to cruise after the turn.
- Destination flag: the checkered flag reads big and bold on
  approach, and its pole tip still lands on the destination.
- No regression: bottom bar v2 cards, POI tap-to-route,
  Blue Beacon, WEIGH chip, exactly-3 chevrons, voice calls,
  banner text, PiP, themes.

## Verification (from the build record)

Verified from the EAS build RECORD (`eas build:view --json`
via verify_build61.py): status **FINISHED** on the single
submission; artifact range GET (curl -L) → **HTTP 206 + PK
header** (50 4b); APK **164,804,281 bytes**; in-APK
app.config → hereApiKey 43, googleGeocodeKey 39,
firestoreApiKey 39 (production-env flip at submit, eas.json
reverted after). The JS bundle inside the APK contains the
#61 strings: 'Patty', 'Sandy', 'Hadley', 'Henry',
'hlc-shield-clip' (the SVG shield's clip id), plus the #59
'hlc-chev-' slot keys and the #60 'Tap to route there' (no
regression).
Local commits aa4056c (code + scripts) + 7744ec0 (checklist)
+ 9eb79a6 (checklist correction — the first draft carried a
wrong APK URL/byte count; the figures above are from
verify_build61.py against the build record). GitHub backup:
snapshot commit cf5986f, master ref force-updated
68be3d5 → cf5986f and read back — remote tree 6859783
verified equal to the local HEAD tree at that point (the
stock api_push_backup.py ref write failed 422 'not a fast
forward' as documented; hidden_files/backup_build61_ref.py
did the force-update + read-back). A final docs commit
follows and is re-backed-up the same way.
