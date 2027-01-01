// The GOOGLE MAP DISPLAY — Fresh step 3 (Austin's "Start"
// on the Google step, Dec 24, 2026: Google Maps with their
// auto zoom, our pinch kept on top, frozen for one minute).
// Lifted from the parked phase-4 branch (its item 2) onto
// the step-2 source; the step-3 spec governs where they
// differ. The old app's Display: Google (build #36),
// rebuilt for Fresh as a pure renderer: map.tsx keeps owning
// every piece of state, every route computation, and every
// badge/marker view — this component only swaps the basemap
// picture and re-draws the same facts with react-native-maps
// primitives. Our route line, HERE traffic lines, driven
// trail, stop dots, destination pin, and the truck itself
// ride on top unchanged.
//
// Standing rulings honored here:
//  - Google's own traffic dots stay OFF (Dec 20 ruling) —
//    showsTraffic is false; traffic is OUR HERE lines.
//  - The radar rides as a tile overlay capped at zoom 7 —
//    RainViewer's public tiles stop at z7 and answer past it
//    with a "Zoom Level Not Supported" badge (the old app's
//    build #80 root cause); the layer also only mounts at
//    zoomed-out views where radar means anything.
//  - The standard map wears the Hammer Lane brand styles
//    (ported data from the old app's build #38: cream/navy/
//    orange by day, deep navy + burnt-orange highways by
//    night) so the Google picture doesn't "look too much
//    like Google" (Austin, Nov 23, 2026).
//
// How the truck marker renders here — REWORKED by the
// GOOGLE FLASH step (Dec 26, 2026). Field evidence (Austin,
// Dec 26, 8:18–8:30 AM CT, Angle build): on this display
// the stopped truck's hazard lights came ON but STEADY —
// never flashing — and the truck started out blurry until
// he zoomed. On Our map the same lights flash correctly.
// Root cause, verified in the installed react-native-maps
// 1.29.11 Android source (MapMarker.java /
// ViewChangesTracker.java): a custom-view marker's icon is
// a BITMAP SNAPSHOT of the child view tree
// (createDrawable() -> this.draw(canvas) -> setIcon). The
// snapshot only refreshes through ViewChangesTracker,
// which re-draws a marker only while its `updated` budget
// lasts — one snapshot per arming, then the marker drops
// out of the tracker. The budget is re-armed by prop and
// layout changes, but NOT reliably by the lamp layers'
// mount/unmount deep inside the truck view (the library's
// image-load re-arm hack covers only the marker's DIRECT
// child), and a bare coordinate update adds budget without
// re-joining the tracker at all. Once the budget and the
// tracker disagree, the icon freezes on whatever frame was
// last captured — an ON frame of the hazards reads as
// "lights on but not flashing", and the first snapshot
// (taken before the truck view reached its real laid-out
// size — createDrawable falls back to 100x100) reads as
// the blur that only a zoom (a size change, the one event
// that always forces a fresh full-size snapshot) cleared.
// The fix: this display no longer relies on the tracker.
// tracksViewChanges is OFF for the truck marker, and the
// marker is re-snapshotted EXPLICITLY — Marker.redraw(),
// which posts a fresh updateMarkerIcon() on the main
// thread — driven by the truck view itself: TruckMarker
// calls the MarkerRedrawContext callback after every one
// of its commits (hazard phase, signal sub-step, strobe
// steps, rotation, size, night), and this component
// coalesces those calls (one snapshot per 50 ms at most,
// always of the newest state) and adds one on every camera
// settle. Snapshots now happen exactly when the picture
// changes — no 40 ms tracker loop, no budget to drain —
// which also keeps the marker work cheap: while parked,
// the only snapshots are the blink/strobe beats
// themselves. The MapLibre picture renders the same
// TruckMarker as a live view (no snapshot, no context),
// so it is untouched by all of this. Austin's road test
// decides whether the flash reads on this display now.
//
// PUSH-AND-HOLD + CLOSER ZOOM (Dec 27, 2026): this
// display now takes the same long-press the MapLibre
// picture takes (an optional onLongPress prop feeding
// map.tsx's one shared handler — the press starts the
// ~1 s composed hold there), draws the pressed spot and
// the saved pins map.tsx hands it (pin taps ride the
// Marker's own onPress — the snapshot children can't
// take touches), and its zoom cap is set explicitly:
// maxZoomLevel 20, matching the MapLibre Camera, with
// the shared command stream clamped at 19.8.

import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, {
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  UrlTile,
  type MapMarker,
  type MapStyleElement,
  type Region,
} from 'react-native-maps';

import type { Coord } from '../constants/geo';
import type { AheadStop } from '../constants/poiData';
import type { SavedPin } from '../constants/savedPins';
import type { ThemePalette } from '../constants/theme';
import type { HereTrafficSegment } from '../constants/traffic';

// The redraw channel described in the header: GoogleMapView
// provides the callback around the truck node; TruckMarker
// (in map.tsx) consumes it after every commit. Null
// everywhere else (the MapLibre picture provides nothing),
// where the call is a no-op.
export const MarkerRedrawContext = createContext<(() => void) | null>(null);

// Hammer Lane brand styles for the Google basemap (ported
// from the old app, build #38 — plain JSON style data).
const GOOGLE_STYLE_DAY: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#EFE7D3' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#1D3350' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#F7F1E0' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#173A5E' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#5A6B52' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#D8DFC0' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#C9BFA4' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#33506E' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#F2A65E' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#D98A3D' }] },
  { featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#7A4416' }] },
  { featureType: 'road.highway', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#DAD0B8' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#173A5E' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#B9CCE2' }] },
];

const GOOGLE_STYLE_NIGHT: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#0D1B2E' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#CBBFA3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0D1B2E' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#E3D3AC' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#8FA5B8' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#122A24' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#274A73' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#12283F' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9FB4CC' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#A35A1B' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#5E3410' }] },
  { featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#F0C48F' }] },
  { featureType: 'road.highway', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#1B3049' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#06101E' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#5E7CA3' }] },
];

export interface CamCmd {
  lat: number;
  lng: number;
  zoom: number;
  bearing: number;
  seq: number;
}

interface RouteFeature {
  properties?: { kind?: string; color?: string };
  geometry?: { coordinates?: [number, number][] };
}

export function GoogleMapView({
  theme,
  night,
  camCmd,
  displayPos,
  routeFeatures,
  trafficSegs,
  trail,
  stopsAhead,
  showStops,
  navigating,
  radarPath,
  radarOn,
  truckNode,
  destNode,
  destPos,
  onRegion,
  onLongPress,
  savedPins,
  pendingCoord,
  onPinPress,
  onCameraHeading,
}: {
  theme: ThemePalette;
  night: boolean;
  camCmd: CamCmd | null;
  displayPos: Coord | null;
  routeFeatures: { features?: RouteFeature[] } | null;
  trafficSegs: HereTrafficSegment[];
  trail: Coord[];
  stopsAhead: AheadStop[];
  showStops: boolean;
  navigating: boolean;
  radarPath: string | null;
  radarOn: boolean;
  truckNode: ReactNode;
  destNode: ReactNode;
  destPos: Coord | null;
  onRegion: (region: Region, isGesture: boolean, settled: boolean) => void;
  onLongPress: (coord: Coord) => void;
  savedPins: SavedPin[];
  pendingCoord: Coord | null;
  onPinPress: (pin: SavedPin) => void;
  // COMPASS BUTTON (Dec 27, 2026): a settled camera
  // reports its real heading, so map.tsx's needle (and
  // the truck marker's counter-rotation) follow a
  // hand-rotated Google picture too — react-native-maps
  // regions carry no bearing, getCamera is the source.
  onCameraHeading: (headingDeg: number) => void;
}) {
  const ref = useRef<MapView>(null);
  const seqRef = useRef(0);

  // Truck marker re-snapshots (GOOGLE FLASH step — see the
  // header): TruckMarker asks through MarkerRedrawContext
  // after every commit; requests inside one 50 ms window
  // coalesce into a single snapshot, and because the
  // native snapshot reads the LIVE view tree when it runs,
  // it always captures the newest state — a request is
  // never lost, it is at most 50 ms behind the commit.
  const truckMarkerRef = useRef<MapMarker>(null);
  const redrawTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestTruckRedraw = useCallback(() => {
    if (redrawTimer.current != null) return;
    redrawTimer.current = setTimeout(() => {
      redrawTimer.current = null;
      truckMarkerRef.current?.redraw();
    }, 50);
  }, []);
  useEffect(
    () => () => {
      if (redrawTimer.current != null) clearTimeout(redrawTimer.current);
    },
    [],
  );

  // The follow camera: map.tsx computes ONE command stream
  // for both displays (same zoom/bearing math, same dedupe
  // gate); this display just plays the commands it hasn't
  // played yet.
  useEffect(() => {
    if (!camCmd || camCmd.seq === seqRef.current) return;
    seqRef.current = camCmd.seq;
    ref.current?.animateCamera(
      {
        center: { latitude: camCmd.lat, longitude: camCmd.lng },
        heading: camCmd.bearing,
        pitch: 0,
        zoom: camCmd.zoom,
      },
      { duration: 650 },
    );
  }, [camCmd]);

  const initial = displayPos ?? { latitude: 38.83, longitude: -93.29 };
  const features = routeFeatures?.features ?? [];

  return (
    <MapView
      ref={ref}
      style={StyleSheet.absoluteFill}
      provider={PROVIDER_GOOGLE}
      mapType="standard"
      customMapStyle={night ? GOOGLE_STYLE_NIGHT : GOOGLE_STYLE_DAY}
      initialRegion={{
        latitude: initial.latitude,
        longitude: initial.longitude,
        latitudeDelta: displayPos ? 0.022 : 11.25,
        longitudeDelta: displayPos ? 0.022 : 11.25,
      }}
      maxZoomLevel={20}
      showsTraffic={false}
      showsCompass={false}
      showsScale={false}
      showsUserLocation={false}
      showsBuildings
      toolbarEnabled={false}
      moveOnMarkerPress={false}
      rotateEnabled
      pitchEnabled={false}
      onLongPress={(e) =>
        onLongPress({
          latitude: e.nativeEvent.coordinate.latitude,
          longitude: e.nativeEvent.coordinate.longitude,
        })
      }
      onRegionChange={(region, details) =>
        onRegion(region, Boolean(details?.isGesture), false)
      }
      onRegionChangeComplete={(region, details) => {
        onRegion(region, Boolean(details?.isGesture), true);
        // A settled camera is a sharpness checkpoint: one
        // fresh snapshot at the size the truck view has
        // settled at (the old build only got this by luck
        // of the tracker; the zoom Austin used to clear
        // the blur forced the same event).
        requestTruckRedraw();
        // COMPASS BUTTON: report the settled camera's
        // real heading for the needle (see the prop).
        ref.current
          ?.getCamera()
          .then((cam) => onCameraHeading(cam.heading))
          .catch(() => {});
      }}>
      {radarOn && radarPath && (camCmd?.zoom ?? 5) <= 9 ? (
        <UrlTile
          urlTemplate={`https://tilecache.rainviewer.com${radarPath}/256/{z}/{x}/{y}/2/1_1.png`}
          maximumZ={7}
          tileSize={256}
          opacity={0.6}
          zIndex={0}
        />
      ) : null}

      {trail.length > 1 ? (
        <Polyline
          coordinates={trail}
          strokeColor="rgba(154,163,173,0.55)"
          strokeWidth={4}
          lineCap="round"
          lineJoin="round"
          zIndex={1}
        />
      ) : null}

      {features.map((f, i) => {
        const coords = (f.geometry?.coordinates ?? []).map(([lng, lat]) => ({
          latitude: lat,
          longitude: lng,
        }));
        if (coords.length < 2) return null;
        if (f.properties?.kind === 'driven') {
          return (
            <Polyline
              key={`drv-${i}`}
              coordinates={coords}
              strokeColor="#8A8F98"
              strokeWidth={6}
              lineCap="round"
              lineJoin="round"
              zIndex={2}
            />
          );
        }
        return [
          <Polyline
            key={`cas-${i}`}
            coordinates={coords}
            strokeColor={theme.routeLineCasing}
            strokeWidth={13}
            lineCap="round"
            lineJoin="round"
            zIndex={1}
          />,
          <Polyline
            key={`main-${i}`}
            coordinates={coords}
            strokeColor={f.properties?.color ?? '#2E7CF6'}
            strokeWidth={9}
            lineCap="round"
            lineJoin="round"
            zIndex={2}
          />,
        ];
      })}

      {trafficSegs.map((s, i) =>
        s.coords.length > 1 ? (
          <Polyline
            key={`traf-${i}`}
            coordinates={s.coords}
            strokeColor={s.color}
            strokeWidth={6}
            lineCap="round"
            lineJoin="round"
            zIndex={3}
          />
        ) : null,
      )}

      {showStops
        ? stopsAhead.map((a) => (
            <Marker
              key={`stop-${a.stop.id}`}
              coordinate={{ latitude: a.stop.latitude, longitude: a.stop.longitude }}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}>
              <View style={[styles.stopDot, { backgroundColor: theme.accent }]} />
            </Marker>
          ))
        : null}

      {destPos && navigating ? (
        <Marker
          coordinate={{ latitude: destPos.latitude, longitude: destPos.longitude }}
          anchor={{ x: 0.5, y: 1 }}
          tracksViewChanges={false}>
          {destNode}
        </Marker>
      ) : null}

      {/* Push-and-hold: the pressed spot, while the hold
          composes and while its card is up (same ring the
          MapLibre picture draws). */}
      {pendingCoord ? (
        <Marker
          coordinate={{
            latitude: pendingCoord.latitude,
            longitude: pendingCoord.longitude,
          }}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}>
          <View style={[styles.holdDot, { borderColor: theme.accent }]} />
        </Marker>
      ) : null}

      {/* Saved pins: the same navy discs as the MapLibre
          picture; taps ride the Marker's own onPress. */}
      {savedPins.map((p) => (
        <Marker
          key={p.id}
          coordinate={{ latitude: p.latitude, longitude: p.longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
          onPress={() => onPinPress(p)}>
          <View style={styles.savedPin}>
            <View style={styles.savedPinDot} />
          </View>
        </Marker>
      ))}

      {displayPos ? (
        <Marker
          ref={truckMarkerRef}
          coordinate={{ latitude: displayPos.latitude, longitude: displayPos.longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          flat={false}
          tracksViewChanges={false}>
          <MarkerRedrawContext.Provider value={requestTruckRedraw}>
            {truckNode}
          </MarkerRedrawContext.Provider>
        </Marker>
      ) : null}
    </MapView>
  );
}

const styles = StyleSheet.create({
  stopDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  // Push-and-hold: same shapes as map.tsx's MapLibre
  // markers, duplicated here the way stopDot always was.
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
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedPinDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF7A1A' },
});
