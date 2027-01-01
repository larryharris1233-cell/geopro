#!/usr/bin/env python3
"""VOICE build checker (Dec 28, 2026) — modeled on
check_twitchsmoke.py.

Austin, on the Voice settings screen (2:11-2:19 PM CT),
directed four voice changes: Patty — "Change voice to
a clearer American English white female"; Sandy — "Same
preference different voice for sandy"; Hadley — "Maybe
a little Spanish accent but in English American
female"; Henry — "White male American English", aimed
by played sample at SAMPLE 2, the warmer, slightly
deeper, professional male; and at 2:20 PM CT the
language change: "Change Portuguese and Dutch remove.
Add Ukrainian and Russian." The build
(constants/voicePick.ts + constants/settings.ts, plus
the test suite):

  V1. PATTY — a real female voice the device offers for
     the spoken language, clearest first (exact locale,
     then premium/enhanced/network over compact), at
     NATURAL pitch 1.0 (was a pitch-shifted 1.30) and
     rate 0.95 (was 1.02).
  V2. SANDY — the same treatment with the NEXT distinct
     female voice, natural pitch 1.0 (was 1.12), rate
     0.98 (unchanged). A lone female voice is shared by
     the women (rate tells them apart), never a man's
     voice at natural pitch.
  V3. HADLEY — an American English female voice with a
     light Spanish accent: the device's clearest Spanish
     female voice (US Spanish first — the Latina-
     American identity — then Mexican, then European)
     reading the English words; natural pitch 1.0 (was
     0.94), rate 0.96 (was 1.06). No Spanish voice on
     the device -> the next distinct English woman after
     Patty and Sandy, and the accent waits on the
     device.
  V4. HENRY — the device's clearest real male voice,
     ranked toward sample 2's character (fuller
     editions first; Apple's warm professional Aaron
     ahead of the plainer Tom; the novelty Fred last),
     at NATURAL pitch 1.0 (was a pitch-shifted 0.72)
     and rate 0.93 (was 0.95) — the slowest of the set,
     and a rate no other persona shares, so the four
     can never collapse into one sound.
  V5. LANGUAGES — Portuguese (pt-BR) and Dutch (nl-NL)
     leave SPEECH_LANGUAGES; Ukrainian (uk-UA) and
     Russian (ru-RU) join at the end: English, Spanish,
     French, German, Italian, Polish, Ukrainian,
     Russian. A stored pick of a removed language (his
     own was Portuguese) falls back to English on load.
     The new languages resolve personas through the
     same per-language ranked natural voices. Names,
     picker
     slots, persona wording, the
     CB switch gating and the chime #21 onDone hookup
     are untouched (constants/voice.ts unchanged).

Below, the TWITCH+SMOKE items (T1 satellite twitch —
style held stable, radar a child source; T2 thicker
smoke; T3 smaller buttons) and the SIMPLE build's six
items as shipped:

  1. RIGHT RAIL REMOVED from the navigating screen —
     no trip card stack, no End trip on the right. The
     speed box stands alone top-right, keyed to the
     measured head block (banner + alert), Polish LIMIT
     rule kept.
  2. ALERT SLOT — one big temporary banner in flow
     directly under the turn banner, inside the measured
     head block. Priority: off-route (red, moved here
     from the left stack) -> nearest of low bridge /
     weigh station within 2.0 mi ahead. Weigh: amber,
     "WEIGH STATION" / "N mi ahead", NO open/closed
     claim. Low bridge: red, "LOW BRIDGE" / "<label>
     ahead".
  3. LOW-BRIDGE PORT — the old app's OSM maxheight
     layer (build #17) ported to constants/lowBridges.ts,
     projected onto Fresh's poiData route index, fetched
     at plan time in the nav store, miles-ahead refreshed
     on the 60 s stops timer. Failed fetch = no alert,
     never an invented clearance. Parser covered by
     tests/lowbridges.test.ts.
  4. BOTTOM SUMMARY BAR + BUTTONS — one wide bar above
     the tab bar: miles to go (comma) "to go" / drive
     time "driving" / arrival "arrive", big value over
     small label, never truncating at 4-digit miles.
     Buttons row: Stops (opens the Stops tab) /
     Weigh (live distance in its label) / End trip (the
     exact existing confirm-then-end, shared state).
     Nine-dots (navigating), Resume and the pin cards
     raised above the stack.
  5. WEIGH CHIP REMOVED from the map entirely (idle +
     navigating) and its More-tab switch row with it;
     the weighChip settings field stays in the blob for
     old-settings parsing; refreshStopsAndWeigh
     untouched, so next-parking tracking keeps working.
  6. SIMPLE STOPS SCREEN — navigating state is three
     big cards only (FUEL / PARKING / FOOD, one fact
     each) + one big "Back to map" button. Price line
     only when a stop record carries dieselPrice. The
     navigating tap-to-add list is replaced.

SOURCE mode proves the VOICE items in the shipped
files plus the Twitch / Simple items and the Polish /
ParkedCompass / TrackCompass3 carry-overs (beams,
native compass ornaments off, parked hold, compass
button + letter switch, trailer path, 3 routes, zoom
caps, hold + pins, chime, click absence), the pinch
lines VERBATIM, and the hands-off census
(assets/trucks byte-for-byte vs HEAD; changed files
limited to the intended set: voicePick + its test).

APK mode (--apk <path>) proves, from inside the APK:
the baked config is this app; the truck-asset census
matches the standing 334/341; the bundle carries the
opening line, the standing strings, the "Direction
Letter" label and the SIMPLE strings; the chime wav is
bundled byte-for-byte; the removed blinker wavs are
NOWHERE in the APK.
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

    print("== SIMPLE 1: RIGHT RAIL REMOVED, SPEED BOX ALONE ==")
    check("right column is gone (no styles.column render, no column style)",
          "styles.column," not in map_src and "  column: {" not in map_src)
    check("speed box stands alone in its wrap, keyed to the head block",
          "styles.speedBoxWrap, { top: headH + 6 }" in map_src
          and "speedBoxWrap: { position: 'absolute', right: 8, width: 88, zIndex: 18 }" in map_src)
    check("old rail trip line is gone",
          "{`${formatMilesComma(nav.milesLeft)} · ${formatDuration(nav.minutesLeft)}`}" not in map_src)
    check("LIMIT row still renders only when a limit is known",
          "nav.speedLimitMph != null ? (" in map_src
          and "LIMIT {nav.speedLimitMph}" in map_src)
    check("speed number + overspeed rule unchanged",
          "{Math.round(nav.speedMph)}" in map_src
          and "nav.speedLimitMph != null && nav.speedMph > nav.speedLimitMph + 2" in map_src)

    print("== SIMPLE 2: ALERT SLOT ==")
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
    check("off-route outranks; nearer warning wins",
          "if (nav.offRoute) {" in alert_block
          and "b.milesAhead <= wMi" in alert_block)

    print("== SIMPLE 3: LOW-BRIDGE PORT ==")
    check("ported module carries the parser + formatter",
          "export function parseMaxheight(raw: unknown): number | null {" in lb_src
          and "export function formatClearance(clearanceM: number): string {" in lb_src)
    check("ported module carries the corridor fetch (both Overpass endpoints)",
          "export async function fetchLowBridgeCandidates(" in lb_src
          and "overpass-api.de" in lb_src and "overpass.kumi.systems" in lb_src
          and 'nwr["maxheight"]' in lb_src)
    check("projection runs over the route-index shape, tight tolerance",
          "export function lowBridgesOnRoute(" in lb_src
          and "LOW_BRIDGE_TOLERANCE_MI = 0.1" in lb_src
          and "index.query(c.latitude, c.longitude)" in lb_src)
    check("nav store fetches at plan time (begin + restore), generation-guarded",
          "void loadLowBridges(route, routeGen);" in nav_src
          and "gen !== routeGen" in nav_src
          and "checkRouteLowBridges(" in nav_src)
    check("snapshot carries lowBridgeAhead; 60 s refresh recomputes miles-ahead",
          "lowBridgeAhead: { milesAhead: number; label: string } | null;" in nav_src
          and "p.alongM - lastAlongM >= -30" in nav_src
          and "patch.lowBridgeAhead = lb" in nav_src)
    check("truck height comes from the settings profile",
          "truckHeightM(getSettings().truckProfile.heightFt)" in nav_src)
    check("parser test suite exists",
          (ROOT / "tests/lowbridges.test.ts").exists()
          and "parseMaxheight" in read("tests/lowbridges.test.ts"))

    print("== SIMPLE 4: BOTTOM SUMMARY BAR + BUTTONS ==")
    check("bottom stack anchors to the screen bottom",
          "styles.navBottomStack" in map_src
          and "navBottomStack: {" in map_src and "bottom: 0," in style_block(map_src, "navBottomStack"))
    check("bar carries the three facts with their labels",
          "{formatMilesComma(nav.milesLeft)}" in map_src
          and "{formatDuration(nav.minutesLeft)}" in map_src
          and "{nav.arrivalClock}" in map_src
          and ">to go</Text>" in map_src
          and ">driving</Text>" in map_src
          and ">arrive</Text>" in map_src)
    check("bar values lock font scaling (no truncation games)",
          map_src.count("allowFontScaling={false}") >= 3)
    check("Stops button opens the Stops tab",
          "router.navigate('/(tabs)/stops')" in map_src)
    check("Weigh tile carries the live distance",
          "`Weigh ${formatMiles(nav.weighAheadMi)}`" in map_src)
    check("End trip keeps the exact confirm-then-end on shared state",
          "{confirmEnd ? 'Tap again to end' : 'End trip'}" in map_src
          and "if (nav.speedMph > 3 && !confirmEnd) {" in map_src
          and "endTrip();" in map_src)

    print("== TWITCH T1: SATELLITE TWITCH — STYLE HELD STABLE, RADAR A CHILD SOURCE ==")
    style_src = read("constants/mapStyle.ts")
    check("satellite layers draw without the GL tile cross-fade (sat + labels)",
          style_src.count("'raster-fade-duration': 0") == 2
          and "id: 'sat'," in style_src and "id: 'labels'," in style_src)
    check("withRadar() is deleted from mapStyle.ts (the churn mechanism)",
          "export function withRadar(" not in style_src)
    check("map.tsx no longer imports or calls withRadar",
          "withRadar" not in map_src.replace("withRadar()", "")
          and "withRadar(base" not in map_src
          and "import { baseStyle } from '../../constants/mapStyle';" in map_src)
    memo_i = map_src.index("const mapStyle = useMemo(")
    memo_block = map_src[memo_i:memo_i + 700]
    check("style memo depends only on display kind + night (no radarPath)",
          "radarPath" not in memo_block and "[settings.mapDisplay, night]" in memo_block)
    check("radar mounts as a RasterSource child with the standing template",
          "RasterSource," in map_src
          and 'id="radar"' in map_src
          and "`https://tilecache.rainviewer.com${radarPath}/256/{z}/{x}/{y}/2/1_1.png`" in map_src
          and "tileSize={256}" in map_src and "maxzoom={7}" in map_src)
    check("radar layer keeps opacity 0.55 and draws without fading",
          "paint={{ 'raster-opacity': 0.55, 'raster-fade-duration': 0 }}" in map_src)
    check("radar child gated on the same switch + a known frame",
          "{settings.radarOverlay && radarPath ? (" in map_src)
    check("radar animation still ticks at 900 ms (the animation itself kept)",
          "() => setRadarIdx((i) => (i + 1) % radarFrames.length),\n      900," in map_src)
    check("Google display still receives its own radar props (path untouched)",
          "radarPath={radarPath}" in map_src and "radarOn={settings.radarOverlay}" in map_src)

    print("== TWITCH T2: THICKER SMOKE ==")
    check("puff diameter curve fattened (11 + p*36 on the richer scale)",
          "const d = (11 + p * 36) * (0.75 + smokeLevel * 0.55);" in map_src)
    check("puff alpha factor 0.34 -> 0.55",
          "0.55 *\n                  (1 - p) *\n                  smokeLevel" in map_src
          or "0.55 *" in map_src and "0.34 *" not in map_src)
    check("old wisp numbers are gone",
          "(8 + p * 26)" not in map_src and "0.34 *" not in map_src)
    check("same 340 ms cycle, same six-step phase (timing untouched)",
          "setInterval(() => setSmokeTick((v) => (v + 1) % 6), 340)" in map_src)
    check("smokeLevel math upstream untouched (same triggers)",
          "0.3 + Math.min(0.25, nav.speedMph / 280) + smokeBoostRef.current" in map_src
          and "top: tipY + p * rigH * 0.14 - d / 2," in map_src)
    check("smoke still only on stack rigs",
          "const hasStacks = STACK_RIGS.has(make);" in map_src)

    print("== TWITCH T3: SMALLER BUTTONS ==")
    check("buttons are 44 dp (54 -> 44)",
          "height: 44," in style_block(map_src, "navBtn")
          and "height: 54," not in style_block(map_src, "navBtn"))
    check("Weigh label locked to one line, font scaling off",
          "style={styles.navBtnText}\n            numberOfLines={1}\n            allowFontScaling={false}" in map_src)
    check("nine-dots navigating rise drops with the stack (138 -> 128)",
          "{ bottom: navigating ? 128 : 10 }" in map_src)
    check("Resume drops with the stack (236 -> 226)", "bottom: 226," in map_src)
    check("pin cards drop with the stack (130 -> 120)",
          "bottom: 120," in style_block(map_src, "pinCard"))
    check("summary bar itself unchanged (values, labels, scaling lock)",
          "{formatMilesComma(nav.milesLeft)}" in map_src
          and map_src.count("allowFontScaling={false}") >= 4)

    print("== VOICE V1-V4: REAL DEVICE VOICES, NATURAL PITCH ==")
    check("persona table: patty natural pitch, slowed (1.0 / 0.95)",
          "{ pick: 'patty', pitch: 1.0, rate: 0.95 }" in voicepick_src)
    check("persona table: sandy natural pitch, slowed (1.0 / 0.98)",
          "{ pick: 'sandy', pitch: 1.0, rate: 0.98 }" in voicepick_src)
    check("persona table: hadley natural pitch, slowed (1.0 / 0.96)",
          "{ pick: 'hadley', pitch: 1.0, rate: 0.96 }" in voicepick_src)
    check("persona table: henry natural pitch, slowest (1.0 / 0.93)",
          "{ pick: 'henry', pitch: 1.0, rate: 0.93 }" in voicepick_src)
    check("no pitch shifting remains in the table",
          "pitch: 1.3" not in voicepick_src and "pitch: 1.12" not in voicepick_src
          and "pitch: 0.94" not in voicepick_src and "pitch: 0.72" not in voicepick_src)
    check("female voices ranked by clarity (premium/enhanced/network over compact)",
          "export function rankedFemaleVoices(" in voicepick_src
          and "if (id.includes('premium')) score += 3;" in voicepick_src
          and "if (id.includes('compact')) score -= 3;" in voicepick_src)
    check("women take ranked female voices (patty heads, sandy next)",
          "const idx = persona.pick === 'patty' ? 0 : Math.min(1, women.length - 1);" in voicepick_src)
    check("hadley reaches for a Spanish female voice first (US Spanish ranked first)",
          "export function rankedSpanishFemaleVoices(voices: VoiceLike[]): VoiceLike[] {" in voicepick_src
          and "if (loc === 'es-us') return 0;" in voicepick_src
          and "const spanish = rankedSpanishFemaleVoices(voices);" in voicepick_src)
    check("hadley falls back to the next distinct woman (third in the ranking)",
          "women[Math.min(2, women.length - 1)]" in voicepick_src)
    check("henry takes the clearest ranked male voice",
          "export function rankedMaleVoices(" in voicepick_src
          and "const men = rankedMaleVoices(pool, language);" in voicepick_src)
    check("henry aimed at sample 2 (Aaron warm professional first, Fred last)",
          "if (tokens.includes('aaron')) score += 4;" in voicepick_src
          and "if (tokens.includes('fred')) score -= 4;" in voicepick_src)
    check("a 'male' match can never be a female voice (female contains male)",
          "if (isFemaleVoice(v)) return false;" in voicepick_src)
    check("voice.ts behaviour intact: speak call still passes voice/pitch/rate",
          "pitch: speech.pitch," in voice_src and "rate: speech.rate," in voice_src
          and "...(speech.voice ? { voice: speech.voice } : {})," in voice_src)
    check("chime hookup intact: onDone/onError still fire the caller's follow-up",
          "onDone: finish, onError: finish" in voice_src)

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

    print("== SIMPLE 5: WEIGH CHIP REMOVED ==")
    check("no WEIGH chip render anywhere on the map screen",
          "styles.weighChip," not in map_src
          and "settings.weighChip ? (" not in map_src
          and "idleWeighMi" not in map_src)
    check("More-tab switch row gone with the chip",
          'label="Weigh chip on map"' not in more_src)
    check("weighChip field stays in the settings blob (old settings parse)",
          "weighChip: boolean;" in settings_src and "weighChip: true," in settings_src)
    check("next-parking tracking untouched in the nav store",
          "patch.nextParking = nextParkingAhead(routeIndex, lastAlongM);" in nav_src)

    print("== SIMPLE 6: SIMPLE STOPS SCREEN ==")
    check("navigating state is the three big cards",
          "function BigCard({" in stops_src
          and 'label="FUEL"' in stops_src
          and 'label="PARKING"' in stops_src
          and 'label="FOOD"' in stops_src)
    check("one big Back to map button",
          ">Back to map</Text>" in stops_src
          and "router.navigate('/(tabs)/map')" in stops_src)
    check("fuel = first diesel stop ahead; food = first food stop ahead",
          "a.stop.amenities.includes('diesel')" in stops_src
          and "a.stop.amenities.includes('food')" in stops_src)
    check("price line ONLY when the record carries a price",
          "fuel?.stop.dieselPrice != null" in stops_src
          and "`Diesel $${fuel.stop.dieselPrice.toFixed(2)}`" in stops_src)
    check("same-stop food fact reads At the <fuel name>",
          "`At the ${fuel.stop.name}`" in stops_src)
    check("navigating tap-to-add list is replaced",
          "addViaAndReplan" not in stops_src)

    print("== POLISH CARRY-OVERS ==")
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

    print("== PARKEDCOMPASS CARRY-OVERS ==")
    check("parked hold still exported + anchored at 0.5 m",
          "export function stepParkedHeading(" in geo_src
          and "export const PARKED_HEADING_ANCHOR_M = 0.5;" in geo_src)
    check("map.tsx still steps the hold on the picked target",
          "const ph = stepParkedHeading(parkedHeadingRef.current, pos, picked);" in map_src
          and "target = ph.headingDeg;" in map_src)
    check("compass button still in both top-left stacks",
          "compassBtnVisible ? (\n                <CompassButton" in map_src
          and "showButton ? (\n              <CompassButton" in map_src)
    check("Direction Letter switch still binds + gates the letter",
          'label="Direction Letter"' in more_src
          and "settings.directionLetter ? (" in map_src
          and "showCompass={settings.directionLetter}" in map_src)
    check("settings still carries directionLetter default ON",
          "directionLetter: true," in settings_src)

    print("== TRACKCOMPASS3 CARRY-OVERS ==")
    check("trailer path model still stepped as shipped",
          "stepTrailerPath(prevPath, kingpin, trailerLenM)" in map_src
          and "export const TRAILER_PATH_SPACING_M = 0.5;" in geo_src)
    check("shapeRouteOptions still shapes three (no two-option cap)",
          "export function shapeRouteOptions(options: RouteOption[]): RouteOption[]" in routing_src
          and ".slice(0, 2)" not in nav_src)
    check("zoom caps still 20 / clamp 19.8 (both displays)",
          "maxZoom={20}" in map_src and "Math.min(19.8, zoom)" in map_src
          and "maxZoomLevel={20}" in google_src)
    check("long-press wiring intact (both displays)",
          "onLongPress={startHold}" in map_src and "onLongPress={(e) =>" in google_src)
    check("signal click still absent", "playSignalClick" not in sounds_src
          and "playSignalClick" not in map_src)
    check("chime #21 still the turn cue", "cue-turn-chime-21.wav" in sounds_src
          and "export function playTurnChime()" in sounds_src)
    check("opening line untouched", 'speak("Drive safe. Let\'s roll.")' in nav_src)

    print("== PINCH / RESUME FROZEN (verbatim lines) ==")
    check("pinch hold line verbatim",
          "userZoomRef.current = { zoom: vs.zoom, until: Date.now() + 60000 };" in map_src)
    check("pinch threshold line verbatim",
          "if (Math.abs(vs.zoom - cmd.zoom) > 0.2) {" in map_src)
    check("Resume clears the hold as before",
          "userZoomRef.current = null;\n            setFollowing(true);" in map_src)

    print("== HANDS-OFF CENSUS ==")
    truck_status = subprocess.run(
        ["git", "status", "--porcelain", "--", "assets/trucks"],
        cwd=ROOT, capture_output=True, text=True).stdout.strip()
    check("assets/trucks: zero changes vs HEAD (all rig art + lamps byte-identical)",
          truck_status == "")
    diff = subprocess.run(["git", "diff", "--name-only", "HEAD"],
                          cwd=ROOT, capture_output=True, text=True).stdout.splitlines()
    untracked = subprocess.run(["git", "status", "--porcelain"],
                               cwd=ROOT, capture_output=True, text=True).stdout
    changed = set(diff)
    for line in untracked.splitlines():
        if line.startswith("?? "):
            changed.add(line[3:].strip().rstrip("/"))
    allowed_exact = {
        # VOICE step: only the persona resolver, the
        # settings list (languages) and the test suite
        # change. Everything the Twitch/Simple steps
        # touched (map, mapStyle, more, stops, navStore,
        # lowBridges) must sit byte-identical this round,
        # and constants/voice.ts with them.
        "constants/voicePick.ts", "constants/settings.ts",
        "tests/voice.test.ts",
    }
    scratch = ("polish_work", "parkedcompass_work", "trackcompass3_work",
               "simple_work", "twitchsmoke_work", "voice_work")
    extra = {c for c in changed
             if c not in allowed_exact and not c.startswith("hidden_files/")
             and c not in scratch
             and not any(c.startswith(s + "/") for s in scratch)}
    check(f"changed files limited to the intended set (extra: {sorted(extra)})", not extra)
    for f in ("constants/geo.ts", "constants/routing.ts",
              "constants/signalDisplay.ts",
              "constants/vehicles.ts", "constants/sounds.ts",
              "constants/voice.ts", "constants/savedPins.ts",
              "constants/pinMath.ts", "constants/mileKeeper.ts",
              "constants/mileMath.ts", "constants/poiData.ts",
              "constants/navStore.ts", "constants/lowBridges.ts",
              "constants/mapStyle.ts",
              "app/(tabs)/map.tsx",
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
        # SIMPLE step: the Polish rail card's "Arrive
        # 4:30 AM" line is gone by design — the arrival
        # fact is the bottom bar's lowercase "arrive"
        # label (the approved pictures' word). Check that
        # instead of the retired capitalized string.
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
