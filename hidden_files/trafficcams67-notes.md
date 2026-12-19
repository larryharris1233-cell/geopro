# Build #67 item 3 — Public DOT traffic cameras & 511 incident feeds

Research + verification date: **2026-12-14 (America/Chicago)**.
Scope rule used throughout: only publicly documented / open state DOT feeds — ArcGIS REST services, published camera image URLs, open 511 / WZDx APIs. No proprietary aggregators (no Trucker Path, no Waze data), no private API keys.

**Verification method for cameras:** every camera record in `trafficcams67-data.json` had its `imageUrl` individually requested (HEAD, falling back to a ranged GET checking content-type and JPEG/PNG/GIF magic bytes) and returned **HTTP 200 with an image content type**. Records that failed were dropped. Verification was run gently (6 concurrent requests, one state at a time) after an early high-concurrency pass got this IP temporarily throttled by several image hosts (HTTP 000 timeouts); the throttled results were discarded and re-run cleanly.

## Coverage summary

- **Cameras verified and included: 5,674 records across 6 states** — IL 1,600 · GA 1,280 · IA 1,095 · TX 823 (Austin only) · AL 640 · KY 236.
- **Usable incident/event feeds: 10 feeds covering 9 states** — MO (×2), IA, IL, TN, IN, KS, KY, MS, GA, plus a partial city-only feed for Omaha, NE.
- **No usable public camera feed found: MO, AR, OK, KS, IN, NE, TN, MS** (reasons per state below).
- **No usable public incident feed found: AR, OK, TX (statewide), AL** (reasons below).

---

## MO — Missouri

- **Cameras: NOT included.** MoDOT's public traveler map (`traveler.modot.org`) serves ~880 cameras as **HLS video streams only** (`/timconfig/feed/desktop/StreamingCams2.json`, playlist.m3u8 URLs, no auth). The still-image snapshot index (`/map/js/snapshot.json`) currently returns an **empty camera list**, so there is no verified still-image feed to ship. If the app later supports HLS, this is the feed to use.
- **Incidents: YES ×2.**
  - WZDx: `https://traveler.modot.org/timconfig/feed/desktop/mo_wzdx.json` — CC0, no auth, verified live (406 features).
  - Events: `https://traveler.modot.org/timconfig/feed/desktop/message.v2.json` — no auth, verified live (831 events incl. incidents/closures; HTML description text in `MSG`).
  - MoDOT ArcGIS incident/work-zone layers also exist under `mapping.modot.org/arcgis/rest/services/TravelerInformation/TravelerInformationData/MapServer` if a GIS-shaped feed is preferred.

## AR — Arkansas

- **Cameras: NOT included.** IDriveArkansas serves camera/incident layers as keyless S3 GeoJSON (documented by third parties), **but ARDOT's terms of use explicitly prohibit third-party app use** of the service. Excluded on terms, not on technology. Would need written ARDOT permission.
- **Incidents: NOT included** for the same terms reason — the data is technically open (closures / lane closures / incident markers via `layers.idrivearkansas.com`), but the AUP bars third-party apps. Flagged for the parent: if AR coverage matters, the path is a permission request to ARDOT, not a feed integration.

## OK — Oklahoma

- **Cameras: NOT included.** ODOT camera/incident endpoints on `oktraffic.org` return **401**; only the WZDx trio is public and even that is token-gated in practice.
- **Incidents: NOT usable.** The USDOT WZDx registry lists `https://oktraffic.org/api/Geojsons/workzones` with an embedded access token; a direct no-token request returned **401 Unauthorized** in this pass, and the registry token value was not extracted. Treat as token-gated until a human lifts the published token from the registry or arranges access with ODOT.

## KS — Kansas

- **Cameras: NOT included.** KanDrive cameras sit behind the Castle Rock CARS platform; the documented full feed (incl. CCTV) requires credentials obtained by emailing KDOT / a Castle Rock request form.
- **Incidents: YES (work zones only).** WZDx `https://kscars.kandrive.gov/carsapi_v1/api/wzdx` — CC0, no auth, verified live. (Registry lists the same feed at `ks.carsprogram.org/carsapi_v1/api/wzdx`.)

## IA — Iowa ✅ cameras + incidents

- **Cameras: YES — 1,095 verified** (feed holds 1,242; 147 image URLs failed verification at check time and were dropped).
  - Feed: Iowa DOT ArcGIS Online `Traffic_Cameras_View` FeatureServer — `https://services.arcgis.com/8lRhdTsQyJpO52F1/arcgis/rest/services/Traffic_Cameras_View/FeatureServer/0` (GeoJSON, no auth).
  - Documented on Iowa DOT's official "511 Data Feeds" page; dataset license CC BY 4.0. Fields used: `COMMON_ID`, `Desc_`, `latitude/longitude`, `ImageURL` (host `atmsqf.iowadot.gov`), `Route`. Includes traffic, road-weather and rest-area cameras.
- **Incidents: YES.** `CARS511_Iowa_View` FeatureServer on the same ArcGIS org — no auth, verified live. Fields: `headline`, `phrase`, `cause`, `Route`, `STYLE`.

## TX — Texas (Austin only)

- **Cameras: YES — 823 verified, City of Austin only.** Statewide DriveTexas cameras are **not** usable (see below), but Austin publishes a fully open camera inventory:
  - Feed: City of Austin Open Data (Socrata) `https://data.austintexas.gov/resource/b4k4-adkb.json?camera_status=TURNED_ON` — public domain/CC0 city open data, no auth. 825 TURNED_ON cameras in feed; 823 image URLs verified (host `cctv.austinmobility.io`, pattern `/image/{camera_id}.jpg`).
  - These are city intersection cameras, not TxDOT highway cameras — names/roads are Austin street names.
- **Incidents (statewide): NOT usable.** DriveTexas conditions API (`api.drivetexas.org`) requires an approved API key (justification review, no self-serve signup). The public ArcGIS mirror of DriveTexas data is explicitly **non-commercial only** per TxDOT terms, so it was excluded for a commercial app. Austin also publishes its own WZDx road-event feed via the registry if city-level TX work zones are wanted later.

## IL — Illinois ✅ cameras + incidents

- **Cameras: YES — 1,600 verified (capped).** IDOT ArcGIS Online `TrafficCamerasTM_Public` FeatureServer — `https://services2.arcgis.com/aIrBD8yn1TDTEXoz/arcgis/rest/services/TrafficCamerasTM_Public/FeatureServer/0` (no auth; item license CC BY-SA 2.0 per ArcGIS item metadata).
  - Feed actually holds ~3,600 records (multiple directions per camera, TravelMidwest region). I filtered to Illinois (`IL-` camera IDs) and **capped at 1,600 records** to keep the data file and verification load sane; all 1,600 passed image verification (host `cctv.travelmidwest.com`, direct JPEG snapshots, ~2-min refresh).
- **Incidents: YES.** `Travel_Midwest_Unplanned_Events` FeatureServer, same IDOT ArcGIS org — no auth, verified live. Fields: `Description`, `Location`, `Status`, `FullClosure`, dates.

## IN — Indiana

- **Cameras: NOT included.** INDOT TrafficWise (511in.org, Castle Rock CARS) cameras are publicly viewable on the map and poster frames live at `public.carsprogram.org`, but the **documented** CARS feed (incidents + CCTV) requires a Castle Rock credential request form. No documented open camera feed → excluded rather than scraping the map backend.
- **Incidents: YES (work zones only).** WZDx `https://in.carsprogram.org/carsapi_v1/api/wzdx` — CC0, no auth, verified live (~2.1 MB).

## KY — Kentucky ✅ cameras + incidents

- **Cameras: YES — 236 verified** of 364 candidates (128 failed: many KYTC snapshot URLs are plain-`http` links on third-party hosts — TRIMARC / Louisville Metro / Indiana border cameras — that were dead or unreachable at check time).
  - Feeds (both KYTC ArcGIS, no auth):
    - Statewide: `https://services2.arcgis.com/CcI36Pduqd0OR4W9/ArcGIS/rest/services/trafficCamerasCur_Prd/FeatureServer/0` — fields `description`, `highway`, `snapshot`, `latitude/longitude`. Note: includes a few Indiana-side border cameras near Louisville (kept, they are in the KYTC feed and geolocated).
    - Lexington (Fayette County): `https://services1.arcgis.com/Mg7DLdfYcSWIaDnu/ArcGIS/rest/services/Traffic_Camera_Locations_Public_view/FeatureServer/0` — fields `location`, `still_url` (Wowza thumbnail URLs).
- **Incidents: YES (work zones only).** KYTC WZDx v4.1 `https://storage.googleapis.com/kytc-its-2020-openrecords/public/feeds/WZDx/kytc_wzdx_v4.1.geojson` — no auth, verified live (177 features); URL from USDOT WZDx registry.

## NE — Nebraska

- **Cameras: NOT included.** Nebraska 511 is Castle Rock CARS; documented feeds need request-form credentials, and the public map backend publishes no data license.
- **Incidents: PARTIAL only.** No statewide open NDOT feed. The USDOT registry lists a one.network WZDx feed for **Omaha city** lane authorizations (public registry app_key) — verified live (557 features) and included in `incidentFeeds` clearly flagged as Omaha-only, not statewide.

## TN — Tennessee

- **Cameras: NOT included.** TDOT SmartWay cameras (661 CCTV) are site/app-only; the full SmartWay API uses a site-embedded key that TDOT can rotate — not a documented open feed.
- **Incidents: YES.** TDOT ArcGIS `Smartway_Events` FeatureServer — `https://spatial.tdot.tn.gov/ArcGIS/rest/services/Smartway/Smartway_Events/FeatureServer` (layer 0 points, layer 1 lines), no auth, verified live (84 events). Fields include `DESCRIPTION`, `CD_EVENT_TYPE`, `CD_ROAD_NAMES`, `HAS_CLOSURE`, county, dates.

## MS — Mississippi

- **Cameras: NOT included.** MDOTtraffic has ~1,100–1,300 cameras (Wowza-based) on the public map, but no documented/stable public camera feed URL was found; the API host that serves WZDx returns 404 for cameras/alerts/incidents paths. (Note: MDOT announced a cybersecurity incident on 2026-12-13; its public map was still operating during this pass.)
- **Incidents: YES (work zones only).** WZDx `https://api.mdottraffic.com/prod/v3/data/wzdx` — no auth, verified live (103 features); URL from USDOT WZDx registry.

## AL — Alabama ✅ cameras

- **Cameras: YES — 640 verified (640/640 passed).** ALGO Traffic (ALDOT) open JSON API: `https://api.algotraffic.com/v4.0/cameras` — no auth, no key. Each record carries `location{latitude,longitude,displayRouteDesignator,displayCrossStreet,city}`, a `snapshotImageUrl` (`https://api.algotraffic.com/v4/Cameras/{id}/snapshot.jpg`) and an HLS `playbackUrls` link. **Caveat:** the API is open but *undocumented* and no data terms are published — worth a courtesy contact with ALDOT / Univ. of Alabama CAPS (the ALGO operator) before commercial launch.
- **Incidents: NOT included.** No incidents/alerts endpoint exists on the open ALGO API (probed `/v4.0/alerts|incidents|events|construction` → 404; only cameras and message signs respond — `/v4.0/messagesigns` verified, 72 signs, if DMS is ever wanted).

## GA — Georgia ✅ cameras + incidents

- **Cameras: YES — 1,280 verified.** GDOT enterprise ArcGIS `web_trafficcameras` MapServer layer 0 — `https://enterprisegis.dot.ga.gov/hosting/rest/services/web_trafficcameras/MapServer/0` (no auth). Fields: `DEVICE_ID`, `PRIMARY_ROAD`, `CROSS_ROAD_NAME`, `LATITUDE/LONGITUDE`, `URL` (snapshot host `snapshot.navigator.dot.ga.gov`, `.flv.png` thumbnails that redirect to a `.png`).
  - The layer lists **4,037 ACTIVE=1 devices** (full GDOT device inventory, larger than the ~700 publicized on 511GA). To bound file size and host load I took a **statewide every-3rd-record sample (1,336 candidates)**; 1,280 verified, 56 dead thumbnails dropped. The full inventory can be pulled the same way if wanted.
  - The separate 511GA Travel-IQ API (cameras/events) requires a free per-developer key — not used.
- **Incidents: YES.** GDOT WZDx 4.2 via one.network using the **public app_key published in the USDOT WZDx Feed Registry** — verified live (1,173 features, source `georgia_dot_events`).

---

## States with nothing usable public

- **AR** — data exists and is technically open, but ARDOT terms ban third-party app use (both cameras and incidents excluded on terms).
- **OK** — cameras/incidents 401; WZDx token-gated in practice.
- **TX statewide** — DriveTexas API key by approval only; ArcGIS mirror non-commercial only. (Austin city open data is the exception, included.)

## Honest caveats

1. Camera counts are a snapshot of 2026-12-14; DOTs add/remove cameras and individual snapshot URLs rot — the app should re-pull the source feeds (all endpoints are in the state sections above) rather than treat this file as permanent, and should drop cameras whose images start failing.
2. IL and GA were deliberately sampled/capped (IL 1,600 of ~3,600 feed records; GA every-3rd of 4,037 devices) — coverage is statewide in both, just not exhaustive.
3. WZDx feeds cover **work zones / closures / detours**, not crashes — only MO, IA, IL and TN feeds above carry true incident/crash events.
4. License notes: IA = CC BY 4.0 (attribute Iowa DOT); IL ArcGIS item = CC BY-SA 2.0; MO/IN/KS WZDx = CC0; KY camera item carries an accuracy disclaimer and no explicit reuse clause; ALGO (AL) publishes no terms at all. A quick terms pass before commercial launch is recommended for KY and AL.
5. During verification, one high-concurrency pass temporarily got this IP throttled by several camera hosts; all results from that pass were discarded and re-verified at 6 concurrent requests, one state at a time. DOT image hosts are clearly rate-sensitive — the app should cache/proxy snapshots server-side rather than having every phone hit DOT servers directly.
