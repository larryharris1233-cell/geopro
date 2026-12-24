// Build #65 (item 6, Austin, Dec 14, 2026): the first-launch
// audit. After the #64 update Austin found (a) the named voice
// picker missing until a full close/reopen, (b) his saved Home
// reading "No home set yet," and (c) the voice selection moved
// from Patty to Sandy. The picker and the selection have code
// causes, fixed in more.tsx (cold-TTS retry budget; the
// saved-voice repoint now runs only on a settled lineup). For
// Home, NO code path in the app clears it — loadHome/saveHome
// are the only touches of its key, and clearHome runs only
// from his own taps — so an update alone cannot wipe it in
// code; what was missing was EVIDENCE either way.
//
// This audit supplies it: on the first launch of each new
// build (the epoch below bumps once per shipped build), it
// snapshots the survival state — saved Home present or not,
// the saved voice selection, whether the nav options record
// loaded — into the diagnostics history (More → Diagnostics),
// where it sits timestamped next to the build that produced
// it. The next update's first launch proves in one line
// whether his settings, Home, and voice survived, instead of
// being discovered by their absence.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { recordDiagnosticError } from './diagnostics';
import { loadHome } from './home';
import { loadNavOptions } from './navOptions';

const EPOCH_KEY = 'geopro.firstLaunchEpoch.v1';

// Bump once per shipped build. Build #65 is the first build
// carrying the audit, so its first launch records the baseline
// (on Austin's announced fresh install of #65 the honest
// baseline is "no saved Home / no voice selection yet" — the
// survival test applies from the NEXT update onward).
export const FIRST_LAUNCH_EPOCH = 113;

export async function runFirstLaunchAudit(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(EPOCH_KEY);
    const seen = raw ? parseInt(raw, 10) : NaN;
    if (seen === FIRST_LAUNCH_EPOCH) return;
    const [home, opts] = await Promise.all([
      loadHome(),
      loadNavOptions().catch(() => null),
    ]);
    const parts = [
      `First launch of build ${FIRST_LAUNCH_EPOCH}`,
      home ? 'saved Home present' : 'no saved Home',
      opts
        ? opts.voiceId
          ? `voice selection saved (${opts.voiceId})`
          : 'no voice selection saved'
        : 'nav options FAILED to load',
    ];
    await recordDiagnosticError('first-launch', new Error(parts.join(' · ')));
    await AsyncStorage.setItem(EPOCH_KEY, String(FIRST_LAUNCH_EPOCH));
  } catch {}
}
