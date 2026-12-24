import AsyncStorage from '@react-native-async-storage/async-storage';

// Driver route preferences, applied to every truck route plan.
// The avoid/type preferences map onto Valhalla costing options or
// HERE avoid features depending on the picked routing engine.
export interface RouteSettings {
  routeType: 'fastest' | 'shortest';
  avoidTolls: boolean;
  avoidHighways: boolean;
  avoidFerries: boolean;
  // Routing engine. Build #35 (Austin's decision, Nov 22,
  // 2026): 'google' — Google Large Vehicle Routing — is the
  // MAIN engine and the default. 'valhalla' is the automatic
  // fallback: any request Google can't serve (key not set up
  // yet, LVR access not provisioned yet, no connectivity,
  // Google error) routes with Valhalla instead and tells the
  // driver plainly, the same pattern HERE used in #33–#34.
  // 'here' remains a manual switch option.
  routingEngine: 'google' | 'valhalla' | 'here';
  // Map DISPLAY (Build #36, Austin-approved Nov 22, 2026):
  // 'current' is the MapLibre picture the app has always run;
  // 'google' is the Google Maps picture (react-native-maps,
  // Google provider) WITH live traffic. The Google display
  // can only render when the build carries a Maps-SDK-enabled
  // key (extra.googleMapsKey — see app.config.js); without
  // one the app keeps the current display on screen and the
  // picker says the Google display needs its key set up.
  // Build #39 (Austin, Nov 23, 2026): the default flips to
  // 'google'. His Lebanon TN road test showed why: on the
  // MapLibre satellite picture there are no building labels,
  // no street names, no place names at arrival — he could not
  // tell which warehouse was his. The Google display's hybrid
  // satellite carries Google's road/place/business labels.
  // The key gate in map.tsx (googleDisplayActive) still keeps
  // a keyless build on the MapLibre picture, so the app never
  // comes up on a display that can't draw.
  mapDisplay: 'current' | 'google';
  // Build #39 migration marker: every pre-#39 save carries
  // 'current' — but through #38 that was the shipped DEFAULT,
  // not a settled pick against Google (the same situation as
  // the engine trial picks before #35). On first load without
  // this marker, a stored mapDisplay is treated as the old
  // default and the #39 default ('google') applies. Every
  // save writes the marker, so an explicit display pick from
  // #39 on — including switching back to 'current' — sticks.
  displayMigrated39?: boolean;
  // Live traffic on the Google display (Build #36): the
  // driver-facing on/off for the Google traffic layer. Only
  // meaningful while the Google display is active.
  googleTraffic: boolean;
  // Build #35 migration marker: Austin's pre-#35 saves carry
  // 'valhalla' or 'here' from the two-engine trial — those
  // were experiments, not a settled pick against Google,
  // which didn't exist as an option then. On first load
  // without this marker, the stored engine is treated as a
  // trial value and the #35 default ('google', his Nov 22
  // decision) applies. Every save writes the marker, so an
  // explicit engine pick from #35 on sticks.
  engineMigrated35?: boolean;
  // Route line style (Build #33, Austin Nov 21, 2026): 'solid'
  // is the classic neon line; 'dots' draws the route ahead as a
  // trail of round pellets, Pac-Man arcade style — with the
  // Pac-Man marker picked, he chomps them as he goes (pellets
  // are drawn only ahead of the truck, so passed ones are
  // gone). Picking the Pac-Man marker flips this to 'dots' and
  // picking any other marker flips it back to 'solid'; the
  // Route Settings choice always wins until the marker changes.
  routeLineStyle: 'solid' | 'dots';
  // Bottom-strip readout tab (Build #40, Austin, Nov 23, 2026):
  // the strip's far right is ONE tappable tab showing a SINGLE
  // readout big — miles left, time left, or arrival. Tap cycles;
  // the pick persists here. This is the #34 tap-to-cycle readout
  // come back at Austin's direct ask (the #37/#39 three-across
  // cluster rendered too small for him — "put all in one tab so
  // I can select which one to look at... bring back the
  // temperature").
  // Build #42 (Austin, Nov 23, 2026, ~5:32 PM CT): the
  // temperature LEFT the tab cycle at his ask — it now rides as
  // a small standalone gauge above the compass in the bottom
  // bar, and the tab cycles miles → drive time → arrival only.
  // A stored 'temp' pick migrates to 'miles' in loadRouteSettings.
  stripReadout: StripReadout;
  // Build #60 (Austin, Dec 12, 2026): BOTTOM BAR v2 — the strip
  // now carries TWO push-to-change readout cards, one at each
  // end, with speed + the LIMIT badge in the middle between
  // them. stripReadout above is the LEFT card's page; this is
  // the RIGHT card's page, set independently ("so I can set
  // them either way I want"). Same cycle on both cards:
  // miles → time → arrive → compass. Defaults to 'arrive' so
  // the two cards don't open on the same figure.
  stripReadoutRight: StripReadout;
  // Clean map (Build #33, Austin Nov 21, 2026): while navigating
  // with this ON, after ~20 seconds of driving the bottom chrome
  // (tab bar, tool buttons, floating stacks) hides so the map
  // fills the screen. The speed-limit trip bar and the next-turn
  // banner always stay. Any tap on the map brings it all back
  // and restarts the 20-second timer.
  // Build #34: defaults ON. Austin's #33 road test waited the
  // full 20 seconds and nothing hid — the shipped build gated
  // the feature behind this setting, whose default was OFF, so
  // on his phone the timer never even armed. His spec for the
  // feature was always-on while navigating; the setting remains
  // as an opt-out.
  cleanMap: boolean;
  // Build #34 migration marker: #33 shipped cleanMap defaulting
  // OFF, and any Route Settings save in #33 (e.g. flipping the
  // routing engine) silently persisted that default as if the
  // driver had chosen it. On first load without this marker, a
  // stored cleanMap value is treated as the #33 default, not a
  // choice, and the #34 default (ON) applies. Every save writes
  // the marker, so a driver's explicit OFF from #34 on sticks.
  cleanMapMigrated34?: boolean;
}

// The bottom strip's selectable readouts (Build #40; the
// temperature left the cycle in Build #42 — see above).
// Build #59: 'compass' joins the cycle — the heading readout
// gave up its fixed left-end slot to the tab itself and now
// lives inside the tab as its fourth page.
export type StripReadout = 'miles' | 'time' | 'arrive' | 'compass';

export const ROUTE_SETTINGS_KEY = 'geopro.routeSettings.v1';

export const DEFAULT_ROUTE_SETTINGS: RouteSettings = {
  routeType: 'fastest',
  avoidTolls: false,
  avoidHighways: false,
  avoidFerries: false,
  routingEngine: 'google',
  mapDisplay: 'google',
  googleTraffic: true,
  routeLineStyle: 'solid',
  cleanMap: true,
  stripReadout: 'miles',
  stripReadoutRight: 'arrive',
};

export async function loadRouteSettings(): Promise<RouteSettings> {
  try {
    const raw = await AsyncStorage.getItem(ROUTE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RouteSettings>;
      const merged: RouteSettings = {
        ...DEFAULT_ROUTE_SETTINGS,
        ...parsed,
      };
      if (!parsed.cleanMapMigrated34) {
        // Pre-#34 save: its cleanMap value was the #33 default,
        // not a driver choice — apply the #34 default (ON).
        merged.cleanMap = DEFAULT_ROUTE_SETTINGS.cleanMap;
      }
      if (!parsed.engineMigrated35) {
        // Pre-#35 save: its engine value was a two-engine
        // trial pick — apply the #35 default (Google, per
        // Austin's Nov 22, 2026 decision).
        merged.routingEngine = DEFAULT_ROUTE_SETTINGS.routingEngine;
      }
      if (!parsed.displayMigrated39) {
        // Pre-#39 save: its display value was the old shipped
        // default ('current'), not a pick against Google —
        // apply the #39 default (Google display, per Austin's
        // Nov 23, 2026 road test in Lebanon, TN).
        merged.mapDisplay = DEFAULT_ROUTE_SETTINGS.mapDisplay;
      }
      if (
        merged.stripReadout !== 'miles' &&
        merged.stripReadout !== 'time' &&
        merged.stripReadout !== 'arrive' &&
        merged.stripReadout !== 'compass'
      ) {
        // Build #42: 'temp' (or anything else unrecognized) is
        // no longer a tab readout — the temperature moved to
        // its own gauge. Land the tab on miles.
        merged.stripReadout = 'miles';
      }
      if (
        merged.stripReadoutRight !== 'miles' &&
        merged.stripReadoutRight !== 'time' &&
        merged.stripReadoutRight !== 'arrive' &&
        merged.stripReadoutRight !== 'compass'
      ) {
        // Build #60: same sanitizer for the right card — an
        // unrecognized stored value lands on the default page.
        merged.stripReadoutRight = 'arrive';
      }
      return merged;
    }
  } catch {}
  return DEFAULT_ROUTE_SETTINGS;
}

export async function saveRouteSettings(settings: RouteSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(
      ROUTE_SETTINGS_KEY,
      JSON.stringify({
        ...settings,
        cleanMapMigrated34: true,
        engineMigrated35: true,
        displayMigrated39: true,
      }),
    );
  } catch {}
}
