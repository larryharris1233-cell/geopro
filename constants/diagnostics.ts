// Build #57: lightweight, on-device diagnostics.
//
// Until this build the app had NO crash capture of any kind —
// no Sentry/Crashlytics, no ErrorUtils handler, no persisted
// "last error" — so every field failure (the random shutdowns,
// the silent voice) presented identically: nothing, with no
// evidence. This module is the small honest version of that
// machinery:
//  - a global JS error handler that persists the last error
//    (message + timestamp + source) before chaining to the
//    previous handler, and
//  - a voice-health record (failure counts, last speak error,
//    last voice count, last audio-focus result) written by the
//    speak() path and read by More → Navigation's Test voice.
// Both records live in AsyncStorage and surface in More. Writes
// are throttled per source+message so a hot-loop failure can't
// hammer storage.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export interface DiagnosticError {
  message: string;
  at: number;
  source: string;
  fatal?: boolean;
  // Build #58: a truncated stack trace and the app version, so
  // a recorded error names WHERE it blew up, not just what it
  // said. (Native crashes remain invisible to this recorder —
  // ErrorUtils only sees JS errors; see the header note.)
  stack?: string;
  appVersion?: string;
}

export interface VoiceHealth {
  consecutiveFailures: number;
  totalFailures: number;
  lastError: string | null;
  lastErrorAt: number | null;
  lastSuccessAt: number | null;
  voicesCount: number | null;
  lastDuckGranted: boolean | null;
}

const ERROR_KEY = 'geopro.lastError.v1';
// Build #58: a short history (newest first, capped) alongside
// the single last-error record, so a benign later error can
// no longer overwrite the fatal one that shut the app down.
const ERROR_HISTORY_KEY = 'geopro.errorHistory.v1';
const ERROR_HISTORY_MAX = 5;
const VOICE_KEY = 'geopro.voiceHealth.v1';

export const DEFAULT_VOICE_HEALTH: VoiceHealth = {
  consecutiveFailures: 0,
  totalFailures: 0,
  lastError: null,
  lastErrorAt: null,
  lastSuccessAt: null,
  voicesCount: null,
  lastDuckGranted: null,
};

let lastError: DiagnosticError | null = null;
let errorHistory: DiagnosticError[] = [];
let voiceHealth: VoiceHealth = { ...DEFAULT_VOICE_HEALTH };
const errorListeners = new Set<() => void>();
const voiceListeners = new Set<() => void>();
const recentErrorWrites = new Map<string, number>();

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || String(error);
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

function notifyError() {
  for (const fn of errorListeners) {
    try {
      fn();
    } catch {}
  }
}

function notifyVoice() {
  for (const fn of voiceListeners) {
    try {
      fn();
    } catch {}
  }
}

export function getLastDiagnosticError(): DiagnosticError | null {
  return lastError;
}

export function subscribeDiagnosticError(fn: () => void): () => void {
  errorListeners.add(fn);
  return () => {
    errorListeners.delete(fn);
  };
}

export async function loadLastDiagnosticError(): Promise<DiagnosticError | null> {
  try {
    const raw = await AsyncStorage.getItem(ERROR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DiagnosticError;
      if (parsed && typeof parsed.message === 'string') {
        lastError = parsed;
        notifyError();
        return lastError;
      }
    }
  } catch {}
  return lastError;
}

export function getErrorHistory(): DiagnosticError[] {
  return errorHistory;
}

export async function loadErrorHistory(): Promise<DiagnosticError[]> {
  try {
    const raw = await AsyncStorage.getItem(ERROR_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DiagnosticError[];
      if (Array.isArray(parsed)) {
        errorHistory = parsed.filter(
          (e) => e && typeof e.message === 'string',
        );
        return errorHistory;
      }
    }
  } catch {}
  return errorHistory;
}

export async function recordDiagnosticError(
  source: string,
  error: unknown,
  fatal = false,
): Promise<void> {
  const message = errorMessage(error).slice(0, 500);
  const key = `${source}:${message}`;
  const now = Date.now();
  const lastWrite = recentErrorWrites.get(key) ?? 0;
  if (now - lastWrite < 60000 && !fatal) return;
  recentErrorWrites.set(key, now);
  const stack =
    error instanceof Error && typeof error.stack === 'string'
      ? error.stack.slice(0, 1200)
      : undefined;
  lastError = {
    message,
    at: now,
    source,
    fatal,
    ...(stack ? { stack } : {}),
    appVersion: Constants.expoConfig?.version ?? undefined,
  };
  errorHistory = [lastError, ...errorHistory].slice(0, ERROR_HISTORY_MAX);
  notifyError();
  try {
    await AsyncStorage.setItem(ERROR_KEY, JSON.stringify(lastError));
    await AsyncStorage.setItem(
      ERROR_HISTORY_KEY,
      JSON.stringify(errorHistory),
    );
  } catch {}
}

let globalHandlerInstalled = false;

export function installGlobalErrorRecorder(): void {
  if (globalHandlerInstalled) return;
  globalHandlerInstalled = true;
  try {
    const g = globalThis as {
      ErrorUtils?: {
        getGlobalHandler?: () => ((error: unknown, isFatal?: boolean) => void) | null;
        setGlobalHandler?: (
          handler: (error: unknown, isFatal?: boolean) => void,
        ) => void;
      };
    };
    const eu = g.ErrorUtils;
    if (!eu?.setGlobalHandler) return;
    const previous = eu.getGlobalHandler?.() ?? null;
    eu.setGlobalHandler((error: unknown, isFatal?: boolean) => {
      void recordDiagnosticError('global', error, !!isFatal);
      if (previous) {
        try {
          previous(error, isFatal);
        } catch {}
      }
    });
  } catch {}
}

export function getVoiceHealth(): VoiceHealth {
  return voiceHealth;
}

export function subscribeVoiceHealth(fn: () => void): () => void {
  voiceListeners.add(fn);
  return () => {
    voiceListeners.delete(fn);
  };
}

async function persistVoiceHealth(): Promise<void> {
  try {
    await AsyncStorage.setItem(VOICE_KEY, JSON.stringify(voiceHealth));
  } catch {}
}

export async function loadVoiceHealth(): Promise<VoiceHealth> {
  try {
    const raw = await AsyncStorage.getItem(VOICE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<VoiceHealth>;
      voiceHealth = { ...DEFAULT_VOICE_HEALTH, ...parsed };
      notifyVoice();
    }
  } catch {}
  return voiceHealth;
}

export async function recordVoiceFailure(
  error: unknown,
  duckGranted?: boolean | null,
): Promise<void> {
  const now = Date.now();
  voiceHealth = {
    ...voiceHealth,
    consecutiveFailures: voiceHealth.consecutiveFailures + 1,
    totalFailures: voiceHealth.totalFailures + 1,
    lastError: errorMessage(error).slice(0, 300),
    lastErrorAt: now,
    ...(duckGranted !== undefined ? { lastDuckGranted: duckGranted } : {}),
  };
  notifyVoice();
  await persistVoiceHealth();
  await recordDiagnosticError('voice', error);
}

export async function recordVoiceSuccess(
  duckGranted?: boolean | null,
): Promise<void> {
  voiceHealth = {
    ...voiceHealth,
    consecutiveFailures: 0,
    lastSuccessAt: Date.now(),
    ...(duckGranted !== undefined ? { lastDuckGranted: duckGranted } : {}),
  };
  notifyVoice();
  await persistVoiceHealth();
}

export async function recordVoiceProbe(
  voicesCount: number,
  duckGranted?: boolean | null,
): Promise<void> {
  voiceHealth = {
    ...voiceHealth,
    voicesCount,
    ...(duckGranted !== undefined ? { lastDuckGranted: duckGranted } : {}),
  };
  notifyVoice();
  await persistVoiceHealth();
}
