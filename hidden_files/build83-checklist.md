# Build #83 — checklist (Austin's Start given Dec 18, 2026, 6:34 PM CT)

Recap approved by Austin on the Dec 18 voice call (build83-recap.md).
All items ATTEMPTED only — Austin's road test decides. Never headline
"verified/fixed."

## Items 1–12
Per hidden_files/build83-recap.md (voice native-engine recovery;
TA/QT/BP spelling + turn auto-zoom staging + interchange pin-window
already in source; zoom-relative marker size; bobtails redone
straight-rear with smoke; wordless tight picker; 16-vehicle lineup —
RV + box truck out, tour bus / dump truck / wrecker in; wrecker
flashing amber bar + smoke + running lights; weigh-station
your-side/other-side wording; sweep data if ready).

## Item 14 — Joplin QuikTrip reroute evidence (ARRIVED Dec 18, 7:32 PM CT)
Austin on #82: pulled into the QT on 32nd St, Joplin MO —
the app never registered the stop (kept rerouting while he
pulled in and after he stopped) and its reroute looped the
interchange demanding an illegal left turn out of the stop.
EVALUATED for #83 and DEFERRED BY RULE: the single EAS
build was already submitted when the evidence arrived, and
the fix (stop-aware reroute suppression + origin heading)
cannot ride it; a second build is out of scope. Full
diagnosis + proposed fix written as the TOP NEXT-BUILD
ITEM in build83-report.md. Screenshot:
~/workspace/user/files/Snapchat-180327158_0_px5l.jpg

## Item 15 — Marker backward at nav start (REPEAT of #81 item;
## reported Dec 18, 7:45 PM CT, Austin-ordered fix)
Evidence pair (Schreiber Foods, on #82, 0 MPH):
~/workspace/user/files/Screenshot_20261218_194600_Hammer_Lane_Co_2_fpwz.jpg
~/workspace/user/files/Screenshot_20261218_194722_Hammer_Lane_Co_3_3rwc.jpg
CORRECTION (Austin's own word): the map orientation differs
between the shots because HE rotated the map — the marker
did NOT flip on its own; no flip-flop symptom exists.
Diagnosis: #81 seeded the route's initial bearing at plan
time, but the facing ladder's #68 parked rung (last real
heading) outranks the route bearing, so the seed never
governed the cab when he had driven in on any heading.
FIX IMPLEMENTED IN SOURCE (after the #83 build — NOT in
the shipped APK): nav-start/standstill route lock at the
top of the facing ladder (navigating + <2 mph → facing =
route bearing at his position); #68 parked rule preserved
off-nav; rolling ladder untouched; frozen set untouched.
Gates re-run on the fix: tsc clean, lint 0 errors / 4
baseline warnings. Rides the next build unless a second
build is authorized. ATTEMPTED, unproven.

## Item 13 — Cattle hauler red light outline (ADDED Dec 18, 6:45 PM CT)
Austin, from a #82 screenshot (~5:47 PM CT, I-49 near Lowell AR —
the cattle hauler read VERY large, which was the sizing question;
this art item is his follow-up at 6:45 PM CT): the Peterbilt
Livestock (cattle hauler) trailer gets RED LIGHTS RUNNING ALL THE
WAY AROUND it — along the top and down both sides, the whole
trailer outlined in red lights, "like a lit up" trailer.
- [x] Picker art (assets/trucks/picker-pete-livestock.png) redone:
  AI edit of the existing art — trailer's amber markers replaced by
  a glowing red outline along the top edge, front post, bottom
  rail and rear; black Peterbilt cab keeps its amber cab lights;
  everything else unchanged. AI re-draw, disclosed (the edit
  regenerates the image; it is not a pixel-exact overlay).
- [x] Top-down map master (assets/trucks/top-pete-livestock.png)
  redone the same way: red lights down both roof edges, across
  the nose, and down both sides of the rear doors — the whole
  trailer outlined in red. AI re-draw, disclosed.
- [x] Both edits came back RGB on white; transparency restored
  with an edge-connected white key (hidden_files/key_livestock83.py),
  tight-cropped, verified on a dark background: trailer intact,
  edges clean, corners transparent. Originals backed up as
  hidden_files/pre83-picker-pete-livestock.png and
  hidden_files/pre83-top-pete-livestock.png; raws in
  hidden_files/livestock-redo83/. New top master is 912×2400
  (ratio 0.380 — matches the pete-livestock TRUCK_STACKS ratio,
  so stack fractions stand).
- [x] INTEGRATION (main #83 flow): the MapLibre display and the
  picker read the two masters directly (live already). The
  GOOGLE density sets for pete-livestock (full, BIG, smoke,
  cab/trailer splits + smalls) were recomposed from the NEW
  master by gen_markers_nav83.py (fw_y 16.7 dp) and the BIG
  sets re-derived — the Google display ships the red-outline
  version, not the amber one.
- Status: DONE and in the #83 build. ATTEMPTED, unproven
  until Austin's road test.

## Completion (Dec 18, 2026)

- Gates: tsc clean (0 errors); lint 0 errors / 4 baseline
  warnings; address suite (run_suite83_full.py, keyed):
  52 PASS / exactly the 3 known Lake City FL baseline
  failures (4a 0.178 mi, 4b 0.178 mi, 4c 0.141 mi).
- Local commits: d77a115 (item 1), b11554b (items 4/6/7/13
  art), a1228b9 (items 2–8 wiring + epoch 83), b0b7370
  (tooling).
- EAS build: 56c95e50-af08-4b2c-8733-d6af0178892c, FINISHED
  (cross-confirmed on build:view AND build:list). APK (URL
  taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/vq7krG7qsqxoMbzcp_Go1KGZI20tgB8eQw1krG9veoM.apk
  — verified: range GET HTTP 206, PK header, 268,487,592
  bytes. Exactly ONE build, pay-as-you-go (included credits
  exhausted).
- Item 9 (sweep data) SKIPPED: no merged sweep file exists;
  the Dec 18 sweep is still crawling (Overpass 502s). Said
  plainly in the report.
- Item 14 (Joplin QT reroute) DEFERRED BY RULE to the next
  build — diagnosis + proposed fix are the top next-build
  item in build83-report.md.
- GitHub backup: master force-updated ONLY (main
  untouched) to snapshot b880a0f; readback verified
  remote tree 18da9ff == local HEAD tree (38cf007,
  item 15 included). Detail in build83-report.md.
