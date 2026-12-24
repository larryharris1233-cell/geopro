// Build #55: live weigh-station status from Cloud Firestore
// (project HaulPro, haulpro-510903) — the shared backend Austin
// approved Dec 8, 2026 and provisioned Dec 11, 2026. The app
// talks to Firestore over its REST API with the restricted
// API key baked at build time (app.config extra
// `firestoreApiKey`, from the EXPO_PUBLIC_FIRESTORE_API_KEY
// EAS variable; the key is restricted to the Cloud Firestore
// API only). No Firebase SDK, no new native dependency — the
// same pattern as the Google/HERE keys.
//
// Data model (see firestore.rules at the repo root):
// - `stations/{id}` — the station registry, seeded once with
//   status 'unavailable'. Read-only to clients.
// - `reports/{autoId}` — driver reports, create-only:
//   { stationId, status: 'open'|'closed', reportedAt }.
//   A station's LIVE status is its newest report, and a report
//   is FRESH for 3 hours (the Build #52 design Austin
//   approved); after that the station falls back to
//   UNAVAILABLE. A status is NEVER guessed: no fresh report
//   means UNAVAILABLE, full stop. (The old Weigh tab defaulted
//   every station to OPEN — that is exactly what this module
//   exists to replace.)
//
// When no key is baked into the build, every call is inert:
// statuses read UNAVAILABLE and reports are dropped quietly,
// so the app behaves exactly as the bundled-data build did.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export type WeighStatusKind = 'open' | 'closed' | 'unavailable';

export interface WeighLiveStatus {
  kind: WeighStatusKind;
  // Epoch ms of the newest fresh report, or null when the
  // station has no fresh report (kind === 'unavailable').
  reportedAt: number | null;
}

const PROJECT_ID = 'haulpro-510903';
const FS_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const FRESH_MS = 3 * 60 * 60 * 1000;
const CACHE_KEY = 'geopro.weighStatus.v1';
// Build #67 (item 4): the newest report EVER seen per station,
// fresh or stale — kept separately from the status cache
// because a status goes UNAVAILABLE at 3 h, but the weigh
// card still owes the driver "last reported …" from the same
// report data. This map never drives a status, only the age
// line on an unavailable station.
const LAST_REPORT_KEY = 'geopro.weighStatus.lastReport.v1';
const lastReport = new Map<string, number>();

const UNAVAILABLE: WeighLiveStatus = { kind: 'unavailable', reportedAt: null };

function firestoreKey(): string {
  const raw = Constants.expoConfig?.extra?.firestoreApiKey;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function weighBackendReady(): boolean {
  return firestoreKey().length > 0;
}

// In-memory cache, mirrored to AsyncStorage so a station's
// last known status survives an app restart (still bounded by
// the same 3-hour freshness rule — a stale cached report reads
// UNAVAILABLE, never as fact).
const cache = new Map<string, WeighLiveStatus>();
let cacheLoaded = false;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {}
  }
}

export function subscribeWeighStatus(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

async function loadCacheOnce(): Promise<void> {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const rawLast = await AsyncStorage.getItem(LAST_REPORT_KEY);
    if (rawLast) {
      const parsedLast = JSON.parse(rawLast) as Record<string, number>;
      for (const [id, at] of Object.entries(parsedLast)) {
        if (typeof at === 'number' && Number.isFinite(at)) {
          lastReport.set(id, at);
        }
      }
    }
  } catch {}
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<
      string,
      { kind?: string; reportedAt?: number }
    >;
    const now = Date.now();
    for (const [id, v] of Object.entries(parsed)) {
      if (
        (v.kind === 'open' || v.kind === 'closed') &&
        typeof v.reportedAt === 'number' &&
        now - v.reportedAt < FRESH_MS
      ) {
        cache.set(id, { kind: v.kind, reportedAt: v.reportedAt });
      }
    }
  } catch {}
}

async function persistCache(): Promise<void> {
  try {
    const obj: Record<string, WeighLiveStatus> = {};
    for (const [id, v] of cache) obj[id] = v;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {}
  try {
    const obj: Record<string, number> = {};
    for (const [id, at] of lastReport) obj[id] = at;
    await AsyncStorage.setItem(LAST_REPORT_KEY, JSON.stringify(obj));
  } catch {}
}

// Build #67 (item 4): when the newest report for this station
// landed, fresh or stale — null when no report has ever been
// seen. Feeds the "last reported …" line, never a status.
export function getLastWeighReportAt(stationId: string): number | null {
  const at = lastReport.get(stationId);
  return typeof at === 'number' ? at : null;
}

// "last reported 5 h ago" / "last reported 3 d ago" — the
// line the weigh card and Weigh tab show for a station whose
// status has gone stale. Null when never reported.
export function weighLastReportText(stationId: string): string | null {
  const at = getLastWeighReportAt(stationId);
  if (at === null) return null;
  const mins = Math.max(1, Math.round((Date.now() - at) / 60000));
  if (mins < 60) return `last reported ${mins} min ago`;
  if (mins < 60 * 48) return `last reported ${Math.round(mins / 60)} h ago`;
  return `last reported ${Math.round(mins / (60 * 24))} d ago`;
}

export function getWeighStatus(stationId: string): WeighLiveStatus {
  const v = cache.get(stationId);
  if (!v) return UNAVAILABLE;
  if (v.reportedAt !== null && Date.now() - v.reportedAt >= FRESH_MS) {
    return UNAVAILABLE;
  }
  return v;
}

// "reported 20 min ago" / "reported 2 h ago" — the age line
// the notices and the Weigh tab show next to a live status.
export function weighStatusAgeText(s: WeighLiveStatus): string | null {
  if (s.kind === 'unavailable' || s.reportedAt === null) return null;
  const mins = Math.max(1, Math.round((Date.now() - s.reportedAt) / 60000));
  if (mins < 60) return `reported ${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return `reported ${hrs} h ago`;
}

interface FsValue {
  stringValue?: string;
  timestampValue?: string;
}

interface FsDoc {
  name?: string;
  fields?: Record<string, FsValue>;
}

// Fetch the newest reports and fold them into the cache
// (newest report per station wins). One runQuery for the 200
// newest reports covers every station a driver could be near;
// reports are few until the driver base grows. Returns true
// when the fetch actually landed (key present + HTTP ok).
export async function refreshWeighStatuses(): Promise<boolean> {
  await loadCacheOnce();
  const key = firestoreKey();
  if (!key) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let resp: Response;
    try {
      resp = await fetch(`${FS_BASE}:runQuery?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'reports' }],
            orderBy: [
              { field: { fieldPath: 'reportedAt' }, direction: 'DESCENDING' },
            ],
            limit: 200,
          },
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!resp.ok) return false;
    const rows = (await resp.json()) as { document?: FsDoc }[];
    const now = Date.now();
    let changed = false;
    for (const row of rows) {
      const f = row.document?.fields;
      if (!f) continue;
      const stationId = f.stationId?.stringValue;
      const status = f.status?.stringValue;
      const atMs = f.reportedAt?.timestampValue
        ? Date.parse(f.reportedAt.timestampValue)
        : NaN;
      if (!stationId || (status !== 'open' && status !== 'closed')) continue;
      if (!Number.isFinite(atMs)) continue;
      // Build #67 (item 4): the last-report ledger takes EVERY
      // valid report, fresh or stale — it is the "last
      // reported …" line's only source.
      const prevLast = lastReport.get(stationId);
      if (prevLast === undefined || atMs > prevLast) {
        lastReport.set(stationId, atMs);
        changed = true;
      }
      if (now - atMs >= FRESH_MS) continue;
      const cur = cache.get(stationId);
      if (!cur || cur.reportedAt === null || atMs > cur.reportedAt) {
        cache.set(stationId, { kind: status, reportedAt: atMs });
        changed = true;
      }
    }
    if (changed) {
      await persistCache();
      notify();
    }
    return true;
  } catch {
    return false;
  }
}

// Post one driver's report ("I just passed it — it was open").
// The local cache updates immediately so the reporting driver
// sees his own report reflected; other drivers pick it up on
// their next refresh. Returns true when Firestore accepted it.
export async function postWeighReport(
  stationId: string,
  status: 'open' | 'closed',
): Promise<boolean> {
  const now = Date.now();
  cache.set(stationId, { kind: status, reportedAt: now });
  lastReport.set(stationId, now);
  await persistCache();
  notify();
  const key = firestoreKey();
  if (!key) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let resp: Response;
    try {
      resp = await fetch(
        `${FS_BASE}/reports?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              stationId: { stringValue: stationId },
              status: { stringValue: status },
              reportedAt: {
                timestampValue: new Date(now).toISOString(),
              },
              source: { stringValue: 'driver' },
            },
          }),
          signal: controller.signal,
        },
      );
    } finally {
      clearTimeout(timer);
    }
    return resp.ok;
  } catch {
    return false;
  }
}
