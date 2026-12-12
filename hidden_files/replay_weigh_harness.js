#!/usr/bin/env node
/*
 * Build #37 (item 3) — weigh-station announcement replay harness.
 *
 * Faithful port of the app's trigger (app/(tabs)/map.tsx):
 *   - distMi: the app's exact haversine (R = 3958.8).
 *   - Per GPS fix, iterate the bundled stations in dataset order:
 *       if `${id}:5` not announced and d <= 5 mi  -> announce "5 miles", break
 *       if `${id}` announced -> skip
 *       if d <= 2 mi -> announce "2 miles", break
 *   - announced set persists across the drive (one nav session).
 *
 * Drives are straight-line fix sequences (~0.25 mi steps) along the
 * named interstate through the station's coordinates.
 *
 * Usage: node replay_weigh_harness.js [path-to-weighStations.json]
 */
const fs = require('fs');

function distMi(aLat, aLng, bLat, bLng) {
  const R = 3958.8;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function drive(stations, name, from, to) {
  const total = distMi(from[0], from[1], to[0], to[1]);
  const steps = Math.max(2, Math.round(total / 0.25));
  const announced = new Set();
  const events = [];
  for (let i = 0; i <= steps; i++) {
    const lat = from[0] + ((to[0] - from[0]) * i) / steps;
    const lng = from[1] + ((to[1] - from[1]) * i) / steps;
    // --- the app's weigh loop, verbatim logic ---
    for (const ws of stations) {
      const dWs = distMi(lat, lng, ws.latitude, ws.longitude);
      if (!announced.has(`${ws.id}:5`) && dWs <= 5) {
        announced.add(`${ws.id}:5`);
        events.push(
          `fix ${i}: "${ws.name}" (${ws.id}) 5-MILE call at ${dWs.toFixed(2)} mi out`,
        );
        break;
      }
      if (announced.has(ws.id)) continue;
      if (dWs <= 2) {
        announced.add(ws.id);
        events.push(
          `fix ${i}: "${ws.name}" (${ws.id}) 2-MILE call at ${dWs.toFixed(2)} mi out`,
        );
        break;
      }
    }
  }
  console.log(`\n== ${name} (${total.toFixed(1)} mi, ${steps + 1} fixes) ==`);
  if (!events.length) console.log('  NO announcements fired');
  for (const e of events) console.log(' ', e);
  return events;
}

const file = process.argv[2] || 'data/weighStations.json';
const stations = JSON.parse(fs.readFileSync(file, 'utf8'));
console.log(`Dataset: ${file} — ${stations.length} stations`);

// I-55 NB through Bolingbrook, IL (ws-026 @ 41.6725,-88.0927)
drive(stations, 'I-55 NB past Bolingbrook IL', [41.585, -88.105], [41.76, -88.075]);
// I-70 WB through Foristell, MO (ws-003 @ 38.8142,-90.9464)
drive(stations, 'I-70 WB past Foristell MO', [38.825, -90.79], [38.805, -91.1]);
// I-44 EB through St. Clair, MO (ws-029 @ 38.3568,-90.9837)
drive(stations, 'I-44 EB past St. Clair MO', [38.345, -90.83], [38.365, -91.13]);
// I-55 SB through Litchfield, IL (ws-027 @ 39.2275,-89.6437)
drive(stations, 'I-55 SB past Litchfield IL', [39.315, -89.66], [39.14, -89.63]);
