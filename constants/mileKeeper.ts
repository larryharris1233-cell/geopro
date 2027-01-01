// Mile Keeper + IFTA — the store around constants/mileMath.
//
// One persisted blob ('geopro-fresh/milekeeper/v1'),
// defaults-merged on load like every other Fresh store.
// The fix feed is NOT a second GPS stack: initMileKeeper()
// subscribes to the nav engine's own fix stream
// (addNavFixListener in constants/navStore.ts — the same
// fixes the map and banner read), so trackers and the IFTA
// ledger count exactly the miles the app itself sees.
//
// Saves are throttled while driving (the numbers change
// every fix; the old trip log's 5-second discipline) and
// immediate on every driver action, so a delete or a fuel
// entry is on disk before the screen that asked for it
// even closes.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { recordError } from './diagnostics';
import {
  addFuel,
  addManualMiles,
  clearQuarter,
  deleteBothTrackers,
  deleteTracker,
  emptyMileData,
  feedFix,
  mergeMileData,
  newFeedCursor,
  removeFuel,
  type FeedCursor,
  type FuelEntry,
  type MileData,
  type TrackerId,
} from './mileMath';
import { addNavFixListener } from './navStore';

const STORAGE_KEY = 'geopro-fresh/milekeeper/v1';

let data: MileData = emptyMileData();
let loaded = false;
let cursor: FeedCursor = newFeedCursor();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getMileData(): MileData {
  return data;
}

export function useMileKeeper(): MileData {
  return useSyncExternalStore(subscribe, getMileData, getMileData);
}

// ---------- persistence ----------

let saveTimer: ReturnType<typeof setTimeout> | null = null;

async function persistNow(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    recordError('mileKeeper.persist', err);
  }
}

function schedulePersist(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void persistNow();
  }, 5000);
}

export async function loadMileKeeper(): Promise<MileData> {
  if (loaded) return data;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) data = mergeMileData(JSON.parse(raw));
  } catch (err) {
    recordError('mileKeeper.load', err);
    data = emptyMileData();
  }
  emit();
  return data;
}

// ---------- the fix feed ----------

let feedWired = false;

/**
 * Boot step (called from the root layout after settings
 * load, before the nav engine starts): load the books and
 * subscribe to the engine's fixes. Every fix advances the
 * feed cursor; counted segments update both trackers
 * (automatic — no Start gate) and the IFTA quarter, then
 * a throttled save.
 */
export async function initMileKeeper(): Promise<void> {
  await loadMileKeeper();
  if (feedWired) return;
  feedWired = true;
  addNavFixListener((pos) => {
    const seg = feedFix(data, cursor, pos, new Date());
    if (seg) {
      emit();
      schedulePersist();
    }
  });
}

// ---------- actions (each persists immediately) ----------

function act(mutate: () => void): void {
  mutate();
  emit();
  void persistNow();
}

export function addMilesAction(id: TrackerId, miles: number): void {
  act(() => addManualMiles(data, id, miles, new Date()));
}

export function deleteTrackerAction(id: TrackerId): void {
  act(() => deleteTracker(data, id));
}

export function deleteBothTrackersAction(): void {
  act(() => deleteBothTrackers(data));
}

export function addFuelAction(entry: Omit<FuelEntry, 'id'>): void {
  const full: FuelEntry = {
    ...entry,
    id: `fuel-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
  };
  act(() => addFuel(data, full));
}

export function removeFuelAction(quarterKey: string, entryId: string): void {
  act(() => removeFuel(data, quarterKey, entryId));
}

/** IFTA's own delete + restart (Dec 27, 2026): erase one
 *  quarter's IFTA record — state miles and fuel — and
 *  nothing else. The trackers keep their miles; other
 *  quarters keep theirs. Persists immediately, like
 *  every action here. */
export function clearQuarterAction(quarterKey: string): void {
  act(() => clearQuarter(data, quarterKey));
}
