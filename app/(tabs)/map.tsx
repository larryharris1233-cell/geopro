// The driving screen — FRESH build, phase 1.
// Style 1 "Highway Classic" by day, Style 3 "Night Haul" by
// night (Austin's picks, Dec 24, 2026). Every number on this
// screen reads from the ONE nav snapshot (constants/navStore)
// — this file computes nothing about the trip itself; it
// only frames the camera and draws what the store says.
//
// Camera rules (his, hard-won): the camera always contains
// the WHOLE rig on the road; the rig rides up in the frame
// with clear space under its rear; a pinch holds its zoom
// for a full minute, then the auto zoom (Google-style:
// look ahead, frame the whole turn inside ~3.5 miles)
// resumes underneath; Resume brings the follow back.
//
// Phase 2 (his Dec 24 field verdict on phase 1: "Small
// truck"): the rig is drawn BIG at every speed — the marker
// has a large display size of its own (see TruckMarker),
// the camera zooms IN close at low speed and on approach /
// arrival, and whole-rig fit is only a floor on zoom-in,
// never a reason to shrink the truck.
//
// Step 1 (Dec 24, 1:47 PM CT — Austin's pacing rule: one
// thing at a time, get it right): SPEAK-THE-ADDRESS only.
// The speaker button beside Home runs the device speech
// recognizer; the search field reads "Where are we going"
// and fits the words whole. Nothing else changes in this
// step — the other phase-4 items are parked on their own
// branch for their own later steps.
//
// Step 3 (Dec 24, 3:06 PM CT — his "Start" on the Google
// recap): the GOOGLE MAPS display joins the map types. One
// camera command stream (computed once, below) is played by
// whichever picture is mounted — MapLibre via its camera
// ref, Google via animateCamera (components/GoogleMapView).
// Google's own traffic dots stay OFF (his standing rule);
// our HERE lines carry traffic. The pinch rule rides on
// top of the Google picture exactly as on MapLibre: a
// pinch takes the zoom and freezes it for one full minute
// (the command stream itself carries the held zoom, so a
// programmatic camera move can never override it), then
// the auto zoom resumes. Plus one rider, his ruling at
// 2:58 PM CT ("Just put destination"): the search field
// now reads "Destination". Nothing else changes in this
// step — weather, compass, Stops stay as step 2 left them.
//
// Signals step (Dec 25, 2026, 1:14 AM CT — Austin's
// "Start" on the recap): TURN SIGNALS ON THE RIG + the
// height stepper in tenths (that half lives in more.tsx).
// While navigating, when the next maneuver turns and the
// rig is inside his distance rule — 0.5 mi over 45 mph,
// 0.2 mi at 45 or under — the rig itself signals on the
// turning side: the red LED tail light blinks, the green
// LED arrow (his approved lens) sits beside the cab, and
// an amber LED marker rides the trailer's side at its
// middle — all three blinking together at a real
// turn-signal pace (0.85 s period). Final spec from his
// approved preview v7 (Dec 25, 1:14 AM CT). Nothing else
// changes in this step.
//
// Sheet fix step (Dec 25, 2026, 6:46 AM CT — Austin's
// "Start" on the recap of his two field catches from the
// route sheet build's 6:37 AM shot): (1) the route sheet
// now sits on the BOTTOM, directly above the tab bar —
// the first sheet build's bottom offset double-counted
// the in-flow tab bar's height and floated the panel
// mid-screen; he sent the mockup back: "I would like it
// to be on the bottom." (2) The sheet's row names are
// SHORT and fit whole — "Fastest · US-69 S" — built from
// the route's road designations (constants/routing's
// routeRoadsShort) with the type size computed from the
// measured wrap width; no more "Fastest… / Route …".
// Nothing else changes in this step.
//
// Heading-up step (Dec 25, 2026, 11:00 AM CT — Austin's
// "Start" on the recap of his morning test drive):
// (1) HEADING-UP ALWAYS — his 10:13/10:17 AM field shots
// showed the map sitting north-up with the rig lying
// sideways/diagonal across it ("there was not facing
// up... fix all facing up. No matter which direction
// we're driving"). The camera command stream already
// carried his bearing; on the MapLibre picture the eased
// camera never turned the map in the field. The follow
// now FLIES (animateCamera — the move the old app proved
// carries bearing on his phone) with the same bearing,
// the Camera's props are held stable so a re-render can
// never cancel the flight with an empty declarative
// stop, and the rig's drawn rotation is now facing MINUS
// the camera's commanded bearing (the old app's formula),
// so the truck points UP the screen while the map turns
// under it, on both pictures. (2) The banner's road name
// SHRINKS TO FIT and is never ellipsized again (his shots
// read "to stay on Mc…") — same measured-width discipline
// as the route sheet names. (3) The nine-dots button
// moves DOWN snug into the bottom-right corner, right
// above the tab bar's More end (his approved mockup,
// "Yes," Dec 25, 10:57 AM). (4) Turn signals get his new
// numbers AND the click he approved: on at 0.4 mi at
// 45 mph or faster, 0.2 mi slower than that, blink AND
// sound at double pace inside 0.1 mi. Nothing else
// changes in this step.
//
// GOOGLE FLASH + PICKER step (Dec 26, 2026 — Austin's
// "Start" on the recap after his Angle-build field test):
// on the GOOGLE picture the stopped hazards lit STEADY
// instead of flashing (they flash right on Our map) and
// the truck started blurry until a zoom. Root cause and
// fix live in components/GoogleMapView (the marker icon is
// a bitmap snapshot whose library refresh starves; it is
// now re-snapshotted explicitly on every TruckMarker
// commit — the hook sits in TruckMarker below) plus a
// camera-settle snapshot for sharpness. The 4-ways
// auto-on path was investigated for his "none at first"
// report and shows NO first-entry delay in code (engine
// starts at app launch, last-known fix seeds the state,
// speed reads 0 standing still) — the none-at-first frame
// was the same frozen Google snapshot holding a no-lamps
// capture; the hazard logic is unchanged. Picker side:
// the White Car Hauler gets his approved front
// three-quarter picker image, the name 'Car Hauler', and
// a seat beside the original car hauler; the wrecker goes
// last (constants/vehicles).
//
// Menu-dash step (Dec 25, 2026, 4:35 PM CT — Austin's
// "Start" on the recap): THREE items. (1) The wrecker's
// back-window strobes — two small lights inside the cab's
// back window, red one side / blue the other, alternating
// with the stopped hazards (his final form v3, "Perfect";
// the white window flash is dropped). (2) The nine-dots
// MENU CARD + DASH, ported from the parked phase 4 onto
// the current tree: Route / Dash / Steps / Map type / End,
// End keeping the moving-confirm it shares with the End
// trip pill; the Dash at old-app essentials parity. The
// button's approved spot does not move. (3) ROUTE
// SETTINGS in the menu's Route view — Route type Fastest/
// Shortest + Routing engine Google/Valhalla, applying to
// the next planned route, persisted (the settings half
// lives in constants/settings + constants/routing).
// Nothing else changes in this step.

import {
  Camera,
  GeoJSONSource,
  Layer,
  Map as MapLibreMap,
  Marker,
  RasterSource,
  type CameraRef,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Polygon } from 'react-native-svg';

import { DashView } from '../../components/DashView';
import {
  GoogleMapView,
  MarkerRedrawContext,
  type CamCmd,
} from '../../components/GoogleMapView';
import { LaneStrip } from '../../components/LaneStrip';
import { TurnArrow } from '../../components/TurnArrow';
import { TurnArrowLens } from '../../components/TurnArrowLens';
import { WeatherFx } from '../../components/WeatherFx';
import {
  reverseGeocode,
  searchPlaces,
  type PlaceResult,
} from '../../constants/geocode';
import {
  PARKED_HOLD_STOPPED_MPH,
  TRAILER_SETTLE_DEG_PER_SEC,
  bannerArrowOpacity,
  bearingAtAlong,
  clampTrailerArticulation,
  compassLabel,
  drawnRotationDeg,
  formatAddressLine,
  formatDuration,
  formatMiles,
  formatMilesComma,
  formatTurnDistance,
  haversineM,
  headingDeltaDeg,
  initParkedHeading,
  initTrailerPathState,
  metersPerPixel,
  movementBearingDeg,
  offsetCoord,
  pickFacingDeg,
  projectOntoRoute,
  settleTrailerArticulation,
  signedDeltaDeg,
  softenFacingDeg,
  stepParkedHeading,
  stepTrailerPath,
  wrapDeg,
  zoomForMetersPerPixel,
  type Coord,
  type ParkedHeadingState,
  type TrailerPathState,
  type TrailerState,
} from '../../constants/geo';
import { baseStyle } from '../../constants/mapStyle';
import {
  cancelChoosing,
  chooseRoute,
  endTrip,
  planTrip,
  pokeChrome,
  setEndConfirm as setEndConfirmAction,
  toggleMuted,
  useNav,
  type NavSnapshot,
} from '../../constants/navStore';
import { routeRoadsShort } from '../../constants/routing';
import {
  addSavedPin,
  removeSavedPin,
  renameSavedPin,
  useSavedPins,
  type SavedPin,
} from '../../constants/savedPins';
import { speak } from '../../constants/voice';
import { precipKind } from '../../constants/weather';
import { updateSettings, useSettings } from '../../constants/settings';
import {
  DAY_THEME,
  NIGHT_THEME,
  routeSegmentColors,
  type ThemePalette,
} from '../../constants/theme';
import { fetchHereTrafficFlow, type HereTrafficSegment } from '../../constants/traffic';
import { signalDisplay } from '../../constants/signalDisplay';
import {
  isTruckMake,
  TRAILER_AXLE_FRAC,
  truckKingpinFrac,
  truckTrailerPinFrac,
  truckTopSplitImages,
  truckLampSplitImages,
  truckLampImage,
  truckLightBarImages,
  truckSeqLampImages,
  truckWinStrobeImages,
  truckTopImage,
  truckMarkerScale,
  truckMirrorSpot,
  truckSmokeTone,
  truckStackTips,
  type TruckMake,
} from '../../constants/vehicles';

const BEAM = require('../../assets/markers-nav/beam110.png') as number;

// Heading-up step: the Camera's initial view as a module
// constant, never an inline literal. An inline object is a
// new prop identity on every render of this screen (the
// screen re-renders on every nav snapshot), which defeats
// the Camera's memo and re-applies its (empty) declarative
// stop natively — a zero-duration camera move that can
// cancel the follow camera's flight mid-glide. Stable
// props let the imperative command stream own the camera.
const INITIAL_VIEW: { center: [number, number]; zoom: number } = {
  center: [-93.29, 38.83],
  zoom: 5,
};

// TURN ZOOM (FIX step, Dec 28, 2026 — Austin's ruling,
// 5:13 PM CT), REWORKED by his Dec 29, 2026, 1:03 PM CT
// verdict on the Fix build (US 65, the turn still 550 ft
// out at 39 mph): "Not liking close zoom before turn."
// The approach zoom-in is GONE — the camera holds the
// normal cruising zoom all the way in, and the close
// zoom opens only when the turn ITSELF begins: the rig
// reaches the maneuver point (TURN_ZOOM_AT_MI, about a
// hundred feet) or the rig is already bent into it. It
// holds through the turn (the exit side stays wider
// than the entry side, so the view cannot flap at the
// boundary) and RAMPS back out at
// TURN_ZOOM_RAMP_PER_SEC once the turn completes — in
// and out are eased, never a jump. The camera effect
// owns the behavior; these are its numbers, in one
// place.
const TURN_ZOOM_LEVEL = 18.4;
const TURN_ZOOM_AT_MI = 0.02;
const TURN_ZOOM_EXIT_MI = 0.35;
const TURN_ZOOM_RAMP_PER_SEC = 1.5;
// REROUTE ZOOM-OUT (Austin's ruling, Dec 31, 2026,
// 12:26 PM CT — off route in Sedalia, the map zoomed
// way in on the rig when he needed the wide picture;
// SlimBarZoom build, Jan 1, 2027): while navigation is
// off route / rerouting, the camera pulls OUT to this
// wide level so the road options ahead are visible;
// back on route, the normal zoom resumes. Ramped at
// the turn zoom's pace, in and out — never a jump.
const REROUTE_ZOOM_LEVEL = 13.0;

function hereKey(): string {
  const e = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  return typeof e.hereTrafficKey === 'string' ? e.hereTrafficKey : '';
}

function googleMapsKey(): string {
  const e = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  return typeof e.googleMapsKey === 'string' ? e.googleMapsKey : '';
}

type Display = {
  pos: Coord;
  segIdx: number;
  alongM: number;
  bearing: number;
  // Fifth wheel step (Dec 26, 2026): the trailer's own
  // heading from the follow-the-leader model, and how
  // far it is bent from the cab (signed). Both ride the
  // same update as the facing, so the two map displays
  // can never articulate the rig two different ways.
  trailerBearing: number;
  articulationDeg: number;
};

export default function MapScreen() {
  const nav = useNav();
  const settings = useSettings();
  const insets = useSafeAreaInsets();
  // LANDSCAPE (FIX step, Dec 28, 2026 — Austin, 5:28 PM
  // CT): "When I turn my phone sideways can we show map
  // facing in driving direction." The app was locked to
  // portrait (app.json orientation), so sideways never
  // happened at all; the lock is now "default" and this
  // screen reads the LIVE window size, so the camera
  // math below frames for the screen he actually has —
  // tall or wide. The map's orientation rule does not
  // change with the shape: the follow camera holds the
  // driving direction UP the screen (rig pointing up,
  // road ahead above) in landscape exactly as in
  // portrait, and the compass button's north-up lock
  // still wins whenever he has locked it. This is map
  // ORIENTATION only — the landscape UI layout is the
  // stock rotation of the same screens, not a redesign
  // (his Dec 28 ruling on the landscape mockup stands).
  const win = useWindowDimensions();
  const isLandscape = win.width > win.height;
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;

  const cameraRef = useRef<CameraRef>(null);
  const [following, setFollowing] = useState(true);
  const [settledZoom, setSettledZoom] = useState(14);
  const cmdRef = useRef<{ zoom: number; bearing: number; at: number }>({
    zoom: 14,
    bearing: 0,
    at: 0,
  });
  const userZoomRef = useRef<{ zoom: number; until: number } | null>(null);
  // TURN ZOOM (FIX step, Dec 28, 2026; reworked
  // Dec 29, 2026): the close turn window's live state —
  // the zoom level the window is currently holding and
  // when it was last stepped, so the raise can RAMP in
  // as the turn begins and back out after it instead of
  // jumping (Austin, Dec 29, 1:03 PM CT: no close zoom
  // before the turn). Null = outside the window.
  const turnZoomRef = useRef<{ level: number; at: number } | null>(null);
  // REROUTE ZOOM-OUT (SlimBarZoom, Jan 1, 2027): the
  // wide view's live state while off route — the level
  // the pull-out has currently reached and when it was
  // last stepped, so it RAMPS out and back like the
  // turn zoom. Null = on route, no pull-out in play.
  const rerouteZoomRef = useRef<{ level: number; at: number } | null>(null);
  // Step 3: the follow camera's command stream — computed
  // ONCE in the camera effect (same math for both map
  // pictures) and played by whichever display is mounted:
  // MapLibre via its camera ref, Google via animateCamera
  // (components/GoogleMapView).
  const [camCmd, setCamCmd] = useState<CamCmd | null>(null);
  // Heading-up step: the bearing the camera was last
  // COMMANDED to (the same value the command stream
  // carries). The truck's drawn rotation is facing minus
  // this — the old app's formula — so when the camera
  // turns the map to his heading, the rig itself draws
  // unrotated: pointing UP, map turning under it. When
  // the follow is off (he panned), the last commanded
  // bearing stands, so the rig stays aligned with the
  // road as drawn until Resume re-frames.
  const [camBearing, setCamBearing] = useState(0);
  // COMPASS BUTTON (Dec 27, 2026, Austin 7:59 PM CT,
  // behavior set 8:00 PM): the Google-style compass
  // button's north-up lock. While locked, the follow
  // camera commands bearing 0 — the map sits north-up
  // and the truck rotates on it — until the button is
  // tapped again, which hands the camera back to
  // course-up follow. The needle always shows the map's
  // real bearing (camBearing, kept honest by the command
  // stream and by gesture region events below).
  const [northLock, setNorthLock] = useState(false);
  const [display, setDisplay] = useState<Display | null>(null);
  // ADDRESS LINE (Dec 29, 2026 — Austin picked the OLD
  // app's bottom address over Fresh without it, 12:54 PM
  // CT; RE-KEYED TO THE DESTINATION Dec 31, 2026 —
  // Austin, Dec 30, 9:10 PM CT: "Smelser school road
  // should have destination address / Not smelser
  // school road"): one slim line just above the bottom
  // bar showing where he is GOING, never the street
  // under him. A picked street address reads as picked;
  // a place-name pick is upgraded by ONE cached
  // reverse-geocode of the DESTINATION's coordinates
  // when that returns a numbered street address. No
  // destination, no line — and the current street can
  // never appear here, because nothing in this feed
  // reads the live position.
  const [addrLine, setAddrLine] = useState<string | null>(null);
  const destAddrCacheRef = useRef(new Map<string, string>());
  const projHint = useRef(0);
  const lastBearing = useRef(0);

  // ---- search state ----
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const searchSeq = useRef(0);
  // Speak-the-address (step 1): true while the device
  // recognizer is listening.
  const [listening, setListening] = useState(false);

  // ---- push-and-hold state (push-and-hold step,
  // Dec 27, 2026) ----
  // The old app's hold-to-route, at Austin's corrected
  // timing: the displays' native long-press (~500 ms)
  // STARTS a composed hold — a "Keep holding…" chip —
  // and a further ~500 ms timer completes it, so the
  // whole hold is ABOUT 1 SECOND (his Dec 27 correction
  // of the old ~2 s). A drag or pinch during the composed
  // half cancels it (see onRegion); a second long-press
  // restarts it at the new spot. On completion the card
  // asks "Navigate here" / "Pin this spot" — one tap,
  // done, eyes back on the road. Saved pins persist
  // (constants/savedPins) until he routes to one or
  // clears it.
  const savedPins = useSavedPins();
  const [holdSpot, setHoldSpot] = useState<{
    coord: Coord;
    phase: 'holding' | 'card';
  } | null>(null);
  const [pinCard, setPinCard] = useState<SavedPin | null>(null);
  const holdRef = useRef<{ coord: Coord; center: Coord | null } | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCenterRef = useRef<Coord | null>(null);
  useEffect(
    () => () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    },
    [],
  );

  // ---- layers state ----
  const [trafficSegs, setTrafficSegs] = useState<HereTrafficSegment[]>([]);
  const [radarFrames, setRadarFrames] = useState<string[]>([]);
  const [radarIdx, setRadarIdx] = useState(0);
  // Menu-dash step: the nine-dots button opens the menu
  // CARD (ported from the parked phase 4) — main rows, or
  // one of its sub-views. Dash is its own full-screen
  // overlay. (Replaces the phase-2 dots popover: its map
  // types live on in the card's Map type view, and the
  // night-mode cycle it carried lives in the More tab's
  // settings, where it always also lived.)
  const [menuView, setMenuView] = useState<
    'closed' | 'main' | 'route' | 'maptype' | 'steps'
  >('closed');
  const [dashOpen, setDashOpen] = useState(false);
  // Step 2: the idle weather + compass stack hangs under
  // the search panel, keyed off the panel's MEASURED height
  // (same measure-don't-guess discipline as the nav head
  // block) so it can never overlap the card.
  const [panelH, setPanelH] = useState(64);
  // MERGED BOTTOM BAR (SlimBarZoomLand, Jan 1, 2027):
  // the End trip confirm arm moved into the nav store —
  // the merged bar that carries End trip now rides in
  // the tab bar, outside this screen, and the arm is
  // still ONE state shared with the nine-dots menu
  // below (setEndConfirm is the store action, imported).
  const confirmEnd = nav.endConfirm;
  // LANDSCAPE (SlimBarZoomLand, Jan 1, 2027): measured
  // chrome heights + the scene's own height, read by
  // the camera effect to center the rig in the free
  // band when the phone is sideways. Refs, not state —
  // the camera reads them on its own clock and the
  // screen must not re-render for a measurement.
  const chromeHeadHRef = useRef(96);
  const chromeBottomHRef = useRef(64);
  const sceneHRef = useRef(0);
  // Rolling-compass heading (phase 3): the tape reads the
  // display bearing — the same held, anti-flip bearing the
  // truck marker faces — so it stays on screen parked or
  // rolling, showing where the truck last pointed instead
  // of vanishing until the wheels turn. Before the first
  // fix it reads north (0).
  // Animated-weather kind from the same conditions the
  // readout shows; null = clear sky, no overlay at all.
  const fxKind =
    settings.animatedWeather && nav.weather
      ? precipKind(nav.weather.code)
      : null;

  const make: TruckMake = isTruckMake(settings.truckMake)
    ? settings.truckMake
    : 'cascadia';
  const navigating = nav.status === 'navigating' || nav.status === 'arrived';
  // Step 3: the Google picture only takes the screen when
  // the build carries a Maps key — without one the MapLibre
  // picture stays up and the Map type row says the Google
  // display needs its key (the old app's gate).
  const googleActive =
    settings.mapDisplay === 'google' && googleMapsKey().length > 0;
  useEffect(() => {
    // A display switch starts the camera fresh on the new
    // picture: drop the pinch hold and the last command's
    // timestamp so the next fix re-frames at once.
    cmdRef.current = { ...cmdRef.current, at: 0 };
    userZoomRef.current = null;
    turnZoomRef.current = null;
  }, [settings.mapDisplay]);

  // LANDSCAPE (FIX step, Dec 28, 2026): a rotation
  // re-frames at once — the next fix commands the camera
  // for the new shape instead of waiting out the
  // command gate, with the pinch hold dropped the same
  // way a display switch drops it.
  useEffect(() => {
    cmdRef.current = { ...cmdRef.current, at: 0 };
    userZoomRef.current = null;
  }, [isLandscape]);

  // ---------- display position (the marker) ----------
  // FIX #4 (Austin, Dec 24, 12:06 PM CT): THE MARKER IS
  // EXACT — it renders at the RAW GPS position, never snapped
  // to the road. Phase 1 drew the marker at the route
  // projection point, so sitting in his yard by McCurdy Rd
  // the truck appeared ON McCurdy Lane; the old app shows
  // him where he really is. In a yard, lot, dock or driveway
  // the truck sits THERE. The route projection still runs —
  // routing keeps whatever it needs internally, and the
  // projection's bearing is borrowed ONLY when he is truly
  // on the road (cross-track ≤ 25 m), where it is smoother
  // than raw GPS course; off the road the marker faces his
  // real GPS heading.
  //
  // FACING FIX (Dec 25, 2026, 2:26 PM CT "Start"; Grant +
  // Austin, 1:50–1:55 PM CT): the truck faces where it is
  // going, anchored on the FRONT of the truck — the
  // pinpoint is the center of the front, "right down the
  // front of the grill, in between the headlights" —
  // pointing the same way a compass points. WHICH source
  // owns the facing is pickFacingDeg (constants/geo, one
  // home, unit-tested): rolling, the road's bearing (with
  // the anti-flip hold below) or the GPS course; STOPPED,
  // the phone's COMPASS (nav.compassDeg — new this step;
  // before it, a stopped truck kept a stale GPS course and
  // could sit sideways to the way he faces, e.g. parked at
  // a distribution center). Whatever the source, the shown
  // facing EASES onto the target — softened by the soften
  // step (same day, 5:01 PM CT field note) through
  // softenFacingDeg: a deadband so small wiggles never move
  // the truck, and a slowed ease — smooth going down the
  // road, steady parked, no jerky jumps or snapping.
  const smoothBearingRef = useRef<number | null>(null);
  const smoothAtRef = useRef(0);
  // PARKED HEADING HOLD (Dec 27, 2026): the settled
  // heading the whole rig holds while it has not really
  // moved (constants/geo stepParkedHeading). Seeded from
  // the first fix's picked facing; re-seated only by real
  // travel, never by a compass swing in a parking spot.
  const parkedHeadingRef = useRef<ParkedHeadingState | null>(null);
  // Fifth wheel step (Dec 26, 2026): the trailer's
  // follow-the-leader state (constants/geo), stepped
  // alongside the facing in the effect below from the
  // same fix + the same shown bearing, so the trailer
  // always trails the DRAWN cab. Keyed by rig so a truck
  // or length change re-seats it straight; a 60 m jump
  // (app was away) re-seats it too.
  const trailerRef = useRef<TrailerState | null>(null);
  // Trailer tracking step (Dec 27, 2026): the recorded
  // fifth-wheel path the pose is derived from (see the
  // trailer block in the effect below). trailerRef still
  // holds the CLAMPED pose the marker draws; the path is
  // the memory the pose is computed from.
  const trailerPathRef = useRef<TrailerPathState | null>(null);
  const trailerKeyRef = useRef<string | null>(null);
  const trailerPosRef = useRef<Coord | null>(null);
  // TRAVEL TRUTH step (Dec 29, 2026): the recording
  // bearing the trailer's path memory is written with —
  // the route's bearing while the projection holds the
  // rig on the road, else the anchor's own movement
  // bearing — never the softened display facing (see the
  // trailer block below and constants/geo). Held across
  // stops so the first rolling fix after a stop resumes
  // the direction the rig actually traveled.
  const recordBearingRef = useRef<number | null>(null);
  // TRAVEL TRUTH step (Dec 29, 2026): set when a stopped
  // settle eased the DRAWN trailer away from the pose
  // its recorded path holds; rolling again, the drawn
  // pose eases back onto the path pose (the settle step
  // aimed at the path heading) instead of snapping, and
  // this clears when they agree.
  const trailerBlendRef = useRef(false);
  useEffect(() => {
    if (!nav.pos) return;
    const pos = nav.pos;
    let segIdx = 0;
    let alongM = 0;
    let routeBearing: number | null = null;
    // SlimBarZoomLand (Jan 1, 2027): the route's own
    // point under the rig while the projection holds —
    // the trailer path's recording anchor (see the
    // trailer block below).
    let routePoint: Coord | null = null;
    if (nav.route && navigating) {
      const proj = projectOntoRoute(pos, nav.route.coords, nav.route.cum, projHint.current);
      if (proj) {
        projHint.current = proj.segIndex;
        segIdx = proj.segIndex;
        alongM = proj.alongM;
        if (proj.crossM <= 25) {
          routePoint = proj.point;
          // On the road: the route's own bearing, with the
          // anti-flip hold — a >120° jump at low speed is
          // GPS course noise, never a real about-face.
          let b = bearingAtAlong(nav.route.coords, nav.route.cum, proj.alongM);
          if (nav.speedMph >= 2 && headingDeltaDeg(b, lastBearing.current) > 120 && nav.speedMph < 8) {
            b = lastBearing.current;
          }
          routeBearing = b;
        }
        // Off the road (yard / lot / dock / driveway): exact
        // position, real heading — routeBearing stays null
        // and the picker falls to GPS course / compass.
      }
    }
    const picked = pickFacingDeg({
      speedMph: nav.speedMph,
      routeBearingDeg: routeBearing,
      gpsCourseDeg: nav.headingDeg,
      compassDeg: nav.compassDeg,
      heldDeg: lastBearing.current,
    });
    // PARKED HEADING HOLD (Dec 27, 2026, Austin 9:54 PM
    // CT): while the rig has not actually moved, the
    // picked target is NOT followed — the shown heading
    // is the rig's settled heading, so a parked compass
    // swing (S -> NE -> N inside a minute in his
    // screenshots) cannot turn the cab against the
    // parked trailer and twist the rig apart. The
    // trailer below steps only on real movement; with
    // the cab held to the same stillness, the two stay
    // together as one piece, and the moment the rig
    // rolls past the anchor the picked target flows
    // again unchanged. Signals are a separate system
    // and keep working stopped, exactly as before.
    //
    // FIX step (Dec 28, 2026) — the hold above LEAKED in
    // the field and the rig still twisted parked, most
    // sharply on a cold reopen (2:24 PM: letter E, cab
    // ~90° off the trailer; 3:13 PM and 5:06 PM on the
    // Voice build). Cause, read in the code: the release
    // was 0.5 m of travel — inside parked GPS jitter —
    // so jitter re-seated the settled heading off the
    // wandering compass fix by fix. The step is now
    // speed-gated (constants/geo stepParkedHeading):
    // stopped, the settled heading stands outright and
    // the anchor follows the rig; rolling, a release
    // takes two consecutive fixes past the anchor, so
    // one GPS speed spike can never re-seat it. The
    // trailer block below is gated the same way.
    let target = picked;
    if (parkedHeadingRef.current == null) {
      parkedHeadingRef.current = initParkedHeading(pos, picked);
    } else {
      const ph = stepParkedHeading(parkedHeadingRef.current, pos, picked, nav.speedMph);
      parkedHeadingRef.current = ph.state;
      target = ph.headingDeg;
    }
    lastBearing.current = target;
    const now = Date.now();
    // Wall time since the previous fix — the facing ease
    // below and the FIX step's trailer settle further
    // down both step on this same clock.
    const dtSec = Math.min(2.5, Math.max(0.05, (now - smoothAtRef.current) / 1000));
    let bearing: number;
    if (smoothBearingRef.current == null) {
      bearing = target;
    } else {
      const dt = dtSec;
      // SOFTEN STEP (Dec 25, 2026, Austin 5:01 PM CT —
      // "Too touchy. Truck shaking... Soften it up so it
      // dont shake"): the shown facing now chases the
      // target through softenFacingDeg — a 3-degree
      // deadband (small heading wiggles never move the
      // truck at all) and a slowed ease (~55 deg/s, was
      // 120). The target itself is unchanged: same
      // picker, same sources, same front-anchored
      // pinpoint. The truck sits STEADY and still ends
      // up facing the right way.
      bearing = softenFacingDeg(smoothBearingRef.current, target, dt);
    }
    smoothBearingRef.current = bearing;
    smoothAtRef.current = now;
    // ---------- the trailer (fifth wheel step; seam fix
    // step, Dec 26, 2026) ----------
    // The kingpin rides with the cab: it sits at the
    // rig's kingpin fraction (constants/vehicles — the
    // trailer's front edge plus the kingpin setback),
    // the GPS anchor at the marker's cab fraction (0.16 —
    // TruckMarker's cabFrac; the two are the same rig
    // geometry). The model steps ONLY on real position
    // movement — a compass swing while parked turns the
    // drawn cab on its pin but never drags the parked
    // trailer around — EXCEPT at the articulation hard
    // stop: past 90° the pin drags the trailer with the
    // cab, holding the angle at the stop, the way a real
    // fifth wheel binds and shoves the trailer (Austin,
    // Dec 26, 2026, 2:53 PM CT — the trailer "spin all
    // the way around" while parked; "Lets stop Trailer
    // at 90"). The clamp runs on EVERY fix, moving or
    // not, so the stop holds in both cases.
    const kingpinFrac = truckKingpinFrac(make, settings.bobtail);
    let trailerBearing = bearing;
    let articulationDeg = 0;
    if (kingpinFrac != null) {
      const rigM = settings.truckProfile.lengthFt * 0.3048;
      // PRECISE step (Dec 26, 2026): the model's axle
      // distance runs from the trailer layer's own pin
      // landmark (truckTrailerPinFrac), so the drawing
      // and the follow model agree. NATURAL step
      // (Dec 27, 2026): the fifth wheel slide is
      // removed — truckKingpinFrac returns the base
      // pin again, the landmark is the same base
      // fraction, and this axle length is the original
      // kingpin-to-axle distance.
      const trailerPinFrac = truckTrailerPinFrac(make, settings.bobtail) ?? kingpinFrac;
      const trailerLenM = (TRAILER_AXLE_FRAC - trailerPinFrac) * rigM;
      const kingpin = offsetCoord(pos, bearing, (kingpinFrac - 0.16) * rigM);
      // TRAVEL TRUTH step (Dec 29, 2026) — the recording
      // pin and bearing. The path memory is now written
      // from the truck's TRAVEL, not from the softened
      // display facing: while the projection holds the
      // rig on its route (≤25 m — the same test the
      // facing picker runs), the route's own bearing at
      // the rig is the ground truth; off route, the
      // anchor's movement between fixes is. The display
      // facing keeps driving the cab drawing and the
      // clamp below, untouched — it just no longer
      // writes the trailer's memory, whose needle-swing
      // recording was one of the two causes in Austin's
      // Dec 29 "Trailer still off tracks" verdict (see
      // constants/geo TRAVEL TRUTH note).
      let recBearing = recordBearingRef.current;
      if (routeBearing != null) {
        recBearing = routeBearing;
      } else if (trailerPosRef.current) {
        const mv = movementBearingDeg(trailerPosRef.current, pos, 2);
        if (mv != null) recBearing = mv;
      }
      if (recBearing == null) recBearing = bearing;
      // SlimBarZoomLand (Jan 1, 2027) — the recording
      // pin's ANCHOR: while the projection holds the rig
      // on its route (≤25 m, the same gate that makes
      // routeBearing the truth above), the pin is laid
      // from the ROUTE's own point under the rig, not
      // from the raw fix. Travel Truth (Dec 29) took the
      // recorded BEARING off the display needle, but the
      // pin still rode the raw GPS point, whose side-to-
      // side wander (meters, fix to fix) was written
      // straight into the path memory — through a turn
      // the recorded path wiggled off the road's line
      // even with the truck centered on it, and the axle
      // followed the wiggle. On the route's point the
      // memory is the road itself. Off route (or no
      // route) the anchor is the raw fix, exactly as
      // before; the DRAWN pin above never moves — the
      // marker stays exact, only the trailer's memory
      // rides the cleaner line.
      const recAnchor =
        routeBearing != null && routePoint ? routePoint : pos;
      const recKingpin = offsetCoord(recAnchor, recBearing, (kingpinFrac - 0.16) * rigM);
      const key = `${make}|${settings.truckProfile.lengthFt}`;
      let t = trailerRef.current;
      const posMoved =
        trailerPosRef.current == null ||
        haversineM(trailerPosRef.current, pos) > 0.5;
      if (
        !t ||
        trailerKeyRef.current !== key ||
        haversineM(t.kingpin, kingpin) > 60
      ) {
        // TRAILER TRACKING step (Dec 27, 2026): the pose
        // now comes from the recorded fifth-wheel PATH
        // (constants/geo stepTrailerPath) — the axle
        // retraces the ground the pin actually traveled,
        // so through a turn the trailer stays on the road
        // the rig covered instead of chording across the
        // corner (Austin's 7:08 PM catch on the Natural
        // build: the trailer came out of a right turn over
        // the field — "Its not on the Grey or the turn
        // yet"). The clamp below still runs on the derived
        // pose every fix, exactly as before. TRAVEL TRUTH
        // (Dec 29, 2026): the seed is written with the
        // recording pin + bearing.
        const ps = initTrailerPathState(recKingpin, recBearing, trailerLenM);
        trailerPathRef.current = ps;
        t = ps.trailer;
        trailerPosRef.current = pos;
        recordBearingRef.current = recBearing;
        trailerBlendRef.current = false;
      } else if (nav.speedMph < PARKED_HOLD_STOPPED_MPH) {
        // FIX step (Dec 28, 2026) — the stopped branch,
        // reworked by TRAVEL TRUTH (Dec 29, 2026). The
        // settle itself is Austin's ruling (Dec 28,
        // 2:22 PM CT): "whenever the rig is stopped, the
        // trailer settles in line behind the cab" — and
        // it still runs every stopped fix, on this fix's
        // clock, toward the held cab bearing. What
        // changed: the settle now moves ONLY the drawn
        // pose. The FIX build re-seeded the recorded
        // path straight behind the cab on every stopped
        // fix, which erased the road the rig had
        // actually driven in on — stopped on a curve the
        // trailer read straight across its inside, and
        // rolling again the axle followed the fake
        // straight seed for a full trailer length,
        // through the turn (Austin, Dec 29, 1:00 PM CT:
        // "Trailer still off tracks" at the McCurdy Lane
        // turn, stopped ON the curve). The path is the
        // road's memory now: never rewritten while
        // stopped, and the drawn pose eases back onto it
        // on roll-out (the rolling branch below). The
        // settle re-seats the axle around the DRAWN
        // pose's own pin — the drawing hinges the trailer
        // on the cab's live pin regardless, so the rig
        // still reads as one piece while stopped.
        t = settleTrailerArticulation(
          t,
          bearing,
          trailerLenM,
          TRAILER_SETTLE_DEG_PER_SEC * dtSec,
        );
        const pathPose = trailerPathRef.current?.trailer;
        if (
          pathPose &&
          Math.abs(signedDeltaDeg(pathPose.headingDeg, t.headingDeg)) > 0.05
        ) {
          trailerBlendRef.current = true;
        }
        trailerPosRef.current = pos;
      } else if (posMoved) {
        const prevPath = trailerPathRef.current;
        if (prevPath) {
          // TRAILER PATH step (Dec 28, 2026) + TRAVEL
          // TRUTH (Dec 29, 2026): the step records the
          // TRAVEL pin and bearing — the route bearing
          // on-road, the movement bearing off it — so
          // the arc stepTrailerPath interpolates is the
          // arc the wheels actually cut, and the axle
          // retraces ground the rig truly covered:
          // Austin's #1 order, before, during and after
          // the turn.
          const ps = stepTrailerPath(prevPath, recKingpin, trailerLenM, recBearing);
          trailerPathRef.current = ps;
          t = ps.trailer;
          recordBearingRef.current = recBearing;
          if (trailerBlendRef.current) {
            // Roll-out blend: a stop settled the drawn
            // pose straight; ease it back onto the path
            // pose at the settle rate instead of snapping
            // to the remembered bend the moment he rolls.
            const prevDrawn = trailerRef.current;
            if (prevDrawn) {
              const eased = settleTrailerArticulation(
                { ...prevDrawn, kingpin: ps.trailer.kingpin },
                ps.trailer.headingDeg,
                trailerLenM,
                TRAILER_SETTLE_DEG_PER_SEC * dtSec,
              );
              t = eased;
              if (
                Math.abs(signedDeltaDeg(ps.trailer.headingDeg, eased.headingDeg)) <=
                0.05
              ) {
                t = ps.trailer;
                trailerBlendRef.current = false;
              }
            } else {
              trailerBlendRef.current = false;
            }
          }
        }
        trailerPosRef.current = pos;
      }
      t = clampTrailerArticulation(t, bearing, trailerLenM);
      trailerRef.current = t;
      trailerKeyRef.current = key;
      trailerBearing = t.headingDeg;
      articulationDeg = signedDeltaDeg(bearing, t.headingDeg);
    } else {
      trailerRef.current = null;
      trailerPathRef.current = null;
      trailerKeyRef.current = null;
      trailerPosRef.current = null;
      recordBearingRef.current = null;
      trailerBlendRef.current = false;
    }
    setDisplay({ pos, segIdx, alongM, bearing, trailerBearing, articulationDeg });
  }, [nav.pos, nav.route, nav.status, navigating, nav.headingDeg, nav.speedMph, nav.compassDeg, make, settings.bobtail, settings.truckProfile.lengthFt]);

  // ADDRESS LINE feed (Dec 31, 2026): keyed to the
  // DESTINATION, never the live position — the old
  // current-street feed printed "Smelser School Road"
  // under him and he ruled it wrong. The pick's own
  // words show first (formatAddressLine: a numbered
  // street address in the old app's format, a place
  // name with its town). A place-name pick then gets
  // ONE reverse-geocode of the destination's own
  // coordinates, cached per destination for the whole
  // session, and the line upgrades only when that
  // returns a numbered street address; on any miss the
  // pick's own words stay. No destination: no line.
  useEffect(() => {
    const dest = nav.destination;
    if (!dest) {
      setAddrLine(null);
      return;
    }
    const picked = formatAddressLine(dest.name, dest.detail);
    setAddrLine(picked || null);
    // A pick that already IS a street address (it opens
    // with a house number) reads verbatim — no lookup.
    if (/^\d/.test((dest.name ?? '').trim())) return;
    const cacheKey = `${dest.latitude.toFixed(5)},${dest.longitude.toFixed(5)}`;
    const cached = destAddrCacheRef.current.get(cacheKey);
    if (cached !== undefined) {
      if (cached) setAddrLine(cached);
      return;
    }
    let live = true;
    void reverseGeocode({
      latitude: dest.latitude,
      longitude: dest.longitude,
    }).then((r) => {
      const upgraded =
        r && /^\d/.test((r.name ?? '').trim())
          ? formatAddressLine(r.name, r.detail)
          : '';
      destAddrCacheRef.current.set(cacheKey, upgraded);
      if (!live) return;
      if (upgraded) setAddrLine(upgraded);
    });
    return () => {
      live = false;
    };
  }, [nav.destination]);

  // ---------- camera follow ----------
  useEffect(() => {
    if (!display || !following) return;
    const speed = nav.speedMph;
    const lat = display.pos.latitude;
    // Google-style lookahead: how much road ahead stays visible.
    // Phase 2: shorter lookahead at every speed so the truck
    // stays big — close and personal at parking-lot speed,
    // opening up with speed but never pulling way back.
    const lookMi = speed < 3 ? 0.16 : speed < 35 ? 0.45 : speed < 55 ? 0.85 : 1.25;
    const usableH = win.height * 0.52; // truck rides low-center; road opens above
    let mpp = (lookMi * 1609.344) / usableH;
    // WHOLE-RIG FIT: the rear of the rig (0.84 of its length
    // behind the GPS point) must stay on screen with clear
    // space under it — never zoom in past the fit. This is a
    // floor on zoom-IN only; it never shrinks the truck.
    const rigM = (settings.bobtail ? 8.2 : settings.truckProfile.lengthFt * 0.3048);
    const fitMpp = (0.84 * rigM) / Math.max(60, win.height * 0.3);
    mpp = Math.max(mpp, fitMpp);
    let zoom = zoomForMetersPerPixel(mpp, lat);
    // TURN ZOOM (FIX step, Dec 28, 2026 — "We need to
    // zoom way in for the turn. So the trailer stays on
    // the road through turn then zoom back out"),
    // REWORKED Dec 29, 2026 by his verdict on that very
    // behavior (US 65, turn in 550 ft, 39 mph): "Not
    // liking close zoom before turn." The Dec 28 window
    // opened 0.18 mi BEFORE the maneuver — his shot sits
    // inside it, already zoomed close with the turn
    // still 550 ft out. Now the approach runs at the
    // normal cruising zoom computed above, untouched;
    // the close window opens only when the turn itself
    // begins — the rig reaches the maneuver point
    // (TURN_ZOOM_AT_MI) or the rig is already bent into
    // it (articulation ≥10°) — and the raise RAMPS
    // toward TURN_ZOOM_LEVEL (still capped by the
    // whole-rig fit) instead of jumping. It holds
    // through the turn (exit needs the maneuver back
    // outside TURN_ZOOM_EXIT_MI and the bend under 5°,
    // so the window cannot flap at the boundary), then
    // ramps back down to the cruising zoom and lets go.
    // The pinch hold below still wins over all of it —
    // this feeds the stream the hold overrides, never
    // the reverse.
    const m = nav.maneuver;
    const artic = Math.abs(display.articulationDeg);
    const tz = turnZoomRef.current;
    const wasInTurn = tz != null;
    const inTurn =
      navigating &&
      nav.status !== 'arrived' &&
      ((m != null && m.distanceMi <= (wasInTurn ? TURN_ZOOM_EXIT_MI : TURN_ZOOM_AT_MI)) ||
        artic >= (wasInTurn ? 5 : 10));
    if (inTurn || tz) {
      const fitZoom = zoomForMetersPerPixel(fitMpp, lat);
      const target = inTurn ? Math.min(TURN_ZOOM_LEVEL, fitZoom) : zoom;
      const nowMs = Date.now();
      const from = tz ? tz.level : zoom;
      const dt = tz ? Math.min(1, Math.max(0.05, (nowMs - tz.at) / 1000)) : 0.05;
      const step = TURN_ZOOM_RAMP_PER_SEC * dt;
      let level = from;
      if (level < target) level = Math.min(target, level + step);
      else if (level > target) level = Math.max(target, level - step);
      if (!inTurn && level <= zoom + 0.01) {
        turnZoomRef.current = null;
      } else {
        turnZoomRef.current = { level, at: nowMs };
        zoom = Math.max(zoom, level);
      }
    }
    // Approach / arrival close-up (phase 2): under 10 mph the
    // last stretch feels CLOSE, like the old app at its best;
    // on arrival the camera settles in tight on the rig.
    if (navigating && speed < 10) zoom = Math.max(zoom, 16.2);
    if (nav.status === 'arrived') zoom = Math.max(zoom, 17.2);
    // REROUTE ZOOM-OUT (Austin's ruling, Dec 31, 2026;
    // SlimBarZoom, Jan 1, 2027): while off route /
    // rerouting, the camera pulls OUT to the wide
    // REROUTE_ZOOM_LEVEL so he can see the road options
    // ahead; back on route the cap lets go and the
    // normal zoom above resumes. A CAP on the computed
    // zoom, ramped out and back at the turn zoom's pace
    // — never a jump. It sits below the turn zoom and
    // the approach close-up (a reroute mid-maneuver
    // shows the wide picture, per the ruling) and above
    // the pinch hold: the driver's own zoom still wins
    // over all of it.
    const rz = rerouteZoomRef.current;
    const offRouteNow = navigating && nav.offRoute;
    if (offRouteNow || rz) {
      const target = offRouteNow ? REROUTE_ZOOM_LEVEL : zoom;
      const nowMs = Date.now();
      const from = rz ? rz.level : zoom;
      const dt = rz ? Math.min(1, Math.max(0.05, (nowMs - rz.at) / 1000)) : 0.05;
      const step = TURN_ZOOM_RAMP_PER_SEC * dt;
      let level = from;
      if (level < target) level = Math.min(target, level + step);
      else if (level > target) level = Math.max(target, level - step);
      if (!offRouteNow && level >= zoom - 0.01) {
        rerouteZoomRef.current = null;
      } else {
        rerouteZoomRef.current = { level, at: nowMs };
        zoom = Math.min(zoom, level);
      }
    }
    // Pinch hold: the driver's zoom wins for a full minute.
    const uz = userZoomRef.current;
    if (uz && Date.now() < uz.until) zoom = uz.zoom;
    else if (uz) userZoomRef.current = null;
    // CLOSER ZOOM (push-and-hold step, Dec 27, 2026): the
    // cap is 19.8, up from 17.8 — Austin at max zoom on
    // the wrecker (Dec 27, 4:48 PM CT): "Can we get
    // closer someway?" Both displays' own caps rose with
    // it (MapLibre Camera maxZoom 20 below; Google
    // maxZoomLevel 20 in GoogleMapView), and the stream
    // keeps its standing 0.2 margin under the display
    // cap, the same relation 17.8 had to 18. Only how
    // close the camera may go changed — the truck art is
    // NOT resized (truck size is closed, Dec 26).
    zoom = Math.max(11.5, Math.min(19.8, zoom));
    // FACING FIX: the follow camera holds the map at his
    // facing ALWAYS — rolling (course-up, as the heading-up
    // step set it) AND stopped/idle, where the facing is
    // the phone's compass. Before this step the idle camera
    // forced bearing 0 (north-up), so a parked truck sat
    // sideways to the way he faces; now the truck sits in
    // front of him, pointing up, like a compass — his rule
    // (Dec 25, 2026, 1:53 PM CT). A pan still drops the
    // follow (the effect returns early above) and the last
    // commanded bearing stands until Resume.
    // COMPASS BUTTON: while the north-up lock is on, the
    // commanded bearing is 0 whatever his facing is — the
    // map holds north-up and the rig rotates on it (its
    // drawn rotation is facing minus camBearing, so it
    // stays glued to the road as drawn). Releasing the
    // lock returns the stream to his facing on the next
    // command.
    // LANDSCAPE (FIX step, Dec 28, 2026): this line is
    // the whole landscape rule — sideways, the commanded
    // bearing is still his facing, so the map turns with
    // the truck and the driving direction faces up the
    // wide screen, rig pointing up, road ahead above.
    // The north-up lock above still wins when he has
    // locked it, in either shape.
    const bearing = northLock ? 0 : display.bearing;
    const prev = cmdRef.current;
    const zoomDelta = Math.abs(zoom - prev.zoom);
    const bearingDelta = headingDeltaDeg(bearing, prev.bearing);
    // Soften step: the camera re-aim threshold is 2.5 deg
    // (was 1.5) — sub-deadband creep in the shown facing
    // must not keep re-aiming the whole map (the other
    // half of the shake Austin saw). Real turns clear it
    // in a single update.
    if (zoomDelta < 0.04 && bearingDelta < 2.5 && Date.now() - prev.at < 900) return;
    cmdRef.current = { zoom, bearing, at: Date.now() };
    setSettledZoom(zoom);
    setCamBearing(bearing);
    // LANDSCAPE CENTERING (SlimBarZoomLand, Jan 1, 2027
    // — Austin, 2:08 PM CT: "when I turn my phone
    // sideways the app needs to adjust to a sideways
    // phone"). Sideways, the screen is short: the banner
    // across the top and the bottom stack eat most of
    // it, and the rig — centered on the scene as always —
    // slid under both. In LANDSCAPE ONLY, while
    // navigating, the commanded center shifts along the
    // bearing by the gap between the scene's middle and
    // the FREE BAND's middle (below the measured head
    // block, above the measured bottom stack), so the
    // whole rig sits in the open map between the bars.
    // Portrait takes the old line bit-for-bit: center =
    // the rig's own position, no shift, exactly as
    // shipped — the truck does not move in portrait.
    let centerPos = display.pos;
    if (isLandscape && navigating) {
      const sceneH = sceneHRef.current > 0 ? sceneHRef.current : win.height;
      const bandTop = insets.top + 4 + chromeHeadHRef.current + 6;
      const bandBottom = sceneH - chromeBottomHRef.current - 6;
      if (bandBottom - bandTop >= 110) {
        const wantY = (bandTop + bandBottom) / 2;
        const dyPx = wantY - sceneH / 2;
        const clamped = Math.max(
          -sceneH * 0.22,
          Math.min(sceneH * 0.22, dyPx),
        );
        if (Math.abs(clamped) > 2) {
          centerPos = offsetCoord(
            display.pos,
            bearing,
            clamped * metersPerPixel(zoom, lat),
          );
        }
      }
    }
    // One command stream, two players (step 3): the Google
    // display consumes camCmd; MapLibre plays it natively.
    // Note the pinch hold is already INSIDE this stream —
    // while a hold runs, the computed zoom above IS the
    // driver's held zoom, so no command issued in that
    // minute can override his zoom on either picture.
    setCamCmd({
      lat: centerPos.latitude,
      lng: centerPos.longitude,
      zoom,
      bearing,
      seq: Date.now(),
    });
    if (!googleActive) {
      // Heading-up step: the follow FLIES (animateCamera)
      // instead of easing. The stream carried this same
      // bearing through easeTo since phase 1, yet his
      // Dec 25 field shots show the MapLibre picture
      // sitting north-up with the rig lying across it —
      // the eased camera never turned the map in the
      // field. animateCamera is the move the old app's
      // camera driver proved carries a bearing on his
      // phone (its build #21 root-cause fix and every
      // focus flight since), so the follow rides it now,
      // same 650 ms glide, same center/zoom/bearing.
      cameraRef.current?.flyTo({
        center: [centerPos.longitude, centerPos.latitude],
        zoom,
        bearing,
        duration: 650,
      });
    }
  }, [display, following, nav.maneuver, nav.speedMph, nav.status, nav.offRoute, navigating, settings.bobtail, settings.truckProfile.lengthFt, googleActive, northLock, win.width, win.height]);

  // ---------- gesture bookkeeping ----------
  const onRegion = (e: { nativeEvent: ViewStateChangeEvent }, settled: boolean) => {
    const vs = e.nativeEvent;
    if (!vs.userInteraction) return;
    // Push-and-hold bookkeeping (ADDITIVE — the pinch /
    // pan logic below is untouched): remember the last
    // gesture center, and cancel a COMPOSING hold if the
    // map actually moves under the finger (a drag or a
    // pinch). A stationary hold produces no region
    // events, so a hold in progress never sees this; the
    // 40 m gate rides out projection jitter.
    const gestureCenter: Coord = {
      latitude: vs.center[1],
      longitude: vs.center[0],
    };
    lastCenterRef.current = gestureCenter;
    const composing = holdRef.current;
    if (composing) {
      if (!composing.center) composing.center = gestureCenter;
      else if (haversineM(gestureCenter, composing.center) > 40) {
        if (holdTimerRef.current) {
          clearTimeout(holdTimerRef.current);
          holdTimerRef.current = null;
        }
        holdRef.current = null;
        setHoldSpot((h) => (h && h.phase === 'holding' ? null : h));
      }
    }
    // COMPASS BUTTON (additive, like the hold above): a
    // hand-rotated map reports its real bearing here —
    // the needle, and the truck marker's counter-rotation
    // (facing − camBearing), follow the map he actually
    // turned, not the last commanded bearing. The pinch /
    // pan logic below is untouched.
    if (typeof vs.bearing === 'number') {
      setCamBearing(wrapDeg(vs.bearing));
    }
    const cmd = cmdRef.current;
    if (Math.abs(vs.zoom - cmd.zoom) > 0.2) {
      // A pinch: hold this zoom a full minute (his rule).
      userZoomRef.current = { zoom: vs.zoom, until: Date.now() + 60000 };
      if (settled) setSettledZoom(vs.zoom);
    } else if (display && following) {
      const center: Coord = { latitude: vs.center[1], longitude: vs.center[0] };
      if (haversineM(center, display.pos) > 150) setFollowing(false);
    }
  };

  // Step 3: Google display gestures feed the SAME
  // bookkeeping the MapLibre region events feed — a pinch
  // is a full minute of driver zoom (the hold lives in
  // userZoomRef and the command stream carries it, so the
  // Google picture can't fight it), and a pan past 150 m
  // drops the follow, same as MapLibre. Only GESTURE events
  // are fed in (GoogleMapView passes isGesture through):
  // our own animateCamera moves arrive as non-gestures and
  // are ignored, so programmatic moves never trigger or
  // extend a hold. Zoom is recovered from the region's
  // latitude span — an approximation, close enough for the
  // 0.2 pinch threshold this feeds.
  const onRegionGoogle = (
    region: { latitude: number; longitude: number; latitudeDelta: number },
    isGesture: boolean,
    settled: boolean,
  ) => {
    if (!isGesture) return;
    const zoom = Math.log2(360 / Math.max(region.latitudeDelta, 0.0001));
    onRegion(
      {
        nativeEvent: {
          userInteraction: true,
          zoom,
          center: [region.longitude, region.latitude],
        },
      } as unknown as { nativeEvent: ViewStateChangeEvent },
      settled,
    );
  };

  // ---------- compass button (Dec 27, 2026) ----------
  // Google-style, per Austin's screenshots: tap = the map
  // swings back to north-up. While FOLLOWING, the tap
  // just flips the north-up lock and the command stream
  // above does the swing (and holds bearing 0 until the
  // button is tapped again — course-up does NOT creep
  // back on the next fix). While NOT following (he panned
  // away), engaging the lock flies the camera to north-up
  // on the spot he is looking at; releasing it there
  // changes nothing on screen until Resume, when the
  // stream takes over again unlocked.
  const onCompassTap = () => {
    const next = !northLock;
    setNorthLock(next);
    if (!next || following || !display) return;
    const center = lastCenterRef.current ?? display.pos;
    const zoom = settledZoom;
    cmdRef.current = { zoom, bearing: 0, at: Date.now() };
    setCamBearing(0);
    if (googleActive) {
      setCamCmd({
        lat: center.latitude,
        lng: center.longitude,
        zoom,
        bearing: 0,
        seq: Date.now(),
      });
    } else {
      cameraRef.current?.flyTo({
        center: [center.longitude, center.latitude],
        zoom,
        bearing: 0,
        duration: 650,
      });
    }
  };

  // ---------- traffic lines (kill-switched, 60 s, bounded box) ----------
  const posBucket = nav.pos
    ? `${Math.round(nav.pos.latitude * 10)}:${Math.round(nav.pos.longitude * 10)}`
    : '';
  useEffect(() => {
    if (!settings.trafficLines) return;
    const key = hereKey();
    if (!key || !nav.pos) return;
    let live = true;
    const load = async () => {
      const p = nav.pos;
      if (!p) return;
      const span = 0.45;
      const r = await fetchHereTrafficFlow({
        apiKey: key,
        bbox: {
          west: p.longitude - span,
          south: p.latitude - span,
          east: p.longitude + span,
          north: p.latitude + span,
        },
        timeoutMs: 15000,
      });
      if (live && r.ok) setTrafficSegs(r.segments);
    };
    void load();
    const t = setInterval(load, 60000);
    return () => {
      live = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.trafficLines, posBucket]);

  // ---------- weather radar (kill-switched; animation cycles frames) ----------
  useEffect(() => {
    if (!settings.radarOverlay) return;
    let live = true;
    const load = async () => {
      try {
        const resp = await fetch('https://api.rainviewer.com/public/weather-maps.json');
        const j = (await resp.json()) as {
          radar?: { past?: { path?: string }[]; nowcast?: { path?: string }[] };
        };
        const frames = [...(j.radar?.past ?? []), ...(j.radar?.nowcast ?? [])]
          .map((f) => f.path ?? '')
          .filter(Boolean);
        if (live && frames.length) {
          setRadarFrames(frames);
          setRadarIdx(frames.length - 1);
        }
      } catch {}
    };
    void load();
    const t = setInterval(load, 10 * 60 * 1000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [settings.radarOverlay]);

  useEffect(() => {
    if (!settings.animatedWeather || radarFrames.length < 2) return;
    const t = setInterval(
      () => setRadarIdx((i) => (i + 1) % radarFrames.length),
      900,
    );
    return () => clearInterval(t);
  }, [settings.animatedWeather, radarFrames]);

  // ---------- banner arrow brightness (fifth wheel step,
  // Dec 26, 2026) ----------
  // The banner arrow used to BLINK inside a mile (450 ms
  // on/off). Austin (Dec 26, 2026, 1:13 PM CT): stop the
  // blinking — the arrow stays lit and its BRIGHTNESS
  // ramps with the distance to the turn instead: faded
  // far out, brighter as he closes in, full bright at
  // the turn (constants/geo bannerArrowOpacity: full
  // inside 0.1 mi, fading to 0.35 at 2.0 mi). The green
  // tone still owns the last mile (the old blink window);
  // beyond it the arrow is the steady white one, faded
  // by the same ramp. NavChrome reads both off the nav
  // snapshot — no blink state survives anywhere.

  // ---------- turn signals ON THE RIG (signals step) ----------
  // Side + window from the ONE nav snapshot. Every left-
  // family kind signals left, every right-family kind right;
  // a U-turn signals LEFT (the lamps can only pick a side,
  // and a U-turn starts as a hard left). Roundabout gets no
  // signal — its kind carries no exit side. The window is
  // his speed rule, UPDATED by the heading-up step (Austin,
  // Dec 25, 2026, 10:59 AM CT: "At .04 turn on turn signal
  // and sound at 45mph or faster and .02 and 45mph or
  // slower") — 0.4 mi when speed is 45 mph or faster,
  // 0.2 mi when it is slower; at exactly 45 the faster
  // rule owns it ("45mph or faster"). This supersedes the
  // signals step's 0.5 / 0.2.
  const signalSide: 'left' | 'right' | null = (() => {
    if (!navigating || !nav.maneuver) return null;
    const k = nav.maneuver.kind;
    const side =
      k === 'left' ||
      k === 'slight-left' ||
      k === 'sharp-left' ||
      k === 'merge-left' ||
      k === 'uturn'
        ? ('left' as const)
        : k === 'right' ||
            k === 'slight-right' ||
            k === 'sharp-right' ||
            k === 'merge-right'
          ? ('right' as const)
          : null;
    if (!side) return null;
    const thresholdMi = nav.speedMph >= 45 ? 0.4 : 0.2;
    return nav.maneuver.distanceMi <= thresholdMi ? side : null;
  })();
  // The blink speeds up IN STEPS as the
  // turn gets closer (routefix step, Austin, Dec 25, 2026,
  // 1:45 PM CT — replaces the heading-up step's single
  // jump inside 0.1 mi): normal pace (425 ms toggles)
  // at distance, ~320 ms inside 0.3 mi, ~260 ms inside
  // 0.2 mi, fastest ~213 ms inside 0.1 mi (the existing
  // top speed). Gradual steps, not one jump. (Until the
  // push-and-hold step a click shared this pace; the
  // click is gone — Dec 27, 2026 — and the steps below
  // now drive the lamps alone.)
  const signalPaceMs =
    signalSide == null || nav.maneuver == null
      ? 425
      : nav.maneuver.distanceMi <= 0.1
        ? 213
        : nav.maneuver.distanceMi <= 0.2
          ? 260
          : nav.maneuver.distanceMi <= 0.3
            ? 320
            : 425;
  // SEQUENTIAL TURN SIGNALS (facing fix step; Austin
  // approved the preview Dec 25, 2026, 2:05 PM CT —
  // turn-signal-sequence.mp4): on the turning side, the
  // rig's three rear lamps chase 1-2-3 sweeping OUTWARD
  // (the lamp nearest the middle first, the far-outside
  // lamp last; all three lit at the sweep's end, then
  // off, and the sweep repeats). The middle rear lights
  // never join. The step machine runs FOUR sub-steps per
  // cycle — lamp 1 · lamps 1+2 · lamps 1+2+3 · all off —
  // each sub-step half the shared pace, so a full sweep
  // cycle is 2 × signalPaceMs: the same 0.85 s period at
  // distance the blink always had, stepping faster as
  // the turn nears (item above). The sequence is SILENT
  // since the push-and-hold step (Dec 27, 2026): the
  // tick/tock that used to ride these steps is REMOVED
  // at Austin's ruling ("leave the light on but the turn
  // signal noise only make a chime sound at the turn") —
  // the lamp steps, their pace, and their order are
  // exactly what they were; only the sound calls are
  // gone. The turn's only sound now is chime #21, after
  // the spoken instruction (constants/navStore.ts).
  // TURN SIGNALS ONLY — the hazards below keep their own
  // all-together flash; the sequence never touches them.
  const [signalStep, setSignalStep] = useState(0);
  useEffect(() => {
    if (!signalSide) return;
    let step = 0;
    const t = setInterval(
      () => {
        step = (step + 1) % 4;
        setSignalStep(step);
      },
      Math.max(60, Math.round(signalPaceMs / 2)),
    );
    return () => clearInterval(t);
  }, [signalSide, signalPaceMs]);

  // ---------- AUTO 4-WAYS when stopped (art + 4-ways step;
  // rendering redone by the routefix step) ----------
  // Austin, Dec 25, 2026, 12:17 PM CT: "4-ways come on by
  // themselves when I stop" — and the approved preview
  // (four-ways-new-truck.mp4; Dec 25, 12:21 PM: "Nice. Add
  // to all trucks and flash when truck stops"). When his
  // speed is at/near zero, the rig's hazards flash on their
  // own, in sync at the signal pace (425 ms toggles =
  // 0.85 s period), brightening only — never a darkening
  // overlay on the truck (his 12:18 PM catch on the
  // preview: "why the dark on back when lights off" — the
  // dark came from dimming, so the app brightens only).
  // WHAT flashes is the routefix redo (see TruckMarker):
  // the rig's own painted rear lights via its per-rig
  // lamp layer + the green arrows — the drawn-circle
  // version was rejected. They stop the moment he rolls
  // again. A live turn signal owns the lamps while
  // it is active, so the hazards yield to it.
  const hazardActive = display != null && nav.speedMph < 1;
  const [hazardOn, setHazardOn] = useState(true);
  useEffect(() => {
    if (!hazardActive) return;
    const t = setInterval(() => setHazardOn((b) => !b), 425);
    return () => clearInterval(t);
  }, [hazardActive]);
  const hazards = hazardActive && hazardOn && !signalSide;

  // ---------- EXHAUST SMOKE (art + 4-ways step;
  // re-ruled by the SMOKE SPEC step, Dec 30, 2026) ----------
  // The original step (Dec 25, 2026: "do the trucks
  // smoke?" — "Add smoke to the next build") ran the
  // puffs CONTINUOUSLY: a 0.3 idle baseline plus a speed
  // term, heavier when he got on it. Austin's final
  // ruling (Dec 30, 2026) replaces the timing outright:
  // "Make em smoke when start driving." The puffs now
  // fire ONLY on pull-away — rolling off from a stop, or
  // getting on it from a slow roll — as one burst that
  // bleeds off over ~3 seconds. Parked: no smoke. Steady
  // cruise: no smoke, however fast. The level below is
  // that burst (1 at the trigger, 0 when it has bled
  // off); TruckMarker renders nothing at 0. Which rigs
  // smoke, in which of his two approved tones, lives in
  // constants/vehicles (truckSmokeTone / truckStackTips).
  const prevSpeedRef = useRef(nav.speedMph);
  const smokeBurstRef = useRef(0);
  const [smokeLevel, setSmokeLevel] = useState(0);
  useEffect(() => {
    const prev = prevSpeedRef.current;
    if (
      (prev < 1 && nav.speedMph >= 2) ||
      (prev < 12 && nav.speedMph - prev > 3)
    ) {
      smokeBurstRef.current = 1;
      setSmokeLevel(1);
    }
    prevSpeedRef.current = nav.speedMph;
  }, [nav.speedMph]);
  useEffect(() => {
    if (smokeLevel <= 0) return;
    const t = setInterval(() => {
      smokeBurstRef.current = Math.max(0, smokeBurstRef.current - 0.1);
      setSmokeLevel(smokeBurstRef.current);
    }, 300);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smokeLevel > 0]);

  // SIMPLE step: the idle WEIGH chip's nearest-station
  // refresh went with the chip (removed above) — nothing
  // reads an idle weigh distance any more.

  // ---------- search ----------
  const runSearch = async (text: string) => {
    const seq = ++searchSeq.current;
    setQuery(text);
    if (text.trim().length < 3) {
      setResults([]);
      return;
    }
    setSearching(true);
    const found = await searchPlaces(text, nav.pos ?? undefined).catch(() => []);
    if (seq !== searchSeq.current) return;
    setSearching(false);
    setResults(found);
    setSearchMsg(found.length ? null : 'No places found — check the spelling.');
  };

  const pickPlace = (place: PlaceResult) => {
    Keyboard.dismiss();
    try {
      ExpoSpeechRecognitionModule.abort();
    } catch {}
    setListening(false);
    setResults([]);
    setQuery('');
    setFollowing(true);
    void planTrip(place);
  };

  // ---------- push-and-hold (push-and-hold step) ----------
  // Both displays feed the SAME handler (MapLibre's
  // onLongPress below; Google's through GoogleMapView's
  // onLongPress prop). The native press starts the
  // composed hold; the timer completes it ~500 ms later
  // (~1 s total, Austin's timing). The card's two
  // buttons are the whole interaction after that.
  const startHold = (coord: Coord) => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    setPinCard(null);
    holdRef.current = { coord, center: lastCenterRef.current };
    setHoldSpot({ coord, phase: 'holding' });
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      holdRef.current = null;
      setHoldSpot((h) =>
        h && h.coord === coord ? { coord, phase: 'card' } : h,
      );
    }, 500);
  };

  const dismissHoldCard = () => setHoldSpot(null);

  // "Navigate here": the pressed spot becomes the
  // destination through the SAME entry a search pick
  // uses (planTrip — it replans from the current
  // position mid-trip, and the route-choice flow
  // downstream is the app's normal one).
  const navigateToCoord = (coord: Coord, name = 'Dropped pin', detail = '') => {
    setHoldSpot(null);
    setPinCard(null);
    setFollowing(true);
    void planTrip({
      id: `hold-${coord.latitude.toFixed(6)}-${coord.longitude.toFixed(6)}`,
      name,
      detail,
      latitude: coord.latitude,
      longitude: coord.longitude,
    });
  };

  // "Pin this spot": the pin lands named "Dropped pin"
  // and takes on the place's real name when the reverse
  // geocode lands (best-effort — offline it just keeps
  // the plain name). It persists until he routes to it
  // or removes it (constants/savedPins).
  const pinSpot = (coord: Coord) => {
    const pin = addSavedPin({
      name: 'Dropped pin',
      detail: '',
      latitude: coord.latitude,
      longitude: coord.longitude,
    });
    setHoldSpot(null);
    void reverseGeocode(coord)
      .then((r) => {
        if (r) renameSavedPin(pin.id, r.name, r.detail);
      })
      .catch(() => {});
  };

  const onPinTap = (pin: SavedPin) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdRef.current = null;
    setHoldSpot(null);
    setPinCard(pin);
  };

  // Routing to a saved pin CONSUMES it (Austin's rule:
  // a pin stays until he routes to it or clears it) and
  // goes through the same planTrip entry, carrying the
  // pin's real name.
  const routeToPin = (pin: SavedPin) => {
    removeSavedPin(pin.id);
    navigateToCoord(
      { latitude: pin.latitude, longitude: pin.longitude },
      pin.name,
      pin.detail,
    );
  };

  const removePin = (pin: SavedPin) => {
    removeSavedPin(pin.id);
    setPinCard(null);
  };

  // ---------- speak-the-address (step 1) ----------
  // The speaker button beside Home runs the DEVICE speech
  // recognizer: words land in the search box as they're
  // spoken (interim), the final words run the same search a
  // typed address runs, and picking a result routes exactly
  // like typed entry. The microphone permission is asked at
  // first tap — the ask itself carries the plain-words
  // reason from app.json ("so you can say a destination out
  // loud instead of typing it"). Every failure is spoken
  // AND shown in plain words; typing always still works —
  // voice is never a dead end. (speak() itself honors the
  // voice switches, so a muted app shows the words only.)
  useSpeechRecognitionEvent('result', (ev) => {
    const t = ev.results?.[0]?.transcript?.trim() ?? '';
    if (!t) return;
    if (ev.isFinal) {
      setListening(false);
      void runSearch(t);
    } else {
      setQuery(t);
    }
  });
  useSpeechRecognitionEvent('error', (ev) => {
    setListening(false);
    if (ev.error === 'aborted') return;
    const msg =
      ev.error === 'not-allowed'
        ? "The microphone is off for Hammer Lane — you can turn it on in your phone's app settings, or just type the address."
        : ev.error === 'no-speech' || ev.error === 'speech-timeout'
          ? "Didn't hear an address — tap the speaker and try again, or type it."
          : "Voice didn't work that time — tap the speaker to try again, or type it.";
    setSearchMsg(msg);
    speak(msg);
  });
  useSpeechRecognitionEvent('end', () => setListening(false));

  const startVoice = async () => {
    if (listening) {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {}
      return;
    }
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        const msg = "This phone can't take spoken addresses — type it instead.";
        setSearchMsg(msg);
        speak(msg);
        return;
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        const msg =
          "The microphone is off for Hammer Lane — you can turn it on in your phone's app settings, or just type the address.";
        setSearchMsg(msg);
        speak(msg);
        return;
      }
      setSearchMsg(null);
      ExpoSpeechRecognitionModule.start({
        lang: settings.speechLanguage,
        interimResults: true,
        continuous: false,
      });
      setListening(true);
    } catch {
      const msg = "Voice didn't start — type the address instead.";
      setSearchMsg(msg);
      speak(msg);
    }
  };

  const goHome = async () => {
    setSearching(true);
    const found = await searchPlaces(settings.homeAddress, nav.pos ?? undefined).catch(
      () => [],
    );
    setSearching(false);
    if (found[0]) pickPlace({ ...found[0], name: settings.homeLabel });
    else setSearchMsg('Could not find the home address.');
  };

  // ---------- map style ----------
  const radarPath = radarFrames.length
    ? radarFrames[Math.min(radarIdx, radarFrames.length - 1)]
    : null;
  // TWITCH step (Dec 28, 2026): the style is the BASE
  // style only — the radar frame is NO LONGER baked in.
  // The old memo wrapped the base in withRadar() whenever
  // a radar frame was showing, so every 900 ms animation
  // tick (and every 10-minute frame reload) produced a
  // new style object; the native MapLibre view reloads
  // the ENTIRE style on any style change — every base
  // tile, satellite included, dropped and re-faded on
  // the radar's cadence. Austin's Simple-build catch:
  // the satellite image "twitching, fade a little and
  // repeat" (radar overlay + animated weather are both
  // default-on, so the cycle ran out of the box). The
  // base styles are module-level constants, so this memo
  // now returns a stable object whose JSON only changes
  // when the driver actually switches base or night
  // falls. The radar itself mounts below as a
  // RasterSource child, where a frame change updates
  // only that source.
  const mapStyle = useMemo(
    () =>
      baseStyle(
        settings.mapDisplay === 'satellite'
          ? 'satellite'
          : settings.mapDisplay === 'terrain'
            ? 'terrain'
            : 'map',
        night,
      ),
    [settings.mapDisplay, night],
  ) as any;

  // ---------- route line features ----------
  const segBucket = display ? Math.floor(display.segIdx / 4) : 0;
  const routeFeatures = useMemo(() => {
    if (!nav.route || !display) return null;
    const coords = nav.route.coords;
    const idx = Math.min(display.segIdx + 1, coords.length - 1);
    const driven = coords.slice(0, idx + 1);
    const remaining = [display.pos, ...coords.slice(idx + 1)];
    const colors = routeSegmentColors(settings.routeColor);
    const features: Record<string, unknown>[] = [];
    if (driven.length > 1) {
      features.push({
        type: 'Feature',
        properties: { kind: 'driven' },
        geometry: {
          type: 'LineString',
          coordinates: driven.map((c) => [c.longitude, c.latitude]),
        },
      });
    }
    if (colors.length === 1) {
      features.push({
        type: 'Feature',
        properties: { kind: 'main', color: colors[0] },
        geometry: {
          type: 'LineString',
          coordinates: remaining.map((c) => [c.longitude, c.latitude]),
        },
      });
    } else {
      // Segmented picks (rainbow / tight color pairs): chunk
      // the remaining line by along-distance so the pairs
      // ride tight, the way he approved them.
      const cum = nav.route.cum;
      const startAlong = cum[idx] ?? 0;
      const CHUNK_M = 129; // ~0.08 mi
      let chunkStart = 0;
      let colorIdx = Math.floor(startAlong / CHUNK_M) % colors.length;
      for (let i = 1; i < remaining.length; i++) {
        const along = (cum[idx + i] ?? startAlong) - startAlong;
        if (along - chunkStart * CHUNK_M >= CHUNK_M || i === remaining.length - 1) {
          const slice = remaining.slice(chunkStart === 0 ? 0 : chunkStart, i + 1);
          if (slice.length > 1) {
            features.push({
              type: 'Feature',
              properties: { kind: 'main', color: colors[colorIdx % colors.length] },
              geometry: {
                type: 'LineString',
                coordinates: slice.map((c) => [c.longitude, c.latitude]),
              },
            });
          }
          chunkStart = i;
          colorIdx++;
        }
      }
    }
    return { type: 'FeatureCollection', features };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.route, segBucket, settings.routeColor, theme]);

  // ---------- route choice lines (choosing state) ----------
  // ROUTE SHEET step (Austin, Dec 25, 2026, 1:49 AM CT):
  // while the driver is picking, EVERY alternative draws on
  // the map — the first (fastest) at full strength in his
  // picked route color, the rest dimmer — so he can see
  // where each road goes before he taps. Same feature shape
  // as the driving line, so both displays render it.
  const chooseFeatures = useMemo(() => {
    if (nav.status !== 'choosing' || !nav.routeOptions.length) return null;
    const mainColor = routeSegmentColors(settings.routeColor)[0];
    return {
      type: 'FeatureCollection',
      features: nav.routeOptions
        .filter((o) => o.coords.length > 1)
        .map((opt, i) => ({
          type: 'Feature',
          properties:
            i === 0
              ? { kind: 'main', color: mainColor }
              : { kind: 'alt', color: '#C9CEDA' },
          geometry: {
            type: 'LineString',
            coordinates: opt.coords.map((c) => [c.longitude, c.latitude]),
          },
        })),
    };
  }, [nav.status, nav.routeOptions, settings.routeColor]);

  const trafficFeatures = useMemo(() => {
    if (!settings.trafficLines || !trafficSegs.length) return null;
    return {
      type: 'FeatureCollection',
      features: trafficSegs.map((s) => ({
        type: 'Feature',
        properties: { color: s.color },
        geometry: {
          type: 'LineString',
          coordinates: s.coords.map((c) => [c.longitude, c.latitude]),
        },
      })),
    };
  }, [trafficSegs, settings.trafficLines]) as any;

  const trailFeatures = useMemo(() => {
    if (!settings.drivenTrail || nav.trail.length < 2) return null;
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: nav.trail.map((c) => [c.longitude, c.latitude]),
          },
        },
      ],
    };
  }, [settings.drivenTrail, nav.trail]) as any;

  const stopsFeatures = useMemo(() => {
    if (!settings.poiBadges || !nav.stopsAhead.length) return null;
    return {
      type: 'FeatureCollection',
      features: nav.stopsAhead.map((a) => ({
        type: 'Feature',
        properties: { name: a.stop.name },
        geometry: {
          type: 'Point',
          coordinates: [a.stop.longitude, a.stop.latitude],
        },
      })),
    };
  }, [settings.poiBadges, nav.stopsAhead]) as any;

  // COMPASS BUTTON VISIBILITY (Dec 27, 2026 — unchanged
  // from the button's first build): hidden while the
  // route sheet is choosing or the push-and-hold / pin
  // card is up — those own the screen then. The button
  // moved top-left this build (see the stacks below);
  // WHEN it shows did not change.
  const compassBtnVisible =
    nav.status !== 'choosing' &&
    !(holdSpot && holdSpot.phase === 'card') &&
    !pinCard;

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        // LANDSCAPE (SlimBarZoomLand, Jan 1, 2027): the
        // scene's own height, for the camera's free-band
        // centering when sideways. A ref — no re-render.
        sceneHRef.current = Math.round(e.nativeEvent.layout.height);
      }}
      onTouchStart={() => {
        // MERGED BOTTOM BAR (SlimBarZoomLand, Jan 1,
        // 2027): every touch on this screen pokes the
        // merged bar awake and restarts its 5-second
        // hide timer (the tab bar runs the timer off
        // this stamp). Observing only — the touch still
        // belongs to whatever was touched.
        pokeChrome();
      }}>
      {googleActive ? (
        <GoogleMapView
          theme={theme}
          night={night}
          camCmd={camCmd}
          displayPos={display?.pos ?? null}
          routeFeatures={(routeFeatures ?? chooseFeatures) as never}
          trafficSegs={settings.trafficLines ? trafficSegs : []}
          trail={settings.drivenTrail ? nav.trail : []}
          stopsAhead={nav.stopsAhead}
          showStops={settings.poiBadges}
          navigating={navigating}
          radarPath={radarPath}
          radarOn={settings.radarOverlay}
          destPos={nav.destination}
          destNode={
            <View style={[styles.destPin, { backgroundColor: theme.accent }]}>
              <View style={styles.destPinHole} />
            </View>
          }
          truckNode={
            display ? (
              <TruckMarker
                make={make}
                bobtail={settings.bobtail}
                bearing={display.bearing}
                trailerBearing={display.trailerBearing}
                mapHeading={camBearing}
                zoom={settledZoom}
                rigFt={settings.truckProfile.lengthFt}
                night={night}
                signalSide={signalSide}
                signalStep={signalStep}
                hazards={hazards}
                strobeOn={hazardActive && !signalSide}
                sitting={hazardActive}
                smokeLevel={smokeLevel}
              />
            ) : null
          }
          onRegion={onRegionGoogle}
          onLongPress={startHold}
          savedPins={savedPins}
          pendingCoord={holdSpot ? holdSpot.coord : null}
          onPinPress={onPinTap}
          onCameraHeading={(deg) => setCamBearing(wrapDeg(deg))}
        />
      ) : (
      <MapLibreMap
        style={StyleSheet.absoluteFill}
        mapStyle={mapStyle}
        logo={false}
        attribution={false}
        compass={false}
        touchRotate
        onLongPress={(e) =>
          startHold({
            latitude: e.nativeEvent.lngLat[1],
            longitude: e.nativeEvent.lngLat[0],
          })
        }
        onRegionIsChanging={(e) => onRegion(e, false)}
        onRegionDidChange={(e) => onRegion(e, true)}>
        <Camera
          ref={cameraRef}
          maxZoom={20}
          minZoom={3}
          initialViewState={INITIAL_VIEW}
        />
        {/* TWITCH step (Dec 28, 2026): the RainViewer
            radar as a component source — the FIRST child,
            so it draws above the style's own layers (the
            stacking it had as the style's last layer) and
            below every other component source (trail,
            traffic, route, pins render over it, as
            before). A frame change now updates ONLY this
            source's tiles; the base style — and its
            satellite tiles — never reload. Same tile
            template, size, overzoom cap and opacity the
            style-baked radar carried; fade duration 0 so
            a frame swap draws at once instead of washing
            in. The Google display keeps its own radar
            props, untouched. */}
        {settings.radarOverlay && radarPath ? (
          <RasterSource
            id="radar"
            tiles={[
              `https://tilecache.rainviewer.com${radarPath}/256/{z}/{x}/{y}/2/1_1.png`,
            ]}
            tileSize={256}
            maxzoom={7}>
            <Layer
              id="radar"
              type="raster"
              paint={{ 'raster-opacity': 0.55, 'raster-fade-duration': 0 }}
            />
          </RasterSource>
        ) : null}
        {trailFeatures ? (
          <GeoJSONSource id="trail" data={trailFeatures}>
            <Layer
              id="trailLine"
              type="line"
              paint={{
                'line-color': '#9AA3AD',
                'line-width': 4,
                'line-opacity': 0.55,
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
          </GeoJSONSource>
        ) : null}
        {trafficFeatures ? (
          <GeoJSONSource id="traffic" data={trafficFeatures}>
            <Layer
              id="trafficLine"
              type="line"
              paint={{
                'line-color': ['get', 'color'],
                'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4, 14, 7, 17, 11],
                'line-opacity': 0.85,
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
          </GeoJSONSource>
        ) : null}
        {routeFeatures ? (
          <GeoJSONSource id="route" data={routeFeatures as never}>
            <Layer
              id="routeCasing"
              type="line"
              paint={{
                'line-color': theme.routeLineCasing,
                'line-width': ['interpolate', ['linear'], ['zoom'], 10, 9, 14, 13, 17, 17],
                'line-opacity': 0.9,
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
            <Layer
              id="routeDriven"
              type="line"
              filter={['==', ['get', 'kind'], 'driven']}
              paint={{ 'line-color': '#8A8F98', 'line-width': 6, 'line-opacity': 0.9 }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
            <Layer
              id="routeMain"
              type="line"
              filter={['==', ['get', 'kind'], 'main']}
              paint={{
                'line-color': ['get', 'color'],
                'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 14, 9, 17, 13],
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
          </GeoJSONSource>
        ) : null}
        {chooseFeatures ? (
          <GeoJSONSource id="chooseRoutes" data={chooseFeatures as never}>
            <Layer
              id="chooseCasing"
              type="line"
              paint={{
                'line-color': theme.routeLineCasing,
                'line-width': ['interpolate', ['linear'], ['zoom'], 10, 9, 14, 13, 17, 17],
                'line-opacity': 0.9,
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
            <Layer
              id="chooseAlt"
              type="line"
              filter={['==', ['get', 'kind'], 'alt']}
              paint={{
                'line-color': ['get', 'color'],
                'line-width': ['interpolate', ['linear'], ['zoom'], 10, 5, 14, 7, 17, 10],
                'line-opacity': 0.55,
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
            <Layer
              id="chooseMain"
              type="line"
              filter={['==', ['get', 'kind'], 'main']}
              paint={{
                'line-color': ['get', 'color'],
                'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 14, 9, 17, 13],
              }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            />
          </GeoJSONSource>
        ) : null}
        {stopsFeatures ? (
          <GeoJSONSource id="stopsDots" data={stopsFeatures}>
            <Layer
              id="stopsDotsLayer"
              type="circle"
              paint={{
                'circle-radius': 7,
                'circle-color': theme.accent,
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 2,
              }}
            />
          </GeoJSONSource>
        ) : null}
        {nav.destination && navigating ? (
          <Marker
            lngLat={[nav.destination.longitude, nav.destination.latitude]}
            anchor="bottom">
            <View style={[styles.destPin, { backgroundColor: theme.accent }]}>
              <View style={styles.destPinHole} />
            </View>
          </Marker>
        ) : null}
        {/* Push-and-hold: the pressed spot shows while the
            hold composes and while its card is up, so he
            sees exactly what he pressed. */}
        {holdSpot ? (
          <Marker
            lngLat={[holdSpot.coord.longitude, holdSpot.coord.latitude]}
            anchor="center">
            <View style={[styles.holdDot, { borderColor: theme.accent }]} />
          </Marker>
        ) : null}
        {/* Saved pins (push-and-hold): navy discs, set
            apart from the orange destination pin; a tap
            opens the pin's card (Route / Remove). */}
        {savedPins.map((p) => (
          <Marker
            key={p.id}
            lngLat={[p.longitude, p.latitude]}
            anchor="center">
            <Pressable onPress={() => onPinTap(p)} hitSlop={12}>
              <View style={styles.savedPin}>
                <View style={styles.savedPinDot} />
              </View>
            </Pressable>
          </Marker>
        ))}
        {display ? (
          <Marker lngLat={[display.pos.longitude, display.pos.latitude]}>
            <TruckMarker
              make={make}
              bobtail={settings.bobtail}
              bearing={display.bearing}
              trailerBearing={display.trailerBearing}
              mapHeading={camBearing}
              zoom={settledZoom}
              rigFt={settings.truckProfile.lengthFt}
              night={night}
              signalSide={signalSide}
              signalStep={signalStep}
              hazards={hazards}
              strobeOn={hazardActive && !signalSide}
              sitting={hazardActive}
              smokeLevel={smokeLevel}
            />
          </Marker>
        ) : null}
      </MapLibreMap>
      )}

      {/* Night veil: dims the map AND the truck (Style 3 warmth). */}
      {night ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.nightVeil }]}
        />
      ) : null}

      {/* Phase 3: the weather shows the weather — rain or
          snow falling over the map when that's what's
          outside, behind its own switch, native-driven so
          it never touches the driving loop. Chrome below
          renders above it and stays fully readable. */}
      {fxKind ? <WeatherFx kind={fxKind} /> : null}

      {/* CLEAN-TOP step (Austin, Dec 24, 3:36 PM CT): the
          "HAMMER LANE CO" header bar is GONE from the map
          screen entirely — "why do we need Hammer Lane Co
          on the top? Let's just get rid of that too." The
          turn banner (navigating) and the search panel
          (idle) now sit at the very top of the screen,
          where the header used to be. (Step 2's ruling
          stands: no top-right Stops — Stops lives ONLY in
          the bottom tab bar.) */}

      {navigating ? (
        <NavChrome
          nav={nav}
          theme={theme}
          top={insets.top + 4}
          landscape={isLandscape}
          onHeadH={(h) => {
            chromeHeadHRef.current = h;
          }}
          onBottomH={(h) => {
            chromeBottomHRef.current = h;
          }}
          headingDeg={display ? display.bearing : null}
          showCompass={settings.directionLetter}
          camBearingDeg={camBearing}
          northLock={northLock}
          onCompassTap={onCompassTap}
          showButton={compassBtnVisible}
          addrLine={addrLine}
        />
      ) : (
        <SearchPanel
          nav={nav}
          theme={theme}
          top={insets.top + 4}
          query={query}
          results={results}
          searching={searching}
          searchMsg={searchMsg}
          onQuery={runSearch}
          onPick={pickPlace}
          onHome={goHome}
          listening={listening}
          onVoice={startVoice}
          onCardHeight={(h) => {
            // Route sheet step: while choosing there is no
            // top card at all (the picker is the bottom
            // sheet), so the idle stack keys off a zero card
            // height and hangs at the very top.
            const eff = nav.status === 'choosing' ? 0 : h;
            if ((eff > 0 || nav.status === 'choosing') && Math.abs(eff - panelH) > 1)
              setPanelH(eff);
          }}
        />
      )}

      {/* ROUTE SHEET step: while choosing, the slim sheet
          sits across the bottom, above the tab bar, and the
          map stays open above it. SHEET FIX step (Austin,
          Dec 25, 2026, 6:38 AM CT: "I would like it to be
          on the bottom"): the first sheet build offset the
          panel by the tab bar's FULL height (58 + inset +
          8) — but the tab bar is laid out BELOW this
          screen, not over it, so this screen's bottom edge
          already IS the tab bar's top edge, and the offset
          double-counted the bar: his 6:37 AM field shot
          showed the sheet floating ~120 dp up the screen.
          The offset is now just the sheet's own 8 dp
          margin, matching its side margins — the panel
          sits directly on top of the Map/Stops/More bar,
          flush like his approved mockup. */}
      {nav.status === 'choosing' ? (
        <RouteSheet
          nav={nav}
          theme={theme}
          bottom={8}
          onChoose={chooseRoute}
          onCancelChoose={cancelChoosing}
        />
      ) : null}

      {/* PUSH-AND-HOLD (push-and-hold step, Dec 27, 2026):
          while the composed hold runs, one calm chip says
          keep holding; when it completes, the card asks
          the old app's two questions — Navigate here /
          Pin this spot — and nothing else. One tap and
          the card is gone. A saved pin's tap opens the
          same card in its Route / Remove form. */}
      {holdSpot && holdSpot.phase === 'holding' ? (
        <View
          pointerEvents="none"
          style={[
            styles.holdChip,
            { backgroundColor: theme.panelTranslucent },
          ]}>
          <Text style={[styles.holdChipText, { color: theme.text }]}>
            Keep holding…
          </Text>
        </View>
      ) : null}

      {holdSpot && holdSpot.phase === 'card' ? (
        <View
          style={[
            styles.pinCard,
            { backgroundColor: theme.panel, borderColor: theme.panelBorder },
          ]}>
          <View style={styles.pinCardHead}>
            <Text style={[styles.pinCardTitle, { color: theme.text }]}>
              Dropped pin
            </Text>
            <Pressable onPress={dismissHoldCard} hitSlop={12}>
              <Text style={[styles.pinCardX, { color: theme.textDim }]}>
                ✕
              </Text>
            </Pressable>
          </View>
          <Pressable
            style={[styles.pinCardBtn, { backgroundColor: theme.accent }]}
            onPress={() => navigateToCoord(holdSpot.coord)}>
            <Text style={styles.pinCardBtnText}>Navigate here</Text>
          </Pressable>
          <Pressable
            style={[
              styles.pinCardBtn,
              styles.pinCardBtnAlt,
              { borderColor: theme.panelBorder },
            ]}
            onPress={() => pinSpot(holdSpot.coord)}>
            <Text style={[styles.pinCardBtnAltText, { color: theme.text }]}>
              Pin this spot
            </Text>
          </Pressable>
        </View>
      ) : null}

      {pinCard ? (
        <View
          style={[
            styles.pinCard,
            { backgroundColor: theme.panel, borderColor: theme.panelBorder },
          ]}>
          <View style={styles.pinCardHead}>
            <View style={styles.pinCardNameWrap}>
              <Text
                style={[styles.pinCardTitle, { color: theme.text }]}
                numberOfLines={1}>
                {pinCard.name}
              </Text>
              {pinCard.detail ? (
                <Text
                  style={[styles.pinCardDetail, { color: theme.textDim }]}
                  numberOfLines={1}>
                  {pinCard.detail}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={() => setPinCard(null)} hitSlop={12}>
              <Text style={[styles.pinCardX, { color: theme.textDim }]}>
                ✕
              </Text>
            </Pressable>
          </View>
          <Pressable
            style={[styles.pinCardBtn, { backgroundColor: theme.accent }]}
            onPress={() => routeToPin(pinCard)}>
            <Text style={styles.pinCardBtnText}>Route to pin</Text>
          </Pressable>
          <Pressable
            style={[
              styles.pinCardBtn,
              styles.pinCardBtnAlt,
              { borderColor: theme.panelBorder },
            ]}
            onPress={() => removePin(pinCard)}>
            <Text style={[styles.pinCardBtnAltText, { color: theme.text }]}>
              Remove pin
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Weather + compass, plain words. While navigating they
          live inside NavChrome's flow stack under the banner
          (phase 2 — no hand-placed tops, no overlaps). While
          idle (step 2) they stack TOP-LEFT under the search
          panel, keyed off its measured height: weather solid
          white on its own line, then the compass row under
          it. COMPASS BUTTON MOVE (Dec 27, 2026, Austin
          9:57–10:02 PM CT, approved mockup
          dial-placement-mockup7): the compass button moved
          from above the nine-dots to THIS row — under the
          weather, at the letter's row, nudged down a
          little — with the direction LETTER immediately to
          its right, side by side ([button] N). The letter
          answers to its own Settings switch ("Direction
          Letter", settings.directionLetter); the button
          has NO on/off (his ruling) and keeps its tap. The
          GPS-weak chip stays bottom-left, where step 1 left
          it. */}
      {!navigating && (nav.weather || display) ? (
        <View
          style={[styles.idleTopStack, { top: insets.top + 4 + panelH + 6 }]}
          pointerEvents="box-none">
          {nav.weather ? (
            <Text style={[styles.weatherPlain, { color: '#FFFFFF' }]}>
              {nav.weather.tempF}° {nav.weather.label}
            </Text>
          ) : null}
          {display && (compassBtnVisible || settings.directionLetter) ? (
            <View style={styles.compassRow}>
              {compassBtnVisible ? (
                <CompassButton
                  bearingDeg={camBearing}
                  locked={northLock}
                  accent={theme.accent}
                  onPress={onCompassTap}
                />
              ) : null}
              {settings.directionLetter ? (
                <Text style={styles.compassPlain}>
                  {compassLabel(display.bearing)}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
      {!navigating && nav.gpsWeak ? (
        <View style={styles.idleStack} pointerEvents="box-none">
          <View
            style={[
              styles.gpsChip,
              { backgroundColor: theme.panelTranslucent },
            ]}>
            <Text style={[styles.gpsText, { color: theme.danger }]}>GPS weak</Text>
          </View>
        </View>
      ) : null}

      {/* SIMPLE step (Dec 28, 2026): the floating WEIGH
          chip is REMOVED from the map entirely (idle and
          navigating) — Austin: it "takes up map screen."
          WEIGH NOTICE (Dec 30, 2026): the Weigh tile the
          chip's distance later rode in NavChrome's bottom
          row is removed too (his final ruling) — a weigh
          station now shows ONLY as the alert-slot notice
          within 5 miles, with the nav store's 5-mile
          voice announcement; the nav store's
          refreshStopsAndWeigh is untouched, so the
          distance feed and next-parking tracking keep
          working. The settings.weighChip field stays in
          the settings blob so old settings still parse. */}

      {/* Nine-dots: navy circle, orange dots (his approved look).
          Heading-up step: the button sits snug in the
          bottom-right corner — bottom 10 — right above the
          tab bar's More end, clear of the End trip pill (his
          approved mockup, "Yes," Dec 25, 2026, 10:57 AM CT).
          Menu-dash step: the button opens the MENU CARD —
          Route, Dash, Steps, Map type, End — built to the
          picture he approved Dec 24 (mockup 7b38a3c1),
          ported from the parked phase 4. SIMPLE step: while
          NAVIGATING the button rises above NavChrome's
          bottom stack (bar + buttons); idle keeps the
          approved bottom 10. TWITCH+SMOKE step: the stack
          shrank 10 dp with the smaller buttons, so the
          navigating rise drops 138 -> 128 with it. */}
      <View style={[styles.dotsWrap, { bottom: navigating ? 128 : 10 }]}>
        <Pressable
          style={[styles.dotsBtn, { backgroundColor: '#0A1E3C' }]}
          onPress={() =>
            setMenuView(menuView === 'closed' ? 'main' : 'closed')
          }>
          <View style={styles.dotsGrid}>
            {Array.from({ length: 9 }).map((_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: '#FF7A1A' }]} />
            ))}
          </View>
        </Pressable>
      </View>

      {menuView !== 'closed' ? (
        <>
          <Pressable
            style={styles.menuScrim}
            onPress={() => setMenuView('closed')}
          />
          <DotsMenu
            view={menuView}
            theme={theme}
            nav={nav}
            settings={settings}
            googleKeyOk={googleMapsKey().length > 0}
            endArmed={confirmEnd}
            onView={setMenuView}
            onClose={() => setMenuView('closed')}
            onDash={() => {
              setMenuView('closed');
              setDashOpen(true);
            }}
            onEnd={() => {
              // The SAME moving-confirm the End trip pill
              // runs (they share the one confirmEnd state):
              // over 3 mph the first tap only arms it.
              if (nav.speedMph > 3 && !confirmEnd) {
                setEndConfirmAction(true);
                setTimeout(() => setEndConfirmAction(false), 4000);
                return;
              }
              setEndConfirmAction(false);
              setMenuView('closed');
              endTrip();
            }}
          />
        </>
      ) : null}

      {dashOpen ? (
        <DashView nav={nav} theme={theme} onClose={() => setDashOpen(false)} />
      ) : null}

      {!following && display ? (
        <Pressable
          style={[styles.resumeBtn, { bottom: 226, backgroundColor: theme.accent }]}
          onPress={() => {
            userZoomRef.current = null;
            setFollowing(true);
          }}>
          <Text style={styles.resumeText}>Resume</Text>
        </Pressable>
      ) : null}

      {/* COMPASS BUTTON (Dec 27, 2026): the button that
          first shipped above the nine-dots MOVED top-left
          this build — it renders inside the weather stacks
          (idle stack above; NavChrome's stack while
          navigating), beside the direction letter. Nothing
          renders it down here any more. */}

      {/* Step 2: the rolling compass TAPE is GONE (Austin:
          "keep it simple — a little N for North"). The
          compass is now one letter under the weather, in
          the stacks above. The tab bar is the very bottom. */}
    </View>
  );
}

// ---------- truck marker ----------

// SMOKE SPEC step (Dec 30, 2026): the stack-rig set that
// used to live here (art + 4-ways step, Dec 25, 2026)
// moved to constants/vehicles and grew by Austin's own
// count — truckSmokeTone names each rig's approved tone
// (7 black, 6 grey) or null for the five stackless rigs
// (cascadia, ram-hotshot, rv, tour-bus, volvo-van), and
// truckStackTips carries each rig's measured stack-tip
// spots. The old set kept both Volvos out; his count
// put stacks on both, and his split names them grey.

function TruckMarker({
  make,
  bobtail,
  bearing,
  trailerBearing,
  mapHeading,
  zoom,
  rigFt,
  night,
  signalSide,
  signalStep,
  hazards,
  strobeOn,
  sitting,
  smokeLevel,
}: {
  make: TruckMake;
  bobtail: boolean;
  bearing: number;
  // Fifth wheel step (Dec 26, 2026): the trailer's own
  // heading from the parent's follow-the-leader model —
  // the trailer unit below is drawn at THIS heading,
  // hinged on the kingpin, while the cab unit draws at
  // `bearing`. Equal to `bearing` whenever the rig does
  // not articulate (bobtail, single units).
  trailerBearing: number;
  // Heading-up step: the camera's last commanded bearing.
  // The marker view itself does NOT turn with the map on
  // either display (MapLibre places it by projection,
  // Google's live-view marker billboards upright), so the
  // rig's drawn rotation is facing minus the map's
  // heading: while the follow camera holds the map at his
  // heading, the difference is zero and the truck points
  // UP; on a north-up picture (idle, or the follow off)
  // the difference is his facing, as before.
  mapHeading: number;
  zoom: number;
  rigFt: number;
  night: boolean;
  signalSide: 'left' | 'right' | null;
  // Facing fix step: the SEQUENCE sub-step (0, 1, 2 = the
  // sweep lighting lamps 1 · 1+2 · 1+2+3 on the turning
  // side; 3 = all off). Replaces the old on/off phase.
  signalStep: number;
  // Art + 4-ways step: the auto 4-ways phase (already
  // gated by the parent: stopped, ON half of the blink,
  // no live turn signal) and the exhaust-smoke level —
  // since the SMOKE SPEC step (Dec 30, 2026) the
  // pull-away burst: 1 at the trigger, bleeding to 0
  // over ~3 s, and 0 (no smoke at all) parked or at a
  // steady cruise.
  hazards: boolean;
  // Facingseq step: the hazard STATE (stopped, hazards
  // engaged, no live turn signal) — drives the wrecker's
  // front light bar cycle, which runs for as long as the
  // hazards run, independent of the blink phase.
  strobeOn: boolean;
  // PRECISE step (Dec 26, 2026): the stopped state (the
  // parent's hazardActive — display up, speed under
  // 1 mph). While sitting, a non-wrecker rig's turn /
  // hazard signal shows INSIDE the mirror instead of on
  // the outside green arrows (Austin's ruling; the
  // wrecker is exempt and Pac-Man has no mirror — see
  // constants/signalDisplay).
  sitting: boolean;
  smokeLevel: number;
}) {
  const rigM = bobtail ? 8.2 : rigFt * 0.3048;
  // Phase 2 size rule — the rig is drawn BIG, on purpose.
  // Phase 1 sized the marker at true ground scale (rigM / mpp),
  // which is only ~11–31 px at driving zooms, so the 84 px
  // floor decided the size and the truck came out a toy at
  // cruise AND at arrival. Now the marker carries a large
  // display size of its own: ~195 dp tall at mid zoom, growing
  // gently as the driver zooms in, never under ~185 dp for a
  // full rig (bobtail scales by its shorter length, floored so
  // the cab alone still reads big). When in doubt, bigger.
  const lenFactor = Math.max(0.6, Math.min(1.15, rigM / 21.95));
  const rigH =
    Math.max(185, Math.min(330, 195 * Math.pow(2, (zoom - 15.5) * 0.3))) *
    lenFactor *
    truckMarkerScale(make);
  const src = Image.resolveAssetSource(truckTopImage(make, bobtail) as never);
  const aspect = src?.width && src?.height ? src.width / src.height : 0.314;
  const rigW = rigH * aspect;
  // POLISH step (Dec 28, 2026): the beams shortened from
  // 1.12× the rig to 0.72× — at the old length they read
  // as long solid grey cones in Austin's 7:25 AM shot.
  // The asset itself was feathered the same step and the
  // drawn opacity dropped (see beamEl) so the pair reads
  // as light, not wedges. Lamp positions/art untouched.
  const beamH = night ? rigH * 0.72 : 0;
  const beamW = beamH * 0.4;
  const cabFrac = 0.16;
  const above = beamH + cabFrac * rigH;
  const below = (1 - cabFrac) * rigH;
  const S = 2 * Math.max(above, below) + 8;
  const truckLeft = (S - rigW) / 2;
  const truckTop = S / 2 - cabFrac * rigH;
  // ---------- turn signals on the rig (signals step;
  // sequence by the facing fix step) ----------
  // All geometry is rig-relative (fractions of the drawn
  // rig box), so the lamps ride the art and rotate with it,
  // on the rig's OWN left/right. The amber marker sits on
  // the trailer side edge at the trailer's midpoint
  // (bobtail: the middle of the cab-alone rig's side) and
  // the green lens arrow beside the cab — the arrow's
  // DRAWING unchanged from the signals step, its SPOT
  // moved in by the mirrors by the soften step (below),
  // lit through the sweep (sub-steps 0–2) and dark on
  // the off sub-step. The TAIL
  // lamps are no longer a drawn circle: the facing fix
  // step's SEQUENTIAL signal (Austin's approved preview,
  // Dec 25, 2026, 2:05 PM CT) lights the rig's OWN three
  // rear lamps on the turning side, per-lamp layers split
  // from the same lens masks as the 4-ways layers (see
  // constants/vehicles truckSeqLampImages), stacked
  // cumulatively — sub-step 0 lights lamp 1 (nearest the
  // middle), sub-step 1 adds lamp 2, sub-step 2 adds
  // lamp 3 (far outside): the 1-2-3 chase sweeping
  // OUTWARD. The middle rear lights never join.
  const sig = signalSide != null && signalStep < 3;
  const sigLeft = signalSide === 'left';
  const seqLamps =
    signalSide != null ? truckSeqLampImages(make, bobtail, signalSide) : null;
  const amberX = truckLeft + (sigLeft ? 0 : rigW);
  const amberY = truckTop + rigH * (bobtail ? 0.52 : 0.58);
  const amberW = Math.max(14, rigW * 0.24);
  const amberH = Math.max(8, rigW * 0.13);
  const arrowSize = Math.max(36, Math.min(66, rigW * 0.9));
  // ---------- arrow spots: tucked in by the MIRRORS
  // (soften step, Dec 25, 2026) ----------
  // Austin (Dec 25, 2026, 4:53 PM CT, re-sending his
  // field screenshot): the arrows keep their look exactly
  // — "Like this but in closer to truck mirror." They used
  // to anchor 3 px off the art CANVAS edge at 7% of the
  // rig's length; the lens glyph also sits inset inside
  // its own square view (its tail edge is at 102/120 of
  // the view on the left arrow, 18/120 on the right, less
  // the bezel), so the VISIBLE arrow floated well out from
  // the truck — worst on rigs whose mirrors sit inboard of
  // the canvas edge. Now the arrow's lens tail sits 2 px
  // outboard of the rig's own mirror tip, centered on the
  // mirror line (per-rig spots measured off the art —
  // constants/vehicles truckMirrorSpot). Same drawing,
  // same size, same blink; only the spot moved. A rig
  // with no measured spot (Pac-Man) keeps the old
  // canvas-edge spot.
  const mirrorSpot = truckMirrorSpot(make, bobtail);
  const ARROW_TAIL_L = 0.879; // left lens tail, fraction of the arrow view
  const ARROW_TAIL_R = 0.121; // right lens tail, fraction of the arrow view
  const ARROW_GAP = 2;
  const arrowLeftL = mirrorSpot
    ? truckLeft + mirrorSpot.lx * rigW - ARROW_GAP - ARROW_TAIL_L * arrowSize
    : truckLeft - arrowSize - 3;
  const arrowLeftR = mirrorSpot
    ? truckLeft + mirrorSpot.rx * rigW + ARROW_GAP - ARROW_TAIL_R * arrowSize
    : truckLeft + rigW + 3;
  const arrowLeft = sigLeft ? arrowLeftL : arrowLeftR;
  const arrowTop = mirrorSpot
    ? truckTop + mirrorSpot.y * rigH - arrowSize / 2
    : truckTop + rigH * 0.07 - arrowSize / 2;
  // ---------- auto 4-ways (art + 4-ways step; REDONE by
  // the routefix step) ----------
  // The drawn-lamp version shipped by the art + 4-ways
  // step (fixed-fraction circles at both corners + a
  // middle-3 trio) was REJECTED by Austin (Dec 25, 2026,
  // 1:07 PM CT, "No") — blobs sitting near the lights,
  // not the lights themselves. The routefix redo is the
  // preview he approved the same afternoon ("Like this.
  // Use actual lights and the green arrows", 1:08 PM;
  // final form approved 1:35 PM, "Yes yes yes"; "All
  // trucks get their lights like this one. Same size
  // same place, right on the lights matching perfectly",
  // 1:36 PM): a per-rig LAMP LAYER — the rig's own
  // painted rear lenses, brightened in place (see
  // constants/vehicles truckLampImage) — drawn over the
  // art in the identical box on the ON half of the
  // blink. No drawn blobs, dots, or circles anywhere.
  // The green arrow beside the cab on each side (the
  // signal arrow spots) stays — it was part of the
  // approved preview.
  const lampSrc = truckLampImage(make, bobtail);
  // The 4-ways arrows use the same mirror-tucked spots as
  // the turn-signal arrow (arrowLeftL / arrowLeftR /
  // arrowTop, computed with the signals above).
  // ---------- wrecker front light bar (facingseq step) ----------
  // Austin (Dec 25, 2026, 2:40 PM CT): "Add light on top
  // flashing red yellow and white." The form went through
  // three rounds the same afternoon: a color wash over the
  // roof ("Close", not it) -> a segmented bar ("I like the
  // colors") -> his FINAL form (3:25 PM CT): a standalone
  // light bar design he had made — black housing, 12 round
  // LED lenses in three sections (4 red · 4 yellow ·
  // 4 white) — "put it on wrecker." The approved preview
  // (wrecker-with-light-bar.mp4) sits the bar across the
  // FRONT TOP of the cab and strobes the SECTIONS in turn:
  // red section lit, then yellow, then white (~333 ms per
  // section, the previews' measured cycle), while the rear
  // side clusters flash and the middle stays dark. Three
  // full-canvas state layers (constants/vehicles
  // truckLightBarImages) carry the bar — housing and dark
  // lenses identical in all three, only the lit section
  // changes — drawn over the art in the identical box,
  // exactly like the lamp layers. Wrecker only.
  const barStates = truckLightBarImages(make, bobtail);
  const [barIdx, setBarIdx] = useState(0);
  useEffect(() => {
    if (!strobeOn || !barStates) return;
    const t = setInterval(() => setBarIdx((v) => (v + 1) % 3), 333);
    return () => clearInterval(t);
  }, [strobeOn, barStates]);
  // ---------- wrecker back-window strobes (menu-dash step) ----------
  // Austin (Dec 25, 2026, 3:29-3:33 PM CT), final form v3,
  // approved "Perfect": two SMALL strobes inside the cab's
  // back window — red on one side, blue on the other,
  // ALTERNATING (~280 ms, the approved preview's cadence)
  // for as long as the stopped hazards run. The layers
  // (constants/vehicles truckWinStrobeImages) are one small
  // light each, clipped to the window glass in the art —
  // no panel over the window, no light on the paint. The
  // white window flash is dropped. Wrecker only.
  const winStates = truckWinStrobeImages(make, bobtail);
  const [winIdx, setWinIdx] = useState(0);
  useEffect(() => {
    if (!strobeOn || !winStates) return;
    const t = setInterval(() => setWinIdx((v) => (v + 1) % 2), 280);
    return () => clearInterval(t);
  }, [strobeOn, winStates]);
  // ---------- exhaust smoke (art + 4-ways step;
  // SMOKE SPEC step, Dec 30, 2026) ----------
  // Puffs cycle out of both stack tips and trail back
  // over the rig (rig-local +y is toward the rear),
  // growing, breaking apart and fading as they go. The
  // phase advances on a short interval ONLY while a
  // pull-away burst is live — the parent's smokeLevel
  // is that burst (1 at the trigger, bleeding to 0 over
  // ~3 s; 0 parked and at steady cruise, when nothing
  // renders at all). The rig's tone and its measured
  // stack-tip spots come from constants/vehicles;
  // a stackless rig (tone null) never smokes.
  const smokeTone = truckSmokeTone(make);
  const stackTips = truckStackTips(make, bobtail);
  const smokeLive = smokeTone != null && stackTips != null && smokeLevel > 0.02;
  const [smokeTick, setSmokeTick] = useState(0);
  useEffect(() => {
    if (!smokeLive) return;
    const t = setInterval(() => setSmokeTick((v) => (v + 1) % 6), 340);
    return () => clearInterval(t);
  }, [smokeLive]);
  // ---------- Google-display re-snapshot (GOOGLE FLASH
  // step, Dec 26, 2026) ----------
  // On the Google picture this marker's icon is a bitmap
  // snapshot of this view, and the library's automatic
  // refresh (tracksViewChanges) proved unreliable for the
  // lamp work — Austin's stopped hazards sat lit STEADY
  // there while flashing correctly on Our map (root cause
  // in components/GoogleMapView's header). The Google
  // display now takes its marker with tracksViewChanges
  // OFF and provides a redraw callback instead; this
  // effect asks for a fresh snapshot after EVERY commit of
  // this component — prop changes (hazard phase, signal
  // sub-step, bearing, zoom, night) and its own internal
  // beats (light-bar section, window strobes, smoke) all
  // land in a commit, so every visual change is followed
  // by exactly the snapshot that shows it. The native
  // redraw posts the capture on the main thread, after the
  // commit's own mounting has applied. On the MapLibre
  // picture there is no provider, the context is null, and
  // this is a no-op — that picture renders this view live,
  // exactly as before.
  const requestMarkerRedraw = useContext(MarkerRedrawContext);
  useEffect(() => {
    requestMarkerRedraw?.();
  });
  // Drawn rotation = facing − map heading, wrapped to
  // −180..180 (the old app's formula, its build #21 line;
  // the math lives in constants/geo as drawnRotationDeg,
  // unit-tested — facing fix step).
  const drawnDeg = drawnRotationDeg(bearing, mapHeading);
  // ---------- FIFTH WHEEL: the rig in two units (fifth
  // wheel step, Dec 26, 2026; seam fix step, Dec 26,
  // 2026) ----------
  // Austin's directive (1:18 PM CT, with his McCurdy Rd
  // shots of the trailer swinging out over the field):
  // "put a fifth wheel on that truck and trailer so the
  // truck turns and the trailer follows." A rig with a
  // kingpin spot (constants/vehicles) now renders as TWO
  // units hinged at the pin:
  //   - the TRAILER unit — the art and lamp layers from
  //     the trailer's own front edge down — in its own
  //     S-box, rotated to the trailer's heading (the
  //     parent's follow-the-leader model, constants/geo)
  //     AROUND THE KINGPIN POINT;
  //   - the CAB unit — everything above the trailer's
  //     front edge — rotated to the cab's facing as
  //     before, drawn on top, the way the cab overlaps
  //     the trailer's nose at the fifth wheel.
  // Both boxes share the exact rig-box coordinates used
  // everywhere above (truckLeft / truckTop / rigW /
  // rigH): the trailer box is OFFSET so that its own
  // kingpin point lands on the cab box's kingpin point,
  // which is what makes the hinge a hinge instead of two
  // pictures. The units are CLIPPED at the trailer's
  // front edge (the split fraction) — NOT at the pin:
  // the pin sits a setback behind the trailer's nose, so
  // the trailer unit's span contains the pin. The cab
  // clip ends exactly AT the split (zero trailer rows in
  // the cab unit); the trailer clip reaches KP_OVERLAP
  // above the split, under the cab, so the joint never
  // opens a see-through wedge in a bend.
  // PRECISE REDO (Dec 26, 2026, evening): the runtime
  // clips below are GONE. Austin's field test of the seam
  // fix build (white car hauler, 5:26 PM CT): "I see 2
  // back windows as trailer is turned... the truck gets
  // cut in half to make the turn" — a straight row cut
  // slices through the cab itself on rigs whose tractor
  // reaches below the trailer's front line at the sides.
  // The split is now baked into shaped LAYER ASSETS
  // (constants/vehicles truckTopSplitImages /
  // truckLampSplitImages — union exactly the original
  // art, intersection empty, census in the build
  // record), drawn unclipped, one layer per unit; the
  // units hinge at the pin (truckTrailerPinFrac).
  // START OVER step (Dec 27, 2026): the Precise build's
  // separation gap is REMOVED — Austin's field shots
  // showed it as clear ground between cab and trailer
  // ("Its clear in the middle"); the trailer unit now
  // sits at its natural hitch distance. SLIDE step
  // (later Dec 27, 2026): the hitch itself then moved
  // — Austin's sliding fifth wheel (see kpFrac below).
  // (The Fifth Wheel build
  // clipped AT the pin line, which put the trailer's
  // front piece — the hauler's head rack and its black
  // car worst of all — in the cab unit, turning with the
  // truck; Austin's seam fix, Dec 26, 2026, 2:56–3:20 PM
  // CT.) Lamps ride their own unit — cab lamps with the
  // cab, trailer lamps with the trailer — because every
  // layer is clipped by the same line. Bobtail, the
  // single units (RV, bus, dump, wrecker) and Pac-Man
  // have no pin spot and render exactly as before: one
  // rigid box.
  const kingpinFrac = truckKingpinFrac(make, bobtail);
  const articulated = kingpinFrac != null;
  const kpFrac = kingpinFrac ?? 0;
  const drawnTrailerDeg = drawnRotationDeg(trailerBearing, mapHeading);
  const kpD = (kpFrac - cabFrac) * rigH;
  // PRECISE: the trailer layer's own pin landmark
  // (truckTrailerPinFrac) is what the trailer box
  // offset below aligns to the cab's kingpin point.
  // NATURAL (Dec 27, 2026): the landmark and the cab's
  // pin point (kpFrac, from truckKingpinFrac) are the
  // same base fraction again — the fifth wheel slide
  // and its frame layer are removed, the trailer box
  // sits at the natural hitch and hinges on the base
  // pin, and the trailer unit draws UNDER the cab unit
  // (see the render below), so in a swing the trailer's
  // front corner passes BEHIND the cab.
  const trailerPinFrac = truckTrailerPinFrac(make, bobtail) ?? kpFrac;
  const kpDT = (trailerPinFrac - cabFrac) * rigH;
  const splitArt = truckTopSplitImages(make, bobtail);
  const splitLamp = truckLampSplitImages(make, bobtail);
  const cabRad = (drawnDeg * Math.PI) / 180;
  const traRad = (drawnTrailerDeg * Math.PI) / 180;
  // The kingpin point in the cab box's screen space, and
  // the trailer box's offset that puts the trailer
  // layer's own pin landmark on the same spot. When the
  // trailer runs true (drawn angles equal) the two units
  // sit exactly as the original art, its layers
  // partitioning the art between the two units.
  const kpX = S / 2 - kpD * Math.sin(cabRad);
  const kpY = S / 2 + kpD * Math.cos(cabRad);
  const trailerBoxLeft = kpX - S / 2 + kpDT * Math.sin(traRad);
  const trailerBoxTop = kpY - S / 2 - kpDT * Math.cos(traRad);

  type RigUnit = 'full' | 'cab' | 'trailer';
  // One rig-box image (art, or any full-canvas lamp
  // layer). PRECISE step: for an articulated rig the
  // caller passes the unit's own PRE-SPLIT layer (see
  // constants/vehicles) and the image draws unclipped —
  // the shaped split lives in the assets, not in a
  // runtime clip. 'full' is the plain unclipped image,
  // as always.
  const rigImage = (source: ImageSourcePropType, unit: RigUnit) => {
    void unit;
    return (
      <Image
        source={source as never}
        style={{
          position: 'absolute',
          width: rigW,
          height: rigH,
          left: truckLeft,
          top: truckTop,
        }}
        resizeMode="stretch"
      />
    );
  };

  const beamEl = night ? (
    <Image
      source={BEAM}
      style={{
        position: 'absolute',
        width: beamW,
        height: beamH,
        left: (S - beamW) / 2,
        top: truckTop - beamH + rigH * 0.05,
        opacity: 0.5,
      }}
      resizeMode="stretch"
    />
  ) : null;
  const barEl =
    strobeOn && barStates ? rigImage(barStates[barIdx], 'full') : null;
  const winEl =
    strobeOn && winStates ? rigImage(winStates[winIdx], 'full') : null;
  // The amber side marker rides the TRAILER (it sits at
  // the trailer's midpoint); bobtail it is cab gear and
  // the rig is rigid anyway.
  const amberEl = sig ? (
    <>
      {/* Amber LED marker ON the trailer's side, at
          its middle — glow, lens, bright core. */}
      <View
        style={{
          position: 'absolute',
          left: amberX - amberW,
          top: amberY - amberH,
          width: amberW * 2,
          height: amberH * 2,
          borderRadius: amberH,
          backgroundColor: 'rgba(255,176,32,0.35)',
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: amberX - amberW / 2,
          top: amberY - amberH / 2,
          width: amberW,
          height: amberH,
          borderRadius: amberH / 2,
          backgroundColor: '#FFB020',
          borderWidth: 1,
          borderColor: '#7A4A00',
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: amberX - amberH * 0.25,
          top: amberY - amberH * 0.25,
          width: amberH * 0.5,
          height: amberH * 0.5,
          borderRadius: amberH * 0.25,
          backgroundColor: '#FFF3C4',
        }}
      />
    </>
  ) : null;
  const seqEl =
    sig && seqLamps ? (
      <>
        {/* SEQUENTIAL tail lamps, turning side — the
            rig's OWN three rear lamps on that side,
            lit cumulatively by sub-step (1 · 1+2 ·
            1+2+3, sweeping outward). Each is a
            per-lamp layer in the identical box as the
            art, exactly like the 4-ways layer — same
            size, same place, no drawn shapes. A rig
            with no fitted lamps on that side (Pac-Man)
            signals with the amber marker + arrow only.
            FIFTH WHEEL step addition (Austin, Dec 26,
            2026, 1:14 PM CT — "the tail lights are not
            blinking when the turn signal is going"):
            the OUTERMOST tail lamp now also burns
            through the signal's whole ON phase and
            drops on the OFF sub-step — a plain blinker
            in time with the click, on the rig's own
            tail lamp, alongside the sweep (which still
            runs 1-2-3 inside it). No lamp added, no
            lamp moved: it is the chase's own lamp 3,
            lit from the first sub-step instead of
            only the third. */}
        {seqLamps.map((lampSrc, idx) =>
          lampSrc && (idx <= signalStep || idx === seqLamps.length - 1) ? (
            <Image
              key={idx}
              source={lampSrc as never}
              style={{
                position: 'absolute',
                width: rigW,
                height: rigH,
                left: truckLeft,
                top: truckTop,
              }}
              resizeMode="stretch"
            />
          ) : null,
        )}
      </>
    ) : null;
  // ---------- PRECISE step, item 3: the signal shows
  // INSIDE the mirror while sitting ----------
  // Austin (Dec 26, 2026, 5:24 PM CT): while the truck
  // is SITTING, the outside green arrows do not show —
  // the turn / hazard signal shows inside the mirror
  // instead; when the truck is actually making the
  // turn, the green arrows come back out beside the
  // mirrors as they do now. THE WRECKER IS EXEMPT — its
  // outside arrows stay exactly as shipped in all
  // states (5:35 PM CT: "Leave these signals on the
  // wrecker, I'm good") — and Pac-Man has no mirror spot
  // to carry the signal, so he keeps the outside arrows
  // too (constants/signalDisplay holds the state rule;
  // tests/signals.test.ts pins it). The mirror signal is
  // the same green lens arrow, smaller, centered ON the
  // mirror tip — an indicator in the mirror, not a
  // relocation of any lamp: the chase lamps, the amber
  // marker and the hazard lamp layer are untouched.
  const sigDisplay = signalDisplay({
    make,
    sitting,
    hasMirror: mirrorSpot != null,
  });
  const mirrorMode = sigDisplay === 'mirror';
  const mirrorArrowSize = Math.max(20, Math.min(30, arrowSize * 0.45));
  const mirrorArrowLeft = (spotX: number) =>
    truckLeft + spotX * rigW - mirrorArrowSize / 2;
  const mirrorArrowTop = mirrorSpot
    ? truckTop + mirrorSpot.y * rigH - mirrorArrowSize / 2
    : 0;
  const sigArrowEl = sig ? (
    mirrorMode && mirrorSpot ? (
      <View
        style={{
          position: 'absolute',
          left: mirrorArrowLeft(sigLeft ? mirrorSpot.lx : mirrorSpot.rx),
          top: mirrorArrowTop,
        }}>
        <TurnArrowLens
          side={sigLeft ? 'left' : 'right'}
          size={mirrorArrowSize}
          tone="green"
        />
      </View>
    ) : (
      <View
        style={{
          position: 'absolute',
          left: arrowLeft,
          top: arrowTop,
        }}>
        <TurnArrowLens
          side={sigLeft ? 'left' : 'right'}
          size={arrowSize}
          tone="green"
        />
      </View>
    )
  ) : null;
  // AUTO 4-WAYS (routefix redo; middle-3 correction by
  // the facing fix step) — the rig's OWN painted rear
  // lights flashing: this rig's lamp layer (its actual
  // lens pixels, brightened in place — same size, same
  // place) over the art in the identical box, plus a
  // green arrow beside the cab on BOTH sides. The layer
  // carries the SIDE clusters + back/gate markers ONLY:
  // the middle 3 lights never flash (Austin, Dec 25,
  // 2026, 2:06 PM CT — they stay unlit, exactly as
  // approved in stopped-lights-no-middle.mp4). Renders
  // only on the ON half of the 0.85 s phase the parent
  // drives. A rig with no lamp layer (Pac-Man — no
  // painted rear lamps) flashes the arrows only. In an
  // articulated rig the layer is PRE-SPLIT per unit, so
  // the cab's lamps flash with the cab and the
  // trailer's with the trailer.
  const hazardLampEl = (unit: RigUnit) => {
    if (!hazards) return null;
    // PRECISE step: an articulated rig flashes its
    // PRE-SPLIT lamp layers — cab lamps with the cab,
    // trailer lamps with the trailer, split by the same
    // shaped boundary as the art.
    if (articulated && splitLamp) {
      if (unit === 'cab') return rigImage(splitLamp.cab, 'cab');
      if (unit === 'trailer') return rigImage(splitLamp.trailer, 'trailer');
    }
    return lampSrc ? rigImage(lampSrc, unit) : null;
  };
  const hazardArrowsEl = hazards ? (
    mirrorMode && mirrorSpot ? (
      <>
        <View
          style={{
            position: 'absolute',
            left: mirrorArrowLeft(mirrorSpot.lx),
            top: mirrorArrowTop,
          }}>
          <TurnArrowLens side="left" size={mirrorArrowSize} tone="green" />
        </View>
        <View
          style={{
            position: 'absolute',
            left: mirrorArrowLeft(mirrorSpot.rx),
            top: mirrorArrowTop,
          }}>
          <TurnArrowLens side="right" size={mirrorArrowSize} tone="green" />
        </View>
      </>
    ) : (
      <>
        <View
          style={{ position: 'absolute', left: arrowLeftL, top: arrowTop }}>
          <TurnArrowLens side="left" size={arrowSize} tone="green" />
        </View>
        <View
          style={{ position: 'absolute', left: arrowLeftR, top: arrowTop }}>
          <TurnArrowLens side="right" size={arrowSize} tone="green" />
        </View>
      </>
    )
  ) : null;
  const smokeEl = smokeLive && smokeTone && stackTips ? (
    <>
      {/* EXHAUST SMOKE — SMOKE SPEC step (Dec 30, 2026),
          replacing the round-disc puffs of the art +
          4-ways / TWITCH+SMOKE steps. Austin rejected
          the earlier samples as fake-looking — "C the
          closest but looks fake" — and approved two
          REALISTIC ones: dark puffs and pale-grey puffs,
          irregular things that break apart, thin out
          and drift. A uniform round disc is exactly
          what he ruled out, so each puff here is a
          CLUSTER: a main ellipse (never a circle —
          wider than tall, seeded tilt) plus a satellite
          blob, and past halfway through its life a
          second, smaller satellite on the other side —
          the puff coming apart as it trails back over
          the rig, its alpha thinning the whole way.
          The offsets are seeded per puff (stable across
          renders, different puff to puff), never random
          per frame. Color is the rig's approved tone
          (constants/vehicles): black rigs puff near-
          black and a touch larger/denser, grey rigs
          puff light grey, thinner — the two samples he
          approved, on the trucks he named for each.
          Anchored on the rig's OWN measured stack tips
          (truckStackTips), three puffs per stack in the
          six-step cycle, alive only while the parent's
          pull-away burst lasts. */}
      {[0, 1].map((sideIdx) =>
        [0, 1, 2].map((i) => {
          const p = ((smokeTick + i * 2 + sideIdx) % 6) / 6;
          const tipX =
            truckLeft + rigW * (sideIdx === 0 ? stackTips.lx : stackTips.rx);
          const tipY = truckTop + rigH * stackTips.y;
          const seed = (sideIdx * 7 + i * 13 + smokeTick * 3) % 10;
          const jx = (seed - 5) * 0.09; // -0.45..0.45 of d, stable per step
          const toneScale = smokeTone === 'black' ? 1 : 0.85;
          const d =
            (11 + p * 36) * (0.75 + smokeLevel * 0.55) * toneScale;
          const rgb = smokeTone === 'black' ? '38,38,40' : '150,150,150';
          const peak = smokeTone === 'black' ? 0.62 : 0.42;
          const aMain = peak * (1 - p) * smokeLevel;
          const cx = tipX + (sideIdx === 0 ? -1 : 1) * p * 6 + jx * d;
          const cy = tipY + p * rigH * 0.14;
          const tilt = (seed - 5) * 5;
          return (
            <View key={`${sideIdx}-${i}`}>
              <View
                style={{
                  position: 'absolute',
                  left: cx - d / 2,
                  top: cy - d * 0.41,
                  width: d,
                  height: d * 0.82,
                  borderRadius: d / 2,
                  transform: [{ rotate: `${tilt}deg` }],
                  backgroundColor: `rgba(${rgb},${aMain.toFixed(3)})`,
                }}
              />
              <View
                style={{
                  position: 'absolute',
                  left: cx + d * 0.22 - (d * 0.55) / 2,
                  top: cy - d * 0.18 - (d * 0.45) / 2,
                  width: d * 0.55,
                  height: d * 0.45,
                  borderRadius: d / 2,
                  transform: [{ rotate: `${-tilt * 1.6}deg` }],
                  backgroundColor: `rgba(${rgb},${(aMain * 0.7).toFixed(3)})`,
                }}
              />
              {p > 0.45 ? (
                <View
                  style={{
                    position: 'absolute',
                    left: cx - d * 0.3 - (d * 0.38) / 2,
                    top: cy + d * 0.12 - (d * 0.3) / 2,
                    width: d * 0.38,
                    height: d * 0.3,
                    borderRadius: d / 2,
                    transform: [{ rotate: `${tilt * 2.2}deg` }],
                    backgroundColor: `rgba(${rgb},${(aMain * 0.5).toFixed(
                      3,
                    )})`,
                  }}
                />
              ) : null}
            </View>
          );
        }),
      )}
    </>
  ) : null;

  if (!articulated) {
    return (
      <View style={{ width: S, height: S }}>
        <View
          style={{
            width: S,
            height: S,
            transform: [{ rotate: `${drawnDeg}deg` }],
          }}>
          {beamEl}
          {rigImage(truckTopImage(make, bobtail), 'full')}
          {barEl}
          {winEl}
          {amberEl}
          {seqEl}
          {sigArrowEl}
          {hazardLampEl('full')}
          {hazardArrowsEl}
          {smokeEl}
        </View>
      </View>
    );
  }
  return (
    <View style={{ width: S, height: S }}>
      {/* DRAW ORDER (NATURAL step, Dec 27, 2026) —
          trailer UNDER cab, nothing between them:
          the TRAILER unit (its art layer, then its own
          lamp layer over it) draws FIRST, the CAB unit
          (its art layer, then its own lamp layer over
          it) draws OVER it. In a swing the trailer's
          front corner passes BEHIND the cab and is
          covered by the cab's art and lamps — the way
          the corner passes behind the cab on a real
          rig. Each unit's lamp layer rides directly on
          its own art, inside its own unit. */}
      {/* TRAILER unit — under the cab, hinged on the pin. */}
      <View
        style={{
          position: 'absolute',
          width: S,
          height: S,
          left: trailerBoxLeft,
          top: trailerBoxTop,
          transform: [{ rotate: `${drawnTrailerDeg}deg` }],
        }}>
        {rigImage(splitArt ? splitArt.trailer : truckTopImage(make, bobtail), 'trailer')}
        {hazardLampEl('trailer')}
        {amberEl}
        {seqEl}
      </View>
      {/* CAB unit — on top, turning on the same pin. */}
      <View
        style={{
          width: S,
          height: S,
          transform: [{ rotate: `${drawnDeg}deg` }],
        }}>
        {beamEl}
        {rigImage(splitArt ? splitArt.cab : truckTopImage(make, bobtail), 'cab')}
        {hazardLampEl('cab')}
        {sigArrowEl}
        {hazardArrowsEl}
        {smokeEl}
      </View>
    </View>
  );
}

// ---------- compass button (Dec 27, 2026) ----------
// The Google-style compass button (Austin's screenshots,
// 7:59 PM CT; behavior set 8:00 PM): a round button with
// the red/white needle — the red half always points
// at map north, the needle turning with the map's real
// bearing. Tap = north-up lock (onCompassTap in the
// screen); while the lock is on, the button wears the
// accent ring. MOVED (Dec 27, 2026, 9:57–10:02 PM CT,
// approved mockup dial-placement-mockup7): from above
// the nine-dots to the top-left weather stacks, beside
// the direction letter — one component, rendered by both
// stacks (idle and NavChrome) so it can only ever appear
// once. The button has NO on/off (his ruling: "No button
// to do that off/on. Just the N option on/off") — the
// letter beside it is what the Settings switch hides.
// SEE-THROUGH DIAL (Dec 28, 2026, 6:00–6:33 PM CT,
// approved mockup compass-thinring-mockup.png): the
// white face is GONE — "Remove white around compass
// dial. Its too bright at night." The dial is now a
// thin soft-white ring only, its center transparent so
// the map shows through; the needle and the letter are
// unchanged, and the lock still wears the accent ring.
function CompassButton({
  bearingDeg,
  locked,
  accent,
  onPress,
}: {
  bearingDeg: number;
  locked: boolean;
  accent: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[
        styles.compassBtn,
        locked ? { borderColor: accent, borderWidth: 2 } : null,
      ]}
      onPress={onPress}>
      <View style={{ transform: [{ rotate: `${-bearingDeg}deg` }] }}>
        <Svg width={26} height={26} viewBox="0 0 26 26">
          <Polygon points="13,1.5 17.5,13 8.5,13" fill="#D93636" />
          <Polygon points="13,24.5 17.5,13 8.5,13" fill="#C7CDD6" />
        </Svg>
      </View>
    </Pressable>
  );
}

// ---------- nav chrome: banner + alert slot + bottom bar ----------
// SIMPLE step (Dec 28, 2026): the right column is gone.
// The banner (with the one alert slot under it) owns the
// top; the trip facts and the three big buttons own the
// bottom bar; the speed box stands alone at the top-right.

function NavChrome({
  nav,
  theme,
  top,
  headingDeg,
  showCompass,
  camBearingDeg,
  northLock,
  onCompassTap,
  showButton,
  addrLine,
  landscape,
  onHeadH,
  onBottomH,
}: {
  nav: NavSnapshot;
  theme: ThemePalette;
  top: number;
  // Step 2: the compass letter under the weather. headingDeg
  // is the same held display bearing the old tape used;
  // null = no heading known yet, render nothing.
  headingDeg: number | null;
  // showCompass gates ONLY the letter (the Settings
  // "Direction Letter" switch, Dec 27, 2026).
  showCompass: boolean;
  // COMPASS BUTTON MOVE (Dec 27, 2026): the button rides
  // this stack beside the letter while navigating, same
  // as the idle stack — needle bearing, lock state, tap
  // handler and visibility all come from the screen.
  camBearingDeg: number;
  northLock: boolean;
  onCompassTap: () => void;
  showButton: boolean;
  // ADDRESS LINE (Dec 29, 2026): the current street
  // address line for the bottom stack, or null when no
  // geocode has named the street (nothing renders).
  addrLine: string | null;
  // LANDSCAPE (SlimBarZoomLand, Jan 1, 2027): the phone
  // is sideways — the chrome slims (sizes only, same
  // content) and the measured heights feed the camera's
  // free-band centering in the parent.
  landscape: boolean;
  onHeadH?: (h: number) => void;
  onBottomH?: (h: number) => void;
}) {
  const m = nav.maneuver;
  const lanes =
    m && m.distanceMi < 3.5 ? (nav.lanes ?? m.step.lanes ?? null) : null;
  const overspeed =
    nav.speedLimitMph != null && nav.speedMph > nav.speedLimitMph + 2;
  // SIMPLE step (Dec 28, 2026): ONE alert slot under the
  // banner (in the measured head block, so the speed box
  // keys off banner + alert and nothing can overlap it).
  // One alert at a time: off-route outranks both warnings;
  // of the warnings the NEARER shows. Low bridge within
  // 2.0 mi: red, the clearance label off the sign.
  // WEIGH NOTICE (Austin's final ruling, Dec 30, 2026):
  // the standing Weigh tile is GONE from the driving
  // face (see the bottom stack) — in its place the weigh
  // notice appears HERE when a station comes within
  // 5.0 mi: amber, distance only — the data does not know
  // open/closed and the slot never claims it. It clears
  // when the station is passed (the next station, if
  // any, is beyond 5 mi again). The voice half of the
  // ruling is the nav store's existing 5-mile rung
  // (announceWeighStations), behind its own switch.
  // Nothing active = no slot, the map shows through.
  let alert: { bg: string; title: string; sub: string | null } | null = null;
  if (nav.offRoute) {
    alert = { bg: theme.danger, title: 'Off route — rerouting…', sub: null };
  } else {
    const wMi =
      nav.weighAheadMi != null && nav.weighAheadMi <= 5.0
        ? nav.weighAheadMi
        : null;
    const b =
      nav.lowBridgeAhead != null && nav.lowBridgeAhead.milesAhead <= 2.0
        ? nav.lowBridgeAhead
        : null;
    if (b && (wMi == null || b.milesAhead <= wMi)) {
      alert = { bg: theme.danger, title: 'LOW BRIDGE', sub: `${b.label} ahead` };
    } else if (wMi != null) {
      alert = {
        bg: '#B45309',
        title: 'WEIGH STATION',
        sub: `${formatMiles(wMi)} ahead`,
      };
    }
  }
  // Phase 3 layout: SLIM — the road owns the screen.
  // Austin on phase 2: "There's alot on the map. Not alot
  // of road to see." So the banner shrank (same facts, less
  // height), and the stops strip's brand cards LEFT the nav
  // screen (they live behind the Stops tap, where the full
  // list already is). The weather readout has no box: plain
  // text riding on the map, SOLID WHITE since step 2. The
  // right column narrowed and its boxes tightened.
  //
  // CLEAN-TOP step (Austin, Dec 24, 3:35 PM CT): the
  // next-parking line is OFF the main screen too — "we'll
  // just keep everything in the bottom middle where it
  // says stops." Parking info lives ONLY in the Stops
  // section now (the Stops tab shows the same next-parking
  // line at the top of its content). This supersedes his
  // earlier under-25-miles idea.
  //
  // Phase 2's discipline carries: the head block (the
  // banner alone now) MEASURES its own height and
  // everything else keys off the measurement — overlap
  // stays impossible by construction, and every label
  // renders whole (item 2): the banner road may wrap to a
  // second line (the measured height absorbs it), and the
  // column's arrival clock gets its own line instead of
  // clipping.
  const [headH, setHeadH] = useState(96);
  // Heading-up step: the banner text column's measured
  // width drives the road line's shrink-to-fit size (see
  // bannerRoadFit) — the road name renders WHOLE, never
  // "…". One fit serves both banner branches (the
  // maneuver's road text, or the destination name when
  // there is no maneuver).
  const [bannerTextW, setBannerTextW] = useState(0);
  const reportBannerTextW = (e: {
    nativeEvent: { layout: { width: number } };
  }) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && Math.abs(w - bannerTextW) > 1) setBannerTextW(w);
  };
  const roadFit = bannerRoadFit(
    m ? m.roadName : (nav.destination?.name ?? 'On route'),
    bannerTextW,
  );
  return (
    <>
    <View style={[styles.topZone, { top }]} pointerEvents="box-none">
      {/* HEAD BLOCK: the slim banner (plus the SIMPLE
          step's alert slot under it), measured so the
          speed box starts below both. */}
      <View
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && Math.abs(h - headH) > 1) setHeadH(h);
          if (h > 0) onHeadH?.(h);
        }}>
        <View
          style={[
            styles.banner,
            { backgroundColor: theme.panelTranslucent, borderColor: theme.panelBorder },
            // LANDSCAPE (SlimBarZoomLand, Jan 1, 2027):
            // sideways the banner slims — same words,
            // same arrow, less height — so the wide
            // screen keeps its map.
            landscape ? { minHeight: 58, paddingVertical: 3 } : null,
          ]}>
          {m ? (
            <>
              <View
                style={[
                  styles.bannerArrow,
                  landscape ? { width: 42 } : null,
                ]}>
                {/* FIFTH WHEEL step (Dec 26, 2026): the
                    arrow NO LONGER BLINKS. It is always
                    drawn; its brightness ramps with the
                    distance to the turn (faded far out,
                    full bright at the turn — the ramp
                    lives in constants/geo), and the green
                    tone still owns the last mile, where
                    the old blink window was. */}
                <View
                  style={{ opacity: bannerArrowOpacity(m.distanceMi) }}>
                  <TurnArrow
                    kind={m.kind}
                    size={landscape ? 36 : 44}
                    tone={
                      m.distanceMi <= 1.0 &&
                      (m.kind === 'left' || m.kind === 'right')
                        ? 'green'
                        : 'white'
                    }
                  />
                </View>
              </View>
              <View style={styles.bannerText} onLayout={reportBannerTextW}>
                <Text style={[styles.bannerDist, { color: theme.accent }]}>
                  {m.isArrival ? 'Arriving' : `Turn in ${formatTurnDistance(m.distanceMi)}`}
                </Text>
                <Text
                  style={[
                    styles.bannerRoad,
                    { color: theme.text, fontSize: roadFit.fontSize },
                  ]}
                  numberOfLines={roadFit.lines}
                  allowFontScaling={false}>
                  {m.roadName}
                </Text>
                {lanes ? (
                  <View style={styles.bannerLanes}>
                    <LaneStrip lanes={lanes} theme={theme} size={18} />
                  </View>
                ) : null}
              </View>
              {m.exitNumber ? (
                <View style={[styles.exitChip, { borderColor: theme.accent }]}>
                  <Text style={[styles.exitChipText, { color: theme.text }]}>
                    EXIT {m.exitNumber}
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.bannerText} onLayout={reportBannerTextW}>
              <Text
                style={[
                  styles.bannerRoad,
                  { color: theme.text, fontSize: roadFit.fontSize },
                ]}
                numberOfLines={roadFit.lines}
                allowFontScaling={false}>
                {nav.destination?.name ?? 'On route'}
              </Text>
            </View>
          )}
          <Pressable
            style={styles.speakerBtn}
            onPress={toggleMuted}
            accessibilityLabel={nav.muted ? 'Unmute voice' : 'Mute voice'}>
            <Text style={[styles.speakerGlyph, { color: nav.muted ? theme.danger : theme.text }]}>
              {nav.muted ? '✕' : '♪'}
            </Text>
            <Text style={[styles.speakerLabel, { color: theme.textDim }]}>
              {nav.muted ? 'Muted' : 'Voice'}
            </Text>
          </Pressable>
        </View>
        {/* SIMPLE step: the alert slot, in flow directly
            under the banner inside the measured head block
            — headH absorbs it, so the speed box and the
            left stack key off banner + alert together. */}
        {alert ? (
          <View style={[styles.alertSlot, { backgroundColor: alert.bg }]}>
            <Text style={styles.alertTitle}>{alert.title}</Text>
            {alert.sub ? (
              <Text style={styles.alertSub}>{alert.sub}</Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* THE STACK: what little remains under the head block,
          in flow, each in its own lane. Order: the restored
          line (SIMPLE step: off-route moved UP into the
          alert slot under the banner), weather as SOLID
          WHITE text (no box; step 2), the compass LETTER
          directly under the weather (step 2), GPS weak. */}
      <View style={styles.leftStack} pointerEvents="box-none">
        {nav.restored ? (
          <View
            style={[
              styles.restoredLine,
              { backgroundColor: theme.panelTranslucent },
            ]}>
            <Text style={[styles.restoredText, { color: theme.text }]}>
              Trip restored — counting from where you are now.
            </Text>
          </View>
        ) : null}
        {nav.weather ? (
          <Text style={[styles.weatherPlain, { color: '#FFFFFF' }]}>
            {nav.weather.tempF}° {nav.weather.label}
          </Text>
        ) : null}
        {showButton || (showCompass && headingDeg != null) ? (
          <View style={styles.compassRow}>
            {showButton ? (
              <CompassButton
                bearingDeg={camBearingDeg}
                locked={northLock}
                accent={theme.accent}
                onPress={onCompassTap}
              />
            ) : null}
            {showCompass && headingDeg != null ? (
              <Text style={styles.compassPlain}>{compassLabel(headingDeg)}</Text>
            ) : null}
          </View>
        ) : null}
        {nav.gpsWeak ? (
          <View
            style={[
              styles.gpsChip,
              { backgroundColor: theme.panelTranslucent },
            ]}>
            <Text style={[styles.gpsText, { color: theme.danger }]}>GPS weak</Text>
          </View>
        ) : null}
      </View>

      {/* SIMPLE step (Dec 28, 2026): the right column is
          GONE — the trip card and End trip moved to the
          bottom bar below. The speed box stands ALONE at
          the top-right, keyed to the measured head block
          (banner + alert slot) in its own lane, so it can
          never sit on either. POLISH rule kept: the LIMIT
          row renders ONLY when a limit is known (no big
          number over a dash).
          SPEED LIMIT STACK (FIX step, Dec 28, 2026 —
          Austin, 5:30 PM CT: "Add speed limit just below
          actual speed"): the limit is a proper stacked
          readout in the SAME box — hairline, LIMIT label,
          big limit number directly under the actual
          speed — replacing the small one-line "LIMIT 55"
          text. Still known-only: no limit in the road
          data, no stack, the box stays speed-only. */}
      <View style={[styles.speedBoxWrap, { top: headH + 6 }]}>
        <View
          style={[
            styles.colBox,
            { backgroundColor: theme.panelTranslucent, borderColor: theme.panelBorder },
          ]}>
          <Text
            style={[
              styles.speedNum,
              { color: overspeed ? theme.danger : theme.accent },
              landscape ? { fontSize: 24, lineHeight: 26 } : null,
            ]}>
            {Math.round(nav.speedMph)}
          </Text>
          {nav.speedLimitMph != null ? (
            <>
              <View style={[styles.limitDivider, { backgroundColor: theme.panelBorder }]} />
              <Text style={[styles.limitLabel, { color: theme.textDim }]}>LIMIT</Text>
              <Text style={[styles.limitNum, { color: theme.text }]}>
                {nav.speedLimitMph}
              </Text>
            </>
          ) : null}
        </View>
      </View>

    </View>

    {/* SIMPLE step: the bottom stack — the summary bar
        (three facts, each a big value over a small label).
        It anchors to the screen's bottom edge, which IS
        the tab bar's top edge (Sheet Fix step's finding),
        so bottom 0 sits flush on the merged bar. The
        Weigh tile that rode this row is REMOVED (Austin's
        final ruling, Dec 30, 2026) — the weigh notice
        moved to the alert slot at 5 miles out, voice
        included.
        MERGED BOTTOM BAR (SlimBarZoomLand, Jan 1, 2027):
        the Stops + End trip button row that rode UNDER
        this stack is GONE — Stops and End trip moved
        into the one slim merged row in the tab bar
        (Map | Stops | More | End trip), Austin's Jan 1
        ruling. The stats strip stays exactly where it
        was and never hides; only the button row left. */}
    <View
      style={styles.navBottomStack}
      pointerEvents="box-none"
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 0) onBottomH?.(h);
      }}>
      {/* ADDRESS LINE (Dec 29, 2026): the old app's
          bottom address line, brought over the way
          Austin picked it (12:54 PM CT) and re-asserted
          it (1:21 PM CT — "Add address like we had
          it"): bottom LEFT of the driving face, plain
          white shadowed text on the map, NO pill or
          panel behind it — the old app's build #63
          (item 5) presentation, word format included
          (constants/geo formatAddressLine). It renders
          only when a geocode actually named the street;
          no line at all beats a wrong one. */}
      {addrLine ? (
        <View style={styles.addrLineWrap} pointerEvents="none">
          <Text style={styles.addrLineText} numberOfLines={1}>
            {addrLine}
          </Text>
        </View>
      ) : null}
      <View
        style={[
          styles.tripBar,
          { backgroundColor: theme.panelTranslucent, borderColor: theme.panelBorder },
          // LANDSCAPE (SlimBarZoomLand, Jan 1, 2027):
          // sideways the strip slims — same three facts,
          // less height.
          landscape ? { paddingVertical: 4 } : null,
        ]}>
        <View style={styles.tripCell}>
          <Text
            style={[
              styles.tripVal,
              { color: theme.text },
              landscape ? { fontSize: 16 } : null,
            ]}
            numberOfLines={1}
            allowFontScaling={false}>
            {formatMilesComma(nav.milesLeft)}
          </Text>
          <Text style={[styles.tripLab, { color: theme.textDim }]}>to go</Text>
        </View>
        <View style={styles.tripCell}>
          <Text
            style={[
              styles.tripVal,
              { color: theme.text },
              landscape ? { fontSize: 16 } : null,
            ]}
            numberOfLines={1}
            allowFontScaling={false}>
            {formatDuration(nav.minutesLeft)}
          </Text>
          <Text style={[styles.tripLab, { color: theme.textDim }]}>driving</Text>
        </View>
        <View style={styles.tripCell}>
          <Text
            style={[
              styles.tripVal,
              { color: theme.text },
              landscape ? { fontSize: 16 } : null,
            ]}
            numberOfLines={1}
            allowFontScaling={false}>
            {nav.arrivalClock}
          </Text>
          <Text style={[styles.tripLab, { color: theme.textDim }]}>arrive</Text>
        </View>
      </View>
    </View>
    </>
  );
}

// ---------- the nine-dots menu card (menu-dash step) ----------
//
// The old app's menu, in Fresh style, built to the picture
// Austin approved Dec 24 (mockup 7b38a3c1) and ported from
// the parked phase 4: one big navy card, an orange X at the
// top-right, and five big rows — Route, Dash, Steps, Map
// type, End (End in red, keeping its moving-mode confirm:
// the parent owns the arm state — the SAME confirmEnd the
// End trip pill runs, so the two can never disagree).
// Route opens the ROUTE SETTINGS: Route type Fastest/
// Shortest and Routing engine Google/Valhalla in driver
// words, applying to the next route planned, persisted in
// the one settings store — the old app's semantics, ported.
// Map type carries our three pictures plus the Google
// picture; without a Maps key in the build, the Google row
// says it needs its key and won't switch to a blank map.
// Steps lists the planned route's steps from the same
// snapshot the banner reads.

type MenuView = 'main' | 'route' | 'maptype' | 'steps';

function DotsMenu({
  view,
  theme,
  nav,
  settings,
  googleKeyOk,
  endArmed,
  onView,
  onClose,
  onDash,
  onEnd,
}: {
  view: MenuView;
  theme: ThemePalette;
  nav: NavSnapshot;
  settings: ReturnType<typeof useSettings>;
  googleKeyOk: boolean;
  endArmed: boolean;
  onView: (v: MenuView) => void;
  onClose: () => void;
  onDash: () => void;
  onEnd: () => void;
}) {
  const head = (title: string | null) => (
    <View style={styles.menuHead}>
      {title ? (
        <>
          <Pressable
            style={styles.menuBack}
            onPress={() => onView('main')}
            accessibilityLabel="Back to menu">
            <Ionicons name="chevron-back" size={26} color={theme.text} />
          </Pressable>
          <Text style={[styles.menuTitle, { color: theme.text }]}>{title}</Text>
        </>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <Pressable
        style={[styles.menuClose, { backgroundColor: theme.accent }]}
        onPress={onClose}
        accessibilityLabel="Close menu">
        <Ionicons name="close" size={24} color="#FFFFFF" />
      </Pressable>
    </View>
  );

  const row = (
    icon: string,
    label: string,
    onPress: () => void,
    color?: string,
  ) => (
    <Pressable style={styles.menuRow} onPress={onPress}>
      <Ionicons
        name={icon as never}
        size={27}
        color={color ?? theme.text}
        style={styles.menuIcon}
      />
      <Text style={[styles.menuRowText, { color: color ?? theme.text }]}>
        {label}
      </Text>
    </Pressable>
  );

  const seg = (
    label: string,
    options: { key: string; label: string }[],
    value: string,
    onPick: (key: string) => void,
  ) => (
    <View style={styles.segBlock}>
      <Text style={[styles.segLabel, { color: theme.text }]}>{label}</Text>
      <View style={styles.segRow}>
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              style={[
                styles.segPill,
                { borderColor: theme.panelBorder },
                on ? { backgroundColor: theme.accent } : null,
              ]}
              onPress={() => onPick(o.key)}
              accessibilityLabel={`${label}: ${o.label}`}>
              <Text
                style={[
                  styles.segPillText,
                  { color: on ? '#FFFFFF' : theme.text },
                ]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={[styles.menuCard, { backgroundColor: theme.panel }]}>
      {view === 'main' ? (
        <>
          {head(null)}
          {row('trail-sign', 'Route', () => onView('route'))}
          {row('speedometer', 'Dash', onDash)}
          {row('list', 'Steps', () => onView('steps'))}
          {row('map', 'Map type', () => onView('maptype'))}
          {row(
            'power',
            endArmed ? 'Tap again to end' : 'End',
            onEnd,
            theme.danger,
          )}
        </>
      ) : view === 'route' ? (
        <>
          {head('Route settings')}
          <Text style={[styles.menuNote, { color: theme.textDim }]}>
            These apply to the next truck route you plan.
          </Text>
          {seg(
            'Route type',
            [
              { key: 'fastest', label: 'Fastest' },
              { key: 'shortest', label: 'Shortest' },
            ],
            settings.shortest ? 'shortest' : 'fastest',
            (k) => updateSettings({ shortest: k === 'shortest' }),
          )}
          {seg(
            'Routing engine',
            [
              { key: 'google', label: 'Google' },
              { key: 'valhalla', label: 'Valhalla' },
            ],
            settings.routingEngine,
            (k) =>
              updateSettings({
                routingEngine: k === 'valhalla' ? 'valhalla' : 'google',
              }),
          )}
          <Text style={[styles.menuNote, { color: theme.textDim }]}>
            {settings.routingEngine === 'google'
              ? 'Google is the main engine — truck routing with live traffic timing. If it can’t route, Valhalla takes over for that trip and tells you.'
              : 'Valhalla routes first, with your truck’s size and weight. If it can’t route, Google takes over for that trip and tells you.'}
          </Text>
        </>
      ) : view === 'maptype' ? (
        <>
          {head('Map type')}
          {(
            [
              { key: 'map', label: 'Our map' },
              { key: 'satellite', label: 'Satellite' },
              { key: 'terrain', label: 'Terrain' },
              { key: 'google', label: 'Google map' },
            ] as const
          ).map((o) => {
            const on = settings.mapDisplay === o.key;
            const blocked = o.key === 'google' && !googleKeyOk;
            return (
              <Pressable
                key={o.key}
                style={styles.menuRow}
                onPress={() => {
                  if (blocked) return;
                  updateSettings({ mapDisplay: o.key });
                  onView('main');
                }}>
                <Text
                  style={[
                    styles.menuRowText,
                    { color: on ? theme.accent : theme.text },
                  ]}>
                  {o.label}
                </Text>
                {blocked ? (
                  <Text style={[styles.menuSub, { color: theme.textDim }]}>
                    Needs its key set up first
                  </Text>
                ) : on ? (
                  <Ionicons name="checkmark" size={24} color={theme.accent} />
                ) : null}
              </Pressable>
            );
          })}
        </>
      ) : (
        <>
          {head('Steps')}
          {nav.route ? (
            <ScrollView style={{ maxHeight: 320 }}>
              {nav.route.steps.map((s, i) => {
                const current = nav.maneuver?.stepIndex === i;
                return (
                  <View
                    key={i}
                    style={[
                      styles.stepRow,
                      { borderTopColor: theme.panelBorder },
                    ]}>
                    <Text
                      style={[
                        styles.stepText,
                        {
                          color: current ? theme.accent : theme.text,
                          fontWeight: current ? '900' : '600',
                        },
                      ]}>
                      {s.instruction}
                    </Text>
                    <Text style={[styles.stepMiles, { color: theme.textDim }]}>
                      {formatMiles(s.miles)}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <Text style={[styles.menuNote, { color: theme.textDim }]}>
              No route planned yet — your steps show here once you&apos;re
              rolling.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

// ---------- search + route choice (not navigating) ----------

function SearchPanel({
  nav,
  theme,
  top,
  query,
  results,
  searching,
  searchMsg,
  onQuery,
  onPick,
  onHome,
  listening,
  onVoice,
  onCardHeight,
}: {
  nav: NavSnapshot;
  theme: ThemePalette;
  top: number;
  query: string;
  results: PlaceResult[];
  searching: boolean;
  searchMsg: string | null;
  onQuery: (t: string) => void;
  onPick: (p: PlaceResult) => void;
  onHome: () => void;
  listening: boolean;
  onVoice: () => void;
  // Step 2: reports this card's measured height so the
  // idle weather + compass stack can hang directly under
  // it without ever overlapping.
  onCardHeight: (h: number) => void;
}) {
  const reportH = (e: { nativeEvent: { layout: { height: number } } }) =>
    onCardHeight(Math.round(e.nativeEvent.layout.height));
  // Step 3 rider (Austin, Dec 24, 2:58 PM CT: "Just put
  // destination doesn't need to be where are we going.
  // Just put destination."): the field's word is now just
  // "Destination" — one short word at the normal 19 pt
  // size, whole at any screen width. Step 2's measured
  // shrink-to-fit machinery (built to fit the long "Where
  // are we going" phrase whole) is retired along with the
  // phrase; allowFontScaling={false} stays on the input,
  // so the phone's system font scale still can't inflate
  // the type past the box.
  const inputFont = 19;
  if (nav.status === 'arrived') {
    return (
      <View
        style={[styles.arrivedCard, { top, backgroundColor: theme.panel }]}
        onLayout={reportH}>
        <Text style={[styles.arrivedTitle, { color: theme.accent }]}>You have arrived</Text>
        <Text style={[styles.arrivedName, { color: theme.text }]}>
          {nav.destination?.name ?? ''}
        </Text>
        <Pressable
          style={[styles.arrivedBtn, { backgroundColor: theme.accent }]}
          onPress={endTrip}>
          <Text style={styles.arrivedBtnText}>Done</Text>
        </Pressable>
      </View>
    );
  }
  if (nav.status === 'choosing') {
    // ROUTE SHEET step (Austin, Dec 25, 2026, 1:49 AM CT):
    // the full-screen route card is GONE — picking now
    // happens in the slim bottom sheet (RouteSheet, rendered
    // by the screen) so the map stays open with every route
    // drawn on it. The top of the screen stays clear while
    // choosing; report a zero card height so the idle
    // weather/compass stack hangs at the very top.
    return <View onLayout={reportH} />;
  }
  return (
    <View
      style={[styles.searchCard, { top, backgroundColor: theme.panel }]}
      onLayout={reportH}>
      <View style={styles.searchRow}>
        <TextInput
          style={[styles.searchInput, { color: theme.text, fontSize: inputFont }]}
          placeholder="Destination"
          placeholderTextColor={theme.textDim}
          value={query}
          onChangeText={onQuery}
          returnKeyType="search"
          autoCorrect={false}
          allowFontScaling={false}
        />
        {/* Speak-the-address (step 1): the speaker button
            sits immediately LEFT of Home, exactly where
            Austin put it in the approved picture; the
            search field narrowed to make room, and its
            word — "Destination" since the step-3 rider —
            fits the box whole at full size. While the
            recognizer listens the button burns accent
            and the panel says so. */}
        <Pressable
          style={[
            styles.voiceBtn,
            listening ? { backgroundColor: theme.accent } : null,
          ]}
          onPress={onVoice}
          accessibilityLabel="Say the address out loud">
          <Ionicons name="volume-high" size={27} color="#FFFFFF" />
        </Pressable>
        <Pressable
          style={[styles.homeBtn, { backgroundColor: theme.accent }]}
          onPress={onHome}>
          <Text style={styles.homeBtnText}>Home</Text>
        </Pressable>
      </View>
      {listening ? (
        <Text style={[styles.searchMsg, { color: theme.accent }]}>
          Listening — say the address…
        </Text>
      ) : null}
      {nav.status === 'planning' ? (
        <View style={styles.planRow}>
          <ActivityIndicator color={theme.accent} />
          <Text style={[styles.planText, { color: theme.text }]}>
            Finding your route…
          </Text>
        </View>
      ) : null}
      {searching && nav.status !== 'planning' ? (
        <Text style={[styles.searchMsg, { color: theme.textDim }]}>Searching…</Text>
      ) : null}
      {nav.planError ? (
        <Text style={[styles.searchMsg, { color: theme.danger }]}>{nav.planError}</Text>
      ) : searchMsg ? (
        <Text style={[styles.searchMsg, { color: theme.textDim }]}>{searchMsg}</Text>
      ) : null}
      {results.map((r) => (
        <Pressable
          key={r.id}
          style={[styles.resultRow, { borderTopColor: theme.panelBorder }]}
          onPress={() => onPick(r)}>
          <Text style={[styles.resultName, { color: theme.text }]} numberOfLines={1}>
            {r.name}
          </Text>
          <Text style={[styles.resultDetail, { color: theme.textDim }]} numberOfLines={1}>
            {r.detail}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------- route choice: the slim bottom sheet ----------
// ROUTE SHEET step (Austin's pick, Dec 25, 2026, 1:49 AM
// CT — mockup route-picker-idea2-sheet; it supersedes his
// Dec 24 chips pick): the route choices live in a compact
// panel across the BOTTOM of the map screen, above the tab
// bar, so the map stays open above it with every route
// drawn on it while he chooses. One line per route — name
// in the app orange on the left, time · miles on the right —
// Cancel centered under the rows. Tapping a row picks that
// route, same as the old full-screen card did.
//
// SHEET FIX step (Austin, Dec 25, 2026, 6:38 AM CT): two
// field catches from his 6:37 AM shot of the sheet build.
// (1) The sheet floated mid-screen — fixed at the render
// site (the bottom offset no longer double-counts the tab
// bar; see the comment there). (2) The row names were cut
// off ("Fastest… / Route … / Route …"): the rows now carry
// the SHORT label (routeRoadsShort in constants/routing —
// "Fastest · US-69 S", "Route 3 · US-65 S · I-30 W"), and
// each name's type size is COMPUTED from its wrap's
// measured width — step 2's search-field discipline —
// with font scaling off on the name and the meta alike,
// so the name always fits WHOLE: it shrinks, it never
// ellipsizes.

// Per-character em budget for the row name's 900-weight
// type, calibrated wide (the system font measures narrower
// than this table, so a size that fits by this math fits
// on the phone with room to spare).
function routeNameEms(s: string): number {
  let ems = 0;
  for (const ch of s) {
    if (ch === ' ' || ch === '·') ems += 0.34;
    else if (ch === '-') ems += 0.44;
    else if (ch >= '0' && ch <= '9') ems += 0.62;
    else if (ch >= 'A' && ch <= 'Z') ems += 0.78;
    else ems += 0.6;
  }
  return ems * 1.05;
}

function routeNameFontSize(name: string, avail: number): number {
  if (!avail) return 17; // pre-measure: the sheet's full size
  const ems = routeNameEms(name);
  if (!ems) return 17;
  // Cap at the sheet's 17. The floor is 10 — and the fit
  // itself outranks the floor: a freak label that needed
  // less would get less, because fitting whole beats
  // everything and anything beats "…".
  return Math.min(17, Math.max(10, Math.floor(avail / ems)));
}

// Heading-up step: the banner's road line gets the same
// discipline. His field shots read "to stay on Mc…" — the
// road text (often the whole instruction sentence, per
// navStore's roadNameFor) wrapped at 24 pt past its two
// lines and ellipsized. Now the type size is computed
// from the banner text column's MEASURED width and the
// text's em width (routeNameEms, the sheet's calibrated
// table): two lines at as large as fits, down to 15 pt;
// a longer text takes a third line before it takes a
// smaller size (the head block measures itself, so the
// extra line just grows the banner — nothing overlaps).
// allowFontScaling={false} rides along, so the system
// font scale can't inflate the type past the math. The
// text fits WHOLE or the size drops trying — never "…".
function bannerRoadFit(
  text: string,
  avail: number,
): { fontSize: number; lines: number } {
  if (!avail) return { fontSize: 24, lines: 2 }; // pre-measure
  const ems = routeNameEms(text);
  if (!ems) return { fontSize: 24, lines: 2 };
  for (const lines of [2, 3]) {
    const size = Math.floor((avail * lines * 0.94) / ems);
    if (size >= 15) return { fontSize: Math.min(24, size), lines };
  }
  const size = Math.floor((avail * 3 * 0.94) / ems);
  return { fontSize: Math.max(10, Math.min(24, size)), lines: 3 };
}

function RouteSheet({
  nav,
  theme,
  bottom,
  onChoose,
  onCancelChoose,
}: {
  nav: NavSnapshot;
  theme: ThemePalette;
  bottom: number;
  onChoose: (i: number) => void;
  onCancelChoose: () => void;
}) {
  // The name wrap's measured width (every row's wrap is the
  // same flex width; any row's layout report serves all).
  const [nameW, setNameW] = useState(0);
  const reportNameW = (e: { nativeEvent: { layout: { width: number } } }) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && Math.abs(w - nameW) > 1) setNameW(w);
  };
  return (
    <View
      style={[
        styles.routeSheet,
        { bottom, backgroundColor: theme.panel, borderColor: theme.panelBorder },
      ]}>
      <Text style={[styles.routeSheetTitle, { color: theme.text }]}>
        Pick your route{nav.engineNote ? ` · ${nav.engineNote}` : ''}
      </Text>
      {nav.routeOptions.map((opt, i) => {
        const roads = routeRoadsShort(opt);
        const name = `${i === 0 ? 'Fastest' : `Route ${i + 1}`}${
          roads ? ` · ${roads}` : ''
        }`;
        return (
          <Pressable
            key={i}
            style={[
              styles.routeSheetRow,
              i > 0
                ? { borderTopWidth: 1, borderTopColor: theme.panelBorder }
                : null,
            ]}
            onPress={() => onChoose(i)}>
            <View style={styles.routeSheetNameWrap} onLayout={reportNameW}>
              <Text
                style={[
                  styles.routeSheetName,
                  { color: theme.accent, fontSize: routeNameFontSize(name, nameW) },
                ]}
                numberOfLines={1}
                allowFontScaling={false}>
                {name}
              </Text>
              {opt.restrictionsPartiallyIgnored ? (
                <Text style={[styles.routeSheetNote, { color: theme.textDim }]}>
                  Some truck limits could not be applied
                </Text>
              ) : null}
            </View>
            <Text
              style={[styles.routeSheetMeta, { color: theme.text }]}
              allowFontScaling={false}>
              {formatDuration(opt.minutes)} · {formatMiles(opt.miles)}
              {opt.hasToll ? ' · has tolls' : ''}
            </Text>
          </Pressable>
        );
      })}
      <Pressable style={styles.cancelBtn} onPress={onCancelChoose}>
        <Text style={[styles.cancelText, { color: theme.textDim }]}>Cancel</Text>
      </Pressable>
    </View>
  );
}

// ---------- styles ----------

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },

  topZone: {
    // Phase 2: the whole nav chrome at the top of the
    // screen is one zone — banner in flow on top, the left
    // stack flowing under it, the right column pinned to
    // the banner's measured bottom. Clean-top step: the
    // zone starts at the very top now (the brand header
    // bar is gone). box-none so the map still takes
    // touches everywhere the chrome isn't.
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 20,
  },
  banner: {
    // Phase 3 slim: same facts, less height — minHeight
    // 108 → 74, tighter padding, smaller arrow well. The
    // head block measures whatever it really is (a wrapped
    // road name or the lane strip grows it), so slimming
    // the base never clips anything.
    marginHorizontal: 8,
    minHeight: 74,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  leftStack: {
    // The stack's lane: starts 8 from the left, stops 104
    // from the right (right column is 88 wide at right 8,
    // plus an 8 gap) — nothing in the stack can ever reach
    // under the column. Items flow with 6 dp gaps.
    marginTop: 6,
    marginLeft: 8,
    marginRight: 104,
    gap: 6,
    alignItems: 'flex-start',
  },
  bannerArrow: { width: 48, alignItems: 'center', justifyContent: 'center' },
  bannerText: { flex: 1, paddingLeft: 6 },
  bannerDist: { fontSize: 17, fontWeight: '800' },
  bannerRoad: { fontSize: 24, fontWeight: '900' },
  bannerLanes: { marginTop: 3 },
  exitChip: {
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginLeft: 6,
  },
  exitChipText: { fontSize: 14, fontWeight: '900' },
  speakerBtn: {
    alignSelf: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  speakerGlyph: { fontSize: 24, fontWeight: '900' },
  speakerLabel: { fontSize: 11, fontWeight: '700' },
  // SIMPLE step (Dec 28, 2026): the Polish right column
  // (speed + trip card + End trip at width 176) is gone.
  // The speed box stands alone in this wrap, keyed inline
  // to the measured head block; the trip facts and End
  // trip live in the bottom stack styles below.
  speedBoxWrap: { position: 'absolute', right: 8, width: 88, zIndex: 18 },
  colBox: {
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  speedNum: { fontSize: 30, fontWeight: '900', lineHeight: 32 },
  // SPEED LIMIT STACK (FIX step, Dec 28, 2026): the
  // limit block under the actual speed — hairline,
  // label, big number — same box, known limits only.
  limitDivider: { height: 1, alignSelf: 'stretch', marginVertical: 4, marginHorizontal: 8 },
  limitLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  limitNum: { fontSize: 24, fontWeight: '900', lineHeight: 26 },
  // SIMPLE step: the alert slot under the banner — one
  // line of title, one of sub, white on the alert color.
  alertSlot: {
    marginTop: 6,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  alertTitle: { color: '#FFF', fontSize: 19, fontWeight: '900' },
  alertSub: { color: '#FFF', fontSize: 16, fontWeight: '800', marginTop: 1 },
  // SIMPLE step: the bottom stack (summary bar + buttons),
  // anchored to the screen's bottom edge (= the tab bar's
  // top edge). box-none at the wrap so the map still takes
  // touches in the gaps; the bar and buttons take their own.
  navBottomStack: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 0,
    gap: 6,
    zIndex: 20,
  },
  // ADDRESS LINE (Dec 29, 2026): the old app's bottom
  // address line (its build #63, item 5; size step in
  // its build #99) — plain white shadowed text at the
  // bottom LEFT of the stack, no pill, no panel: the
  // words sit on the map the way his old app showed
  // them.
  addrLineWrap: {
    alignSelf: 'flex-start',
  },
  addrLineText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  tripBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  tripCell: { flex: 1, alignItems: 'center' },
  tripVal: { fontSize: 19, fontWeight: '900' },
  tripLab: { fontSize: 11, fontWeight: '700', marginTop: 1 },
  navBtnRow: { flexDirection: 'row', gap: 6 },
  navBtn: {
    flex: 1,
    // TWITCH+SMOKE step (Dec 28, 2026): 54 -> 44 dp —
    // Austin on the Simple build: the three buttons
    // smaller. Same row, same order, same actions; the
    // whole bottom stack drops the same 10 dp and the
    // offsets keyed to it (nine-dots, Resume, pin cards)
    // drop with it.
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  navBtnText: { color: '#FFF', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  offRoute: {
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  offRouteText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  restoredLine: {
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  restoredText: { fontSize: 13, fontWeight: '700' },
  idleStack: {
    // Idle (not navigating) home for the GPS-weak chip
    // ONLY (step 2 moved weather + compass up top):
    // bottom-left, stacked above the WEIGH chip (bottom 40,
    // ~40 tall) with a 12 dp gap.
    position: 'absolute',
    left: 8,
    bottom: 92,
    gap: 6,
    alignItems: 'flex-start',
    zIndex: 12,
  },
  idleTopStack: {
    // Step 2: idle weather + compass, top-left under the
    // search panel. `top` is set inline from the panel's
    // measured height (+6 gap), so the stack follows the
    // card whatever state it's in and never overlaps it.
    position: 'absolute',
    left: 8,
    gap: 2,
    alignItems: 'flex-start',
    zIndex: 12,
  },
  weatherPlain: {
    // Weather rides on the map with NO box behind it (his
    // long-standing rule). Step 2 (Austin, Dec 24): SOLID
    // WHITE letters in both looks — he picked white over
    // the see-through glass side by side — so the color is
    // set inline as '#FFFFFF', not the theme text (night
    // theme text is a warm cream). The soft dark shadow is
    // what keeps white text readable over bright satellite
    // fields and snow alike.
    fontSize: 19,
    fontWeight: '800',
    paddingHorizontal: 2,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  compassPlain: {
    // Step 2: the compass is ONE letter (N, NE, …) in the
    // same solid white as the weather, a touch smaller.
    // COMPASS BUTTON MOVE (Dec 27, 2026): the letter now
    // sits in the compass row under the weather, directly
    // RIGHT of the compass button. Same soft shadow so it
    // reads over any map.
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    paddingHorizontal: 2,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  gpsChip: {
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  gpsText: { fontSize: 14, fontWeight: '800' },
  weighChip: {
    // Phase 3: smaller footprint (the road owns the screen)
    // — padding trimmed, type one step down, still bold and
    // high-contrast so it reads at a glance.
    position: 'absolute',
    left: 8,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    zIndex: 12,
  },
  weighText: { fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
  dotsWrap: { position: 'absolute', right: 10, width: 52, height: 52, zIndex: 22 },
  dotsBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsGrid: {
    width: 26,
    height: 26,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  menuScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
    zIndex: 38,
  },
  menuCard: {
    // The approved picture: one big card, centered, rows a
    // thumb tall. Sits above the scrim and every piece of
    // driving chrome; the tape and tab bar stay visible
    // below it.
    position: 'absolute',
    left: 24,
    right: 24,
    top: '19%',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    zIndex: 40,
  },
  menuHead: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    marginBottom: 4,
  },
  menuBack: { padding: 6, marginLeft: -6 },
  menuTitle: { fontSize: 20, fontWeight: '900', flex: 1 },
  menuClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.10)',
  },
  menuIcon: { width: 38 },
  menuRowText: { fontSize: 21, fontWeight: '800', flex: 1 },
  menuSub: { fontSize: 13, fontWeight: '700' },
  menuNote: { fontSize: 14, fontWeight: '600', paddingVertical: 8, lineHeight: 19 },
  segBlock: { paddingVertical: 8 },
  segLabel: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  segRow: { flexDirection: 'row', gap: 10 },
  segPill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segPillText: { fontSize: 16, fontWeight: '800' },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  stepText: { fontSize: 15, flex: 1 },
  stepMiles: { fontSize: 14, fontWeight: '700', paddingTop: 1 },
  resumeBtn: {
    // Bottom-CENTER (phase 2 overlap audit): the right side is
    // the column's and the nine-dots panel's territory; centered
    // at bottom 104 the button clears the WEIGH chip (left), the
    // dots (right), the tape (below) and the rig's rear (above).
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 12,
    zIndex: 22,
  },
  resumeText: { color: '#FFF', fontSize: 17, fontWeight: '900' },
  compassRow: {
    // COMPASS BUTTON MOVE (Dec 27, 2026): the row under
    // the weather line in both top-left stacks — the
    // compass button and the direction letter side by
    // side ([button] N, his approved mockup), the row
    // nudged down a little off the weather (marginTop on
    // top of the stacks' own gap).
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  compassBtn: {
    // COMPASS BUTTON (Dec 27, 2026): a 48 dp circle. It
    // no longer positions itself: since the move it sits
    // IN the compass row of the top-left weather stacks
    // (idle + NavChrome), so the stacks own its placement
    // and it can never overlap the banner, the search
    // panel or the truck. SEE-THROUGH DIAL (Dec 28,
    // 2026, approved mockup compass-thinring-mockup.png):
    // NO filled face — the center is transparent, the
    // map shows through, and the ring is a thin
    // soft-white line like the nine-dots button's edge,
    // so nothing on the dial glows white at night. The
    // locked state overrides the ring with the accent
    // (see CompassButton), exactly as before.
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: 'rgba(208,213,218,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  destPin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderBottomRightRadius: 2,
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  destPinHole: { width: 11, height: 11, borderRadius: 5.5, backgroundColor: '#FFF' },
  // Push-and-hold step: the pressed-spot ring, the saved
  // pin (navy disc, orange heart — reads apart from the
  // orange destination teardrop at a glance), the
  // keep-holding chip, and the two-button card (the
  // RouteSheet's panel shape, two fat rows: one tap,
  // done, eyes back on the road).
  holdDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 4,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  savedPin: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#0A1E3C',
    borderWidth: 2,
    borderColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedPinDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF7A1A' },
  holdChip: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 150,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 9,
    zIndex: 24,
  },
  holdChipText: { fontSize: 16, fontWeight: '800' },
  pinCard: {
    // SIMPLE step: bottom 8 -> 130 so the cards clear
    // NavChrome's bottom stack (bar + buttons) while
    // navigating; idle has no stack and the cards
    // simply ride a little higher. TWITCH+SMOKE step:
    // the stack shrank 10 dp with the smaller buttons,
    // so the cards drop 130 -> 120 with it.
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 120,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    zIndex: 24,
  },
  pinCardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  pinCardNameWrap: { flex: 1 },
  pinCardTitle: { fontSize: 18, fontWeight: '900' },
  pinCardDetail: { fontSize: 14, fontWeight: '600', marginTop: 1 },
  pinCardX: { fontSize: 19, fontWeight: '800', paddingHorizontal: 4 },
  pinCardBtn: {
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 8,
  },
  pinCardBtnText: { color: '#FFF', fontSize: 17, fontWeight: '900' },
  pinCardBtnAlt: { backgroundColor: 'transparent', borderWidth: 1 },
  pinCardBtnAltText: { fontSize: 17, fontWeight: '900' },
  searchCard: {
    position: 'absolute',
    left: 8,
    right: 8,
    borderRadius: 14,
    padding: 12,
    zIndex: 20,
  },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchInput: {
    // Step 1 gave the field a fixed single-line height, but
    // on Austin's phone the phrase STILL clipped to "Where
    // are" (his Dec 24 field catch) — the system font scale
    // was inflating the type past the box. Step 2 fix: the
    // font size is COMPUTED from the field's measured width
    // (see SearchPanel), font scaling is locked off, and
    // the row was rebalanced (tighter gaps, slimmer speaker
    // + Home buttons, slimmer field padding) so the field
    // gets the room. fontSize here is only the pre-measure
    // fallback; the inline computed size wins.
    flex: 1,
    fontSize: 19,
    fontWeight: '600',
    height: 58,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
  },
  voiceBtn: {
    width: 50,
    height: 58,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeBtn: { borderRadius: 10, paddingHorizontal: 11, paddingVertical: 16 },
  homeBtnText: { color: '#FFF', fontSize: 17, fontWeight: '900' },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12 },
  planText: { fontSize: 16, fontWeight: '700' },
  searchMsg: { fontSize: 15, fontWeight: '600', paddingTop: 10 },
  resultRow: { borderTopWidth: 1, paddingVertical: 12 },
  resultName: { fontSize: 19, fontWeight: '800' },
  resultDetail: { fontSize: 15, fontWeight: '600' },
  // Route sheet step: the slim bottom sheet — title, one
  // row per route, Cancel centered under the rows. About a
  // fifth of the screen for three routes.
  routeSheet: {
    position: 'absolute',
    left: 8,
    right: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 4,
    zIndex: 20,
  },
  routeSheetTitle: { fontSize: 16, fontWeight: '900', marginBottom: 2 },
  routeSheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },
  routeSheetNameWrap: { flex: 1 },
  routeSheetName: { fontSize: 17, fontWeight: '900' },
  routeSheetMeta: { fontSize: 16, fontWeight: '700' },
  routeSheetNote: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  cancelBtn: { alignItems: 'center', paddingVertical: 8 },
  cancelText: { fontSize: 16, fontWeight: '700' },
  arrivedCard: {
    position: 'absolute',
    left: 8,
    right: 8,
    borderRadius: 14,
    padding: 18,
    zIndex: 20,
    alignItems: 'center',
  },
  arrivedTitle: { fontSize: 24, fontWeight: '900' },
  arrivedName: { fontSize: 18, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  arrivedBtn: { borderRadius: 10, paddingHorizontal: 34, paddingVertical: 12, marginTop: 14 },
  arrivedBtnText: { color: '#FFF', fontSize: 17, fontWeight: '900' },
});
