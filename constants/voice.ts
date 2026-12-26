// Voice for the FRESH app — expo-speech behind the
// settings switches. Voice and screen use the same words
// (design rule 4): the announcer speaks the same maneuver
// object the banner renders. The banner speaker button is
// the GPS-voice mute (his standing rule): muted = no speech,
// screen keeps working.

import * as Speech from 'expo-speech';

import { getSettings } from './settings';

let muted = false;
let voiceIdentifier: string | null | undefined; // undefined = not resolved yet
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

async function resolveVoice(): Promise<string | null> {
  if (voiceIdentifier !== undefined) return voiceIdentifier;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const pick = getSettings().voicePick;
    const match = voices.find((v) =>
      (v.name ?? '').toLowerCase().includes(pick),
    );
    voiceIdentifier = match?.identifier ?? null;
  } catch {
    voiceIdentifier = null;
  }
  return voiceIdentifier;
}

/** Call when the voice pick changes so the next speak re-resolves. */
export function resetVoiceResolution(): void {
  voiceIdentifier = undefined;
}

export function speak(text: string): void {
  const s = getSettings();
  if (!s.voiceOn || muted) return;
  const mySeq = ++seq;
  void (async () => {
    try {
      const voice = await resolveVoice();
      if (mySeq !== seq) return; // superseded while resolving
      Speech.speak(text, {
        language: s.speechLanguage,
        ...(voice ? { voice } : {}),
        rate: 1.0,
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
