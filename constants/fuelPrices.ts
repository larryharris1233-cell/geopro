// Build #67 (item 2, Austin, Dec 14, 2026): driver-reported
// diesel prices — "when it says truck stop five miles, show
// the fuel price also." Same backend and same honesty rules
// as the weigh-station reports (constants/weighStatus.ts):
// Cloud Firestore over REST with the build-time key, no SDK.
//
// Data model:
// - `fuelReports/{autoId}` — driver price reports, create-only:
//   { stopId, price, reportedAt, source: 'driver' }. A stop's
//   CURRENT price is its newest report. A price is shown for
//   72 hours with its age always attached ("$3.89 · reported
//   2 h ago") — the age line is what keeps an old price honest.
//   After 72 h, or with no report at all, NO price shows.
//   A price is NEVER invented, estimated, or carried over from
//   another stop.
//
// SOURCE ABSTRACTION (Austin's direction, Dec 14, 2026): the
// price lookup the UI calls (getFuelPrice) reads only this
// module's cache. Today the cache is fed by the Firestore
// driver-report source below; a licensed price feed later
// implements the same fetch/post shape and replaces the source
// without the UI changing.
//
// DEPLOY NOTE: the live Firestore rules (firestore-seed/
// firestore.rules) gained a `fuelReports` match in this build.
// Until Austin publishes that updated ruleset in the console,
// cross-driver sharing is denied by the old rules — but a
// driver's OWN reports still land in his local cache the
// moment he makes them (the same local-first behavior
// postWeighReport has), so the feature works on his phone
// either way and starts sharing the moment the rules publish.
// When no key is baked in, every call is inert, exactly like
// the weigh layer.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export interface FuelPrice {
  // Dollars per gallon, as reported (e.g. 3.899).
  price: number;
  // Epoch ms of the newest report inside the display window.
  reportedAt: number;
}

const PROJECT_ID = 'haulpro-510903';
const FS_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const FRESH_MS = 72 * 60 * 60 * 1000;
const CACHE_KEY = 'geopro.fuelPrices.v1';

function firestoreKey(): string {
  const raw = Constants.expoConfig?.extra?.firestoreApiKey;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function fuelBackendReady(): boolean {
  return firestoreKey().length > 0;
}

const cache = new Map<string, FuelPrice>();
let cacheLoaded = false;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {}
  }
}

export function subscribeFuelPrices(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

async function loadCacheOnce(): Promise<void> {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<
      string,
      { price?: number; reportedAt?: number }
    >;
    const now = Date.now();
    for (const [id, v] of Object.entries(parsed)) {
      if (
        typeof v.price === 'number' &&
        v.price > 0 &&
        typeof v.reportedAt === 'number' &&
        now - v.reportedAt < FRESH_MS
      ) {
        cache.set(id, { price: v.price, reportedAt: v.reportedAt });
      }
    }
  } catch {}
}

// Kick the persisted cache into memory at import time so the
// first render after launch can already show a known price.
void loadCacheOnce();

async function persistCache(): Promise<void> {
  try {
    const obj: Record<string, FuelPrice> = {};
    for (const [id, v] of cache) obj[id] = v;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {}
}

// The newest in-window reported price for a stop, or null —
// null is the ONLY answer when nothing fresh is known.
export function getFuelPrice(stopId: string): FuelPrice | null {
  const v = cache.get(stopId);
  if (!v) return null;
  if (Date.now() - v.reportedAt >= FRESH_MS) return null;
  return v;
}

// "$3.89 · reported 2 h ago" — the exact line the alert card
// and the stop cards show. Null when there is no price to show.
export function fuelPriceLine(stopId: string): string | null {
  const v = getFuelPrice(stopId);
  if (!v) return null;
  const mins = Math.max(1, Math.round((Date.now() - v.reportedAt) / 60000));
  const age =
    mins < 60
      ? `reported ${mins} min ago`
      : mins < 60 * 48
        ? `reported ${Math.round(mins / 60)} h ago`
        : `reported ${Math.round(mins / (60 * 24))} d ago`;
  return `$${v.price.toFixed(2)} · ${age}`;
}

interface FsValue {
  stringValue?: string;
  doubleValue?: number;
  integerValue?: string;
  timestampValue?: string;
}

interface FsDoc {
  name?: string;
  fields?: Record<string, FsValue>;
}

// Fetch the newest price reports and fold them into the cache
// (newest report per stop wins). Mirrors refreshWeighStatuses.
export async function refreshFuelPrices(): Promise<boolean> {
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
            from: [{ collectionId: 'fuelReports' }],
            orderBy: [
              { field: { fieldPath: 'reportedAt' }, direction: 'DESCENDING' },
            ],
            limit: 300,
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
      const stopId = f.stopId?.stringValue;
      const price =
        typeof f.price?.doubleValue === 'number'
          ? f.price.doubleValue
          : f.price?.integerValue
            ? parseInt(f.price.integerValue, 10)
            : NaN;
      const atMs = f.reportedAt?.timestampValue
        ? Date.parse(f.reportedAt.timestampValue)
        : NaN;
      if (!stopId || !Number.isFinite(price) || price <= 0) continue;
      if (!Number.isFinite(atMs) || now - atMs >= FRESH_MS) continue;
      const cur = cache.get(stopId);
      if (!cur || atMs > cur.reportedAt) {
        cache.set(stopId, { price, reportedAt: atMs });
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

// Post one driver's price report ("diesel here is $3.89").
// The local cache updates immediately — the reporting driver
// sees his own price on the card at once — and the Firestore
// write is attempted for every other driver. Returns true
// when Firestore accepted it.
export async function postFuelPrice(
  stopId: string,
  price: number,
): Promise<boolean> {
  if (!Number.isFinite(price) || price < 1 || price > 15) return false;
  const now = Date.now();
  const rounded = Math.round(price * 1000) / 1000;
  cache.set(stopId, { price: rounded, reportedAt: now });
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
        `${FS_BASE}/fuelReports?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              stopId: { stringValue: stopId },
              price: { doubleValue: rounded },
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
