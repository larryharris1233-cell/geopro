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
// Build #70 (item 1): a FATAL error also gets its own dedicated
// key. The history is capped at 5 and the last-error record is
// overwritten by ANY later error — after a fatal shutdown, the
// relaunch itself records benign notes (session detection,
// first-launch audit), and five of those would push the fatal
// record out of the history before Austin ever opens More. The
// dedicated key is written only for fatal errors and read back
// alongside the others, so the error that killed the app stays
// on record until a NEWER fatal replaces it.
const FATAL_ERROR_KEY = 'geopro.fatalError.v1';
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
      }
    }
    // Build #70 (item 1): the dedicated fatal record — if it is
    // NEWER than the general last-error record, it is the one
    // More should show (it is the error that ended a session,
    // not a benign note recorded since).
    const fatalRaw = await AsyncStorage.getItem(FATAL_ERROR_KEY);
    if (fatalRaw) {
      const parsedFatal = JSON.parse(fatalRaw) as DiagnosticError;
      if (
        parsedFatal &&
        typeof parsedFatal.message === 'string' &&
        (!lastError || parsedFatal.at >= lastError.at)
      ) {
        lastError = parsedFatal;
        notifyError();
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
    // Build #70 (item 1): fatal errors ALSO land on the
    // dedicated key (see FATAL_ERROR_KEY) so later benign
    // records can't push them out of view.
    if (fatal) {
      await AsyncStorage.setItem(FATAL_ERROR_KEY, JSON.stringify(lastError));
    }
  } catch {}
}

// Build #63 (item 1 — the ~10-minute shutdowns): a navigation
// heartbeat. While a trip is live the Map screen stamps this
// record about once a minute; ending the trip on purpose stamps
// it inactive (stopNav). If the app launches and finds a
// heartbeat still marked active but long stale, the previous
// session did NOT end cleanly — the process died or was killed
// mid-trip — and the launch records that fact (with the last
// heartbeat's age) in the error history, so a field shutdown
// leaves evidence instead of a mystery. This cannot see WHY the
// process died (a native kill leaves no JS trace — see the
// header note), but it pins WHEN, and whether the foreground
// service was running is recorded separately at nav start.
const HEARTBEAT_KEY = 'geopro.navHeartbeat.v1';

export interface NavHeartbeat {
  at: number;
  navActive: boolean;
  // Build #66 (item 1): the session context at the last stamp —
  // a compact human-readable snapshot (session uptime, voice
  // health, chrome-flag state) the Map screen's guardian passes
  // with each heartbeat. When a trip ends abnormally, the next
  // launch folds this into the recorded shutdown note, so the
  // evidence shows HOW the session was doing in its last minute
  // (were the voices already failing? had a chrome flag wedged?)
  // instead of only WHEN it died. Optional: heartbeats written
  // before #66 simply lack it.
  ctx?: string;
}

let lastHeartbeatWriteAt = 0;

export async function writeNavHeartbeat(
  navActive: boolean,
  ctx?: string,
): Promise<void> {
  const now = Date.now();
  // Throttle the active stamps (~1/min cadence from the caller);
  // the inactive stamp always lands — it is the clean-exit mark.
  if (navActive && now - lastHeartbeatWriteAt < 30000) return;
  lastHeartbeatWriteAt = now;
  try {
    const hb: NavHeartbeat = { at: now, navActive, ...(ctx ? { ctx } : {}) };
    await AsyncStorage.setItem(HEARTBEAT_KEY, JSON.stringify(hb));
  } catch {}
}

export async function readNavHeartbeat(): Promise<NavHeartbeat | null> {
  try {
    const raw = await AsyncStorage.getItem(HEARTBEAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NavHeartbeat;
    if (parsed && typeof parsed.at === 'number') return parsed;
  } catch {}
  return null;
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
      // Build #70 (item 1): stamp the breadcrumb trail FIRST,
      // synchronously, before the async error record — if this
      // error is the one that takes the process down, the
      // trail's forced persist is the write most likely to
      // land, and the next launch's readout will show a
      // 'fatal-js' crumb as the dead session's last act.
      recordCrumb(
        isFatal ? 'fatal-js' : 'js-error',
        errorMessage(error).slice(0, 120),
      );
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
  // Build #70 (item 1): voice failures join the breadcrumb
  // trail too — in the Dec 14–15 sessions the voice dying was
  // part of the degradation pattern that preceded shutdowns,
  // and the trail is what the next launch reads first.
  recordCrumb('voice-failure', errorMessage(error).slice(0, 120));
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

// Build #73 (item 2): the voice-recovery stamp. Through #72 a
// dead TTS engine was only visible as a failure count — nothing
// recorded whether anything TRIED to bring the engine back, or
// whether the attempt worked, because in #72 nothing did: the
// #69 engine rebuild only fired when the Android activity was
// destroyed, and the JS watchdog's recovery was a fire-and-
// forget probe whose outcome nobody read. #73 makes the native
// engine rebuild itself in-session (see the expo-speech patch)
// and every detection / attempt stamps here with its outcome:
//   detection · watchdog-dead | getvoices-rejected
//   attempt   · watchdog-probe | picker-reload | test-probe
//   outcome   · voices-back-N | still-dead | probe-timed-out
// Build #77 (item 1): a fourth attempt joins the vocabulary —
// 'engine-restart', the full native engine teardown/recreate
// the recoveries escalate to when probing proves the engine
// dead, with outcomes '<trigger> · voices-back-N' and
// '<trigger> · restart-failed'. The line then reads e.g.
// "Last voice recovery: engine-restart · watchdog ·
// voices-back-474 · <time>".
// The More diagnostics line reads "Last voice recovery:
// watchdog-probe · voices-back-474 · <time>".
export interface VoiceRecovery {
  action: string;
  outcome: string;
  at: number;
}

const VOICE_RECOVERY_KEY = 'geopro.voiceRecovery.v1';

let lastVoiceRecovery: VoiceRecovery | null = null;
const voiceRecoveryListeners = new Set<() => void>();

export function getLastVoiceRecovery(): VoiceRecovery | null {
  return lastVoiceRecovery;
}

export function subscribeVoiceRecovery(fn: () => void): () => void {
  voiceRecoveryListeners.add(fn);
  return () => {
    voiceRecoveryListeners.delete(fn);
  };
}

export async function loadVoiceRecovery(): Promise<VoiceRecovery | null> {
  try {
    const raw = await AsyncStorage.getItem(VOICE_RECOVERY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VoiceRecovery;
      if (parsed && typeof parsed.action === 'string') {
        lastVoiceRecovery = parsed;
        for (const fn of voiceRecoveryListeners) {
          try {
            fn();
          } catch {}
        }
        return lastVoiceRecovery;
      }
    }
  } catch {}
  return lastVoiceRecovery;
}

export function recordVoiceRecovery(action: string, outcome: string): void {
  lastVoiceRecovery = { action, outcome, at: Date.now() };
  recordCrumb('voice-recovery', `${action} · ${outcome}`);
  for (const fn of voiceRecoveryListeners) {
    try {
      fn();
    } catch {}
  }
  void AsyncStorage.setItem(
    VOICE_RECOVERY_KEY,
    JSON.stringify(lastVoiceRecovery),
  ).catch(() => {});
}

// Build #69 (item 2): the chrome-flip stamp. Through #68, every
// clean-map visibility change was anonymous — when the whole
// chrome stack stood up mid-drive "for no reason," the nav
// heartbeat could only say the state disagreed, never WHAT
// flipped it (the #68 investigation had to infer the prompt
// funnel from code alone). Now every flip of the Map screen's
// clean state goes through one helper that records the flip
// and its SOURCE here; the heartbeat folds the last flip into
// its context string, and More → diagnostics shows it — so any
// recurrence names its cause instead of being guessed at.
export interface ChromeFlip {
  hidden: boolean;
  source: string;
  at: number;
}

const CHROME_FLIP_KEY = 'geopro.chromeFlip.v1';

let lastChromeFlip: ChromeFlip | null = null;
const chromeFlipListeners = new Set<() => void>();

export function getLastChromeFlip(): ChromeFlip | null {
  return lastChromeFlip;
}

export function subscribeChromeFlip(fn: () => void): () => void {
  chromeFlipListeners.add(fn);
  return () => {
    chromeFlipListeners.delete(fn);
  };
}

export async function loadChromeFlip(): Promise<ChromeFlip | null> {
  try {
    const raw = await AsyncStorage.getItem(CHROME_FLIP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChromeFlip;
      if (
        parsed &&
        typeof parsed.hidden === 'boolean' &&
        typeof parsed.source === 'string'
      ) {
        lastChromeFlip = parsed;
        for (const fn of chromeFlipListeners) {
          try {
            fn();
          } catch {}
        }
        return lastChromeFlip;
      }
    }
  } catch {}
  return lastChromeFlip;
}

export function recordChromeFlip(source: string, hidden: boolean): void {
  lastChromeFlip = { hidden, source, at: Date.now() };
  for (const fn of chromeFlipListeners) {
    try {
      fn();
    } catch {}
  }
  void AsyncStorage.setItem(
    CHROME_FLIP_KEY,
    JSON.stringify(lastChromeFlip),
  ).catch(() => {});
}

// Build #69 (item 4): the heading-source stamp. The follow
// driver's bearing target comes from ONE precedence chain
// (manual 'free' → manual 'north' snap → north latch → live
// course), and #68's road test showed the map sitting north-up
// for ~a minute at highway speed, then flipping heading-up by
// itself — with three independent bearing-0 / no-bearing
// sources feeding that chain, the flip was unprovable after
// the fact. Now every CHANGE of the effective source is
// recorded with the inputs that produced it (GPS course, the
// bearing being applied, the map's real bearing, the manual
// mode, the latch, both zooms, which display) — the next
// occurrence names its source in More → diagnostics instead
// of being guessed at. Stamped from driveFollowCamera only
// when the source changes, so it stays a rare, meaningful
// record, not a stream.
export type HeadingSource =
  | 'course'
  | 'north-snap'
  | 'north-latch'
  | 'free'
  | 'no-heading';

export interface HeadingFlip {
  source: HeadingSource;
  course: number | null;
  applied: number | null;
  map: number | null;
  mode: string;
  lock: boolean;
  manZ: number | null;
  camZ: number | null;
  display: string;
  at: number;
}

const HEADING_FLIP_KEY = 'geopro.headingFlip.v1';

let lastHeadingFlip: HeadingFlip | null = null;
const headingFlipListeners = new Set<() => void>();

export function getLastHeadingFlip(): HeadingFlip | null {
  return lastHeadingFlip;
}

export function subscribeHeadingFlip(fn: () => void): () => void {
  headingFlipListeners.add(fn);
  return () => {
    headingFlipListeners.delete(fn);
  };
}

export async function loadHeadingFlip(): Promise<HeadingFlip | null> {
  try {
    const raw = await AsyncStorage.getItem(HEADING_FLIP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HeadingFlip;
      if (parsed && typeof parsed.source === 'string') {
        lastHeadingFlip = parsed;
        for (const fn of headingFlipListeners) {
          try {
            fn();
          } catch {}
        }
        return lastHeadingFlip;
      }
    }
  } catch {}
  return lastHeadingFlip;
}

export function recordHeadingFlip(
  flip: Omit<HeadingFlip, 'at'>,
): void {
  lastHeadingFlip = { ...flip, at: Date.now() };
  for (const fn of headingFlipListeners) {
    try {
      fn();
    } catch {}
  }
  void AsyncStorage.setItem(
    HEADING_FLIP_KEY,
    JSON.stringify(lastHeadingFlip),
  ).catch(() => {});
}

// Build #69 (item 5): the pinch-adoption stamp. #68's nav
// pinch fix rested entirely on settle-event adoption, and its
// road test failed the same way — but nothing recorded WHY:
// which settle branch ran, what zoom it read, what the driver
// was commanding, whether the adoption landed. Every adoption
// decision now stamps here (gesture / suspected / tail /
// safety-net / the new gesture-stream hold / a MISS where a
// suspected pinch never became a held zoom), so the next road
// test separates the failure modes instead of repeating them.
export interface ZoomAdopt {
  branch: string;
  settled: number | null;
  camBefore: number | null;
  adopted: boolean;
  at: number;
}

const ZOOM_ADOPT_KEY = 'geopro.zoomAdopt.v1';

let lastZoomAdopt: ZoomAdopt | null = null;
const zoomAdoptListeners = new Set<() => void>();

export function getLastZoomAdopt(): ZoomAdopt | null {
  return lastZoomAdopt;
}

export function subscribeZoomAdopt(fn: () => void): () => void {
  zoomAdoptListeners.add(fn);
  return () => {
    zoomAdoptListeners.delete(fn);
  };
}

export async function loadZoomAdopt(): Promise<ZoomAdopt | null> {
  try {
    const raw = await AsyncStorage.getItem(ZOOM_ADOPT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ZoomAdopt;
      if (parsed && typeof parsed.branch === 'string') {
        lastZoomAdopt = parsed;
        for (const fn of zoomAdoptListeners) {
          try {
            fn();
          } catch {}
        }
        return lastZoomAdopt;
      }
    }
  } catch {}
  return lastZoomAdopt;
}

export function recordZoomAdopt(
  branch: string,
  settled: number | null,
  camBefore: number | null,
  adopted: boolean,
): void {
  lastZoomAdopt = { branch, settled, camBefore, adopted, at: Date.now() };
  for (const fn of zoomAdoptListeners) {
    try {
      fn();
    } catch {}
  }
  void AsyncStorage.setItem(
    ZOOM_ADOPT_KEY,
    JSON.stringify(lastZoomAdopt),
  ).catch(() => {});
}

// Build #72: the FOLLOW-EVENT stamp — the follow camera's
// other half of the #71 evidence gap. #71 shipped the
// manual-control session + self-command ledger and its road
// test still failed (follow dropping untouched, the truck
// driving out of the frame), but nothing recorded the follow
// state itself: WHICH door follow left through, and whether
// anything put it back. Every follow drop now stamps here
// with its cause (the manual-control entry branch + whether
// a flagged gesture corroborated it), every RESUME / Follow
// tap stamps as a resume, and #72's self-heal (a manual
// session entered by inference that nothing corroborates —
// see checkTruckInFrame in map.tsx) stamps as a heal naming
// the entry it undid. The More diagnostics line reads "Last
// follow event: drop · g-pan · inferred · <time>".
// Build #73 (item 1): a fourth kind, 'discard' — an inference
// that matched a self-commanded camera move in the ledger (or
// an unflagged grab attempt) and was thrown away instead of
// dropping follow. In #72 the 10:15:59 PM drop was stamped
// "drop · g-pan · inferred" AFTER Austin's RESUME taps; in #73
// that same reading stamps "discard · g-pan · inferred" and
// follow never leaves. The More diagnostics line reads "Last
// follow event: discard · g-pan · inferred · <time>".
// Build #74 (item 3): the RESUME chip is deleted entirely
// (Austin's ruling — follow is the permanent default), so
// the 'resume' kind now survives only for the Follow
// button's explicit tap. A manual-control session instead
// ends on its own ~4 s after the driver's last touch and
// stamps kind 'heal' with cause 'auto-return' (see
// exitNavManualControl in map.tsx) — the line reads "Last
// follow event: heal · auto-return · <time>", which is how
// a road test proves the return fired with no button press.
// The heal kind also still serves the watchdog's undoing of
// an uncorroborated session, its cause naming the entry.
export interface FollowEvent {
  kind: 'drop' | 'resume' | 'heal' | 'discard';
  cause: string;
  at: number;
}

const FOLLOW_EVENT_KEY = 'geopro.followEvent.v1';

let lastFollowEvent: FollowEvent | null = null;
const followEventListeners = new Set<() => void>();

export function getLastFollowEvent(): FollowEvent | null {
  return lastFollowEvent;
}

export function subscribeFollowEvent(fn: () => void): () => void {
  followEventListeners.add(fn);
  return () => {
    followEventListeners.delete(fn);
  };
}

export async function loadFollowEvent(): Promise<FollowEvent | null> {
  try {
    const raw = await AsyncStorage.getItem(FOLLOW_EVENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FollowEvent;
      if (parsed && typeof parsed.cause === 'string') {
        lastFollowEvent = parsed;
        for (const fn of followEventListeners) {
          try {
            fn();
          } catch {}
        }
        return lastFollowEvent;
      }
    }
  } catch {}
  return lastFollowEvent;
}

export function recordFollowEvent(
  kind: FollowEvent['kind'],
  cause: string,
): void {
  lastFollowEvent = { kind, cause, at: Date.now() };
  for (const fn of followEventListeners) {
    try {
      fn();
    } catch {}
  }
  void AsyncStorage.setItem(
    FOLLOW_EVENT_KEY,
    JSON.stringify(lastFollowEvent),
  ).catch(() => {});
}

// Build #70 (item 1 — the shutdowns, TOP PRIORITY): the
// breadcrumb trail + the session-life record.
//
// Why: through #69 the abnormal-close thread stayed open
// across five builds because every capture we had was either
// sampled too coarsely (the nav heartbeat stamps ~1/min and
// only while navigating) or written too late (a fatal JS
// error's record is an async AsyncStorage write racing the
// process teardown — and NO fatal JS error has ever actually
// surfaced after a field shutdown, which means the deaths are
// either native, or the record loses that race every time).
// The #69 fatal session is the sharpest example: diagnostics
// showed a healthy session (voice fine, flips and heading
// stamped correctly) and then nothing — the process was gone
// between one heartbeat and the next, doing something nobody
// recorded.
//
// Two records close that gap:
//  - CRUMBS: a ring of the last ~30 significant events
//    (launch, nav start/end, heartbeat ticks, AppState moves,
//    window resizes — the Activity-recreation signal — camera
//    watchdog interventions, voice failures, resume-card
//    events, JS errors, boundary catches), persisted on a
//    short throttle and IMMEDIATELY for the events that can
//    precede a death. Whatever the process was doing in its
//    final minute is now on disk before it dies, not inferred
//    after. The trail is per-session: at launch the stored
//    trail becomes the PREVIOUS session's (read by More and by
//    the Map screen's abnormal-end note) and a fresh trail
//    starts with a 'launch' crumb.
//  - SESSION LIFE: one record per process — startedAt,
//    lastSeenAt (touched on the heartbeat/crumb cadence),
//    cleanEnd. exitAppCleanly (the back-button exit) is the
//    ONLY writer of cleanEnd=true. On launch, a previous life
//    with cleanEnd=false means the process died or was killed
//    — navigating or not. #63's detection only covered trips
//    (heartbeat); this widens it to every session, and the
//    note it records names the dead session's LAST CRUMB, so
//    the evidence says what the app was doing, not just when
//    it stopped.
export interface Crumb {
  at: number;
  kind: string;
  detail?: string;
}

const CRUMB_KEY = 'geopro.crumbs.v1';
const CRUMB_MAX = 30;
const CRUMB_WRITE_THROTTLE_MS = 4000;
// Crumbs that can be a dying session's last act persist
// immediately, throttle or not.
const CRUMB_FORCE_KINDS = new Set([
  'launch',
  'fatal-js',
  'boundary',
  'nav-start',
  'resume-tap',
]);

let crumbs: Crumb[] = [];
let prevCrumbs: Crumb[] = [];
let crumbWriteAt = 0;
const crumbListeners = new Set<() => void>();

export function getCrumbs(): Crumb[] {
  return crumbs;
}

export function getPrevCrumbs(): Crumb[] {
  return prevCrumbs;
}

export function subscribeCrumbs(fn: () => void): () => void {
  crumbListeners.add(fn);
  return () => {
    crumbListeners.delete(fn);
  };
}

function persistCrumbs(force: boolean): void {
  const now = Date.now();
  if (!force && now - crumbWriteAt < CRUMB_WRITE_THROTTLE_MS) return;
  crumbWriteAt = now;
  void AsyncStorage.setItem(CRUMB_KEY, JSON.stringify(crumbs)).catch(
    () => {},
  );
}

export function recordCrumb(kind: string, detail?: string): void {
  const crumb: Crumb = {
    at: Date.now(),
    kind,
    ...(detail ? { detail: detail.slice(0, 160) } : {}),
  };
  crumbs = [...crumbs, crumb].slice(-CRUMB_MAX);
  for (const fn of crumbListeners) {
    try {
      fn();
    } catch {}
  }
  persistCrumbs(CRUMB_FORCE_KINDS.has(kind));
}

// Build #111 (item 2): the freeze hunt's DEDICATED long-task
// log. Build #110's stall recorder drops 'longtask110' crumbs,
// but the crumb ring holds only 30 entries shared with every
// other kind, and the More readout shows just the previous
// session's last 10 kinds+times — on a long drive the gap
// evidence rolled off before Austin could ever read it back.
// This store is separate and stall-only: the last 40 measured
// JS-thread stalls with their gap sizes and the context string
// the recorder captured (nav state, speed, display, and which
// freeze-hunt kill switches were off), persisted on its own
// key and surfaced in More → Freeze hunt, so the numbers
// survive the drive and can be read back over the phone.
export interface LongTask111 {
  at: number;
  gapMs: number;
  ctx: string;
}

const LONGTASK111_KEY = 'geopro.longtask111.v1';
const LONGTASK111_MAX = 40;

let longTasks111: LongTask111[] = [];
let longTasks111Loaded = false;
const longTask111Listeners = new Set<() => void>();

export async function loadLongTasks111(): Promise<LongTask111[]> {
  try {
    const raw = await AsyncStorage.getItem(LONGTASK111_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LongTask111[];
      if (Array.isArray(parsed)) {
        longTasks111 = parsed.filter(
          (t) => t && typeof t.gapMs === 'number' && typeof t.at === 'number',
        );
      }
    }
  } catch {}
  longTasks111Loaded = true;
  return longTasks111;
}

export function getLongTasks111(): LongTask111[] {
  return longTasks111;
}

export function subscribeLongTasks111(fn: () => void): () => void {
  longTask111Listeners.add(fn);
  return () => {
    longTask111Listeners.delete(fn);
  };
}

export function recordLongTask111(gapMs: number, ctx: string): void {
  // Build #112 (housekeeping, logging only): DEDUPE. On
  // Austin's Dec 24 stall-log screenshots the same stall was
  // written up to FIVE times in one second (3:42:33 AM, all
  // "froze 0.8 s") — sibling motion ticks in mounted screen
  // instances each measure the same JS-thread block and each
  // call this writer, differing only in the zoom their own
  // camera ref happened to hold. One stall is one entry: a
  // call whose gap matches the previous entry's gap (within
  // 25 ms) inside a 2 s window is the same stall measured
  // again and is dropped. No behavior change anywhere else.
  const rounded112 = Math.round(gapMs);
  const now112 = Date.now();
  const last112 = longTasks111[longTasks111.length - 1];
  if (
    last112 &&
    now112 - last112.at <= 2000 &&
    Math.abs(last112.gapMs - rounded112) <= 25
  ) {
    return;
  }
  const entry: LongTask111 = {
    at: now112,
    gapMs: rounded112,
    ctx: ctx.slice(0, 160),
  };
  longTasks111 = [...longTasks111, entry].slice(-LONGTASK111_MAX);
  for (const fn of longTask111Listeners) {
    try {
      fn();
    } catch {}
  }
  // Stalls are rare and each one is evidence — persist every
  // one immediately, no throttle. If the loader hasn't run yet
  // this session, merge under whatever is already stored
  // instead of clobbering it.
  if (!longTasks111Loaded) {
    void loadLongTasks111().then(() => {
      const have = new Set(longTasks111.map((t) => t.at));
      void AsyncStorage.getItem(LONGTASK111_KEY).then((raw) => {
        let stored: LongTask111[] = [];
        try {
          stored = raw ? (JSON.parse(raw) as LongTask111[]) : [];
        } catch {}
        const merged = [...stored.filter((t) => !have.has(t.at)), ...longTasks111]
          .sort((a, b) => a.at - b.at)
          .slice(-LONGTASK111_MAX);
        longTasks111 = merged;
        void AsyncStorage.setItem(LONGTASK111_KEY, JSON.stringify(merged)).catch(
          () => {},
        );
      });
    });
    return;
  }
  void AsyncStorage.setItem(
    LONGTASK111_KEY,
    JSON.stringify(longTasks111),
  ).catch(() => {});
}

export interface SessionLife {
  id: string;
  startedAt: number;
  lastSeenAt: number;
  cleanEnd: boolean;
}

const SESSION_LIFE_KEY = 'geopro.sessionLife.v1';

let sessionLife: SessionLife | null = null;
let prevSessionLife: SessionLife | null = null;
let sessionLifeWriteAt = 0;

export function getPrevSessionLife(): SessionLife | null {
  return prevSessionLife;
}

export function getSessionLife(): SessionLife | null {
  return sessionLife;
}

function persistSessionLife(): void {
  if (!sessionLife) return;
  void AsyncStorage.setItem(
    SESSION_LIFE_KEY,
    JSON.stringify(sessionLife),
  ).catch(() => {});
}

// The one launch entry point for both records (root layout
// fires it; the Map screen's mount effect awaits the same
// cached promise, so the previous session's records are ready
// wherever they are read first). Loads the stored trail/life
// as the PREVIOUS session's, starts the new session's records,
// and stamps the 'launch' crumb.
let sessionCapturePromise: Promise<{
  prevCrumbs: Crumb[];
  prevLife: SessionLife | null;
}> | null = null;

export function initSessionCapture(
  buildTag: string,
): Promise<{ prevCrumbs: Crumb[]; prevLife: SessionLife | null }> {
  if (sessionCapturePromise) return sessionCapturePromise;
  sessionCapturePromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(CRUMB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Crumb[];
        if (Array.isArray(parsed)) {
          prevCrumbs = parsed.filter(
            (c) => c && typeof c.kind === 'string' && typeof c.at === 'number',
          );
        }
      }
    } catch {}
    try {
      const raw = await AsyncStorage.getItem(SESSION_LIFE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SessionLife;
        if (parsed && typeof parsed.startedAt === 'number') {
          prevSessionLife = parsed;
        }
      }
    } catch {}
    const now = Date.now();
    sessionLife = {
      id: String(now),
      startedAt: now,
      lastSeenAt: now,
      cleanEnd: false,
    };
    persistSessionLife();
    crumbs = [];
    recordCrumb('launch', buildTag);
    return { prevCrumbs, prevLife: prevSessionLife };
  })();
  return sessionCapturePromise;
}

// Kept on the heartbeat cadence by the Map screen's guardian:
// lastSeenAt is the "process was provably alive at" line the
// next launch's abnormal-end note quotes.
export function touchSessionLife(): void {
  if (!sessionLife) return;
  const now = Date.now();
  if (now - sessionLifeWriteAt < 20000) return;
  sessionLifeWriteAt = now;
  sessionLife = { ...sessionLife, lastSeenAt: now };
  persistSessionLife();
}

// The deliberate exit (constants/appExit) marks the session
// clean BEFORE the activity finishes, inside the same ~60 ms
// beat that lets the other clean-exit writes flush. Any other
// way the process ends leaves cleanEnd=false on disk.
export async function markSessionCleanEnd(): Promise<void> {
  if (!sessionLife) return;
  sessionLife = {
    ...sessionLife,
    lastSeenAt: Date.now(),
    cleanEnd: true,
  };
  try {
    await AsyncStorage.setItem(
      SESSION_LIFE_KEY,
      JSON.stringify(sessionLife),
    );
  } catch {}
}
