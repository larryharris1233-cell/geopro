#!/usr/bin/env python3
"""FIX build checker (Dec 28, 2026) — modeled on
check_voice.py. Cumulative: the FIX items plus every
carried item the voice checker proved.

Austin said "Start" (Dec 28, 5:16 PM CT) for five items;
three more of his landed while the build was still open
(landscape 5:28 PM, voice correction 5:29 PM, speed
limit stack 5:30 PM) — eight items, ONE submission:

  F1. TRAILER SETTLES TO EXACTLY ZERO WHEN STOPPED —
     his 2:22 PM shots: cab straight, trailer hanging
     ~40 deg off and staying bent; at idle it shrank to
     a few degrees, never zero. geo.ts gains
     settleTrailerArticulation (eases the trailer
     heading onto the cab heading at
     TRAILER_SETTLE_DEG_PER_SEC = 100, kingpin unmoved,
     axle re-seated one length behind the pin, lands on
     EXACT zero); map.tsx's trailer block gains a
     STOPPED branch that runs it and re-seeds the path
     from the settled pose.
  F2. COLD-START PARKED TWIST — REPEAT FAILURE. The
     ParkedCompass parked hold released on 0.5 m of
     travel, INSIDE parked GPS jitter, so jitter
     re-seated the settled heading off the wandering
     compass; the trailer path stepped on the same
     jitter. The hold is now SPEED-GATED
     (PARKED_HOLD_STOPPED_MPH = 2: stopped, the settled
     heading stands unconditionally and the anchor
     follows the rig; PARKED_HOLD_RELEASE_FIXES = 2:
     rolling, a release takes two consecutive fixes
     past the anchor). While stopped the trailer path
     never steps. Cold start seeds cab, hold and
     trailer from the SAME first bearing.
  F3. WHITE CAR HAULER ART CLEANUP — the ragged opaque
     near-white photo-background slab below the rear
     bumper of assets/trucks/bobtail-white-car-
     hauler.png cleared (alpha only, y >= 1610, two
     passes, 27,234 px; RGB and dimensions untouched;
     the bumper's oval-hole whites kept). The WRECKER
     stays byte-identical hands-off.
  F4. WEIGH TILE MISSING DISTANCE — DIAGNOSIS ONLY, no
     code change: the tile shows the next weigh station
     ahead on the route inside the 1.2 km corridor; no
     station lies on or near his 7.8 mi local route
     (nearest in data: Mayview on I-70, ~23 mi), so the
     ahead-list is genuinely empty. No invented number.
  F5. TURN ZOOM — NEW RULING (Dec 28, 5:13 PM),
     supersedes the Dec 26 zoom-out standard: BOTH old
     zoom-out blocks removed; navigating, within
     TURN_ZOOM_ENTER_MI = 0.18 mi of the maneuver (or
     articulation >= 10 deg) the follow zoom raises to
     TURN_ZOOM_LEVEL = 18.4 (never past the whole-rig
     fit cap), holds through the turn (exit hysteresis
     TURN_ZOOM_EXIT_MI = 0.35 / articulation < 5 deg),
     then returns to the normal drive zoom. The frozen
     pinch/Resume hold still applies after and wins.
  F6. LANDSCAPE = DRIVING DIRECTION UP (Dec 28,
     5:28 PM): app.json was locked to portrait, so
     sideways never happened; the lock is now
     "default", the map screen reads the LIVE window
     size, a rotation re-frames at once, and the follow
     camera holds the driving direction up the screen
     in landscape exactly as in portrait (the north-up
     lock still wins when locked). Orientation only —
     no landscape UI redesign (his ruling stands).
  F7. SPEED LIMIT STACK (Dec 28, 5:30 PM): "Add speed
     limit just below actual speed" — the speed box
     stacks actual speed, hairline, LIMIT label, big
     limit number, same box. Known limits ONLY (Polish
     rule); no limit known, the box stays speed-only.
  F8. VOICE CORRECTION — REPEAT MISS (Dec 28, 5:29 PM:
     "The voices are not correct. Go back to the ones I
     said yes to"). The shipped ranking sorted voice
     ENTRIES by clarity; an Android Google TTS list is
     SPEAKERS (set code) x RENDITIONS (variants x
     editions), so Sandy got the LOCAL edition of
     Patty's exact voice (sfg #female_1) — the same
     woman. The ranking is now SPEAKER-AWARE
     (voiceSpeaker + speakerAwareOrder): Sandy takes
     the next SPEAKER, Hadley's fallback the next
     rendition round, Henry the head male speaker's
     base voice. Pitch 1.0 x4, rates, languages, CB
     gating, chime hookup and constants/voice.ts all
     untouched; Apple lists order exactly as before.

Carried whole: the VOICE items (V1-V5), TWITCH+SMOKE
(T1-T3), the SIMPLE six, Polish beams + compass
ornaments, ParkedCompass button + letter switch,
TrackCompass3 trailer path + 3 routes, ZoomPinChime
caps/hold/pins/chime, the pinch lines VERBATIM, and
the hands-off census (this build's intended set:
geo.ts, voicePick.ts, map.tsx, app.json, the one
bobtail asset, three test files).

APK mode (--apk <path>): the voice checker's APK
proofs unchanged (baked config, truck census 334/341,
standing strings, chime byte-for-byte, blinker wavs
nowhere).
"""
import hashlib
import io
import os
import subprocess
import sys
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path("/home/hatch/workspace/trucker-app/geopro-fresh")

FAIL = []
COUNT = [0]


def check(name, cond):
    COUNT[0] += 1
    if cond:
        print(f"  ok  {name}")
    else:
        print(f"FAIL  {name}")
        FAIL.append(name)


def read(rel):
    return (ROOT / rel).read_text()


def git_show(rev, rel):
    return subprocess.run(["git", "show", f"{rev}:{rel}"],
                          cwd=ROOT, capture_output=True).stdout


def style_block(src, name):
    i = src.index(f"  {name}: {{")
    j = src.index("},", i)
    return src[i:j]


def md5_file(rel):
    return hashlib.md5((ROOT / rel).read_bytes()).hexdigest()


def source_checks():
    map_src = read("app/(tabs)/map.tsx")
    more_src = read("app/(tabs)/more.tsx")
    stops_src = read("app/(tabs)/stops.tsx")
    google_src = read("components/GoogleMapView.tsx")
    nav_src = read("constants/navStore.ts")
    routing_src = read("constants/routing.ts")
    geo_src = read("constants/geo.ts")
    settings_src = read("constants/settings.ts")
    sounds_src = read("constants/sounds.ts")
    lb_src = read("constants/lowBridges.ts")
    voicepick_src = read("constants/voicePick.ts")
    voice_src = read("constants/voice.ts")
    appjson_src = read("app.json")

    print("== FIX F1: TRAILER SETTLES TO EXACTLY ZERO WHEN STOPPED ==")
    check("settle step exported with the shipped rate (100 deg/s)",
          "export function settleTrailerArticulation(" in geo_src
          and "export const TRAILER_SETTLE_DEG_PER_SEC = 100;" in geo_src)
    check("settle eases via smoothHeadingDeg and re-seats the axle one length behind the pin",
          "const heading = smoothHeadingDeg(state.headingDeg, cabHeadingDeg, maxStepDeg);" in geo_src
          and "axle: offsetCoord(state.kingpin, heading + 180, trailerLenM)," in geo_src
          and "kingpin: state.kingpin," in geo_src)
    check("settle returns the same object when already straight (lands on exact zero)",
          "if (heading === state.headingDeg) return state;" in geo_src)
    check("map.tsx stopped branch runs the settle on the fix clock",
          "const eased = settleTrailerArticulation(" in map_src
          and "TRAILER_SETTLE_DEG_PER_SEC * dtSec," in map_src)
    check("stopped branch re-seeds the path from the settled pose (no snap back)",
          "const ps = initTrailerPathState(kingpin, eased.headingDeg, trailerLenM);" in map_src)
    check("rolling path step unchanged (TrackCompass3 carry)",
          "const ps = stepTrailerPath(prevPath, kingpin, trailerLenM);" in map_src)

    print("== FIX F2: COLD-START PARKED TWIST — SPEED-GATED HOLD (REPEAT FAILURE) ==")
    check("hold constants: stopped gate 2 mph, release takes 2 rolling fixes, anchor 0.5 m",
          "export const PARKED_HOLD_STOPPED_MPH = 2;" in geo_src
          and "export const PARKED_HOLD_RELEASE_FIXES = 2;" in geo_src
          and "export const PARKED_HEADING_ANCHOR_M = 0.5;" in geo_src)
    check("hold state carries the release streak",
          "releaseStreak: number;" in geo_src
          and "return { anchor: pos, headingDeg: wrapDeg(headingDeg), releaseStreak: 0 };" in geo_src)
    check("stopped: the settled heading stands and the anchor follows the rig",
          "if (speedMph < PARKED_HOLD_STOPPED_MPH) {" in geo_src
          and "state: { anchor: pos, headingDeg: state.headingDeg, releaseStreak: 0 }," in geo_src)
    check("rolling: one fix past the anchor builds the streak, never releases",
          "const streak = state.releaseStreak + 1;" in geo_src
          and "if (streak < PARKED_HOLD_RELEASE_FIXES) {" in geo_src)
    check("map.tsx passes the speed into the hold (the gate reaches the chain)",
          "const ph = stepParkedHeading(parkedHeadingRef.current, pos, picked, nav.speedMph);" in map_src)
    check("cold start still seeds the hold from the first picked bearing",
          "parkedHeadingRef.current = initParkedHeading(pos, picked);" in map_src)
    check("trailer block is gated on the same stopped threshold",
          "} else if (nav.speedMph < PARKED_HOLD_STOPPED_MPH) {" in map_src)

    print("== FIX F3: WHITE CAR HAULER ART CLEANUP (WRECKER HANDS-OFF) ==")
    truck_status = subprocess.run(
        ["git", "status", "--porcelain", "--", "assets/trucks"],
        cwd=ROOT, capture_output=True, text=True).stdout.strip()
    check("assets/trucks: the ONLY change is the white car hauler bobtail",
          truck_status == "M assets/trucks/bobtail-white-car-hauler.png")
    check("bobtail file is the cleaned one (md5 de5a756f...)",
          md5_file("assets/trucks/bobtail-white-car-hauler.png") == "de5a756ffbdd5b5e35efcec94b874c85")
    check("wrecker picker art byte-identical to HEAD (ff6b23de...)",
          md5_file("assets/trucks/picker-wrecker.png") == "ff6b23ded1acb1648f7390aa0e3b302b")
    check("wrecker top art byte-identical to HEAD (c5604b71...)",
          md5_file("assets/trucks/top-wrecker.png") == "c5604b71fe5f77beaaaadccd1f046881")
    bob = Image.open(ROOT / "assets/trucks/bobtail-white-car-hauler.png").convert("RGBA")
    check("bobtail dimensions unchanged (734x1685)", bob.size == (734, 1685))
    px = bob.load()
    near_white_opaque = 0
    for y in range(1610, bob.size[1]):
        for x in range(bob.size[0]):
            r, g, b, a = px[x, y]
            if a > 0 and min(r, g, b) > 165:
                near_white_opaque += 1
    check(f"no near-white opaque pixels left below the bumper line (found {near_white_opaque})",
          near_white_opaque == 0)

    print("== FIX F4: WEIGH TILE — DIAGNOSIS ONLY, NO CODE CHANGE ==")
    check("weigh pipeline untouched (ahead-on-route corridor logic stands)",
          "export function weighAhead(" in read("constants/poiData.ts")
          and "`Weigh ${formatMiles(nav.weighAheadMi)}`" in map_src)

    print("== FIX F5: TURN ZOOM — ZOOM WAY IN (SUPERSEDES DEC 26 ZOOM-OUT) ==")
    check("turn-zoom constants shipped (18.4 / enter 0.18 / exit 0.35)",
          "const TURN_ZOOM_LEVEL = 18.4;" in map_src
          and "const TURN_ZOOM_ENTER_MI = 0.18;" in map_src
          and "const TURN_ZOOM_EXIT_MI = 0.35;" in map_src)
    check("turn window enters on maneuver distance or a real bend, with exit hysteresis",
          "((m != null && m.distanceMi <= (wasInTurn ? TURN_ZOOM_EXIT_MI : TURN_ZOOM_ENTER_MI)) ||" in map_src
          and "turnZoomRef.current = inTurn;" in map_src)
    check("turn zoom raises the follow zoom but never past the whole-rig fit cap",
          "zoom = Math.max(zoom, Math.min(TURN_ZOOM_LEVEL, fitZoom));" in map_src)
    check("BOTH Dec 26 zoom-out blocks are gone",
          "zoom -= Math.min(1.0, (artic - 6) / 50)" not in map_src
          and "Frame the whole turn inside" not in map_src)
    check("turn-zoom state resets with the display switch",
          "turnZoomRef.current = false;" in map_src)

    print("== FIX F6: LANDSCAPE = DRIVING DIRECTION UP ==")
    check("app orientation lock released (portrait -> default)",
          '"orientation": "default",' in appjson_src
          and '"orientation": "portrait"' not in appjson_src)
    check("map screen reads the live window size",
          "useWindowDimensions," in map_src
          and "const win = useWindowDimensions();" in map_src
          and "const isLandscape = win.width > win.height;" in map_src)
    check("camera math frames the live height (module SCREEN capture is gone)",
          "const usableH = win.height * 0.52;" in map_src
          and "const fitMpp = (0.84 * rigM) / Math.max(60, win.height * 0.3);" in map_src
          and "Dimensions.get('window')" not in map_src)
    check("camera effect re-frames on rotation (window size in its deps)",
          "googleActive, northLock, win.width, win.height]);" in map_src)
    check("rotation resets the command gate (re-frame at once)",
          "}, [isLandscape]);" in map_src)
    check("the bearing rule is shape-independent: facing up, north-up lock wins",
          "const bearing = northLock ? 0 : display.bearing;" in map_src)

    print("== FIX F7: SPEED LIMIT STACKED BELOW ACTUAL SPEED ==")
    check("limit stack renders only when a limit is known (Polish rule kept)",
          "nav.speedLimitMph != null ? (" in map_src)
    check("stack = hairline + LIMIT label + big limit number under the speed",
          "styles.limitDivider, { backgroundColor: theme.panelBorder }" in map_src
          and ">LIMIT</Text>" in map_src
          and "{nav.speedLimitMph}\n              </Text>" in map_src)
    check("old one-line LIMIT text is gone",
          "LIMIT {nav.speedLimitMph}" not in map_src and "limitText" not in map_src)
    check("stack styles shipped (divider / label / number)",
          "limitDivider: { height: 1, alignSelf: 'stretch', marginVertical: 4, marginHorizontal: 8 }" in map_src
          and "limitLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 }" in map_src
          and "limitNum: { fontSize: 24, fontWeight: '900', lineHeight: 26 }" in map_src)
    check("speed number + overspeed rule unchanged",
          "{Math.round(nav.speedMph)}" in map_src
          and "nav.speedLimitMph != null && nav.speedMph > nav.speedLimitMph + 2" in map_src)

    print("== FIX F8: VOICE CORRECTION — SPEAKER-AWARE RANKING (REPEAT MISS) ==")
    check("android ids parse into speaker + rendition",
          "function voiceSpeaker(v: VoiceLike): { key: string; variant: number } {" in voicepick_src
          and "/-x-([a-z0-9]+)#(?:female|male)_(\\d+)/i" in voicepick_src)
    check("speaker-aware order is the ranking core",
          "function speakerAwareOrder(" in voicepick_src
          and "return speakerAwareOrder(pool.filter(pick), localeRank, score);" in voicepick_src)
    check("spanish ranking runs on the same speaker-aware order",
          "return speakerAwareOrder(" in voicepick_src
          and "if (loc === 'es-us') return 0;" in voicepick_src)
    check("persona table untouched: natural pitch x4, four rates",
          "{ pick: 'patty', pitch: 1.0, rate: 0.95 }" in voicepick_src
          and "{ pick: 'sandy', pitch: 1.0, rate: 0.98 }" in voicepick_src
          and "{ pick: 'hadley', pitch: 1.0, rate: 0.96 }" in voicepick_src
          and "{ pick: 'henry', pitch: 1.0, rate: 0.93 }" in voicepick_src)
    check("women still take the ranked list (patty heads, sandy next, hadley third fallback)",
          "const idx = persona.pick === 'patty' ? 0 : Math.min(1, women.length - 1);" in voicepick_src
          and "women[Math.min(2, women.length - 1)]" in voicepick_src)
    check("henry still takes the ranked male head; aaron/fred character kept for apple lists",
          "const men = rankedMaleVoices(pool, language);" in voicepick_src
          and "if (tokens.includes('aaron')) score += 4;" in voicepick_src
          and "if (tokens.includes('fred')) score -= 4;" in voicepick_src)
    check("a 'male' match can never be a female voice (female contains male)",
          "if (isFemaleVoice(v)) return false;" in voicepick_src)
    check("voice.ts behaviour intact: speak call still passes voice/pitch/rate + chime hookup",
          "pitch: speech.pitch," in voice_src and "rate: speech.rate," in voice_src
          and "...(speech.voice ? { voice: speech.voice } : {})," in voice_src
          and "onDone: finish, onError: finish" in voice_src)

    print("== VOICE V5: LANGUAGES — UKRAINIAN + RUSSIAN IN, PORTUGUESE + DUTCH OUT ==")
    check("ukrainian + russian are in the picker list",
          "{ code: 'uk-UA', label: 'Ukrainian' }" in settings_src
          and "{ code: 'ru-RU', label: 'Russian' }" in settings_src)
    check("portuguese + dutch are out of the picker list",
          "code: 'pt-BR'" not in settings_src and "code: 'nl-NL'" not in settings_src
          and "label: 'Portuguese'" not in settings_src and "label: 'Dutch'" not in settings_src)
    check("the other six languages stand",
          all(x in settings_src for x in
              ("'en-US'", "'es-US'", "'fr-FR'", "'de-DE'", "'it-IT'", "'pl-PL'")))
    check("a stored removed language falls back to English on load",
          "if (!SPEECH_LANGUAGES.some((l) => l.code === current.speechLanguage)) {" in settings_src
          and "speechLanguage: 'en-US'" in settings_src)
    check("default language stays en-US", "speechLanguage: 'en-US'," in settings_src)

    print("== SIMPLE 1-6 (carried, from check_voice.py) ==")
    check("right column is gone (no styles.column render, no column style)",
          "styles.column," not in map_src and "  column: {" not in map_src)
    check("speed box stands alone in its wrap, keyed to the head block",
          "styles.speedBoxWrap, { top: headH + 6 }" in map_src
          and "speedBoxWrap: { position: 'absolute', right: 8, width: 88, zIndex: 18 }" in map_src)
    check("alert slot renders in the head block under the banner",
          "styles.alertSlot, { backgroundColor: alert.bg }" in map_src
          and "alertSlot: {" in map_src)
    check("off-route moved into the slot (no left-stack off-route render)",
          "title: 'Off route — rerouting…'" in map_src
          and "style={[styles.offRoute," not in map_src)
    check("weigh alert: amber, title + miles-ahead sub",
          "title: 'WEIGH STATION'," in map_src
          and "bg: '#B45309'," in map_src
          and "`${formatMiles(wMi)} ahead`" in map_src)
    alert_i = map_src.index("let alert:")
    alert_block = map_src[alert_i:alert_i + 1400]
    check("weigh alert never claims open or closed",
          "OPEN" not in alert_block and "CLOSED" not in alert_block)
    check("low-bridge alert: red, title + clearance label ahead",
          "title: 'LOW BRIDGE', sub: `${b.label} ahead`" in map_src)
    check("both warnings gated at 2.0 mi ahead",
          "nav.weighAheadMi <= 2.0" in map_src
          and "nav.lowBridgeAhead.milesAhead <= 2.0" in map_src)
    check("ported low-bridge module carries parser + corridor fetch + projection",
          "export function parseMaxheight(raw: unknown): number | null {" in lb_src
          and "export async function fetchLowBridgeCandidates(" in lb_src
          and "export function lowBridgesOnRoute(" in lb_src)
    check("bottom stack anchors to the screen bottom; bar carries the three facts",
          "styles.navBottomStack" in map_src
          and "{formatMilesComma(nav.milesLeft)}" in map_src
          and "{formatDuration(nav.minutesLeft)}" in map_src
          and "{nav.arrivalClock}" in map_src
          and ">to go</Text>" in map_src and ">driving</Text>" in map_src and ">arrive</Text>" in map_src)
    check("Stops button opens the Stops tab; Weigh tile carries the live distance",
          "router.navigate('/(tabs)/stops')" in map_src
          and "`Weigh ${formatMiles(nav.weighAheadMi)}`" in map_src)
    check("End trip keeps the exact confirm-then-end on shared state",
          "{confirmEnd ? 'Tap again to end' : 'End trip'}" in map_src
          and "endTrip();" in map_src)
    check("no WEIGH chip render anywhere on the map screen",
          "styles.weighChip," not in map_src
          and "settings.weighChip ? (" not in map_src
          and "idleWeighMi" not in map_src)
    check("simple stops: three big cards + Back to map; price only when carried",
          "function BigCard({" in stops_src
          and 'label="FUEL"' in stops_src and 'label="PARKING"' in stops_src and 'label="FOOD"' in stops_src
          and ">Back to map</Text>" in stops_src
          and "fuel?.stop.dieselPrice != null" in stops_src)

    print("== TWITCH T1-T3 (carried) ==")
    style_src = read("constants/mapStyle.ts")
    check("satellite layers draw without the GL tile cross-fade (sat + labels)",
          style_src.count("'raster-fade-duration': 0") == 2
          and "id: 'sat'," in style_src and "id: 'labels'," in style_src)
    check("withRadar() is deleted from mapStyle.ts (the churn mechanism)",
          "export function withRadar(" not in style_src)
    check("radar mounts as a RasterSource child, opacity 0.55, no fade, 900 ms tick",
          'id="radar"' in map_src
          and "paint={{ 'raster-opacity': 0.55, 'raster-fade-duration': 0 }}" in map_src
          and "() => setRadarIdx((i) => (i + 1) % radarFrames.length),\n      900," in map_src)
    check("puff diameter curve fattened; old wisp numbers gone; 340 ms cycle kept",
          "const d = (11 + p * 36) * (0.75 + smokeLevel * 0.55);" in map_src
          and "(8 + p * 26)" not in map_src and "0.34 *" not in map_src
          and "setInterval(() => setSmokeTick((v) => (v + 1) % 6), 340)" in map_src)
    check("buttons are 44 dp; nine-dots / Resume / pin cards dropped with the stack",
          "height: 44," in style_block(map_src, "navBtn")
          and "{ bottom: navigating ? 128 : 10 }" in map_src
          and "bottom: 226," in map_src
          and "bottom: 120," in style_block(map_src, "pinCard"))

    print("== POLISH / PARKEDCOMPASS / TRACKCOMPASS3 CARRY-OVERS ==")
    check("headlight beams still shortened + feathered (0.72x, opacity 0.5)",
          "const beamH = night ? rigH * 0.72 : 0;" in map_src
          and "opacity: 0.5," in map_src)
    beam = Image.open(ROOT / "assets/markers-nav/beam110.png").convert("RGBA")
    alpha = beam.getchannel("A")
    amax = max(alpha.getdata())
    amean = sum(alpha.getdata()) / (beam.size[0] * beam.size[1])
    check(f"beam asset still feathered (alpha max {amax} <= 130, mean {amean:.1f} < 20)",
          amax <= 130 and amean < 20)
    check("native compass ornaments still off (banner ghost fix)",
          "compass={false}" in map_src and "showsCompass={false}" in google_src)
    check("compass button still in both top-left stacks",
          "compassBtnVisible ? (\n                <CompassButton" in map_src
          and "showButton ? (\n              <CompassButton" in map_src)
    check("Direction Letter switch still binds + gates the letter",
          'label="Direction Letter"' in more_src
          and "settings.directionLetter ? (" in map_src
          and "showCompass={settings.directionLetter}" in map_src)
    check("settings still carries directionLetter default ON",
          "directionLetter: true," in settings_src)
    check("trailer path spacing still 0.5 m; three route options uncapped",
          "export const TRAILER_PATH_SPACING_M = 0.5;" in geo_src
          and "export function shapeRouteOptions(options: RouteOption[]): RouteOption[]" in routing_src
          and ".slice(0, 2)" not in nav_src)
    check("zoom caps still 20 / clamp 19.8 (both displays)",
          "maxZoom={20}" in map_src and "Math.min(19.8, zoom)" in map_src
          and "maxZoomLevel={20}" in google_src)
    check("long-press wiring intact (both displays)",
          "onLongPress={startHold}" in map_src and "onLongPress={(e) =>" in google_src)
    check("signal click still absent; chime #21 still the turn cue; opening line untouched",
          "playSignalClick" not in sounds_src and "playSignalClick" not in map_src
          and "cue-turn-chime-21.wav" in sounds_src
          and "export function playTurnChime()" in sounds_src
          and 'speak("Drive safe. Let\'s roll.")' in nav_src)

    print("== PINCH / RESUME FROZEN (verbatim lines) ==")
    check("pinch hold line verbatim",
          "userZoomRef.current = { zoom: vs.zoom, until: Date.now() + 60000 };" in map_src)
    check("pinch threshold line verbatim",
          "if (Math.abs(vs.zoom - cmd.zoom) > 0.2) {" in map_src)
    check("Resume clears the hold as before",
          "userZoomRef.current = null;\n            setFollowing(true);" in map_src)

    print("== HANDS-OFF CENSUS ==")
    diff = subprocess.run(["git", "diff", "--name-only", "HEAD"],
                          cwd=ROOT, capture_output=True, text=True).stdout.splitlines()
    untracked = subprocess.run(["git", "status", "--porcelain"],
                               cwd=ROOT, capture_output=True, text=True).stdout
    changed = set(diff)
    for line in untracked.splitlines():
        if line.startswith("?? "):
            changed.add(line[3:].strip().rstrip("/"))
    allowed_exact = {
        # FIX build: geo (F1/F2), voicePick (F8), map
        # (F1/F2/F5/F6/F7), app.json (F6), the one bobtail
        # asset (F3), and the three test files. Everything
        # else — voice.ts, settings, navStore, the works —
        # sits byte-identical this round.
        "constants/geo.ts", "constants/voicePick.ts",
        "app/(tabs)/map.tsx", "app.json",
        "assets/trucks/bobtail-white-car-hauler.png",
        "tests/trailer.test.ts", "tests/parked.test.ts",
        "tests/voice.test.ts",
    }
    scratch = ("polish_work", "parkedcompass_work", "trackcompass3_work",
               "simple_work", "twitchsmoke_work", "voice_work", "fix_work")
    extra = {c for c in changed
             if c not in allowed_exact and not c.startswith("hidden_files/")
             and c not in scratch
             and not any(c.startswith(s + "/") for s in scratch)}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    for f in ("constants/voice.ts", "constants/settings.ts",
              "constants/routing.ts", "constants/signalDisplay.ts",
              "constants/vehicles.ts", "constants/sounds.ts",
              "constants/savedPins.ts", "constants/pinMath.ts",
              "constants/mileKeeper.ts", "constants/mileMath.ts",
              "constants/poiData.ts", "constants/navStore.ts",
              "constants/lowBridges.ts", "constants/mapStyle.ts",
              "app/(tabs)/more.tsx", "app/(tabs)/stops.tsx",
              "components/GoogleMapView.tsx"):
        check(f"{f} untouched", f not in changed)


def _sig(data):
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    px = bytearray(im.tobytes())
    for i in range(0, len(px), 4):
        if px[i + 3] == 0:
            px[i] = px[i + 1] = px[i + 2] = 0
    return (im.size, hashlib.sha256(bytes(px)).hexdigest())


def apk_checks(apk_path):
    z = zipfile.ZipFile(apk_path)
    names = z.namelist()
    cfg_name = next((n for n in names if n.endswith("app.config")), None)
    check("baked app.config present", cfg_name is not None)
    if cfg_name:
        cfg = z.read(cfg_name).decode("utf-8", "replace")
        for needle in ("com.geopro.app.fresh", "geopro-fresh", "Hammer Lane Fresh"):
            check(f"baked config carries {needle}", needle in cfg)
    apk_sigs = {}
    for n in names:
        if n.lower().endswith(".png"):
            try:
                apk_sigs.setdefault(_sig(z.read(n)), []).append(n)
            except Exception:
                pass
    UNREFERENCED = {
        "assets/trucks/nav-black.png", "assets/trucks/nav-blue.png",
        "assets/trucks/nav-gold.png", "assets/trucks/nav-red.png",
        "assets/trucks/nav-silver.png", "assets/trucks/nav-white.png",
        "assets/trucks/picker-volvo-bw.png",
    }
    total = matched = 0
    misses = []
    base = ROOT / "assets/trucks"
    for dirpath, _, files in os.walk(base):
        for f in sorted(files):
            if not f.endswith(".png"):
                continue
            total += 1
            s = _sig((Path(dirpath) / f).read_bytes())
            if s in apk_sigs:
                matched += 1
            else:
                misses.append(str((Path(dirpath) / f).relative_to(ROOT)))
    check(f"truck assets matched in APK {matched}/{total}", set(misses) == UNREFERENCED)
    if set(misses) != UNREFERENCED:
        print("   misses:", misses)

    chime_bytes = (ROOT / "assets/turn-cues/cue-turn-chime-21.wav").read_bytes()
    tick_bytes = git_show("a6aeb8a", "assets/turn-cues/blinker-tick.wav")
    tock_bytes = git_show("a6aeb8a", "assets/turn-cues/blinker-tock.wav")
    entries = {}
    for n in names:
        try:
            entries[n] = z.read(n)
        except Exception:
            pass
    check("chime #21 bundled byte-for-byte",
          any(v == chime_bytes for v in entries.values()))
    check("blinker-tick.wav nowhere in the APK",
          bool(tick_bytes) and all(v != tick_bytes for v in entries.values()))
    check("blinker-tock.wav nowhere in the APK",
          bool(tock_bytes) and all(v != tock_bytes for v in entries.values()))

    bundle_name = next((n for n in names if n.endswith(".bundle") or n.endswith(".hbc")), None)
    check("JS bundle present", bundle_name is not None)
    if bundle_name:
        bundle = z.read(bundle_name)

        def carries(s):
            return s.encode() in bundle or s.encode("utf-16-le") in bundle

        check("bundle carries the opening line", carries("Drive safe. Let's roll."))
        check("bundle carries Navigate here", carries("Navigate here"))
        check("bundle carries Pin this spot", carries("Pin this spot"))
        check("bundle carries the pin store key", carries("geopro-fresh/savedpins/v1"))
        check("bundle carries the IFTA delete label", carries("Delete This Quarter"))
        check("bundle carries the route sheet title", carries("Pick your route"))
        check("bundle carries the Direction Letter switch label", carries("Direction Letter"))
        check("bundle carries the arrive label", carries("arrive"))
        check("bundle carries the WEIGH STATION alert", carries("WEIGH STATION"))
        check("bundle carries the LOW BRIDGE alert", carries("LOW BRIDGE"))
        check("bundle carries the Back to map button", carries("Back to map"))
        check("bundle carries the bottom bar label", carries("to go"))
        check("bundle carries the persona names", carries("Patty") and carries("Hadley"))


def main():
    if "--apk" in sys.argv:
        apk_checks(sys.argv[sys.argv.index("--apk") + 1])
    else:
        source_checks()
    print(f"\n{COUNT[0] - len(FAIL)}/{COUNT[0]} checks passed")
    if FAIL:
        print(f"{len(FAIL)} FAILURES")
        sys.exit(1)
    print("ALL CHECKS PASSED")


if __name__ == "__main__":
    main()
