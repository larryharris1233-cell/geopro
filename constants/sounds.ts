// Chime + horn + blinker click for the FRESH app — bundled
// clips in assets/turn-cues/ (carried over from the original
// app, plus the two blinker clicks added by the heading-up
// step): the turn bell (his chime pick 2A lives in
// cue-bell.wav's family — the bell says NOW at the turn),
// the arrival horn (his pick H3, "trucky beep beep"), and
// the turn-signal tick/tock he approved Dec 25, 2026.
// Players are created lazily and every call is best-effort:
// a sound failure can never take the nav screen down.

import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { getSettings } from './settings';

let bell: AudioPlayer | null = null;
let horn: AudioPlayer | null = null;
let blinkerTick: AudioPlayer | null = null;
let blinkerTock: AudioPlayer | null = null;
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

export function playTurnBell(): void {
  if (!getSettings().turnChime) return;
  ensureAudioMode();
  try {
    if (!bell) {
      bell = createAudioPlayer(require('../assets/turn-cues/cue-bell.wav'));
    }
  } catch {
    bell = null;
  }
  play(bell);
}

// Turn-signal click (heading-up step, Dec 25, 2026;
// sound swapped by the routefix step): Austin auditioned
// three click alternatives and picked B (Dec 25, 2026,
// 1:45 PM CT) — the soft modern tick: a rounded tick
// (1350 Hz) as the lamps come ON and a tock (1050 Hz) as
// they go OFF, quieter than the morning's relay click
// (2100 / 1500 Hz at near-full level; B peaks ~0.48 /
// 0.44 with a long soft tail). The two bundled wavs were
// re-synthesized to B's character (measured off his
// sample: 1351 / 1050 Hz dominant, ~0.425 s pair pace);
// the tick/tock mechanism is unchanged. Played by map.tsx
// in sync with the rig's blink toggles, only while the
// signals are active. There is no master sound-effects
// switch in settings (sounds are per-item switches:
// turnChime, arrivalHorn), so the click rides with the
// signals themselves, always-on while they blink —
// stated plainly in the step report.
export function playSignalClick(on: boolean): void {
  ensureAudioMode();
  try {
    if (on) {
      if (!blinkerTick) {
        blinkerTick = createAudioPlayer(
          require('../assets/turn-cues/blinker-tick.wav'),
        );
      }
      play(blinkerTick);
    } else {
      if (!blinkerTock) {
        blinkerTock = createAudioPlayer(
          require('../assets/turn-cues/blinker-tock.wav'),
        );
      }
      play(blinkerTock);
    }
  } catch {}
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
