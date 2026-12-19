# Build #73 checklist — Hammer Lane Co truck GPS app (GeoPro)

Austin's go: Dec 15, 2026 ~10:18 PM ET, "Start", after a
recap. Scope is EXACTLY two items — the two #72 road-test
failures, both repeats, this time attacked from the phone's
own diagnostics, which named the mechanisms verbatim.
Everything from #72 (11-truck picker + migration, top-down
markers, stack smoke incl. the Google icon swap, marker
size) is preserved untouched. PINCH IS CONFIRMED FIXED by
Austin's #72 road test ("Pinch zoom is fixed. It's
perfect") — the pinch-hold mechanics were NOT touched; the
one stream-gate change below is ledger-vetted and noted.

EAS build: 071f1477-83a6-459d-99ad-50ae01336015 · cycle
build 27 of the Dec 7, 2026 – Jan 7, 2027 Starter cycle ·
profile preview · Android · status FINISHED · APK
https://expo.dev/artifacts/eas/ImSr1z4QfsQjTr1vTYMILSNFXuxWTL81TzqIIS8b8EM.apk
· 187,643,582 bytes · verified from the EAS build record
only (`eas build:view --json`): range GET HTTP 206 + PK
header, Content-Range total 187,643,582 matches the full
download byte-for-byte, zip integrity OK, and the shipped
JS bundle contains this build's new code ('follow-discard',
'chip-sync', 'watchdog-probe', 'picker-reload',
'voices-back-', 'Last voice recovery') plus #72
preservation literals ('picker-cascadia', 'top-volvo-bw').
Build record gitCommitHash fe516058 = the #73 code commit.

Gates: tsc clean · lint 0 errors (4 warnings — exactly the
baseline: require-import, persistRouteSettings +
startTripWatch exhaustive-deps, unused geocodeAddress;
nothing new) · address suite 52 passes, failures exactly
the 3 Lake City FL baseline (4a/4b/4c, dist 0.178/0.178/
0.141 mi).

NOTHING below is claimed fixed from the build record.
Austin's road test decides every item; each entry states
what shipped, what is proven (in code / in the build), and
what remains unproven.

## 1. Follow / RESUME — ATTEMPTED (road test decides)

The #72 evidence (Austin's diagnostics, Dec 15 10:16 PM
ET): "Last follow event: drop · g-pan · inferred ·
10:15:59 PM" — stamped AFTER his ~10:11 PM RESUME taps
("I push it and still stays on"). Root cause, proven from
source: the Google region-change SUSPICION branch (a zoom
disagreement >0.2 that the self-command ledger can't
explain) called noteNavMapGrabbed(false), which entered a
full manual-control session on pure inference — a pan
carries no zoom for the ledger to vet. #72's heal then
required the view center within 0.15 mi of the truck,
which never holds at regional zoom, so the session — and
the RESUME chip — stayed up indefinitely.

What shipped:
(a) The unflagged grab door is CLOSED. noteNavMapGrabbed
    with fromGesture=false now enters nothing: the reading
    is discarded and stamped — recordFollowEvent gains a
    'discard' kind ("Last follow event: discard · g-pan ·
    inferred · <time>", throttled 1/s) plus a
    'follow-discard' crumb. The suspicion stamp itself
    survives, so a genuine unflagged pinch still gets its
    stream hold + settle adoption through the ledger-vetted
    zoom doors (notePinchStream / noteNavZoomGesture set
    manualEscapedRef BEFORE entering — corroboration a pan
    inference never had). To keep that working now that
    follow stays engaged during the stream, the stream-hold
    context gate also opens while a suspicion stamp is
    fresh (<3 s); notePinchStream's own ledger gate still
    refuses any reading the app commanded.
(b) The self-command ledger now spans the whole RESUME
    ease: history ring cap 12 → 200 stamps, match window
    2.5 s → 12 s (the 9→15 ease at 0.08/tick runs ~7.5 s —
    in #72 a late ease settle could outlive the 2.5 s
    window and read as a fresh hand). An inference matching
    ANY self-commanded move in the ledger is discarded,
    not just the most recent. Flagged gestures never
    consult the ledger (unchanged).
(c) Chip = driver state, enforced: the RESUME chip's
    state writes all go through one mirrored helper
    (setManualZoomUi), and the 1 Hz watchdog reconciles
    the chip against the state that gates the driver
    (manualControlRef || a held manualZoomRef) — any
    divergence is corrected within a second and stamped
    ('chip-sync' crumb). startNav now also clears the
    held zoom + chip alongside the session (stopNav
    already did). The heal calls resumeAutoZoom via a new
    viaHeal flag so it no longer stamps a fake "RESUME
    tap" follow event — the heal stamps its own.
    Backstop heal reworked per spec: an unflagged +
    uncorroborated session heals at the first watchdog
    pass ≥1 s after entry, with NO center test — the
    center test may only protect flagged-gesture or
    pinch-escape sessions, and both are already excluded
    by entry.flagged / manualEscapedRef.
PRESERVED: flagged touches still own the camera until
RESUME / trip end (#71 spec); the locate-me and
Follow-button chip contracts (chip stays up while a
manual zoom is held) are unchanged; pinch hold untouched.
PROVEN: code + gates + bundle literals. UNPROVEN:
everything on the road. What to watch in More →
Diagnostics after the test: the follow-event line should
show 'discard' stamps where #72 showed the fatal 'drop',
and no drop should ever follow a RESUME tap without a
real touch.

## 2. Voice / TTS dead engine — ATTEMPTED (road test decides)

The #72 evidence (Dec 15 10:16 PM ET): "Voices loading…"
stuck with "Tap to reload voices"; "Voice failed: Call to
function 'ExpoSpeech.getVoices' has been rejected. →
Unable to get voices. Please check if TTS is initialized
correctly."; "Engine voices: 474 · Speak failures: 8";
"Last app error (voice): speak watchdog: utterance
produced no callback (engine presumed dead)"; Austin:
"sometimes it works sometimes it don't."

Why #69's fix didn't hold — PROVEN from source: the
rejection text is exactly SpeechUnableToGetVoicesException,
thrown only when textToSpeech.voices throws. In #72 the
module state said READY while the Android TTS connection
was dead: voices threw, and speak() returned
TextToSpeech.ERROR, which stock speakOut DISCARDED — no
callbacks ever fired, hence the JS watchdog. #69's patch
only reset the engine in OnActivityDestroys; an in-session
death with the activity alive never triggered it, so the
corpse was never discarded. The JS watchdog recovery was
a no-op loop (stop the corpse, fire-and-forget probe that
rejected again with its outcome discarded, re-speak to
the corpse). FAILED state was terminal. The picker's
reload only re-queried the corpse, and its rejection path
hid behind "Voices loading…" for the full ~90 s retry
budget before naming the failure.

What shipped — native (patches/expo-speech+57.0.3.patch,
regenerated; verified to apply cleanly to the pristine
57.0.3 package and reproduce the edited module exactly):
- resetEngineLocked(): shutdown + null + PENDING +
  generation++ — the #69 activity-destroy reset refactored
  into one helper every death path now uses.
- getVoices: READY + voices-throw → reset + re-queue the
  promise on the fresh engine (resolves with the fresh
  voices, or empty if the fresh init fails) instead of
  rejecting. FAILED → reset + re-queue instead of a
  terminal empty answer.
- speak: FAILED → reset + queue the utterance on the
  fresh engine instead of an instant error event.
  speakOut now checks the speak() result: ERROR (or a
  throw while configuring — the voices getter is the
  proven corpse symptom) → reset + re-queue the utterance
  ONCE (new `retried` flag on the Utterance record); a
  second refusal errors for real. No rebuild loop is
  possible.
- Init drain: queues are snapshotted + CLEARED before
  draining (stock never cleared them — with rebuilds, a
  second init would have re-spoken old utterances and
  re-resolved old promises), and the drain's getVoices()
  resolve is try/caught to an empty list.
What shipped — JS:
- The speak() watchdog recovery is AWAITED: on presumed
  dead it stamps the detection, probes getVoices (which
  is now the native rebuild trigger) with an 8 s bound,
  stamps the outcome, and only then re-speaks (and only
  if the utterance still owns the speech path).
- New diagnostics stamp recordVoiceRecovery (same pattern
  as the follow event): detections (watchdog-dead,
  getvoices-rejected) and attempts with outcomes
  (watchdog-probe / picker-reload / load-retry /
  test-probe · voices-back-N / still-dead / probe-failed).
  More → Diagnostics shows "Last voice recovery: …".
- Picker: the failure row surfaces by the THIRD rejection
  (~4.5 s) instead of after ~90 s of "Voices loading…"
  (background retries continue; a success clears it).
  The reload tap marks the chain a 'picker-reload'
  recovery whose outcome is stamped when the chain
  settles. Test voice stamps its outcome too and no
  longer advises an app restart (the rebuild is
  in-session now).
PRESERVED: the healthy path — a live engine's getVoices /
speak flow is byte-for-byte the stock behavior; the 474
voices that loaded fine in #72 load the same way.
PROVEN: patch applies clean to pristine source; code +
gates + bundle literals. UNPROVEN: whether the in-session
rebuild revives Austin's engine on the road — the
recovery line in More → Diagnostics is the evidence to
read after the test ("watchdog-probe · voices-back-474"
= the mechanism working; "still-dead" = it fired and the
fresh engine failed too).

## Road-test asks (Austin)

1. Follow: during nav, tap RESUME after any manual touch,
   then DON'T touch the map — follow should hold and the
   chip should stay gone. If it drops, screenshot More →
   Diagnostics (the follow-event line names the door).
2. Voice: if the voice dies mid-trip, note whether it
   comes back on its own within a few seconds (the
   watchdog probe + re-speak), and check "Last voice
   recovery" in More → Diagnostics.
3. Pinch: confirm it still holds exactly as in #72
   (expected untouched — flag any change immediately).
