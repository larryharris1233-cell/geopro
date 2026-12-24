# Build #67 — Item 4: Weigh-Station Dataset Expansion (candidates)

**Total NEW stations: 235** (ids ws-037 → ws-271, continuing the existing sequence)
File: `weighstations67-candidates.json` (same record format as `data/weighStations.json`).
`data/weighStations.json` was NOT modified. All coordinates come from the official
source itself — none were invented, eyeballed, or geocoded from addresses.

**HARD RULE honored: zero Tennessee stations.** TN was not queried at all.

## Per-state results

| State | New | Source (official) | Raw → kept |
|---|---|---|---|
| TX | 46 | Texas DPS Scale Locations, hosted feature service built for TxDOT's WIM/VC study (layer name `TxDOT_ScaleLocations_06242019`) — https://services.arcgis.com/rD2ylXRs80UroD90/arcgis/rest/services/Texas_CBP_DPS_Scale_Locations/FeatureServer/0 | 88 → 46 |
| IL | 24 | Illinois DOT, "IDOT Weigh Stations" — https://services2.arcgis.com/aIrBD8yn1TDTEXoz/arcgis/rest/services/IDOT_Weigh_Stations__View_Only/FeatureServer/0 | 28 → 24 |
| MO | 20 | MoDOT facility layer published via MSDIS (Missouri Spatial Data Information Service, the state clearinghouse) — https://services2.arcgis.com/kNS2ppBA4rwAQQZy/arcgis/rest/services/MO_MoDOT_Rest_Areas/FeatureServer/0 ; routes/mile markers cross-checked against the Missouri State Highway Patrol's official scale-house list — https://statepatrol.dps.mo.gov/divisions/commercial-vehicle-enforcement/scale-house-locations | 23 → 20 |
| FL | 19 | Florida DOT, Motor Carrier Size & Weight (MCSAW) Weigh Station Information — https://services1.arcgis.com/O1JpcwDW8sjYuddV/arcgis/rest/services/MCSAW%20WSD%20Assist/FeatureServer/0 | 29 → 19 |
| KY | 18 | Kentucky Weigh Station Locations, published by the University of Kentucky's Kentucky Transportation Center (KYTC's research/data arm) — https://services.arcgis.com/vQ8kO5zdqETeirEL/arcgis/rest/services/Kentucky_Weigh_Stations/FeatureServer/0 | 18 → 18 |
| NM | 18 | New Mexico DOT, Ports of Entry — https://services.arcgis.com/hOpd7wfnKm16p9D9/arcgis/rest/services/Ports_of_Entry/FeatureServer/0 | 18 → 18 |
| MN | 14 | MnDOT, "MnDOT_Weigh_Stations" ArcGIS Online feature collection (item 59cb991c1abc491a9e4f28320afb5564, owner MnDOT staff) | 14 → 14 |
| OK | 13 | Oklahoma DOT, PortsOfEntry_WeighStations — https://services6.arcgis.com/RBtoEUQ2lmN0K3GY/arcgis/rest/services/PortsOfEntry_WeighStations/FeatureServer/0 | 21 → 13 |
| WI | 13 | WisDOT, Safety and Weight Enforcement Facilities (SWEF) — https://dotmaps.wi.gov/arcgis/rest/services/agohub/SAFETY_WEIGHT_ENFORCEMENT_FACILITIES/MapServer/0 | 13 → 13 |
| AZ | 12 | Arizona DOT, Port_of_Entries — https://services1.arcgis.com/XAiBIVuto7zeZj1B/arcgis/rest/services/Port_of_Entries/FeatureServer/0 | 22 → 12 |
| CO | 11 | Colorado DOT (Freight GIS), POELocations — https://services.arcgis.com/yzB9WM8W0BO3Ql7d/arcgis/rest/services/POELocations/FeatureServer/0 | 16 → 11 |
| IA | 11 | Iowa DOT, Weigh_Scale_View — https://services.arcgis.com/8lRhdTsQyJpO52F1/arcgis/rest/services/Weigh_Scale_View/FeatureServer/0 | 11 → 11 |
| IN | 8 | Indiana DOT, INDOT_FacilitiesRO MapServer layer 12 "Weigh Station" — https://gis.indot.in.gov/ro/rest/services/DOT/INDOT_FacilitiesRO/MapServer/12 | 8 → 8 |
| UT | 8 | Utah AGRC (state GIS office), PortsOfEntry — https://services1.arcgis.com/99lidPhWCzftIe9K/arcgis/rest/services/PortsOfEntry/FeatureServer/0 | 9 → 8 |

## Filtering applied (per source)

- **FL:** 8 features typed "Rest Area" excluded; remaining 21 are MCSAW weigh/WIM/static-scale facilities. Both White Springs I-75 records deduped against existing ws-031.
- **IL:** Bolingbrook NB+SB deduped vs ws-026, Litchfield NB vs ws-027, Frankfort EB vs ws-028.
- **OK:** only `FAC_STATUS = "IN OPERATION"` kept. Excluded: 2 PROPOSED (Seminole Co I-40), 2 NOT IN OPERATION (Bryan Co US-69/75), 1 FUTURE W.I.M., 3 FUTURE.
- **AZ:** only `Active = YES` kept (9 inactive/border-only POEs excluded). ADOT's "St. George" point is physically in Utah (identical coordinates in the Utah AGRC list) — dropped here, covered under UT.
- **CO:** "Platteville Future Site" (Phone: "Not Open Yet") excluded.
- **TX:** only DPS-owned (80 of 88; 8 CBP excluded), only fixed facilities (24 "Temp" inspection pull-outs and 2 unclassified excluded), and 6 border bridge/customs lots excluded (Progreso Bridge, Lincoln-Juarez Bridge POE, Rio Grande City POE, Roma Bridge, Del Rio custom lot, Presidio Bridge). All DPS records carry an end date of 2079 (no expired sites).
- **UT:** AGRC's "Loma" point is physically in Colorado — dropped here, covered by CDOT's Loma POE record.
- **MO:** only features with `TYPE = "WEIGH STATION"` (23 of 72 in that layer). Joplin E+W and Foristell E deduped vs existing ws-030 / ws-003.

## Dedupe method

- Haversine distance vs all 36 existing records: dropped if ≤ 0.5 mi (unless the roads
  demonstrably differ). 9 candidate records dropped this way (listed above).
- Within the new set, same-site directional pairs closer than 0.05 mi were merged into a
  single record (CO Fort Collins, Lamar, Limon, Monument; TX Goliad, Smith). Directional
  pairs ≥ 0.05 mi apart are kept as separate records, matching how the sources list
  separate EB/WB/NB/SB facilities.
- Every record passed a state bounding-box sanity check.

## States attempted but skipped (no coordinate-bearing official list found)

- **KS** — KDOT's public ArcGIS server (kanplan.ksdot.gov) publishes no weigh/scale service; KHP list has no coordinates.
- **NE** — Nebraska DOT's ArcGIS Online org has no weigh-station layer.
- **AR** — ARDOT's ArcGIS Online org publishes only bridge weight restrictions; no station layer.
- **GA** — GDOT's ArcGIS Online org has no weigh-station layer (DPS MCCD stations not published with coordinates).
- **AL** — ALDOT's ArcGIS Online org has no weigh-station layer.
- **MS** — Mississippi DOT's ArcGIS Online org has no weigh-station layer.
- **LA** — LA DOTD's open-data ArcGIS server (maps.dotd.la.gov) publishes no weigh-station service.
- **OH** — Ohio DOT AGOL/TIMS: no public weigh-station layer found; the OSHP-published list carries no coordinates.
- **SD / ND** — no official coordinate-bearing weigh-station layer found on state DOT/patrol/GIS portals.
- **WY** — WYDOT's ArcGIS Online org has no ports-of-entry layer; WYDOT's published POE list has no coordinates.
- **TN** — excluded by instruction (not attempted).

## Data caveats — read before merging

1. **Blank `interstate` (42 records):** the official source publishes no route for these —
   all 18 NM POEs, most AZ and UT POEs, 5 MO sites (Caruthersville, Kearney, St. Joseph,
   Harrisonville N/S), WI Dickeyville, IL Frankfort WB. Coordinates and names are
   source-exact; the route was NOT back-filled from outside knowledge.
2. **Blank `mileMarker` (95 records):** source gave none. Notably OK: ODOT's `MILE_POINT`
   is a county log mile, not the statewide mile marker, so it was deliberately left blank
   rather than mislabeled.
3. **Conflicts with existing records (official point vs bundled point differ) — review:**
   - **Gallup, NM:** NMDOT's point sits ~11.0 mi WEST of existing ws-010.
   - **San Jon, NM:** NMDOT's point is ~1.75 mi from existing ws-011.
   - **Echo, UT:** Utah AGRC's point is ~12.0 mi from existing ws-015.
   - **Kingman, AZ:** ADOT's point is ~5.3 mi from existing ws-008.
   - **St. Clair, MO:** MoDOT's facility polygons sit ~1.75 mi from existing ws-029.
   - **Richmond, IN:** INDOT's point (I-70 MM 148) is ~17 mi west of existing ws-005
     (which claims MM 150) — the bundled record looks misplaced; INDOT's is authoritative.
   - **Foristell West, MO** was kept: it is 0.68 mi from ws-003, just outside the dedupe radius.
   In each case the official-source record was kept alongside the existing one, per the
   0.5 mi dedupe rule — the parent may want to correct/replace the bundled points instead.
4. **KY Cumberland Gap Tunnel record** (US-25E, MM 0): the KY source lists it as a Kentucky
   facility; its published coordinates sit right at the KY/TN line by the tunnel. Included
   as a KY record — flagging explicitly because of the no-Tennessee rule; drop it if the
   line is read strictly geographically.
5. **MN** includes four "Mobile Site" enforcement pullouts (MnDOT's own classification in
   its weigh-station layer) alongside its fixed scales.
6. **WI** Wrightstown and Hudson SWEFs carry layer statuses "Closed until June 2026" /
   "Closed until October 2026" — both dates have passed as of this pull, so the records
   were included; the layer's status field may be stale.
7. **TX** layer is dated June 2019 (built for a TxDOT study; the underlying data is Texas
   DPS's own scale-location list). The two pre-existing TX records (Encinal ws-022,
   Denton ws-023) do NOT appear in the DPS fixed-facility list — they may be temporary or
   since-relocated sites.
8. **MO** coordinates are centroids of MoDOT's facility polygons (the layer is polygonal);
   Mayview's two polygons are both labeled "MAYVIEW EAST" in the source although MSHP
   lists an eastbound and a westbound station there — both records are named simply
   "Mayview Weigh Station" because direction can't be assigned reliably from the source.
9. **KY** source is the University of Kentucky's Kentucky Transportation Center (KYTC's
   research arm), not a dot.ky.gov domain — same official data pipeline, noted for provenance.
10. **IL** Frankfort WB: IDOT's point sits ~4.4 mi east of its EB point (which deduped
    against ws-028). Kept as published; treat with mild suspicion.
11. **IA** Brandon pair: the source's ADDRESS text and TRAVEL_DIRECTION disagree on one
    record; TRAVEL_DIRECTION + MILEPOST were trusted. The "I 218" route near West Point is
    Iowa Highway 218 (Avenue of the Saints), recorded as `IA-218`, not an Interstate.
