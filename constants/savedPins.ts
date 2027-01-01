// Saved pins for the FRESH app — the spots Austin marks
// with push-and-hold ("Pin this spot", Dec 27, 2026):
// he sees a place driving past it, holds ~1 second, taps
// Pin, and keeps rolling; the pin has to STILL be there
// after his next stop — and after an app restart — until
// he routes to it or clears it. So the pins persist in
// AsyncStorage (the settings.ts / mileKeeper.ts pattern:
// module state + listeners + useSyncExternalStore), load
// once at boot (app/_layout.tsx), and every change writes
// through immediately. Pure list logic lives in
// constants/pinMath.ts.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  makeSavedPin,
  parseSavedPins,
  renamePin,
  serializeSavedPins,
  upsertPin,
  withoutPin,
  type SavedPin,
} from './pinMath';

export type { SavedPin } from './pinMath';

const STORAGE_KEY = 'geopro-fresh/savedpins/v1';

let current: SavedPin[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function persist() {
  void AsyncStorage.setItem(STORAGE_KEY, serializeSavedPins(current)).catch(
    () => {},
  );
}

export function getSavedPins(): SavedPin[] {
  return current;
}

export async function loadSavedPins(): Promise<SavedPin[]> {
  if (loaded) return current;
  loaded = true;
  try {
    current = parseSavedPins(await AsyncStorage.getItem(STORAGE_KEY));
  } catch {
    // A bad blob can never take the app down; no pins stand.
    current = [];
  }
  emit();
  return current;
}

export function addSavedPin(input: {
  name: string;
  detail: string;
  latitude: number;
  longitude: number;
}): SavedPin {
  const pin = makeSavedPin(input);
  current = upsertPin(current, pin);
  persist();
  emit();
  return pin;
}

/** The reverse-geocode upgrade: a pin dropped as
 *  "Dropped pin" takes on the place's real name when the
 *  lookup lands. */
export function renameSavedPin(id: string, name: string, detail: string): void {
  current = renamePin(current, id, name, detail);
  persist();
  emit();
}

export function removeSavedPin(id: string): void {
  current = withoutPin(current, id);
  persist();
  emit();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSavedPins(): SavedPin[] {
  return useSyncExternalStore(subscribe, getSavedPins, getSavedPins);
}
