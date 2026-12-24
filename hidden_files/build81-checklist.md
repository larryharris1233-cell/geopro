# Build #81 checklist — Hammer Lane Co (GeoPro)

Austin's go: the #81 recap was delivered in chat Dec 18,
2026, and Austin said "Go ahead and start build 81" at
~12:46 PM CT, re-confirmed since. Items 4, 5 and 6 carry
his Dec 18 rulings from the Proto road test that morning
(Conway AR run); items 1–3 carry his Dec 18 morning asks
(3D trucks, full-90 articulation, marker on the road).

Standing language for every item below: each change is
ATTEMPTED, not proven. Austin's road test decides. Nothing
here is called "fixed" or "verified" — the gates at the
bottom are code gates (types, lint, the address suite),
not behavior proof.

## Item 1 — GLOSSIER 3D-LOOK TRUCK MARKERS

Austin (Dec 18, 2026, 7:11 AM CT): "better 3D images on
the trucks," glossier, fuller 3D dimension — same 14
pairs, same artwork.
What changed: a gloss pass on the 14 top-down masters
(hidden_files/gen_markers_nav81_gloss.py): saturation
+18%, contrast +8%, a soft sheen that lifts brightness
toward the cab end and fades to the trailer's tail, and a
light unsharp mask. The pass runs INSIDE the truck's own
alpha silhouette only — alpha is pixel-identical before
and after (verified on the Cascadia master), so stack
positions, the fifth-wheel split fractions, and every
anchor are exactly where they were. The shipped pipeline
then re-ran in its own order (gen_markers_nav72 →
gen_markers_nav77 → gen_markers_nav77_cabsmoke →
gen_markers_small78), so the full rigs, smoke twins, cab
and trailer pieces, cab-smoke pieces, and the 0.7
near-turn small sets all carry the gloss. The three #77
cab-enlarged trucks were glossed at their pre77 originals
so the enlargement re-derived from glossed art. Pre-gloss
masters are kept at hidden_files/pre81-top-<key>.png (and
pre81-pre77-* for the enlarged three); the pass is
idempotent from those backups. Pac-Man is not a truck and
is untouched. Whether the trucks read glossier on the
road is the road test's call.

## Item 2 — FULL ARTICULATION (cab the full 90°, trailer follows)

Austin (Dec 18, 2026): the cab turns the FULL 90° through
a turn and the trailer follows behind on its own arc,
straightening out behind — the target look is the Dec 18
concept video (media-generation-truck-90-turn-demo):
"very simple, shows everything, nice easy turn," with the
road he's on and everything around it still showing.
What changed (motion tick, map.tsx): the #77 trailer
model integrated toward the SMOOTHED GPS COURSE — which
itself lags and chords a turn — so at the turn the cab had
barely started swinging when the trailer began following
it, and the pair read as one stiff board leaning. While
the route snap is in force (#55/#78 machinery, untouched)
the model now runs ON THE ROAD: each tick, the trailer's
heading is the route line's bearing one fifth-wheel-to-
tandem span (~10 m) BEHIND the dead-reckoned aim point —
pure pursuit on the road itself — and the shared heading
eases toward the line's bearing at the aim. Through a
90° turn the cab (drawn on the facing bearing, which the
route bearing leads on-route per the #65 ladder) takes
the new road while the trailer still carries the old
road's bearing: the full bend opens at the fifth wheel
and closes as the trailer's own span rounds the corner,
at any rolling speed, crawl included. Off-snap (parking
lots, off-route), the #77 course chase stands exactly as
it was, and below rolling speed the trailer holds its
angle as before. The frozen pinch/follow/Resume mechanics
are untouched; the marker still shrinks near turns (#78)
so the road around the rig stays visible.

## Item 3 — MARKER LINED UP ON THE ROAD THROUGH CURVES / RAMPS

Austin's stated biggest problem (Dec 17 night, #80, I-40
exit ramp at AR 365): the truck marker not lined up on
the road at the exit-ramp curve.
Investigation: the position chain already snaps each
accepted FIX onto the route line (#55, widened near turns
in #78), but BETWEEN fixes the badge chases the raw
dead-reckoned aim — the aim's short chord plus the
exponential chase's corner-cutting put the drawn truck
off the pavement exactly where the road bends hardest,
and with item 2 the cab and trailer now draw on two
different roads' bearings around a body sitting between
them.
What changed: while the route drives the trailer (snap
live) AND the road's own bend across the rig's span is
genuinely open (> 6°), the pushed badge position is the
aim carried ON THE LINE (the same along-position the aim
used) — the truck rides its road through the whole
curve, and the moment the bend closes, the raw glide
resumes. Straight-road pushes are untouched: off a bend,
the #34/#55 glide stands exactly as road-tested. The
snap's own gates (rolling only, accuracy band) are
unchanged, so a parked truck still shows where it really
sits. Whether ramps now read lined up is the road test's
call — this was his biggest problem, and it is attempted,
not proven.

## Item 4 — MARKER FACES FORWARD FROM ROUTE START

Austin (Dec 18, 2026, ~12:48 PM CT, Proto screenshot,
Sharkey Dr): right after entering the address, the truck
rendered UPSIDE DOWN — "Is there any way we can keep it
facing forward?"
Investigation: nothing seeded a facing at nav start.
Parked, the #65 ladder's honest sources are empty or
stale — no live course, and the saved last heading can be
whatever lot he backed into — so the marker fell to the
ladder's upright default while the route ran the other
way, until motion gave it a live course.
What changed: startNav now seeds the route bearing from
the planned route's own first leg (the bearing 0.03 mi up
the line from its head) into routeBearingRef +
navRouteBearingDeg, and seeds the trailer model with the
same bearing. The route's initial direction is the one
direction that is never a guess at that moment. The #65
ladder itself is untouched: a live course still outranks
the seed the moment it disagrees by > 60°, exactly as
before.

## Item 5 — TURN CARD: CURRENT ROAD + NEXT STEP ONLY, BIG LETTERS

Austin (Dec 18, 2026, ~12:42 PM CT): "for the turn by
turn all I want is what I'm on now and then what my next
step is. And then of course if I want, I can see what the
whole route's going to be. I just need what I'm on now
and what my next turn's going to be. So maybe that will
help get a larger letter." Also ~12:41 PM CT: the top
wording ("4.2 mi TO TURN / US 65 / On I 40") too small to
read.
WHY #80 ITEM 1 DID NOT LAND (found in the code): the
change was real but it only MOVED the Then preview — the
chip inside the main column became a written-out row
under it — and the row still led with the literal word
"Then:", while the maneuver kept its small parenthetical
sub-line and the #79 shield column kept its share of the
width. On his #80 screenshots the card still read three
text levels deep with the top print small.
What changed: the levels are REMOVED, not rearranged.
The card now carries only: the distance numeral + TO
TURN/STRAIGHT label + veer arrow (kept — it is the
distance half of "what my next turn is"), the current
road line ("On …", 12 → 15 pt, weight 800), and the next
step's text (18 → 21 pt base). Gone: the "Then:" row, the
shield column (the road the maneuver names rides inside
the maneuver text itself), and the "(signs for …)"
sub-line. The tap-to-speak speaks the current step only
(the "Then, …" clause is gone with the row). The full
route stays one tap away in the Steps panel, as he
described. The lane strip under the banner is untouched
(it is part of the next-turn read, and he praised it on
#80). Retired with their elements: turnThenStep /
thenStepIdx at the banner, roadLabelForStep,
cardinalForStep + CARDINAL_WORDS (their only readers);
roadShieldForStretch keeps its Google-badge reader.

## Item 6 — TURN AUTO-ZOOM: APP ZOOMS THE TURN, HIS PINCH WINS

Austin (Dec 18, 2026, ~12:47 PM CT): "let the app itself
do its normal thing. And zoom in on the turns. But if I
want to zoom in further, let me zoom in further and then
hit resume" — and zooming OUT more must hold too.
Investigation: the staged program (cruise tiers + the
#57/#58/#65/#78 approach stages) recomputed its target on
EVERY fix and wrote navZoomTargetRef unconditionally.
While a pinch session was live the camera driver
outranked the target with his adopted level, but the
instant the session ended and follow resumed, the target
snapped to whatever the stages said that second — a
pinch OUT to read the interchange got pushed back in
mid-approach; a pinch IN past the final stage got pulled
back out at the turn. The program fought the pinch at
exactly the moments he made it.
What changed: a gate at the staged program's writes
only. While a manual zoom is adopted (manualZoomRef —
set by his pinch, cleared by Resume / trip end in the
frozen mechanics), the staged target clamps at his level
from below: a target that zooms IN CLOSER than his level
still lands (the app's turn close-up still arrives — the
"normal thing" he asked to keep), and a target that
would pull back OUT past his level becomes his level
instead (after the turn, the ease-back lands on his
level, not cruise). The off-stage resting write and the
step-advance ease-back follow the same rule. FREEZE
HELD: the gate reads manualZoomRef and writes
navZoomTargetRef only — pinch-hold, the manual-control
sessions, the Resume button, follow, and the camera
driver are not edited. If his road test shows the gate
needs the mechanics themselves touched, that is a new
ruling, not this build's call.

## Epoch

- constants/firstLaunch.ts — FIRST_LAUNCH_EPOCH 80 → 81.

## HARD FREEZE — untouched, as ordered

Pinch zoom, follow, and Resume mechanics: no edits.
Item 6 gates the staged-zoom TARGET writes around them
(reads manualZoomRef, writes navZoomTargetRef); item 2
runs inside the motion tick's trailer model and the
badge push, not the camera program. Language pick stays
VOICE-ONLY (screen text always English).

## Gates

- tsc: clean (0 errors).
- lint: 0 errors (4 warnings — the #80 baseline set,
  pre-existing style only; the two helpers retired in
  item 5 were deleted rather than left as new warnings).
- address-pin suite (suite54 via run_suite81_full.py):
  52 PASS / exactly the 3 known Lake City FL baseline
  failures (4a dist=0.178 mi, 4b dist=0.178 mi,
  4c dist=0.141 mi — identical to #80) — no new failures.
- Local source commit: 903e6a0 (all 6 items + epoch 81).
- GitHub backup: snapshot commit c1e1dcd on master
  (force-updated from e6e36f4, readback verified —
  remote tree 7c253d3 == local HEAD tree 7c253d3 at
  903e6a0; main untouched). Method: backup_build81.py
  (per-blob ensure + incremental chunked tree build,
  the #78–#80 pattern; 409 blobs uploaded).
- EAS build: e998438a-ba8c-44b6-a67c-5c6299296f44,
  FINISHED (gitCommitHash 903e6a0 — all 6 items),
  cross-confirmed FINISHED on build:view AND build:list.
  APK (URL taken ONLY from `eas build:view --json`):
  https://expo.dev/artifacts/eas/0FsLAHbIv-_nOVzlTcWe_CG2uR5Enlf0d7t5hYLDQb8.apk
  — verified: range GET HTTP 206, PK header, 206,191,145
  bytes. Exactly ONE EAS build was run for #81, as
  ordered (credits ~93% of cycle at submit).
