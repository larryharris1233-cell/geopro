import * as Speech from 'expo-speech';
import {
  nativeTtsIsSpeaking,
  nativeTtsShutdown,
  nativeTtsSpeak,
  nativeTtsStatus,
  nativeTtsStop,
  nativeTtsVoices,
  nativeTtsWarmup,
} from '../modules/hammerlane-voice';

// Build #83 (item 1): THE VOICE RECOVERY, THIRD DESIGN —
// stop asking the corpse to revive itself; bring our own
// engine.
//
// THE FIELD RECORD THIS ANSWERS (Austin's diagnostics):
//   #79–#81: every "engine restart" escalated to
//   Speech.restartEngineAsync, which DOES NOT EXIST in the
//   shipped Android build (ERR_UNAVAILABLE) — the restart
//   never ran at all.
//   #81, Dec 18, 4:10 PM CT: plain getVoices() itself
//   REJECTS in the dead-engine state ('getvoices-rejected').
//   #82 rewrote recovery as stop + settle + a bounded probe
//   loop over that same getVoices call. On the Dec 18 road
//   test it revived the voice BRIEFLY, then the voice died
//   again and the final stamp read: 'engine-restart ·
//   watchdog · restart-failed · probe-rejected · 5:47:27 PM'.
// WHY THE #82 LOOP COULD NOT HOLD: every probe interrogates
// expo-speech's ONE process-lifetime engine instance. When
// that instance's TTS service connection is dead, the probe
// rejects against the corpse forever; when it half-answers,
// the speak path still swallows utterances. Probing a dead
// engine is not a restart, no matter how patient the loop.
//
// THE #83 PATH — two engines, in order:
//   1. ONE short expo-speech probe (4 s). Healthy engine →
//      done; the app speaks exactly as before (mode 'expo').
//   2. OUR OWN ENGINE (modules/hammerlane-voice): a private
//      android.speech.tts.TextToSpeech instance owned by
//      our native module. Recovery tears any previous
//      instance fully down (stop + shutdown) and constructs
//      a FRESH one — a new TextToSpeech construction always
//      makes a new service binding, so it cannot inherit
//      expo-speech's orphaned state, and shutdown+recreate
//      is the true in-session restart a reinstall used to
//      give Austin. Readiness is polled from the native
//      status (pending → ready, with the real voice count),
//      never from the dead engine. On success the mode is
//      'native' and speak() (map.tsx) routes utterances to
//      this engine — matched by exact voice name, the same
//      identifiers expo-speech reports — until a native
//      utterance is refused, at which point the normal
//      watchdog → recovery cycle runs again and can land on
//      either engine.
// Voice READS (the More picker's list, the map's language
// voice cache) go through getAvailableVoicesWithFallback():
// expo first, our own engine's list when expo's rejects or
// comes back empty — so the picker can load Patty / Sandy /
// Hadley / Henry off the live engine even while expo-speech
// is still dead.
// Speech.restartEngineAsync remains called NOWHERE.

export interface VoiceRecoveryResult {
  count: number | null;
  reason: string | null;
}

export type VoiceEngineMode = 'expo' | 'native';

let activeMode: VoiceEngineMode = 'expo';

/** Which engine speak() should route to right now. Set by
 * recoverVoiceEngine(); starts 'expo' (the historical path)
 * and only flips when expo's probe has failed and our own
 * engine has proven itself ready. */
export function voiceEngineMode(): VoiceEngineMode {
  return activeMode;
}

export function isNativeVoiceMode(): boolean {
  return activeMode === 'native';
}

type ProbeOutcome =
  | { kind: 'ok'; count: number }
  | { kind: 'rejected' }
  | { kind: 'timeout' };

async function probeExpoVoicesOnce(timeoutMs: number): Promise<ProbeOutcome> {
  let timedOut = false;
  try {
    const voices = await Promise.race([
      Speech.getAvailableVoicesAsync(),
      new Promise<never>((_, reject) =>
        setTimeout(() => {
          timedOut = true;
          reject(new Error('probe timeout'));
        }, timeoutMs),
      ),
    ]);
    return { kind: 'ok', count: voices.length };
  } catch {
    return timedOut ? { kind: 'timeout' } : { kind: 'rejected' };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tear our own native engine down and rebuild it fresh,
 * polling its status until it reports ready (or the budget
 * runs out). Returns the ready voice count, or null with
 * the last native state for the caller's stamp. */
async function rebuildNativeEngine(): Promise<{
  count: number | null;
  state: string;
}> {
  nativeTtsShutdown();
  await sleep(500);
  if (!nativeTtsWarmup()) {
    return { count: null, state: nativeTtsStatus().state };
  }
  // Init on a loaded phone is slow, not gone: poll for up to
  // ~9 s. A 'failed' state is terminal for this instance —
  // one more full rebuild is tried before giving up, because
  // a failed bind is exactly the transient this exists for.
  for (let round = 0; round < 2; round++) {
    const deadline = Date.now() + 9000;
    while (Date.now() < deadline) {
      const st = nativeTtsStatus();
      if (st.state === 'ready' && st.voiceCount > 0) {
        return { count: st.voiceCount, state: st.state };
      }
      if (st.state === 'failed') break;
      await sleep(400);
    }
    if (round === 0) {
      nativeTtsShutdown();
      await sleep(500);
      if (!nativeTtsWarmup()) break;
    }
  }
  return { count: null, state: nativeTtsStatus().state };
}

export async function recoverVoiceEngine(): Promise<VoiceRecoveryResult> {
  // 1. The cheap question first: is expo-speech's engine
  // actually alive? One bounded probe (the #82 loop's first
  // move, kept — when it answers, nothing else is needed).
  try {
    Speech.stop();
  } catch {}
  const expo = await probeExpoVoicesOnce(4000);
  if (expo.kind === 'ok' && expo.count > 0) {
    activeMode = 'expo';
    return { count: expo.count, reason: null };
  }
  // 2. Expo's engine is dead (rejected / timed out / empty).
  // Bring up OUR OWN engine — a fresh native binding that
  // owes nothing to the corpse.
  const native = await rebuildNativeEngine();
  if (native.count !== null && native.count > 0) {
    activeMode = 'native';
    return { count: native.count, reason: null };
  }
  const how =
    expo.kind === 'rejected'
      ? 'probe-rejected'
      : expo.kind === 'timeout'
        ? 'probe-timeout'
        : 'probe-empty';
  return {
    count: null,
    reason: `${how} · native-${native.state}`,
  };
}

/** The voice list every reader should use: expo-speech's
 * list when it answers, our own engine's list when it
 * doesn't (or when native mode is already live). Mapped to
 * the expo-speech Voice shape the callers consume
 * (identifier === name on Android — see the module's
 * VoiceRecord). */
export async function getAvailableVoicesWithFallback(
  timeoutMs = 8000,
): Promise<Speech.Voice[]> {
  if (!isNativeVoiceMode()) {
    const expo = await probeExpoVoicesOnce(timeoutMs);
    if (expo.kind === 'ok' && expo.count > 0) {
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        if (voices.length > 0) {
          // Expo's engine answered — it is the live engine.
          activeMode = 'expo';
          return voices;
        }
      } catch {
        // Fall through to the native list.
      }
    }
  }
  const st = nativeTtsStatus();
  if (st.state !== 'ready') {
    if (nativeTtsWarmup()) {
      const deadline = Date.now() + 6000;
      while (Date.now() < deadline) {
        if (nativeTtsStatus().state === 'ready') break;
        await sleep(300);
      }
    }
  }
  const nativeVoices = nativeTtsVoices();
  if (nativeVoices.length > 0) {
    // The native engine is the one answering — it is the
    // live engine, and speak() should route to it.
    activeMode = 'native';
  }
  return nativeVoices.map((v) => ({
    identifier: v.name,
    name: v.name,
    language: v.language,
    quality: Speech.VoiceQuality.Default,
  }));
}

/** Speak on our own native engine (native mode only).
 * Returns true when the engine accepted the utterance. */
export function speakOnNativeEngine(
  text: string,
  opts: {
    voiceName?: string | null;
    languageTag?: string | null;
    volume: number;
    // Build #106 (item 1): per-utterance rate/pitch for the
    // sarcastic overspeed sign-off; defaults keep every other
    // utterance exactly as before.
    rate?: number;
    pitch?: number;
  },
): boolean {
  return nativeTtsSpeak(text, opts);
}

/** Is our own engine mid-utterance? */
export function nativeEngineIsSpeaking(): boolean {
  return nativeTtsIsSpeaking();
}

/** Stop whichever engine is live (stopFirst semantics). */
export function stopLiveEngine(): void {
  if (isNativeVoiceMode()) {
    nativeTtsStop();
  }
  try {
    Speech.stop();
  } catch {}
}

/** Stop our own native engine's current utterance. */
export function stopNativeEngine(): void {
  nativeTtsStop();
}
