#!/usr/bin/env python3
"""Source + APK checker for the Fresh TRAVELTRUTH build
(Dec 29, 2026 — Austin's "Start" 1:04 PM CT on the
five-item recap, plus item 6 added 1:09 PM CT).

Six items:
  1. TRAILER STAYS ON THE ROAD the entire time (REPEAT
     failure — TrackCompass3 Dec 28, TrailerPath Dec 29
     both field-failed). Fresh diagnosis, two causes in
     how map.tsx FEEDS the trailer model: (a) the
     recorded path was the softened DISPLAY facing's
     path, not the truck's travel; (b) every stop
     re-seeded the recorded path straight, erasing the
     road driven in on. The fix: recording pin/bearing
     from travel (route bearing on-road, movement
     bearing off it); the stopped settle moves only the
     DRAWN pose; roll-out blends back onto the path.
     Parked settle-to-zero and the speed-gated parked
     hold must NOT regress.
  2. TURN ZOOM REWORK (his Dec 29, 1:03 PM verdict):
     no close zoom before the turn; the raise ramps in
     AT the turn (0.02 mi or bent >=10 deg), holds
     through, ramps back out; pinch + 1-min hold win.
  3. VOICE CHOOSER: the phone's installed voices, tap
     to preview, assign per persona, persisted
     (settings.voiceAssignments); Patty/Sandy slots
     American-English-female only as far as the API
     marks gender (widening is stated on screen).
  4. MORE A-Z: More button -> all truck stops A-Z.
  5. ADDRESS LINE in the OLD app's exact presentation
     (Austin 12:54 PM pick, re-asserted 1:21 PM "Add
     address like we had it"): bottom LEFT of the
     driving face, plain white shadowed text, no pill;
     words in the old format — number, em dash, street,
     town ("19744 — McCurdy Road Hughesville").
  6. REROUTE (Austin 1:09 PM): the current road stays
     blue until after the turn — every fetchRoute
     hand-out carries the origin connector.

Source mode asserts the change census against the
TrailerPath tooling commit (3c9c4b5), each item's
shipped shape, and carried markers of earlier builds.
APK mode (--apk PATH) asserts the items in the bundle,
the baked package config, chime #21 byte-for-byte, and
vehicle pixel signatures vs the source tree.
"""
import hashlib
import subprocess
import sys
import zipfile

REPO = "/home/hatch/workspace/trucker-app/geopro-fresh"
BASE = "3c9c4b5"  # TrailerPath build tooling commit
ALLOWED = {
    "app/(tabs)/map.tsx",
    "app/(tabs)/more.tsx",
    "constants/geo.ts",
    "constants/routing.ts",
    "constants/settings.ts",
    "constants/voice.ts",
    "constants/voicePick.ts",
    "tests/geo.test.ts",
    "tests/voice.test.ts",
}
NEW_FILES = {"app/all-stops.tsx", "app/voice-chooser.tsx"}
FORBIDDEN = {
    "constants/signalDisplay.ts",
    "constants/truckArt.ts",
    "constants/navStore.ts",
    "app.json",
}

passed = 0


def check(name, cond):
    global passed
    if not cond:
        print("FAIL:", name)
        sys.exit(1)
    passed += 1


def read(p):
    with open(f"{REPO}/{p}", encoding="utf-8") as f:
        return f.read()


def git(*args):
    return subprocess.run(["git", "-C", REPO] + list(args),
                          capture_output=True, text=True, check=True).stdout


def source_checks():
    print("== CENSUS (diff vs the TrailerPath commit 3c9c4b5) ==")
    changed = {p for p in git("diff", "--name-only", BASE).split()
               if not p.startswith("hidden_files/")}
    check("changed-file census is exactly the nine allowed files",
          changed == ALLOWED)
    check("no forbidden file changed", not (changed & FORBIDDEN))
    untracked = {
        ln[3:] for ln in git("status", "--porcelain").splitlines()
        if ln.startswith("?? ")
    }

    def scratch(p):
        top = p.split("/")[0]
        return p.startswith("hidden_files/") or top.endswith("_work")

    bad = {p for p in untracked if not scratch(p)} - NEW_FILES
    check("no unexpected untracked files (only tooling, scratch, "
          "and this build's two new screens)", not bad)
    check("the two new screens exist",
          all(p in untracked or p in changed for p in NEW_FILES))

    geo_src = read("constants/geo.ts")
    map_src = read("app/(tabs)/map.tsx")
    routing_src = read("constants/routing.ts")
    settings_src = read("constants/settings.ts")
    voice_src = read("constants/voice.ts")
    pick_src = read("constants/voicePick.ts")
    more_src = read("app/(tabs)/more.tsx")
    stops_src = read("app/all-stops.tsx")
    chooser_src = read("app/voice-chooser.tsx")

    print("== ITEM 1: TRAILER ON THE ROAD (REPEAT, fresh diagnosis) ==")
    check("movement bearing helper shipped (travel between fixes)",
          "export function movementBearingDeg(" in geo_src)
    check("map records the step with the TRAVEL pin + bearing",
          "const ps = stepTrailerPath(prevPath, recKingpin, trailerLenM, recBearing);" in map_src)
    check("the old facing-fed step is gone",
          "stepTrailerPath(prevPath, kingpin, trailerLenM, bearing)" not in map_src)
    check("recording bearing prefers the route bearing on-road",
          "if (routeBearing != null) {" in map_src
          and "recBearing = routeBearing;" in map_src)
    check("stopped branch no longer re-seeds the recorded path",
          "initTrailerPathState(kingpin, eased.headingDeg" not in map_src)
    check("roll-out blend back onto the path pose shipped",
          "trailerBlendRef" in map_src
          and "Roll-out blend" in map_src)
    check("hinge-line heading derivation UNCHANGED",
          "headingDeg: flatBearingDeg(axle, kingpin)," in geo_src)
    check("parked settle-to-zero carried (F1)",
          "export function settleTrailerArticulation(" in geo_src)
    check("speed-gated parked hold carried (F2)",
          "PARKED_HOLD_RELEASE_FIXES" in geo_src
          and "PARKED_HOLD_STOPPED_MPH" in geo_src)
    check("dense navigating watch carried (250 ms / 1 m)",
          "const WATCH_NAV_OPTS = { timeInterval: 250, distanceInterval: 1 };"
          in read("constants/navStore.ts"))

    print("== ITEM 2: TURN ZOOM — IN AT THE TURN, NOT BEFORE ==")
    check("entry window is AT the turn (0.02 mi), approach window gone",
          "const TURN_ZOOM_AT_MI = 0.02;" in map_src
          and "TURN_ZOOM_ENTER_MI" not in map_src)
    check("the raise ramps instead of jumping",
          "const TURN_ZOOM_RAMP_PER_SEC = 1.5;" in map_src)
    check("turn zoom level carried (18.4)",
          "const TURN_ZOOM_LEVEL = 18.4;" in map_src)
    check("pinch hold still feeds/wins (userZoomRef untouched)",
          "userZoomRef" in map_src)

    print("== ITEM 3: VOICE CHOOSER ==")
    check("chooser screen lists the phone's real voices",
          "Speech.getAvailableVoicesAsync()" in chooser_src)
    check("tap previews with the approved sample line",
          "Drive safe. Let's roll. In half a mile, turn right onto Smelser Road."
          in chooser_src and "Speech.speak(SAMPLE_LINE" in chooser_src)
    check("assign + reset write voiceAssignments and re-resolve",
          "updateSettings({ voiceAssignments: next })" in chooser_src
          and "resetVoiceResolution()" in chooser_src)
    check("slot shaping is the pure helper (US-female slots)",
          "export function chooserVoicesFor(" in pick_src
          and "export function hasMarkedUsFemaleVoice(" in pick_src)
    check("the widening is stated on screen, not silent",
          "does not mark any voice as an American woman" in chooser_src)
    check("assignments resolve ahead of the ranking, stale-safe",
          "export function resolveAssignedSpeech(" in pick_src
          and "resolveAssignedSpeech(" in voice_src)
    check("assignments persist in settings with an empty default",
          "voiceAssignments: Record<string, string>;" in settings_src
          and "voiceAssignments: {}," in settings_src)
    check("More routes to the chooser",
          "router.push('/voice-chooser')" in more_src)

    print("== ITEM 4: MORE -> ALL TRUCK STOPS A-Z ==")
    check("More routes to the A-Z list",
          "router.push('/all-stops')" in more_src
          and "All Truck Stops (A–Z)" in more_src)
    check("the list sorts every bundled stop by name",
          "TRUCK_STOPS" in stops_src and "localeCompare" in stops_src)
    check("letter section headers shipped",
          "SectionList" in stops_src and "letterOf" in stops_src)

    print("== ITEM 5: ADDRESS LINE — THE OLD APP'S LINE ==")
    check("formatter splits the number at the dash (old format)",
          "numbered[1]} — ${numbered[2]}" in geo_src)
    check("the line renders in NavChrome from the geocode feed",
          "addrLine={addrLine}" in map_src
          and "void reverseGeocode(pos)" in map_src
          and "formatAddressLine(r.name, r.detail)" in map_src)
    wrap_i = map_src.index("  addrLineWrap: {")
    wrap = map_src[wrap_i:map_src.index("\n  },", wrap_i)]
    check("no pill/panel behind the line (plain text on the map)",
          "backgroundColor" not in wrap and "borderWidth" not in wrap)
    check("the line hugs the bottom LEFT",
          "alignSelf: 'flex-start'," in wrap)
    txt_i = map_src.index("  addrLineText: {")
    txt = map_src[txt_i:map_src.index("\n  },", txt_i)]
    check("old text face: white, 11, bold, dark shadow",
          "color: '#FFFFFF'," in txt and "fontSize: 11," in txt
          and "fontWeight: '700'," in txt
          and "textShadowColor: 'rgba(0,0,0,0.9)'," in txt)

    print("== ITEM 6: REROUTE — CURRENT ROAD STAYS BLUE ==")
    check("origin connector helper shipped",
          "export function prependOriginCoords(" in geo_src)
    check("routing wraps hand-outs with the connector",
          "export function withOriginConnector(" in routing_src)
    check("every fetchRoute return path carries the connector",
          routing_src.count("withOriginConnector(") >= 6)
    check("connector threshold is GPS-scale (20 m), not a guess",
          "minGapM = 20" in geo_src)

    print("== CARRIED MARKERS ==")
    check("compass see-through thin ring carried",
          "borderColor: 'rgba(208,213,218,0.95)'," in map_src)
    check("speaker-aware voice ranking carried",
          "function speakerAwareOrder(" in pick_src)
    check("map display still hides its own compass ornament",
          "compass={false}" in map_src)
    check("simple carried: bottom summary bar + three big buttons",
          "styles.navBottomStack" in map_src)
    check("landscape orientation carried",
          '"orientation": "default",' in read("app.json"))


def apk_checks(path):
    z = zipfile.ZipFile(path)
    names = set(z.namelist())
    bundle_name = next(n for n in names if n.endswith("index.android.bundle"))
    bundle = z.read(bundle_name)

    def has(s):
        return s.encode() in bundle

    print("== APK: PACKAGE ==")
    cfg_name = next((n for n in names if n.endswith("app.config")), None)
    check("baked app.config present", cfg_name is not None)
    if cfg_name:
        cfg = z.read(cfg_name).decode("utf-8", "replace")
        for needle in ("com.geopro.app.fresh", "geopro-fresh", "Hammer Lane Fresh"):
            check(f"baked config carries {needle}", needle in cfg)
    print("== APK: THE SIX ITEMS IN THE BUNDLE ==")
    check("voice chooser screen ships (its sample line)",
          has("In half a mile, turn right onto Smelser Road"))
    check("voice chooser widening note ships",
          has("does not mark any voice as an American woman"))
    check("all-stops screen ships (its title)",
          has("Every truck stop in the app, in alphabetical order."))
    check("compass ring color ships", has("208,213,218"))
    print("== APK: CARRIED ==")
    chime_bytes = open(f"{REPO}/assets/turn-cues/cue-turn-chime-21.wav", "rb").read()
    check("turn chime #21 bundled byte-for-byte",
          any(z.read(n) == chime_bytes for n in names
              if not n.endswith((".png", ".jpg", ".bundle"))))
    import io

    from PIL import Image

    def sig(data):
        im = Image.open(io.BytesIO(data)).convert("RGBA")
        px = bytearray(im.tobytes())
        for i in range(0, len(px), 4):
            if px[i + 3] == 0:
                px[i] = px[i + 1] = px[i + 2] = 0
        return (im.size, hashlib.sha256(bytes(px)).hexdigest())

    apk_sigs = set()
    for n in names:
        if n.lower().endswith(".png"):
            try:
                apk_sigs.add(sig(z.read(n)))
            except Exception:
                pass
    for asset in ("assets/trucks/top-white-car-hauler.png",
                  "assets/trucks/top-wrecker.png"):
        want = sig(open(f"{REPO}/{asset}", "rb").read())
        check(f"{asset.split('/')[-1]} pixels in the APK match the source asset",
              want in apk_sigs)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--apk":
        apk_checks(sys.argv[2])
    else:
        source_checks()
    print(f"check_traveltruth: {passed} checks passed")
