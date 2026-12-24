import { requireNativeModule } from 'expo-modules-core';

// Local native module (modules/hammerlane-voice): transient
// ducking audio focus for spoken navigation prompts (build #27,
// item 10). While a prompt speaks, other audio (music, podcasts)
// ducks down system-wide, then comes back when the prompt ends.
//
// Build #83 (item 1): the module also owns a PRIVATE
// android.speech.tts.TextToSpeech engine — the voice
// recovery's last resort. expo-speech's engine kept dying in
// ways no JS call could undo (its voice probe rejects against
// the corpse, and the patched restart method is absent from
// the shipped Android build), so constants/voiceRecovery now
// warms THIS engine up when the expo-speech probe fails: a
// fresh TextToSpeech construction always makes a new service
// binding, and shutdown + reconstruct here is a true
// in-session engine restart. See voiceRecovery.ts for the
// routing rules.
//
// Every call is guarded: on any platform or build where the
// native side is missing (web, an install from before this
// module existed), the functions no-op instead of crashing.

interface HammerlaneVoiceNative {
  requestDuckFocus?: () => boolean;
  abandonDuckFocus?: () => void;
  nativeTtsWarmup?: () => boolean;
  nativeTtsStatus?: () => string;
  nativeTtsVoices?: () => string[];
  nativeTtsSpeak?: (
    text: string,
    voiceName: string | null,
    languageTag: string | null,
    volume: number,
    rate: number,
    pitch: number,
  ) => boolean;
  nativeTtsIsSpeaking?: () => boolean;
  nativeTtsStop?: () => void;
  nativeTtsShutdown?: () => void;
}

let nativeModule: HammerlaneVoiceNative | null = null;
try {
  nativeModule = requireNativeModule('HammerlaneVoice');
} catch {
  nativeModule = null;
}

/** Duck other audio while a prompt speaks. Returns true if granted. */
export function duckOtherAudio(): boolean {
  try {
    return nativeModule?.requestDuckFocus?.() ?? false;
  } catch {
    return false;
  }
}

/** Hand the audio back after the prompt finishes. */
export function releaseDuckedAudio(): void {
  try {
    nativeModule?.abandonDuckFocus?.();
  } catch {
    // Focus release is best-effort — never let it take the app down.
  }
}

// ---- Build #83: our own TTS engine (see header) ----

/** Construct our own TTS engine if none exists. Init is
 * async — poll nativeTtsStatus() for readiness. */
export function nativeTtsWarmup(): boolean {
  try {
    return nativeModule?.nativeTtsWarmup?.() ?? false;
  } catch {
    return false;
  }
}

export interface NativeTtsStatus {
  state: 'none' | 'pending' | 'ready' | 'failed' | 'unavailable';
  voiceCount: number;
  engine: string | null;
}

/** Our own engine's state: none|pending|ready|failed, its
 * voice count once ready, and the phone's default engine
 * package. 'unavailable' = the native module is missing. */
export function nativeTtsStatus(): NativeTtsStatus {
  try {
    const raw = nativeModule?.nativeTtsStatus?.();
    if (typeof raw !== 'string') {
      return { state: 'unavailable', voiceCount: -1, engine: null };
    }
    const [state, count, engine] = raw.split('|');
    const s =
      state === 'pending' || state === 'ready' || state === 'failed'
        ? state
        : 'none';
    return {
      state: s,
      voiceCount: Number.parseInt(count ?? '-1', 10) || -1,
      engine: engine ? engine : null,
    };
  } catch {
    return { state: 'unavailable', voiceCount: -1, engine: null };
  }
}

export interface NativeTtsVoice {
  name: string;
  language: string;
}

/** Our own engine's voices (name + BCP-47 language tag). */
export function nativeTtsVoices(): NativeTtsVoice[] {
  try {
    const raw = nativeModule?.nativeTtsVoices?.() ?? [];
    const out: NativeTtsVoice[] = [];
    for (const entry of raw) {
      if (typeof entry !== 'string') continue;
      const sep = entry.indexOf('');
      if (sep < 0) {
        out.push({ name: entry, language: '' });
      } else {
        out.push({
          name: entry.slice(0, sep),
          language: entry.slice(sep + 1),
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

/** Speak on our own engine. Returns true when the engine
 * accepted the utterance. */
export function nativeTtsSpeak(
  text: string,
  opts: {
    voiceName?: string | null;
    languageTag?: string | null;
    volume: number;
    // Build #106 (item 1): rate/pitch shaping (sarcastic
    // overspeed sign-off); 1.0/1.0 = the plain read.
    rate?: number;
    pitch?: number;
  },
): boolean {
  try {
    return (
      nativeModule?.nativeTtsSpeak?.(
        text,
        opts.voiceName ?? null,
        opts.languageTag ?? null,
        opts.volume,
        opts.rate ?? 1,
        opts.pitch ?? 1,
      ) ?? false
    );
  } catch {
    return false;
  }
}

/** Is our own engine mid-utterance? */
export function nativeTtsIsSpeaking(): boolean {
  try {
    return nativeModule?.nativeTtsIsSpeaking?.() ?? false;
  } catch {
    return false;
  }
}

/** Stop our own engine's current utterance. */
export function nativeTtsStop(): void {
  try {
    nativeModule?.nativeTtsStop?.();
  } catch {
    // Best-effort.
  }
}

/** Tear our own engine fully down (true restart on next warmup). */
export function nativeTtsShutdown(): void {
  try {
    nativeModule?.nativeTtsShutdown?.();
  } catch {
    // Best-effort.
  }
}

export default { duckOtherAudio, releaseDuckedAudio };
