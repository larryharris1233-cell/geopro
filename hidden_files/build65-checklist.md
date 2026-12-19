# Build #65 checklist (ordered Dec 14, 2026, Austin's voice-call go ~5:12 PM CT)

All 8 items are Austin's field reports on Builds #63/#64 from
the Dec 14 afternoon Tulsa road test (road-test-bugs.md,
4:10–5:15 PM entries), confirmed item-by-item on the voice
call before he said "let's go ahead and do the rebuild."
Changes are in app/(tabs)/map.tsx, app/(tabs)/_layout.tsx,
app/(tabs)/more.tsx, and new constants/appExit.ts,
constants/firstLaunch.ts, constants/stopCard.ts. Nothing from
#64 was regressed (its pinch capture, north-once bearing
machine, fuel-pin truck-capability split, locate-at-18.5 and
chip OPEN face are untouched except where an item below says
otherwise). Code committed as cab3af2 by the build worker;
this completion pass adopted the already-submitted EAS build
— no duplicate submission.

## Items
- [x] 1. Heading + reroute (TOP PRIORITY — truck sideways at
      65 MPH on US 412, "Make a U-turn" banner, no reroute,
      4:52 PM): displacement heading below 3 MPH so
      turnarounds and side-road crawls track the direction of
      travel instead of a noisy GPS course. Unified facing
      rule on BOTH displays: route bearing leads while it
      agrees with course within 60°, course leads on
      disagreement. The watchdog gains a Google camera reality
      check (getCamera vs commanded bearing) that self-heals
      a wedged camera. Wrong-way reroute signals now fire
      with NO off-line gate: course vs route bearing > 60°
      while on the line, and on-line along-track reversal —
      both require ≥ 8 MPH across 2 fixes. Plain off-line
      threshold 0.12 → 0.07 mi (the drop the #63 note claimed
      but the code never got). Austin's hard rule stands
      behind all of it: the truck faces the direction of
      travel AT ALL TIMES, on every road class.
- [x] 2. Pinch zoom creep (4:10 PM: "a little better but when
      I let go it still wants to zoom out more, zoom in
      more"): settle handlers now pass the camera's EXACT
      zoom — the MapLibre payload zoom and the Google
      getCamera zoom — instead of a derived value;
      noteNavZoomGesture adopts any settle > 0.02 and enters
      manual control past 0.06; deltaToZoom ceiling 17 → 20
      so the read-back can't clip. Pinch stops dead at
      finger lift.
- [x] 3. OFF means OFF (4:12 PM: truck-stop badges still
      showed while NAVIGATING with every Places toggle off):
      the Build #32 navigating exception is REMOVED from
      bundledStopMarkers. All toggles OFF = bare map, parked
      AND navigating. (This supersedes the #32 rule recorded
      in the #64 checklist's toggle audit.)
- [x] 4. Truck-stop card pops the bottom tab bar up (5:02 PM
      + 5:03 PM comparison shots): the #64 fix held down the
      right-side cluster only; the bottom TAB BAR (Map /
      Truck stops / Fuel / Weigh / More) also slid up with
      the card. Now gated by the shared constants/stopCard
      flag — card up = tab bar stays down too. Card-up
      screen is exactly his no-alert screen plus the card:
      map + banner + card + trip bar + Report, nothing else.
- [x] 5. WEIGH chip back where it was (4:56 PM: "over to the
      left, and down"): the chip returns to the top-left
      stack slot it held in #60–#62; the centered strip
      position from #63 is removed. The #64 OPEN face (red,
      "⚖️ OPEN" on a fresh OPEN report) is kept. Address
      stays bottom-left (confirmed liked Dec 14, unchanged).
- [x] 6. First-launch-after-update audit (4:40–4:54 PM:
      voice names missing, Home wiped, Sandy selected over
      Patty — all on the first launch after the #64 install;
      a full close/reopen restored the picker): the voice
      load now retries until the named-four lineup SETTLES
      (6 tries), and the saved-voice repoint runs ONLY on a
      settled load — the cold-lineup repoint is what moved
      Patty → Sandy. Focus re-asks until settled; a
      diagnostics line records when settling took ≥ 2 tries.
      constants/firstLaunch records a build-epoch survival
      snapshot (Home / voice / options) once per build so
      the next update's losses are visible in diagnostics
      instead of discovered by Austin.
- [x] 7. Zoom range + final approach (4:25 PM: "I need to
      zoom out a little bit more"; voice call: near the
      destination the zoom is too close to see the turn):
      clampZoom floor 10 → 9 (zoom out further). The
      final-approach stage is backed off (+4.6 / cap 18.75
      → +3.8 / cap 17.5 — supersedes #61's tighter stage at
      Austin's direction), and the 2-mile turn-visibility
      cap extends into the final stretch: turn + 0.35 mi
      stays framed, solver ceiling lifted for the cap.
- [x] 8. Back button doesn't close the app (voice call,
      5:14 PM): his phone's back arrow wouldn't shut the
      map down — he had to swipe the app away from recents.
      Back now exits the app from EVERY tab in one press
      (supersedes #33's double-back). constants/appExit's
      clean exit runs the Map screen's mount-registered
      clearRoute teardown first (trip ends normally in the
      session record + heartbeat), takes a 60 ms
      storage-flush beat, then exitApp. The Map screen's #36
      handler routes through the same clean exit.

## Gates
- [x] tsc clean (commit cab3af2; re-run clean on this pass)
- [x] lint 0 errors (commit cab3af2; re-run on this pass:
      0 errors, 3 warnings)
- [x] address suite: 52 passes, only the 3 known Lake City
      FL baseline failures (4a/4b/4c) — run_suite65_full.py
      log, Dec 14, 2026
- [x] EAS build FINISHED; APK URL from build record; range
      GET 206 + PK; in-APK keys 43/39/39; bundle carries the
      #65 first-launch strings plus the #61–#64 sanity
      strings ('Patty', 'Command Panel', 'ts-cat-3144',
      'Pin this spot', chip OPEN label)
- [x] GitHub backup + master ref force-update + readback:
      the stock api_push_backup.py run died on a network
      error during its blob-existence GET loop against the
      pre-checklist HEAD (no tree/commit/ref came out of it);
      hidden_files/backup_build65.py did the whole job
      against HEAD 8f67b9d: 6 missing blobs uploaded, tree
      built incrementally (7 chunks over base_tree): remote
      tree 6ae0e25 == local HEAD tree, snapshot commit
      1898e88, master ref 42447b9 → 1898e88 force-updated
      and read back, remote commit tree verified == local
      tree.

## Result (Dec 14, 2026)
- EAS build 31619f5d-ad5d-4c6e-b15f-764e090b1ede, cycle
  build 19 of Dec 7, 2026 – Jan 7, 2027 Starter (recounted
  from eas build:list: #64 partial = 17, #64 full = 18,
  this build = 19). Submitted 2026-12-14T23:31:28Z by the
  build worker via submit_build65.py; FINISHED
  2026-12-14T23:56:00Z (status from the EAS build record
  via verify_build65.py). APK:
  https://expo.dev/artifacts/eas/PboO0o8aKLxRyf3BRKeejACdrCPO_68v2HDLZbG6240.apk
  — 166,128,241 bytes, range GET 206 + PK verified.
- Code committed as cab3af2 (single commit, all 8 items).
- Austin deleted the old app before this build landed, so
  his install is a FRESH install, not an update — the
  item 6 first-launch behavior gets its real test on the
  NEXT update, not this one. His saved Home was already
  wiped by the #64 install; he re-sets it on this install.
- Road test still owed (field proof, not claimed here):
  heading on side roads and in turnarounds (truck facing
  travel direction at crawl speeds), and heading + reroute
  on a reroute at highway speed (the 4:52 PM US 412 case
  must not repeat — no sideways truck, no stuck U-turn
  banner); pinch stopping dead at finger lift on both
  displays; OFF means OFF while navigating (no badges with
  every toggle off); the truck-stop card with the bottom
  tab bar staying down (acceptance: side-by-side against
  his 5:03 PM no-alert screenshot — identical except the
  card); the WEIGH chip back in the left stack with its
  OPEN face intact; zoom out to the new floor and the
  backed-off final approach keeping the turn visible; the
  back button exiting cleanly from every tab; and, on the
  first launch, the four voice names present without a
  restart and the diagnostics snapshot line written.
