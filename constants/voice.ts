// Voice for the FRESH app — expo-speech behind the
// settings switches. Voice and screen use the same words
// (design rule 4): the announcer speaks the same maneuver
// object the banner renders. The banner speaker button is
// the GPS-voice mute (his standing rule): muted = no speech,
// screen keeps working.
//
// Which voice speaks is constants/voicePick.ts's call —
// a persona (Patty / Sandy / Hadley / Henry) resolves to
// a device voice slot + its own pitch and rate. The old
// resolver searched the device list for a voice NAMED
// like the persona, never matched, and silently spoke in
// the system default for all four picks (Austin's catch,
// Dec 26, 2026, 2:47 PM CT). Resolution is cached per
// pick + language, so changing either one re-resolves.

import * as Speech from 'expo-speech';

import { getSettings } from './settings';
import {
  rankedFemaleVoices,
  rankedSpanishFemaleVoices,
  resolveAssignedSpeech,
  resolvePersonaSpeech,
  type PersonaSpeech,
} from './voicePick';

let muted = false;
let resolvedKey: string | null = null;
let resolved: PersonaSpeech | null = null;
let seq = 0;

export function setVoiceMuted(value: boolean): void {
  muted = value;
  if (value) {
    try {
      Speech.stop();
    } catch {}
  }
}

export function isVoiceMuted(): boolean {
  return muted;
}

async function resolveSpeech(): Promise<PersonaSpeech> {
  const s = getSettings();
  // The chooser's assignments ride the cache key, so an
  // assignment (or its reset) re-resolves on the next
  // word without a restart (VOICE CHOOSER step, Dec 29,
  // 2026).
  const key = `${s.voicePick}|${s.speechLanguage}|${JSON.stringify(s.voiceAssignments ?? {})}`;
  if (resolved && resolvedKey === key) return resolved;
  let speech: PersonaSpeech;
  let cacheable = false;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    speech = resolveAssignedSpeech(
      voices,
      s.speechLanguage,
      s.voicePick,
      s.voiceAssignments ?? {},
    );
    // EMPTY-LIST RACE (voice re-attempt, Dec 31, 2026):
    // getAvailableVoicesAsync can answer [] while the
    // TTS engine is still warming up, and a resolution
    // built on that empty list carries voice = null for
    // every persona. Caching it pinned the whole session
    // to the device default — whatever persona was
    // picked afterward, the same default talked (the
    // root of Austin's "not the ones that I picked"
    // verdicts). An empty-list resolution is therefore
    // NEVER cached: this speak uses it, the next speak
    // re-resolves against the real list.
    cacheable = voices.length > 0;
    // PARTIAL-LIST PIN (SlimBarZoom, Jan 1, 2027 —
    // Austin: "Voices patty and Hadley try again"). The
    // same warm-up can answer with a PARTIAL list — a
    // few voices, none of them a marked woman and no
    // Spanish voice yet. Patty and Hadley are the two
    // personas whose picks depend on exactly those
    // voices; caching a resolution made from such a
    // list pinned them to the partial list's stand-ins
    // for the whole session even after the full list
    // arrived. For those two picks a list with no
    // marked woman and no Spanish woman anywhere is
    // treated as not-yet-warm: never cached, re-resolved
    // on the next speak. (On a phone that truly has no
    // marked women the re-resolution is deterministic —
    // the same answer, just never pinned to a warm-up
    // snapshot.)
    if (
      cacheable &&
      (s.voicePick === 'patty' || s.voicePick === 'hadley') &&
      rankedFemaleVoices(voices, s.speechLanguage).length === 0 &&
      rankedSpanishFemaleVoices(voices).length === 0
    ) {
      cacheable = false;
    }
  } catch {
    // No voice list to resolve against — the persona's
    // pitch/rate alone still separates the four picks.
    // Not cached either: a failed lookup must not pin
    // the session the way the empty list did.
    speech = resolvePersonaSpeech([], s.speechLanguage, s.voicePick);
  }
  if (cacheable) {
    resolved = speech;
    resolvedKey = key;
  }
  return speech;
}

/** Call when the voice pick changes so the next speak re-resolves. */
export function resetVoiceResolution(): void {
  resolved = null;
  resolvedKey = null;
}

export function speak(text: string, opts?: { onDone?: () => void }): void {
  const s = getSettings();
  if (!s.voiceOn || muted) return;
  const mySeq = ++seq;
  void (async () => {
    try {
      const speech = await resolveSpeech();
      if (mySeq !== seq) return; // superseded while resolving
      // TURN CHIME sequencing (push-and-hold step,
      // Dec 27, 2026): a caller that needs something to
      // happen AFTER these words — the turn chime, which
      // must never talk over the instruction — passes
      // onDone, and it rides the utterance's own
      // completion callbacks (expo-speech onDone; onError
      // stands in so a speech error still lands the
      // chime). The guard fires it at most once, and only
      // if this utterance is still the latest word: a
      // stopped or superseded instruction gets no chime.
      let fired = false;
      const finish = () => {
        if (fired) return;
        fired = true;
        if (mySeq !== seq) return;
        opts?.onDone?.();
      };
      Speech.speak(text, {
        language: s.speechLanguage,
        ...(speech.voice ? { voice: speech.voice } : {}),
        pitch: speech.pitch,
        rate: speech.rate,
        ...(opts?.onDone ? { onDone: finish, onError: finish } : {}),
      });
    } catch {
      // Speech is best-effort; the screen always carries the same words.
    }
  })();
}

export function stopSpeaking(): void {
  seq++;
  try {
    Speech.stop();
  } catch {}
}
