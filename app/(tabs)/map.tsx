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
  type CameraRef,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DashView } from '../../components/DashView';
import { GoogleMapView, type CamCmd } from '../../components/GoogleMapView';
import { LaneStrip } from '../../components/LaneStrip';
import { TurnArrow } from '../../components/TurnArrow';
import { TurnArrowLens } from '../../components/TurnArrowLens';
import { WeatherFx } from '../../components/WeatherFx';
import { searchPlaces, type PlaceResult } from '../../constants/geocode';
import {
  bearingAtAlong,
  compassLabel,
  drawnRotationDeg,
  formatDuration,
  formatMiles,
  formatTurnDistance,
  haversineM,
  headingDeltaDeg,
  pickFacingDeg,
  projectOntoRoute,
  softenFacingDeg,
  zoomForMetersPerPixel,
  type Coord,
} from '../../constants/geo';
import { baseStyle, withRadar } from '../../constants/mapStyle';
import {
  cancelChoosing,
  chooseRoute,
  endTrip,
  planTrip,
  toggleMuted,
  useNav,
  type NavSnapshot,
} from '../../constants/navStore';
import { routeRoadsShort } from '../../constants/routing';
import { playSignalClick } from '../../constants/sounds';
import { speak } from '../../constants/voice';
import { precipKind } from '../../constants/weather';
import { nearestWeigh } from '../../constants/poiData';
import { updateSettings, useSettings } from '../../constants/settings';
import {
  DAY_THEME,
  NIGHT_THEME,
  routeSegmentColors,
  type ThemePalette,
} from '../../constants/theme';
import { fetchHereTrafficFlow, type HereTrafficSegment } from '../../constants/traffic';
import {
  isTruckMake,
  truckLampImage,
  truckLightBarImages,
  truckSeqLampImages,
  truckWinStrobeImages,
  truckTopImage,
  truckMarkerScale,
  truckMirrorSpot,
  type TruckMake,
} from '../../constants/vehicles';

const SCREEN = Dimensions.get('window');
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
};

export default function MapScreen() {
  const nav = useNav();
  const settings = useSettings();
  const insets = useSafeAreaInsets();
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
  const [display, setDisplay] = useState<Display | null>(null);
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
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [blinkOn, setBlinkOn] = useState(true);
  const [idleWeighMi, setIdleWeighMi] = useState<number | null>(null);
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
  }, [settings.mapDisplay]);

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
  useEffect(() => {
    if (!nav.pos) return;
    const pos = nav.pos;
    let segIdx = 0;
    let alongM = 0;
    let routeBearing: number | null = null;
    if (nav.route && navigating) {
      const proj = projectOntoRoute(pos, nav.route.coords, nav.route.cum, projHint.current);
      if (proj) {
        projHint.current = proj.segIndex;
        segIdx = proj.segIndex;
        alongM = proj.alongM;
        if (proj.crossM <= 25) {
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
    const target = pickFacingDeg({
      speedMph: nav.speedMph,
      routeBearingDeg: routeBearing,
      gpsCourseDeg: nav.headingDeg,
      compassDeg: nav.compassDeg,
      heldDeg: lastBearing.current,
    });
    lastBearing.current = target;
    const now = Date.now();
    let bearing: number;
    if (smoothBearingRef.current == null) {
      bearing = target;
    } else {
      const dt = Math.min(2.5, Math.max(0.05, (now - smoothAtRef.current) / 1000));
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
    setDisplay({ pos, segIdx, alongM, bearing });
  }, [nav.pos, nav.route, nav.status, navigating, nav.headingDeg, nav.speedMph, nav.compassDeg]);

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
    const usableH = SCREEN.height * 0.52; // truck rides low-center; road opens above
    let mpp = (lookMi * 1609.344) / usableH;
    // WHOLE-RIG FIT: the rear of the rig (0.84 of its length
    // behind the GPS point) must stay on screen with clear
    // space under it — never zoom in past the fit. This is a
    // floor on zoom-IN only; it never shrinks the truck.
    const rigM = (settings.bobtail ? 8.2 : settings.truckProfile.lengthFt * 0.3048);
    const fitMpp = (0.84 * rigM) / Math.max(60, SCREEN.height * 0.3);
    mpp = Math.max(mpp, fitMpp);
    let zoom = zoomForMetersPerPixel(mpp, lat);
    // Frame the whole turn inside ~3.5 miles: zoom out (only
    // out) until the turn fits the lookahead — but never past
    // zoom 13.8, so framing a far turn can't shrink the rig
    // to a postage stamp (phase 1 did exactly that).
    const m = nav.maneuver;
    if (navigating && m && m.distanceMi < 3.5 && m.distanceMi > lookMi) {
      const needMpp = ((m.distanceMi * 1609.344) / usableH) * 1.02;
      zoom = Math.max(13.8, Math.min(zoom, zoomForMetersPerPixel(needMpp, lat)));
    }
    // Approach / arrival close-up (phase 2): under 10 mph the
    // last stretch feels CLOSE, like the old app at its best;
    // on arrival the camera settles in tight on the rig.
    if (navigating && speed < 10) zoom = Math.max(zoom, 16.2);
    if (nav.status === 'arrived') zoom = Math.max(zoom, 17.2);
    // Pinch hold: the driver's zoom wins for a full minute.
    const uz = userZoomRef.current;
    if (uz && Date.now() < uz.until) zoom = uz.zoom;
    else if (uz) userZoomRef.current = null;
    zoom = Math.max(11.5, Math.min(17.8, zoom));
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
    const bearing = display.bearing;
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
    // One command stream, two players (step 3): the Google
    // display consumes camCmd; MapLibre plays it natively.
    // Note the pinch hold is already INSIDE this stream —
    // while a hold runs, the computed zoom above IS the
    // driver's held zoom, so no command issued in that
    // minute can override his zoom on either picture.
    setCamCmd({
      lat: display.pos.latitude,
      lng: display.pos.longitude,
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
        center: [display.pos.longitude, display.pos.latitude],
        zoom,
        bearing,
        duration: 650,
      });
    }
  }, [display, following, nav.maneuver, nav.speedMph, nav.status, navigating, settings.bobtail, settings.truckProfile.lengthFt, googleActive]);

  // ---------- gesture bookkeeping ----------
  const onRegion = (e: { nativeEvent: ViewStateChangeEvent }, settled: boolean) => {
    const vs = e.nativeEvent;
    if (!vs.userInteraction) return;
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

  // ---------- near-turn blink phase (450 ms, his signal) ----------
  const blinkWindow =
    navigating &&
    nav.maneuver != null &&
    nav.maneuver.distanceMi <= 1.0 &&
    (nav.maneuver.kind === 'left' || nav.maneuver.kind === 'right');
  useEffect(() => {
    if (!blinkWindow) return;
    const t = setInterval(() => setBlinkOn((b) => !b), 450);
    return () => clearInterval(t);
  }, [blinkWindow]);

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
  // The blink AND the click speed up IN STEPS as the
  // turn gets closer (routefix step, Austin, Dec 25, 2026,
  // 1:45 PM CT — replaces the heading-up step's single
  // jump inside 0.1 mi): normal pace (425 ms toggles)
  // at distance, ~320 ms inside 0.3 mi, ~260 ms inside
  // 0.2 mi, fastest ~213 ms inside 0.1 mi (the existing
  // top speed). Gradual steps, not one jump. Blink and
  // click share the one interval below, so they stay in
  // sync at every step.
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
  // the turn nears (item above). The CLICK (sample B, the
  // soft modern tick he picked Dec 25, 2026, 1:45 PM CT)
  // keeps the old blink's rhythm: tick as the sweep opens
  // (and a first tick the moment the window opens),
  // tock as the lamps go off. Sound plays only while the
  // signals are active: this effect exists only then.
  // TURN SIGNALS ONLY — the hazards below keep their own
  // all-together flash; the sequence never touches them.
  const [signalStep, setSignalStep] = useState(0);
  useEffect(() => {
    if (!signalSide) return;
    playSignalClick(true);
    let step = 0;
    const t = setInterval(
      () => {
        step = (step + 1) % 4;
        setSignalStep(step);
        if (step === 0) playSignalClick(true);
        else if (step === 3) playSignalClick(false);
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

  // ---------- EXHAUST SMOKE (art + 4-ways step) ----------
  // Austin, Dec 25, 2026, 12:28–12:29 PM CT: "do the
  // trucks smoke?" — they did not; he tapped "Add smoke to
  // the next build." Light puffs out of BOTH stack tips:
  // light at idle/low speed, visibly heavier when he gets
  // on it (a speed rise between snapshots boosts the
  // level, which then bleeds back off). Only rigs whose
  // art shows stacks smoke (the set lives at TruckMarker);
  // the rest get no smoke rather than smoke from nowhere.
  const prevSpeedRef = useRef(nav.speedMph);
  const smokeBoostRef = useRef(0);
  const [smokeLevel, setSmokeLevel] = useState(0.3);
  useEffect(() => {
    const prev = prevSpeedRef.current;
    if (nav.speedMph > prev + 0.5) {
      smokeBoostRef.current = Math.min(
        0.55,
        smokeBoostRef.current + (nav.speedMph - prev) * 0.06,
      );
    } else {
      smokeBoostRef.current = Math.max(0, smokeBoostRef.current - 0.04);
    }
    prevSpeedRef.current = nav.speedMph;
    setSmokeLevel(
      0.3 + Math.min(0.25, nav.speedMph / 280) + smokeBoostRef.current,
    );
  }, [nav.speedMph]);

  // ---------- idle WEIGH chip (nearest station, slow refresh) ----------
  useEffect(() => {
    if (navigating || !nav.pos) return;
    const update = () => {
      if (nav.pos) setIdleWeighMi(nearestWeigh(nav.pos)?.miles ?? null);
    };
    update();
    const t = setInterval(update, 60000);
    return () => clearInterval(t);
  }, [navigating, posBucket, nav.pos]);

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
  const mapStyle = useMemo(() => {
    const base = baseStyle(
      settings.mapDisplay === 'satellite'
        ? 'satellite'
        : settings.mapDisplay === 'terrain'
          ? 'terrain'
          : 'map',
      night,
    );
    return settings.radarOverlay && radarPath ? withRadar(base, radarPath) : base;
  }, [settings.mapDisplay, settings.radarOverlay, night, radarPath]) as any;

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

  return (
    <View style={styles.root}>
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
                mapHeading={camBearing}
                zoom={settledZoom}
                rigFt={settings.truckProfile.lengthFt}
                night={night}
                signalSide={signalSide}
                signalStep={signalStep}
                hazards={hazards}
                strobeOn={hazardActive && !signalSide}
                smokeLevel={smokeLevel}
              />
            ) : null
          }
          onRegion={onRegionGoogle}
        />
      ) : (
      <MapLibreMap
        style={StyleSheet.absoluteFill}
        mapStyle={mapStyle}
        logo={false}
        attribution={false}
        touchRotate
        onRegionIsChanging={(e) => onRegion(e, false)}
        onRegionDidChange={(e) => onRegion(e, true)}>
        <Camera
          ref={cameraRef}
          maxZoom={18}
          minZoom={3}
          initialViewState={INITIAL_VIEW}
        />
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
        {display ? (
          <Marker lngLat={[display.pos.longitude, display.pos.latitude]}>
            <TruckMarker
              make={make}
              bobtail={settings.bobtail}
              bearing={display.bearing}
              mapHeading={camBearing}
              zoom={settledZoom}
              rigFt={settings.truckProfile.lengthFt}
              night={night}
              signalSide={signalSide}
              signalStep={signalStep}
              hazards={hazards}
              strobeOn={hazardActive && !signalSide}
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
          blinkOn={blinkOn}
          blinkWindow={blinkWindow}
          confirmEnd={confirmEnd}
          setConfirmEnd={setConfirmEnd}
          headingDeg={display ? display.bearing : null}
          showCompass={settings.headingTape}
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

      {/* Weather + compass, plain words. While navigating they
          live inside NavChrome's flow stack under the banner
          (phase 2 — no hand-placed tops, no overlaps). While
          idle (step 2) they stack TOP-LEFT under the search
          panel, keyed off its measured height: weather solid
          white, the compass LETTER directly under it. The
          GPS-weak chip stays bottom-left, where step 1 left
          it. */}
      {!navigating && (nav.weather || (settings.headingTape && display)) ? (
        <View
          style={[styles.idleTopStack, { top: insets.top + 4 + panelH + 6 }]}
          pointerEvents="box-none">
          {nav.weather ? (
            <Text style={[styles.weatherPlain, { color: '#FFFFFF' }]}>
              {nav.weather.tempF}° {nav.weather.label}
            </Text>
          ) : null}
          {settings.headingTape && display ? (
            <Text style={styles.compassPlain}>{compassLabel(display.bearing)}</Text>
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

      {/* WEIGH chip, bottom-left, calm navy — distance only,
          live open/closed is a phase-2 hook (no fake status). */}
      {settings.weighChip ? (
        <View
          style={[
            styles.weighChip,
            { bottom: 40, backgroundColor: theme.panelTranslucent, borderColor: theme.panelBorder },
          ]}>
          <Text style={[styles.weighText, { color: theme.text }]}>
            {(navigating ? nav.weighAheadMi : idleWeighMi) != null
              ? `WEIGH ${formatMiles((navigating ? nav.weighAheadMi : idleWeighMi) as number)}`
              : 'WEIGH'}
          </Text>
        </View>
      ) : null}

      {/* Nine-dots: navy circle, orange dots (his approved look).
          Heading-up step: the button sits snug in the
          bottom-right corner — bottom 10 — right above the
          tab bar's More end, clear of the End trip pill (his
          approved mockup, "Yes," Dec 25, 2026, 10:57 AM CT).
          Menu-dash step: the button opens the MENU CARD —
          Route, Dash, Steps, Map type, End — built to the
          picture he approved Dec 24 (mockup 7b38a3c1),
          ported from the parked phase 4. The button's spot
          and look do not change. */}
      <View style={[styles.dotsWrap, { bottom: 10 }]}>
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
                setConfirmEnd(true);
                setTimeout(() => setConfirmEnd(false), 4000);
                return;
              }
              setConfirmEnd(false);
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
          style={[styles.resumeBtn, { bottom: 104, backgroundColor: theme.accent }]}
          onPress={() => {
            userZoomRef.current = null;
            setFollowing(true);
          }}>
          <Text style={styles.resumeText}>Resume</Text>
        </Pressable>
      ) : null}

      {/* Step 2: the rolling compass TAPE is GONE (Austin:
          "keep it simple — a little N for North"). The
          compass is now one letter under the weather, in
          the stacks above. The tab bar is the very bottom. */}
    </View>
  );
}

// ---------- truck marker ----------

// Art + 4-ways step: rigs whose top art shows real
// vertical exhaust stacks — these are the rigs that get
// exhaust smoke. Judged from each rig's own art: the
// Volvos and the Cascadia wear no exposed stacks (their
// exhaust hides under the cab), the Ram hotshot is a
// pickup, and the RV / tour bus / Pac-Man have none —
// they get NO smoke rather than smoke from nowhere.
const STACK_RIGS: ReadonlySet<TruckMake> = new Set([
  'teal-flatbed',
  'car-hauler',
  'purple-bulk',
  'wrecker',
  'log-truck',
  'green-tanker',
  'blue-doubles',
  'pete-livestock',
  'pete-grain',
  'dump-truck',
  // Showcase step (Dec 25, 2026) added the new stack rigs;
  // the REMOVAL + ANGLE step (Dec 26, 2026) removes them
  // again with their trucks — only the White Car Hauler
  // stays, and its art wears stacks.
  'white-car-hauler',
]);

function TruckMarker({
  make,
  bobtail,
  bearing,
  mapHeading,
  zoom,
  rigFt,
  night,
  signalSide,
  signalStep,
  hazards,
  strobeOn,
  smokeLevel,
}: {
  make: TruckMake;
  bobtail: boolean;
  bearing: number;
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
  // no live turn signal) and the exhaust-smoke level
  // (0.3 at idle up to ~1.1 hard on it).
  hazards: boolean;
  // Facingseq step: the hazard STATE (stopped, hazards
  // engaged, no live turn signal) — drives the wrecker's
  // front light bar cycle, which runs for as long as the
  // hazards run, independent of the blink phase.
  strobeOn: boolean;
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
  const beamH = night ? rigH * 1.12 : 0;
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
  // ---------- exhaust smoke (art + 4-ways step) ----------
  // Puffs cycle out of both stack tips and trail back over
  // the rig (rig-local +y is toward the rear), growing and
  // fading as they go. The phase advances on a short
  // interval while this rig has stacks; the parent's
  // smokeLevel sets how big and dark the puffs read —
  // light at idle, heavier on the throttle. Puffs stay
  // over the rig's own box, never out on the road ahead.
  const hasStacks = STACK_RIGS.has(make);
  const [smokeTick, setSmokeTick] = useState(0);
  useEffect(() => {
    if (!hasStacks) return;
    const t = setInterval(() => setSmokeTick((v) => (v + 1) % 6), 340);
    return () => clearInterval(t);
  }, [hasStacks]);
  // Drawn rotation = facing − map heading, wrapped to
  // −180..180 (the old app's formula, its build #21 line;
  // the math lives in constants/geo as drawnRotationDeg,
  // unit-tested — facing fix step).
  const drawnDeg = drawnRotationDeg(bearing, mapHeading);
  return (
    <View style={{ width: S, height: S }}>
      <View
        style={{
          width: S,
          height: S,
          transform: [{ rotate: `${drawnDeg}deg` }],
        }}>
        {night ? (
          <Image
            source={BEAM}
            style={{
              position: 'absolute',
              width: beamW,
              height: beamH,
              left: (S - beamW) / 2,
              top: truckTop - beamH + rigH * 0.05,
              opacity: 0.85,
            }}
            resizeMode="stretch"
          />
        ) : null}
        <Image
          source={truckTopImage(make, bobtail) as never}
          style={{
            position: 'absolute',
            width: rigW,
            height: rigH,
            left: truckLeft,
            top: truckTop,
          }}
          resizeMode="stretch"
        />
        {strobeOn && barStates ? (
          <Image
            source={barStates[barIdx] as never}
            style={{
              position: 'absolute',
              width: rigW,
              height: rigH,
              left: truckLeft,
              top: truckTop,
            }}
            resizeMode="stretch"
          />
        ) : null}
        {strobeOn && winStates ? (
          <Image
            source={winStates[winIdx] as never}
            style={{
              position: 'absolute',
              width: rigW,
              height: rigH,
              left: truckLeft,
              top: truckTop,
            }}
            resizeMode="stretch"
          />
        ) : null}
        {sig ? (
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
            {/* SEQUENTIAL tail lamps, turning side — the
                rig's OWN three rear lamps on that side,
                lit cumulatively by sub-step (1 · 1+2 ·
                1+2+3, sweeping outward). Each is a
                per-lamp layer in the identical box as the
                art, exactly like the 4-ways layer — same
                size, same place, no drawn shapes. A rig
                with no fitted lamps on that side (Pac-Man)
                signals with the amber marker + arrow only. */}
            {seqLamps
              ? seqLamps.map((lampSrc, idx) =>
                  lampSrc && idx <= signalStep ? (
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
                )
              : null}
            {/* Green LED arrow beside the cab — his approved
                lens drawing, pointing the turn way. */}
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
          </>
        ) : null}
        {hazards ? (
          <>
            {/* AUTO 4-WAYS (routefix redo; middle-3
                correction by the facing fix step) — the
                rig's OWN painted rear lights flashing:
                this rig's lamp layer (its actual lens
                pixels, brightened in place — same size,
                same place) over the art in the identical
                box, plus a green arrow beside the cab on
                BOTH sides. The layer carries the SIDE
                clusters + back/gate markers ONLY: the
                middle 3 lights never flash (Austin,
                Dec 25, 2026, 2:06 PM CT — they stay
                unlit, exactly as approved in
                stopped-lights-no-middle.mp4). Renders
                only on the ON half of the 0.85 s phase
                the parent drives. A rig with no lamp
                layer (Pac-Man — no painted rear lamps)
                flashes the arrows only. */}
            {lampSrc ? (
              <Image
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
            ) : null}
            <View
              style={{ position: 'absolute', left: arrowLeftL, top: arrowTop }}>
              <TurnArrowLens side="left" size={arrowSize} tone="green" />
            </View>
            <View
              style={{ position: 'absolute', left: arrowLeftR, top: arrowTop }}>
              <TurnArrowLens side="right" size={arrowSize} tone="green" />
            </View>
          </>
        ) : null}
        {hasStacks ? (
          <>
            {/* EXHAUST SMOKE — three puffs per stack in a
                six-step cycle, trailing back over the rig,
                growing and fading. Drawn over the art (it
                is in the air above the stacks) but sized
                and faded by smokeLevel so it stays a wisp
                at idle and only reads as a real puff when
                he is on it. */}
            {[0, 1].map((sideIdx) =>
              [0, 1, 2].map((i) => {
                const p = ((smokeTick + i * 2 + sideIdx) % 6) / 6;
                const tipX = truckLeft + rigW * (sideIdx === 0 ? 0.13 : 0.87);
                const tipY = truckTop + rigH * 0.03;
                const d = (8 + p * 26) * (0.7 + smokeLevel * 0.5);
                return (
                  <View
                    key={`${sideIdx}-${i}`}
                    style={{
                      position: 'absolute',
                      left: tipX - d / 2 + (sideIdx === 0 ? -1 : 1) * p * 4,
                      top: tipY + p * rigH * 0.14 - d / 2,
                      width: d,
                      height: d,
                      borderRadius: d / 2,
                      backgroundColor: `rgba(88,88,88,${(
                        0.34 *
                        (1 - p) *
                        smokeLevel
                      ).toFixed(3)})`,
                    }}
                  />
                );
              }),
            )}
          </>
        ) : null}
      </View>
    </View>
  );
}

// ---------- nav chrome: banner + stops strip + right column ----------

function NavChrome({
  nav,
  theme,
  top,
  blinkOn,
  blinkWindow,
  confirmEnd,
  setConfirmEnd,
  headingDeg,
  showCompass,
}: {
  nav: NavSnapshot;
  theme: ThemePalette;
  top: number;
  blinkOn: boolean;
  blinkWindow: boolean;
  confirmEnd: boolean;
  setConfirmEnd: (v: boolean) => void;
  // Step 2: the compass letter under the weather. headingDeg
  // is the same held display bearing the old tape used;
  // null = no heading known yet, render nothing.
  headingDeg: number | null;
  showCompass: boolean;
}) {
  const m = nav.maneuver;
  const lanes =
    m && m.distanceMi < 3.5 ? (nav.lanes ?? m.step.lanes ?? null) : null;
  const overspeed =
    nav.speedLimitMph != null && nav.speedMph > nav.speedLimitMph + 2;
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
    <View style={[styles.topZone, { top }]} pointerEvents="box-none">
      {/* HEAD BLOCK: the slim banner alone, measured so the
          column starts below it. */}
      <View
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0 && Math.abs(h - headH) > 1) setHeadH(h);
        }}>
        <View
          style={[
            styles.banner,
            { backgroundColor: theme.panelTranslucent, borderColor: theme.panelBorder },
          ]}>
          {m ? (
            <>
              <View style={styles.bannerArrow}>
                {blinkWindow ? (
                  blinkOn ? (
                    <TurnArrow kind={m.kind} size={44} tone="green" />
                  ) : (
                    <View style={{ width: 44, height: 44 }} />
                  )
                ) : (
                  <TurnArrow kind={m.kind} size={44} tone="white" />
                )}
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
      </View>

      {/* THE STACK: what little remains under the head block,
          in flow, each in its own lane. Order: transient line
          (off-route OR restored — never both), weather as
          SOLID WHITE text (no box; step 2), the compass
          LETTER directly under the weather (step 2), GPS
          weak. */}
      <View style={styles.leftStack} pointerEvents="box-none">
        {nav.offRoute ? (
          <View style={[styles.offRoute, { backgroundColor: theme.danger }]}>
            <Text style={styles.offRouteText}>Off route — rerouting…</Text>
          </View>
        ) : nav.restored ? (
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
        {showCompass && headingDeg != null ? (
          <Text style={styles.compassPlain}>{compassLabel(headingDeg)}</Text>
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

      {/* Right column, narrower: speed+LIMIT one box on top,
          then the trip — each value on its own line so
          nothing clips. Starts below the measured head
          block in its own lane at the right. */}
      <View style={[styles.column, { top: headH + 6 }]}>
        <View
          style={[
            styles.colBox,
            { backgroundColor: theme.panelTranslucent, borderColor: theme.panelBorder },
          ]}>
          <Text
            style={[
              styles.speedNum,
              { color: overspeed ? theme.danger : theme.accent },
            ]}>
            {Math.round(nav.speedMph)}
          </Text>
          <Text style={[styles.limitText, { color: theme.text }]}>
            LIMIT {nav.speedLimitMph != null ? nav.speedLimitMph : '—'}
          </Text>
        </View>
        <View
          style={[
            styles.colBox,
            { backgroundColor: theme.panelTranslucent, borderColor: theme.panelBorder },
          ]}>
          <Text style={[styles.colBig, { color: theme.text }]}>
            {formatMiles(nav.milesLeft)}
          </Text>
          <Text style={[styles.colSmall, { color: theme.textDim }]}>left</Text>
          <Text style={[styles.colBig, { color: theme.text }]}>
            {formatDuration(nav.minutesLeft)}
          </Text>
          <Text style={[styles.colSmall, { color: theme.textDim }]}>arrive</Text>
          <Text style={[styles.colClock, { color: theme.text }]}>
            {nav.arrivalClock}
          </Text>
        </View>
        <Pressable
          style={[
            styles.endBtn,
            { backgroundColor: confirmEnd ? theme.danger : theme.panelTranslucent },
          ]}
          onPress={() => {
            if (nav.speedMph > 3 && !confirmEnd) {
              setConfirmEnd(true);
              setTimeout(() => setConfirmEnd(false), 4000);
              return;
            }
            setConfirmEnd(false);
            endTrip();
          }}>
          <Text style={styles.endBtnText}>{confirmEnd ? 'Tap again to end' : 'End trip'}</Text>
        </Pressable>
      </View>

    </View>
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
  column: { position: 'absolute', right: 8, width: 88, gap: 6, zIndex: 18 },
  colBox: {
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  speedNum: { fontSize: 30, fontWeight: '900', lineHeight: 32 },
  limitText: { fontSize: 13, fontWeight: '800' },
  colBig: { fontSize: 17, fontWeight: '900' },
  colSmall: { fontSize: 11, fontWeight: '700', marginBottom: 3 },
  colClock: { fontSize: 14, fontWeight: '800' },
  endBtn: { borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  endBtnText: { color: '#FFF', fontSize: 13, fontWeight: '800', textAlign: 'center' },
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
    // same solid white as the weather, a touch smaller,
    // sitting directly under the weather line. Same soft
    // shadow so it reads over any map.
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
