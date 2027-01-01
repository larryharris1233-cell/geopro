// Diagnostics for the FRESH app — the #113 crash lesson,
// built in from day one:
//  1. A global JS error trap: any uncaught error writes its
//     message + stack to a readable log BEFORE the default
//     handler runs, so a crash names its own line on the
//     next launch instead of leaving us guessing.
//  2. A stall recorder (longtask-style): a 500 ms heartbeat
//     measures JS-thread drift; a stall over 1 s is logged
//     with context, so freezes are measured, not guessed.
// Both logs are bounded, persisted, and readable under
// More → Diagnostics. Neither log ever throws.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const ERROR_KEY = 'geopro-fresh/diag/errors/v1';
const STALL_KEY = 'geopro-fresh/diag/stalls/v1';
const MAX_ERRORS = 50;
const MAX_STALLS = 100;

export interface ErrorEntry {
  t: number;
  source: string;
  message: string;
  stack?: string;
}

export interface StallEntry {
  t: number;
  durationMs: number;
  context: string;
}

let errors: ErrorEntry[] = [];
let stalls: StallEntry[] = [];
let contextProvider: () => string = () => '';
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function persist(key: string, value: unknown) {
  void AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

export async function loadDiagnostics(): Promise<void> {
  try {
    const [e, s] = await Promise.all([
      AsyncStorage.getItem(ERROR_KEY),
      AsyncStorage.getItem(STALL_KEY),
    ]);
    if (e) errors = (JSON.parse(e) as ErrorEntry[]).slice(-MAX_ERRORS);
    if (s) stalls = (JSON.parse(s) as StallEntry[]).slice(-MAX_STALLS);
  } catch {
    errors = [];
    stalls = [];
  }
  emit();
}

export function recordError(source: string, err: unknown): void {
  try {
    const e = err as { message?: string; stack?: string } | null;
    const entry: ErrorEntry = {
      t: Date.now(),
      source,
      message: e?.message ?? String(err),
      stack: e?.stack ? String(e.stack).slice(0, 4000) : undefined,
    };
    errors = [...errors.slice(-(MAX_ERRORS - 1)), entry];
    persist(ERROR_KEY, errors);
    emit();
  } catch {
    // The trap must never throw.
  }
}

let trapInstalled = false;

export function installErrorTrap(): void {
  if (trapInstalled) return;
  trapInstalled = true;
  try {
    const g = globalThis as {
      ErrorUtils?: {
        getGlobalHandler?: () => (err: unknown, isFatal?: boolean) => void;
        setGlobalHandler?: (h: (err: unknown, isFatal?: boolean) => void) => void;
      };
    };
    const prev = g.ErrorUtils?.getGlobalHandler?.();
    g.ErrorUtils?.setGlobalHandler?.((err: unknown, isFatal?: boolean) => {
      recordError(isFatal ? 'fatal' : 'global', err);
      if (prev) {
        try {
          prev(err, isFatal);
        } catch {
          // Handled by the record above.
        }
      }
    });
  } catch {
    // No ErrorUtils in this runtime (web/tests) — the trap is a no-op.
  }
}

/** The nav engine registers what it's doing so stall entries carry context. */
export function setStallContextProvider(fn: () => string): void {
  contextProvider = fn;
}

let stallTimer: ReturnType<typeof setInterval> | null = null;
let lastBeat = 0;

export function startStallRecorder(): void {
  if (stallTimer) return;
  lastBeat = Date.now();
  stallTimer = setInterval(() => {
    const now = Date.now();
    const drift = now - lastBeat - 500;
    lastBeat = now;
    if (drift > 1000) {
      const entry: StallEntry = {
        t: now,
        durationMs: Math.round(drift),
        context: safeContext(),
      };
      stalls = [...stalls.slice(-(MAX_STALLS - 1)), entry];
      persist(STALL_KEY, stalls);
      emit();
    }
  }, 500);
}

function safeContext(): string {
  try {
    return contextProvider();
  } catch {
    return '';
  }
}

export function getErrors(): ErrorEntry[] {
  return errors;
}

export function getStalls(): StallEntry[] {
  return stalls;
}

export function clearDiagnostics(): void {
  errors = [];
  stalls = [];
  persist(ERROR_KEY, errors);
  persist(STALL_KEY, stalls);
  emit();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

let cachedSnapshot: { errors: ErrorEntry[]; stalls: StallEntry[] } = { errors, stalls };

export function useDiagnostics(): { errors: ErrorEntry[]; stalls: StallEntry[] } {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (cachedSnapshot.errors !== errors || cachedSnapshot.stalls !== stalls) {
        cachedSnapshot = { errors, stalls };
      }
      return cachedSnapshot;
    },
    () => cachedSnapshot,
  );
}
