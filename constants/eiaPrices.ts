// Build #85 (item 4, Austin, Dec 18-19, 2026): the Fuel
// tab's regional diesel averages update THEMSELVES. Through
// #84 they were a hardcoded snapshot in fuel.tsx — week of
// October 5, 2026 — that only changed when someone typed
// new numbers into a build (Austin, Dec 18, 9:31 PM CT:
// "How often does the national fuel get updated?"). The
// source, EIA's Weekly Retail On-Highway Diesel Prices,
// publishes WEEKLY (Mondays ~5 PM ET) — so the app now
// fetches the latest week when the Fuel tab opens, using
// the EIA_API_KEY Austin registered for and saved into the
// EAS env (app.config.js bakes it into extra.eiaApiKey;
// the value is never logged or printed anywhere).
//
// Honesty rules, same as the rest of the app:
// - These are regional AVERAGES — the benchmark most fuel
//   surcharges are based on — never per-station pump prices.
// - The card always shows the EIA week date, so staleness
//   is visible at a glance.
// - Fallback chain: live fetch -> last saved fetch (on the
//   phone) -> the bundled snapshot (the old October 5, 2026
//   numbers, still labeled with their week). A failed fetch
//   never blanks the card and never invents a number.
// - No key in the build = the fetch is inert and the
//   fallback chain serves, exactly like the weigh layer.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export interface EiaRegion {
  name: string;
  price: number;
}

export interface EiaAverages {
  national: number;
  // Display label for the EIA week, e.g. "December 14, 2026"
  // (the Monday the published week starts).
  week: string;
  regions: EiaRegion[];
  // True when these numbers came from an actual EIA fetch
  // (this session or a saved one) — false only for the
  // bundled snapshot.
  live: boolean;
  // Epoch ms of the successful fetch; 0 for the snapshot.
  fetchedAt: number;
}

// The bundled snapshot — the pre-#85 hardcoded numbers,
// kept as the last-resort fallback WITH their week label.
const SNAPSHOT: EiaAverages = {
  national: 6.199,
  week: 'October 5, 2026',
  regions: [
    { name: 'California', price: 8.25 },
    { name: 'West Coast (PADD 5)', price: 7.42 },
    { name: 'Rocky Mountain (PADD 4)', price: 6.31 },
    { name: 'East Coast (PADD 1)', price: 6.24 },
    { name: 'Midwest (PADD 2)', price: 6.14 },
    { name: 'Gulf Coast (PADD 3)', price: 6.05 },
  ],
  live: false,
  fetchedAt: 0,
};

// EIA series (route petroleum/pri/gnd, weekly diesel,
// dollars per gallon). Display order matches the card's
// long-standing order (highest first in the snapshot).
const SERIES: { key: string; name?: string }[] = [
  { key: 'EMD_EPD2D_PTE_NUS_DPG' }, // US national (hero)
  { key: 'EMD_EPD2D_PTE_SCA_DPG', name: 'California' },
  { key: 'EMD_EPD2D_PTE_R50_DPG', name: 'West Coast (PADD 5)' },
  { key: 'EMD_EPD2D_PTE_R40_DPG', name: 'Rocky Mountain (PADD 4)' },
  { key: 'EMD_EPD2D_PTE_R10_DPG', name: 'East Coast (PADD 1)' },
  { key: 'EMD_EPD2D_PTE_R20_DPG', name: 'Midwest (PADD 2)' },
  { key: 'EMD_EPD2D_PTE_R30_DPG', name: 'Gulf Coast (PADD 3)' },
];

const CACHE_KEY = 'geopro.eiaAverages.v1';
// EIA publishes weekly; a fetch younger than 6 hours is
// fresh enough — opening the tab all day doesn't hammer
// the API, and Monday's new week lands within hours.
const FRESH_MS = 6 * 60 * 60 * 1000;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// "2026-12-14" -> "December 14, 2026", parsed by hand so no
// timezone can shift the day.
function weekLabel(period: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(period);
  if (!m) return null;
  const month = MONTHS[parseInt(m[2], 10) - 1];
  if (!month) return null;
  return `${month} ${parseInt(m[3], 10)}, ${m[1]}`;
}

function eiaKey(): string {
  const raw = Constants.expoConfig?.extra?.eiaApiKey;
  return typeof raw === 'string' ? raw.trim() : '';
}

let current: EiaAverages = SNAPSHOT;
let cacheLoaded = false;
let fetching = false;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {}
  }
}

export function subscribeEiaPrices(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getEiaAverages(): EiaAverages {
  return current;
}

async function loadCacheOnce(): Promise<void> {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as EiaAverages;
    if (
      typeof saved?.national === 'number' &&
      typeof saved?.week === 'string' &&
      Array.isArray(saved?.regions) &&
      saved.regions.length > 0
    ) {
      current = { ...saved, live: true };
      notify();
    }
  } catch {}
}

async function fetchLatest(): Promise<EiaAverages | null> {
  const apiKey = eiaKey();
  if (!apiKey) return null;
  const facets = SERIES.map(
    (s) => `facets[series][]=${encodeURIComponent(s.key)}`,
  ).join('&');
  const url =
    'https://api.eia.gov/v2/petroleum/pri/gnd/data/' +
    `?api_key=${encodeURIComponent(apiKey)}` +
    `&frequency=weekly&data[0]=value&${facets}` +
    '&sort[0][column]=period&sort[0][direction]=desc&offset=0&length=100';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const resp = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      response?: { data?: { period?: string; series?: string; value?: number }[] };
    };
    const rows = data?.response?.data;
    if (!Array.isArray(rows)) return null;
    // Rows arrive newest-first across all series mixed;
    // the first row per series is its latest week.
    const latest = new Map<string, { period: string; value: number }>();
    for (const r of rows) {
      if (typeof r?.series !== 'string' || typeof r?.value !== 'number') {
        continue;
      }
      if (!latest.has(r.series) && typeof r.period === 'string') {
        latest.set(r.series, { period: r.period, value: r.value });
      }
    }
    const nationalRow = latest.get(SERIES[0].key);
    if (!nationalRow) return null;
    const week = weekLabel(nationalRow.period);
    if (!week) return null;
    const regions: EiaRegion[] = [];
    for (const s of SERIES.slice(1)) {
      const row = latest.get(s.key);
      if (row && s.name) regions.push({ name: s.name, price: row.value });
    }
    // A partial answer (a region missing this week) keeps
    // the whole previous set rather than showing a card
    // with holes — the week label would lie about the rest.
    if (regions.length !== SERIES.length - 1) return null;
    return {
      national: nationalRow.value,
      week,
      regions,
      live: true,
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Called when the Fuel tab opens (and on subscribe-mount):
// serves the saved fetch immediately, refreshes in the
// background when the saved data is stale or absent.
export async function refreshEiaAverages(): Promise<void> {
  await loadCacheOnce();
  if (fetching) return;
  if (current.live && Date.now() - current.fetchedAt < FRESH_MS) return;
  fetching = true;
  try {
    const fresh = await fetchLatest();
    if (fresh) {
      current = fresh;
      notify();
      try {
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      } catch {}
    }
  } finally {
    fetching = false;
  }
}
