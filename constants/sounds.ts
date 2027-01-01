// Horn + turn chime for the FRESH app — bundled clips
// in assets/turn-cues/ (carried over from the original
// app): the arrival horn (his pick H3, "trucky beep
// beep"), and TURN CHIME #21 (push-and-hold step,
// Dec 27, 2026) — the classic ding-dong Austin picked
// by ear from the Dec 27 samples, played ONCE at the
// turn, after the spoken instruction finishes (the
// sequencing lives in constants/navStore.ts +
// constants/voice.ts).
//
// The turn-signal CLICK is REMOVED ENTIRELY by this
// step — Austin (Dec 27, 2026, 6:23 PM CT): "we can
// leave the light on but the turn signal noise only
// make a chime sound at the turn." That reverses the
// fifth wheel step's click-only ruling (Dec 26: bell
// out, clicker kept). The signal LIGHTS are untouched:
// map.tsx runs the same blink sequence, now silent, and
// the chime is the only turn sound in the app. There is
// no master sound-effects switch in settings (sounds
// are per-item switches: arrivalHorn), so the chime
// rides with the at-turn announcement itself — it only
// sounds when that announcement is spoken (voice on,
// unmuted), which is the moment Austin specified.
//
// Players are created lazily and every call is
// best-effort: a sound failure can never take the nav
// screen down.

import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { getSettings } from './settings';

let horn: AudioPlayer | null = null;
let turnChime: AudioPlayer | null = null;
let audioModeSet = false;

function ensureAudioMode(): void {
  if (audioModeSet) return;
  audioModeSet = true;
  void setAudioModeAsync({
    playsInSilentMode: true,
    interruptionMode: 'duckOthers',
  }).catch(() => {});
}

function play(player: AudioPlayer | null): void {
  if (!player) return;
  try {
    player.volume = 1;
    void player.seekTo(0);
    player.play();
  } catch {}
}

// Turn chime #21 (Dec 27, 2026): the classic ding-dong
// (E6 -> C6, brisk, dry second beat) from the sample
// file Austin approved by ear. Called by navStore's
// announcement ladder exactly once per turn, off the
// spoken instruction's completion — never alongside
// the words.
export function playTurnChime(): void {
  ensureAudioMode();
  try {
    if (!turnChime) {
      turnChime = createAudioPlayer(
        require('../assets/turn-cues/cue-turn-chime-21.wav'),
      );
    }
  } catch {
    turnChime = null;
  }
  play(turnChime);
}

export function playArrivalHorn(): void {
  if (!getSettings().arrivalHorn) return;
  ensureAudioMode();
  try {
    if (!horn) {
      horn = createAudioPlayer(require('../assets/turn-cues/cue-arrival-horn.wav'));
    }
  } catch {
    horn = null;
  }
  play(horn);
}
