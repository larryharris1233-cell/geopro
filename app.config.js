// Expo config. Hammer Lane Co's MAP DISPLAY is MapLibre +
// OpenStreetMap tiles, with a Google Maps display (Build #36)
// staged behind its own key — see googleMapsKey below.
// Google services the app can use are
// API-only, each behind its own build-time key (same pattern
// as MAPILLARY_TOKEN below — never committed to this repo):
//  - Geocoding API (build #29, Austin-approved Nov 16, 2026):
//    an address-SEARCH fallback only, when every free geocoder
//    misses a real address.
//  - Routes API / Large Vehicle Routing (build #35,
//    Austin-approved Nov 22, 2026): the MAIN routing engine,
//    with Valhalla as the automatic fallback and HERE as a
//    manual option. Needs its OWN key restricted to the
//    Routes API (the Geocoding key will not work for Routes)
//    AND the Cloud project provisioned for LVR by Google.
//    Until both exist the engine fails gracefully and
//    Valhalla routes — by design, not by accident.
// While no key is configured the matching tier is fully inert.
const base = require('./app.json');

module.exports = {
  ...base,
  expo: {
    ...base.expo,
    plugins: [
      ...(base.expo?.plugins || []),
      // Mile Keeper step (Dec 26, 2026): expo-sharing's own
      // config plugin — the IFTA export hands its CSV file
      // to the system share sheet through it.
      'expo-sharing',
      './plugins/withShortcuts.js',
      // Build #36: react-native-maps' own config plugin takes
      // the Maps SDK key (per the Expo SDK 57 docs) — the same
      // GOOGLE_MAPS_API_KEY build-time env value that lands in
      // extra.googleMapsKey below. NOTE (verified Nov 22,
      // 2026): the GOOGLE_MAPS_API_KEY variable currently in
      // EAS is the legacy build-#29-era key and it authorizes
      // NOTHING today (probe: Geocoding REQUEST_DENIED, Maps
      // Static 403) — it is not a Maps-SDK-enabled key. The
      // Google display therefore stays behind the app's
      // "needs setup" gate until that variable is replaced
      // with a real Maps SDK key (the remaining setup step);
      // the MapLibre display remains the working default.
      [
        'react-native-maps',
        {
          androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
          iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
        },
      ],
    ],
    extra: {
      ...(base.expo?.extra || {}),
      mapillaryToken: process.env.MAPILLARY_TOKEN || '',
      // Dedicated GOOGLE_GEOCODING_API_KEY wins; the project also
      // carries an older GOOGLE_MAPS_API_KEY EAS variable, so fall
      // back to it — if that key's Cloud project has the Geocoding
      // API enabled the tier lights up, otherwise Google answers
      // with an error status and the tier stays inert (no bad pins).
      googleGeocodeKey:
        process.env.GOOGLE_GEOCODING_API_KEY ||
        process.env.GOOGLE_MAPS_API_KEY ||
        '',
      // Street View Static API key (build #67, item 1): a
      // DEDICATED GOOGLE_STREETVIEW_API_KEY EAS variable wins;
      // otherwise the geocoding key is tried (Austin can enable
      // the Street View Static API on that key's project and
      // add the API to the key instead of minting a new key).
      // Probed Dec 14, 2026: the API is NOT yet enabled on the
      // project — every existing key answers REQUEST_DENIED —
      // so the Street View UI stays dark until that one console
      // step lands; see constants/streetView.ts.
      googleStreetViewKey:
        process.env.GOOGLE_STREETVIEW_API_KEY || '',
      // HERE Routing API key (trial engine, Austin-approved
      // Nov 21, 2026): same build-time env pattern as the Google
      // key above — comes from the HERE_API_KEY EAS secret, never
      // committed. Empty = the HERE engine is inert and the app
      // routes with Valhalla, telling the driver why.
      hereApiKey: process.env.HERE_API_KEY || '',
      // HERE Traffic API key (Build #97): feeds the colored
      // traffic lines (constants/hereTraffic.ts). KEY UPDATE
      // (Dec 21, 2026, ~2:14 PM ET): Austin's Expo screenshot
      // showed the project already carries a HERE_API_KEY EAS
      // variable (set ~Nov 21, 2026, the day his HERE platform
      // keys were created) — so the traffic layer reuses THAT
      // key; no new variable needs creating. A dedicated
      // EXPO_PUBLIC_HERE_API_KEY still wins if one is ever
      // set. Note the variable lives in the PRODUCTION EAS
      // environment only (verified via eas env:list, Dec 21)
      // — the preview profile in eas.json therefore points
      // at the production environment so this build can see
      // it; absent from the build either way = the traffic
      // layer is completely dark: the app never calls the
      // Traffic API and paints no lines, no placeholders,
      // nothing.
      hereTrafficKey:
        process.env.EXPO_PUBLIC_HERE_API_KEY ||
        process.env.HERE_API_KEY ||
        '',
      // Google Routes API key for Large Vehicle Routing
      // (build #35): a SEPARATE key from the Geocoding key
      // above, restricted to the Routes API, stored as the
      // GOOGLE_ROUTES_API_KEY EAS secret. Empty until Google
      // provisions the project for LVR and the key is created
      // — the Google engine then fails gracefully to Valhalla
      // on every request, exactly as designed.
      googleRoutesKey: process.env.GOOGLE_ROUTES_API_KEY || '',
      // Google Maps SDK key for the Google map DISPLAY
      // (Build #36): react-native-maps with the Google
      // provider + live traffic, as an alternative to the
      // MapLibre picture. Same build-time env pattern — the
      // GOOGLE_MAPS_API_KEY EAS secret, never committed. See
      // the plugin note above: the value currently stored
      // under that name is the legacy key and authorizes no
      // Maps SDK, so in THIS build the Google display cannot
      // load tiles even though a key string is embedded; the
      // app defaults to the current (MapLibre) display and
      // only offers Google when a key is present. Replacing
      // the variable's value with a Maps-SDK-enabled key is
      // the one remaining setup step — the next build then
      // lights the Google display up with no code change.
      googleMapsKey: process.env.GOOGLE_MAPS_API_KEY || '',
      // Firestore key for the weigh-station backend (Build
      // #55): "Hammer Lane Firestore Key" in the HaulPro
      // project (haulpro-510903), restricted to the Cloud
      // Firestore API ONLY, stored as the
      // EXPO_PUBLIC_FIRESTORE_API_KEY EAS variable (all
      // environments). The app uses it for Firestore REST
      // reads of driver reports + create-only report writes
      // (constants/weighStatus.ts); firestore.rules at the
      // repo root is the matching ruleset. Empty = the live
      // status layer is inert and every station honestly
      // reads UNAVAILABLE.
      firestoreApiKey: process.env.EXPO_PUBLIC_FIRESTORE_API_KEY || '',
      // EIA Open Data key (Build #85, item 4): Austin
      // registered at eia.gov (Dec 18, 2026) and saved the
      // key as the EIA_API_KEY EAS secret (preview +
      // production). The Fuel tab uses it to fetch EIA's
      // Weekly Retail On-Highway Diesel Prices itself
      // (constants/eiaPrices.ts) instead of shipping a
      // frozen snapshot. Same build-time pattern as every
      // key above — never committed. Empty = the fetch
      // stays inert and the tab shows its last saved (or
      // bundled snapshot) week, labeled with its date.
      eiaApiKey: process.env.EIA_API_KEY || '',
    },
  },
};
