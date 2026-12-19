# Build #72 checklist — Hammer Lane Co truck GPS app (GeoPro)

Austin's go: Dec 15, 2026 ~8:44 PM ET, "Start build", after a
line-by-line recap he corrected himself: the 11-truck marker
swap (his afternoon of cutouts), the top-down view on the map,
live stack smoke, lights left on, the taller marker size —
plus two items HE added to the recap: the RESUME/follow fix
("it was staying on remember?") and the pinch fix ("pinch to
zoom in and out stays put not moving when I release it").
Items 5–6 are REPEAT failures (#67–#71 for follow, #67–#71
for pinch); this build attacks them with new structure (a
self-healing follow + a history-based self-command ledger),
not another threshold.

EAS build: 733feecd-a41b-4f10-92cb-a650665fc02a · cycle
build 26 of the Dec 7, 2026 – Jan 7, 2027 Starter cycle ·
profile preview · Android · status FINISHED · APK
https://expo.dev/artifacts/eas/yd1ajMqEs-gR0fHcoBFouZP-mupn5B0dEaRse7Mem2w.apk
· 187,639,094 bytes · verified from the EAS build record
only: range GET HTTP 206 + PK header, Content-Range total
matches the full download byte-for-byte, zip integrity OK,
and the shipped JS bundle contains this build's new code
('follow-heal', 'Last follow event', 'Black & White Volvo',
'picker-cascadia', 'top-volvo-bw' literals). Code commit
042a750 (matches the build record's gitCommitHash).

Gates: tsc clean · lint 0 errors (4 warnings — exactly the
#71 baseline: require-import, persistRouteSettings +
startTripWatch exhaustive-deps, unused geocodeAddress;
nothing new) · address suite 52 passes, failures exactly
the 3 Lake City FL baseline (4a/4b/4c). One suite source
check was updated to this build's spec: B1 asserted the
retired silver=180° front-view offset; with the whole lineup
top-down, B1 now asserts offset 0 for all 11 new picks +
Pac-Man.

NOTHING below is claimed fixed from the build record.
Austin's road test decides every item; each entry states
what shipped, what is proven (in code / in the build), and
what remains unproven.

## 1. Marker picker swap — SHIPPED (road test decides)
Settings "My truck": White / Blue / Red / Black / Gold Semi
are OUT. The 11 new picks are in, each showing its FRONT /
side cutout (assets/trucks/picker-<key>.png, Austin's own
transparent cutouts): White Cascadia, Red Volvo, Teal
Flatbed, Log Truck, Green Tanker, Car Hauler, RV, Purple
Bulk, Blue Doubles, Black & White Volvo, Ram Hotshot.
Stored picks migrate: white→Cascadia, red→Red Volvo,
black→Black & White Volvo, blue→Blue Doubles, gold/silver/
retired karts→Cascadia; the four mockup themes' 'gold' pick
lands on Cascadia and the standard theme's 'red' on the Red
Volvo. Pac-Man is untouched (theme-only, as since #58).
PROVEN: assets bundled (bundle literals + APK contents),
tsc/lint clean. UNPROVEN: how the wide front/side thumbnails
read in the 3-across picker grid on his phone.

## 2. On-map marker = top-down art — SHIPPED (road test decides)
The picked truck's TOP-DOWN cutout is the map marker on both
displays (MapLibre live view renders assets/trucks/top-*.png;
Google renders the composed density sets from
gen_markers_nav72.py). Cab at the top of the art = forward;
rotation math unchanged (screen-space spin on MapLibre,
billboard rotation on Google) with the per-make forward
offset now 0 for every pick (all art is top-down; the #54
silver 180° case retired with its pick). The art is drawn
exactly as Austin cut it — its lit lights stay lit; nothing
dims, tints, or recolors it. PROVEN: composition + bundle.
UNPROVEN: on-road readability and facing at real headings.

## 3. Marker size — SHIPPED
Frame 50x82 → 92x150 dp (the taller size from the Dec 15
preview Austin approved), both displays; the MapLibre stage
grew to 184x184 so the taller frame's rotation sweep is
never clipped; aheadCenter's truck halfExtent grew 48 → 88
(the new rotated half-diagonal) so the bigger rig still
clears the bottom strip at the low anchor. Pac-Man keeps his
50x82 frame. UNPROVEN: whether 150 dp reads right at cruise
zoom on his phone — his call on the road test.

## 4. Live stack smoke — SHIPPED (best achievable on Google, stated plainly)
MapLibre display: the live SmokePuffs animation now aims per
truck — TRUCK_STACKS in navOptions.ts carries each truck's
stack-tip fractions (estimated from its own top-down art,
stacks just behind the cab) and its art aspect; puffs render
over those tips inside the spin group (so they ride the
heading) and drift BACK over the trailer as they swell and
fade. Google display: a static icon cannot animate, so —
exactly the #50 pattern — the marker swaps plain <-> smoke
twin on the ~800 ms timer while rolling; the twins are baked
from the same stack fractions (gen_markers_nav72.py). The
nine stack trucks puff on both displays; the RV and the Ram
Hotshot have no stacks and never puff (the swap is gated on
truckHasStacks in both the timer and the icon selection, so
a leftover smoke state can never draw a twin that doesn't
exist). HONEST LIMIT: on Google the smoke is a two-frame
icon swap, not a particle animation — that is the best a
static-marker display can do, and it is the same treatment
the old lineup had. UNPROVEN: puff visibility/placement on
the road; stack fractions are estimates from the art
(± a few percent), correctable per truck if a road-test shot
shows a puff off its stack.

## 5. RESUME / follow — ATTEMPTED with new structure (REPEAT failure #67–#71; road test decides)
Austin's reframe is the spec: follow drops BY ITSELF with no
touch; the truck drives out of the frame; RESUME only brings
it back broken. Audit of every follow-off path in the #71
tree (code-proven): setFollow(false) has exactly ONE caller —
enterNavManualControl — so follow can only leave through a
manual-control entry; AppState and window-resize handlers
never touch follow (crumbs + keep-awake only); the follow
driver's own gates (PiP overview, badge position) cannot
raise the RESUME chip. The doors into a session are the
flagged gestures and four unflagged inferences (Google
suspicion grab, stream hold, tail, safetynet). #71's ledger
vetoed the zoom-carrying inferences but has two holes this
build closes:
 (a) STALE EVENTS: the ledger compared readings to the
     LATEST command only; region events delivered late (a
     busy JS thread batches them) carry zooms from earlier
     in the follow driver's own ease and read as fresh
     disagreements. The ledger now keeps the last 12
     commanded zooms (selfCamHistoryRef); a reading matching
     ANY command within 2.5 s is self-explained.
 (b) THE PAN DOOR: a grab carries no zoom, so the ledger
     can never vet the unflagged suspicion grab. Sessions
     now record HOW they were entered (manualEntryRef:
     branch + flagged) and what corroborated them
     (manualEscapedRef: any flagged event, or any unflagged
     adoption/stream whose reading escaped the self band —
     proof a hand moved the camera somewhere uncommanded).
     The 1 Hz safe-zone watchdog HEALS a session that is
     unflagged, uncorroborated, ≥1.5 s old, and the map
     still sits on the truck (view center within 0.15 mi of
     the badge): follow re-engages on its own via
     resumeAutoZoom and the heal is stamped. A genuine
     unflagged pinch marks its escape at the door; a genuine
     pan moves the map off the truck and fails the center
     test — neither is ever healed.
Every follow drop now stamps its cause (recordFollowEvent:
'drop · <branch> · gesture|inferred'), every RESUME/Follow
tap stamps 'resume', every heal stamps 'heal · unproven
<branch> entry'; drops and heals also land in the #70
breadcrumb trail ('follow-drop' / 'follow-heal'), and More →
diagnostics gains a "Last follow event" line beside "Last
pinch zoom". So if follow still drops on #72, the phone
itself names the door — the evidence #71 never captured.
UNPROVEN: everything behavioral. If the drop mechanism is
one the audit could not see from the source (native-side),
the heal still bounds it: follow returns by itself within
~2.5 s and the truck cannot stay out of the frame.

## 6. Pinch — ATTEMPTED (REPEAT failure #67–#71; road test decides)
The #71 structure stands (a genuine pinch enters manual
control; the follow driver stands down entirely; the zoom
stays where his fingers left it). What could still
reassert after a genuine pinch in the #71 tree: the
session-exit races — a stale settle/stream event around
RESUME reclassifying the app's own ease (closed by the
history ledger, item 5a) and an adoption that never landed
(the 'g-missed' case), after which the still-running driver
eased the map home (bounded now by the item-5 heal: an
uncorroborated inferred session cannot hold the camera
hostage, and a corroborated one is his hand by definition).
Free-drive pinch is untouched. UNPROVEN on the road, like
every pinch attempt since #67 — the ZoomAdopt stamp still
records which branch held or missed.

## 7. Preserved
#69 voice patch, #70 flight recorder / breadcrumbs /
session-life, chrome flip stamps, startup settle gate,
heading seams + HeadingFlip stamps, state-border ledger,
north-snap rules (#64 arming, #69 gesture-only gating, the
one-shot swing), the #71 manual-control model itself.
FIRST_LAUNCH_EPOCH bumped 71 → 72. Street View remains
dark pending Austin's HaulPro key step (unchanged).
