# Build #67, item 8 — Interstate mile marker dataset: notes

Data file: `milemarkers67-data.json` — JSON array of `{route, mile, latitude, longitude}`,
whole-mile markers only, sorted by route then mile.
**Total: 3,276 markers across 9 routes** (I-29, I-35, I-40, I-44, I-49, I-55, I-70, I-80, US-71).

## Method (applies to every row)

- Every coordinate comes from a published DOT point feature (a physical sign / reference
  post inventory record). **No coordinate was interpolated, extrapolated, or invented.**
- Where a source publishes fractional signs (tenths / halves / 0.2-mi spacing), only the
  signs whose posted value is a whole mile were kept ("sample to whole miles" = select the
  whole-mile signs that exist in the source, not resample a line).
- Mile values are the **posted sign / reference-post numbers as published by the DOT**,
  which reset at each state line. The same `{route, mile}` therefore legitimately appears
  once per state segment (e.g. I-35 mile 50 exists in OK, MO, and IA at three different
  locations). Consumers should pick the nearest marker to the truck's position.
- De-duplication: for the same route+mile, candidate signs within 0.5 mi of an already-kept
  sign were treated as the same marker (opposite carriageway / duplicate inventory rows)
  and dropped; signs farther apart were kept as distinct state segments.
- QA performed: per-segment mile-range and missing-mile lists (below); coordinate
  progression spot-checks along each corridor (monotonic, on-corridor); isolation check
  (no marker sits >15 mi from the rest of its route except the two genuine source gaps
  flagged below: OK I-40 mile 5 and IL I-70 mile 16).

## Coverage by route / state segment

| Route | State | Markers | Miles covered | Missing whole miles inside the range |
|---|---|---|---|---|
| I-29 | MO | 124 | 1–124 | none |
| I-29 | IA | 152 | 0–151 | none |
| I-35 | OK | 111 | 1–120 | 47–55 |
| I-35 | MO | 114 | 0–114 | 3 |
| I-35 | IA | 205 | 0–218 | 73–86 |
| I-40 | OK | 60 | 5, 42–53, 81, 174–213, 234–236, 266, 269 (clusters) | most miles outside those clusters — see gaps |
| I-44 | MO | 294 | 0–293 | none |
| I-49 | MO | 177 | 0–183 | 40–46 |
| I-55 | MO | 209 | 0–208 | none |
| I-55 | IL | 235 | 21–293 | 0–20 (whole segment absent), 157, 160, 162, 163, 234–243, 245–250, 253, 264, 269–274, 276, 277, 279, 284–289, 291 |
| I-70 | MO | 251 | 0–250 | none |
| I-70 | IL | 112 | 16–161 | 17–48, 93–98, 156, 157 (and 0–15 absent) |
| I-70 | IN | 29 | 68–96 | none in range — Indianapolis/Marion Co. only |
| I-70 | OH | 226 | 0–225 | none |
| I-80 | IA | 306 | 0–306 | 5 |
| I-80 | NE | 456 | 0–455 | none |
| US-71 | IA | 211 | 0–244 | 60–67, 69, 143–153, 173–176, 204–206, 237–243 |

Route totals in the file: I-29: 277 · I-35: 432 · I-40: 60 · I-44: 294 · I-49: 177 ·
I-55: 445 · I-70: 618 · I-80: 762 · US-71: 211.

## Sources (all state DOT ArcGIS REST, queried with f=geojson, outSR=4326)

1. **Missouri — MoDOT Emergency Reference Markers** (MSDIS / Missouri Dept. of Transportation).
   ERMs are the small green signs posted every 0.2 mi on Missouri interstates; the layer's
   `SIGN_TEXT_LOG` field is the sign's own text (e.g. "NORTH IS 49 MILE 169.6"), so route and
   posted mile were parsed from the sign text itself and the 0.0-fraction signs kept.
   Covers MO I-29, I-35, I-44, I-49, I-55, I-70.
   https://services2.arcgis.com/kNS2ppBA4rwAQQZy/arcgis/rest/services/MO_MoDOT_Emergency_Reference_Markers/FeatureServer/0
2. **Iowa — Iowa DOT Reference Post View.** `REFERENCE_POST_VALUE` is the posted mile;
   geometry is the post location. Covers IA I-29, I-35, I-80, US-71.
   https://services.arcgis.com/8lRhdTsQyJpO52F1/arcgis/rest/services/Reference_Post_View/FeatureServer/0
3. **Nebraska — NDOT Highway Mile Markers.** `RouteID='080'` is I-80; `RefPost` is the
   posted number (verified against known I-80 mileages at Omaha ~443–455 and North Platte
   ~165–185). Covers NE I-80, complete 0–455.
   https://gis.ne.gov/Enterprise/rest/services/Highway_Mile_Markers/FeatureServer/0
4. **Ohio — ODOT State Milepost** (Boundaries service, layer 13). Filtered to
   `ROUTE_CODE='IR' AND RTE_NUMBER='00070'`; `MILEPOST` verified statewide-continuous
   (0 at the Indiana line to 225 at the West Virginia line). Covers OH I-70.
   https://tamccollector.dot.state.oh.us/arcgis/rest/services/Boundaries/Boundaries/MapServer/13
5. **Indiana — IndyGIS (City of Indianapolis) Interstate Mileposts.** `HIGHWAY` + `MILE`
   (tenths; whole miles selected). Marion County only, hence I-70 miles 68–96 only.
   https://gis.indy.gov/server/rest/services/OpenData/OpenData_Transportation/MapServer/0
6. **Oklahoma — ODOT Signs, Mile Marker public view.** Only the enhanced reference-location
   signs (MUTCD D10-4 / D10-5) were used, because their `ASSETCOMMENT` legend text states
   route and mile explicitly (e.g. "NORTH ; I-35 ; MILE ; 38 ; .5"). Covers OK I-35
   (southern half) and OK I-40 (clusters only).
   https://services6.arcgis.com/RBtoEUQ2lmN0K3GY/arcgis/rest/services/Signs_Mile_Marker_Public_view/FeatureServer/0
7. **Illinois — IDOT IL Milepost** (mile-marker sign inventory). `SIGN_LEGEN` is the number
   on the sign; routes selected by IDOT route key (`10055` = I-55, `10070` = I-70), and the
   returned points were verified to trace the I-55 / I-70 corridors. Covers IL I-55, I-70
   (partial inventory — see gaps).
   https://services2.arcgis.com/aIrBD8yn1TDTEXoz/arcgis/rest/services/IL_MilePost/FeatureServer/0

## Gaps and caveats (honest list)

- **Arkansas (I-40, I-49, I-30, I-55, US-71): NO coverage.** The Arkansas GIS Office
  Transportation service no longer exposes the old AHTD mile-marker layer (layer removed;
  service now lists only legacy TIGER-era layers), and ArcGIS Online search found only a
  Lawrence County 911 copy of ARDOT markers, which none of the target routes pass through.
- **Kansas (I-35, I-70, I-29, US-71): NO coverage.** KDOT's only public marker layer
  (Reference Post Markers, kanplan.ksdot.gov) keys posts to coded 16-digit LRS route IDs
  with no published route-name field, and its `ReferencePost` value does not reliably equal
  the LRS measure, so route attribution could not be verified. Excluded rather than guessed.
- **Texas (I-35, I-30): NO coverage — source rejected on accuracy grounds.** TxDOT's
  Mile Markers service was inspected and rejected: its `MARKER` field is a per-segment
  interval index that restarts at segment boundaries (e.g. I-35E near Dallas reads 45–54,
  where the posted mile is ~380), not the posted mile. Using it would have corrupted the
  data. TxDOT Reference Markers use Texas's separate reference-marker grid, also not
  posted miles.
- **I-30: NO coverage at all** (its only states in scope are AR and TX, both above).
- **I-40 is Oklahoma-only and sparse** (60 markers): the ODOT public sign view only carries
  enhanced D10-4/D10-5 signs for parts of the state. Present clusters: mile 5, 42–53
  (52 missing), 81, 174–213, 234–236, 266, 269. AR and TN segments absent (AR above;
  TN was outside the requested state list — TDOT does publish an interstate mile-post
  layer if TN is ever added).
- **I-44 Oklahoma: NO coverage.** The ODOT public view contains no enhanced signs for
  I-44 (much of OK I-44 is turnpike, maintained by the Oklahoma Turnpike Authority, whose
  signs are not in ODOT's public view). MO I-44 is complete (0–293).
- **I-35 Oklahoma stops at mile 120** (north of Oklahoma City) in the source view, and
  miles 47–55 are missing inside the covered range. KS/TX segments absent (above), so
  I-35 has a Kansas-sized hole between the OK (≤120) and MO (0–114) segments.
- **I-35 Iowa missing miles 73–86** in the DOT reference-post view (posts for that stretch
  are not in the view under I-35). MO I-35 missing only mile 3.
- **I-49 Missouri missing miles 40–46** in MoDOT's ERM inventory. AR I-49 absent (above).
- **I-55 Illinois is a partial sign inventory**: nothing below mile 21 (St. Louis metro),
  and scattered/clustered holes listed in the table, notably 234–250 and 269–291 toward
  Chicago. I-55 in AR/TN/MS/LA was outside the requested states and is absent.
- **I-70 Indiana is Indianapolis only** (miles 68–96, complete for that stretch): INDOT's
  statewide LRSE Reference Post layer was inspected and rejected — its `post_name` values
  are grid reference posts, not route mile markers, and its route IDs are coded with no
  published decode. IL I-70 holes (17–48) coincide with the Metro East concurrency
  segment, where IDOT's inventory files the signs under other route keys.
- **I-29 / I-80 / US-71 beyond the listed states are absent** (e.g. I-29 in SD/ND,
  I-80 in WY/CO, US-71 in MO/AR): for US-71 in Missouri specifically, MoDOT's ERM signs on
  the US-71 travelway all read as the concurrent interstate (I-49 south of Kansas City,
  I-29 north of it), so those markers are in the file under I-49 / I-29 — which matches
  what a driver actually sees posted. US-71 coverage in the file is Iowa's standalone
  segment (0–244, with the concurrency-style gaps listed in the table).
- **Missouri ERM quirk (noted, verified harmless):** MoDOT's I-29 travelway log and sign
  text diverge north of St. Joseph, and some ERM records grouped under one travelway carry
  another route's sign text. All kept Missouri markers were coordinate-checked: every
  route's kept series progresses monotonically along its real corridor (e.g. MO I-29
  miles 1–124 run Kansas City → the Iowa line at lat 40.58), so sign text and sign
  location agree in the output.
- **OSM / Overpass fallback was unavailable:** the Kumi Overpass mirror
  (https://overpass.kumi.systems/api/interpreter) returned the same server-side database
  error ("open64: No such file or directory /opt/osm/db//osm3s_osm_base") on four spaced
  attempts on 2026-12-14; the .de endpoint was not used, per instructions. No OSM data
  is in this dataset — it is 100% state DOT data.
- One known single-marker hole from sign-legend formatting: OK I-40 mile 52 (the only
  whole-mile legend in that cluster written in a format the parser couldn't safely read).

## Coverage summary

Complete or near-complete state segments: MO I-29 / I-44 / I-55 / I-70, IA I-29,
NE I-80, OH I-70, IA I-80 (1 mile missing), MO I-35 (1 mile), MO I-49 (7 miles),
IA I-35 (14 miles). Partial: OK I-35, IL I-55, IL I-70, IN I-70, IA US-71, OK I-40.
Absent: AR (all routes), KS (all routes), TX (all routes), I-30 entirely, OK I-44,
and all out-of-scope state segments. **3,276 whole-mile markers total.**
