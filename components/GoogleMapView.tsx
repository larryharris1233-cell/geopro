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
// Known difference from the MapLibre picture, stated
// plainly: the truck rides as a live-view marker
// (tracksViewChanges on, so its rotation keeps re-drawing).
// The old app eventually moved its Google-display marker to
// pre-rendered bitmaps after snapshot losses (its builds
// #41–#43); if the rig ever vanishes on this display, that
// is the known next step. Austin's road test decides.

import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, {
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  UrlTile,
  type MapStyleElement,
  type Region,
} from 'react-native-maps';

import type { Coord } from '../constants/geo';
import type { AheadStop } from '../constants/poiData';
import type { ThemePalette } from '../constants/theme';
import type { HereTrafficSegment } from '../constants/traffic';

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
}) {
  const ref = useRef<MapView>(null);
  const seqRef = useRef(0);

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
      showsTraffic={false}
      showsCompass={false}
      showsScale={false}
      showsUserLocation={false}
      showsBuildings
      toolbarEnabled={false}
      moveOnMarkerPress={false}
      rotateEnabled
      pitchEnabled={false}
      onRegionChange={(region, details) =>
        onRegion(region, Boolean(details?.isGesture), false)
      }
      onRegionChangeComplete={(region, details) =>
        onRegion(region, Boolean(details?.isGesture), true)
      }>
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

      {displayPos ? (
        <Marker
          coordinate={{ latitude: displayPos.latitude, longitude: displayPos.longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          flat={false}
          tracksViewChanges>
          {truckNode}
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
});
