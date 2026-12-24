# Build #85 — checklist (approved by Austin Dec 19, 2026, 6:13 AM CT)

Twelve items, all approved in the 6:11 AM recap. All
items ATTEMPTED only — Austin's road test decides. Never
headline "verified/fixed." Frozen pinch/follow/Resume
mechanics untouched; themes Hammer Lane + Pac-Man only;
geopro-proto untouched; the withdrawn Report pop-up
auto-dismiss NOT built.

## Item 1 — Joplin reroute fix (top item)
- [x] Stop gate: standstill <2 mph sustained 10 s within
      0.25 mi of a bundled stop (or 25 s off-line
      anywhere) suppresses reroute detection and resets
      all streaks; >8 mph releases instantly; pause
      announced once per stop.
- [x] Valhalla origin heading (live course, ±60°
      tolerance) when known.
- [x] First-maneuver guard in finishPlan: off-network
      reroutes opening with a left/U-turn within
      0.06 mi → promote a clean alternate, else reject
      (old route stays, 'busy' retry chain re-plans).
- [ ] Road test: park at a truck stop on a live route —
      no reroute announcements while parked; roll out —
      the first reroute must not demand an immediate
      left out of the lot. ATTEMPTED, unproven.

## Item 2 — Sweep data ships
- [x] data/truckStops.json (8,133 at commit) +
      data/restAreas.json (2,629) in tree and bundled.

## Item 3 — 896 name repairs
- [x] 856 applied, 0 skipped (896 entries → 856 unique
      targets); Joplin generic node retired; manual
      records intact; log at
      hidden_files/name-repairs85-log.json.
- [ ] Road test: pins at stops he knows show real names.

## Item 4 — Fuel EIA auto-fetch
- [x] constants/eiaPrices.ts fetches EIA weekly diesel
      (national + PADD 1–5 + California) on tab open;
      key via app config extra from EIA_API_KEY env —
      verified baked into the APK (present; value never
      recorded). Cache + bundled-snapshot fallback.
- [x] EIA week date on the Regional averages card.
- [x] Rocky Mountain row overflow fixed (name shrinks,
      price never does).
- [ ] Road test: open Fuel with signal — week date
      should read the current EIA week, not Oct 5, 2026.
      ATTEMPTED, unproven.

## Item 5 — Traffic wording
- [x] incidentLeadIn(): construction-family events say
      "Road construction ahead"; others keep "Traffic
      incident ahead" (speech + display).
- [ ] Road test: next work zone announces construction.

## Item 6 — Scroll health
- [x] My Truck + Route settings panel bodies scroll
      (headers fixed); POI picker grid scrolls; Places
      list flexShrink keeps Reload reachable; More tab
      removeClippedSubviews + decode-time image resize.
- [ ] Road test: every panel reaches its last row;
      More tab scrolls without dragging. ATTEMPTED.

## Item 7 — "Clear all from map" dead
- [x] Root cause: handler was correct; the button sat
      below the unscrollable grid, buried behind the
      tab bar. Fixed by item 6's restructure — button
      fixed under the scrolling grid.
- [ ] Road test: turn categories on, tap Clear all —
      pins clear. ATTEMPTED.

## Item 8 — Blue Beacon / Truck Dealers "couldn't load"
- [x] Diagnosed live: heaviest unanchored regex scans
      in the set + endpoint capacity (de at 502, kumi
      returning a DB-error page; unanchored Blue Beacon
      query measured 107 s vs the app's 45 s abort).
- [x] Queries anchored (amenity=car_wash; shop
      car|truck); capacity retry (429/502/503, one
      retry after 5 s); third endpoint added.
      Optimized dealers query verified live (returned
      Neosho Freightliner + Rush Truck Centers Joplin).
- [ ] Road test: both categories load around Joplin.
      ATTEMPTED, unproven.

## Item 9 — Map-button overlap
- [x] topLeftStack pointerEvents="box-none"; Elev/SAT
      pointerEvents="none" and hidden while rail open.
- [ ] Road test: open the rail, tap Map — view switches
      every time. ATTEMPTED.

## Item 10 — #83 fixes verified present (not redone)
- [x] TA "T A" spelling in speak(); weigh "on your
      side / on the other side"; turn auto-zoom staging
      — all ancestors of HEAD, intact.

## Item 11 — Dump truck art (AI re-draw, disclosed)
- [x] Bed filled with heaped rock/dirt on the top
      master + picker picture; transparency re-keyed;
      density marker sets recomposed; previews PASS.

## Item 12 — Picker lineup
- [x] Black & white Volvo out (stored picks → Cascadia
      via RETIRED_MAKE_SUCCESSORS); black Class A RV
      back in, right before the tour bus, no bobtail
      chip; lineup stays 16.
- [ ] Road test: picker shows the RV next to the bus;
      no black & white Volvo anywhere. ATTEMPTED.

## Gates / build record
- [x] tsc 0 errors; lint 0 errors / 35 warnings
      (baseline set); address suite 52 PASS + exactly
      the 3 Lake City FL baseline failures.
- [x] ONE EAS build: fca12f91-5420-4ed9-b6af-a5db94fbbf81,
      FINISHED; APK verified 206 + PK + 270,918,995 B.
- [x] GitHub backup: master force-updated ONLY to
      snapshot 4e2e85c; readback verified, remote tree
      fef38d7 == local tree at backup time. (First run
      landed 16aac3f; re-run after the item-5 constants
      commit — the APK itself was bundle-verified to
      contain item 5, EAS having uploaded the working
      tree.)
