// Pure-logic checks for constants/voicePick.ts — the
// voice persona resolver (seam fix step, Dec 26, 2026;
// voice step, Dec 28, 2026).
// Austin's catch: "I pick different person voice but same
// voice talks" — the old resolver searched the device
// voice list for a voice NAMED like the persona, never
// matched, and every pick spoke in the system default.
// The resolver now assigns each persona a deterministic
// voice slot + its own pitch/rate. These checks prove the
// four picks can never collapse into one spoken voice:
// for ANY device voice list (none, one, a few, many), the
// four personas' (voice, pitch, rate) triples stay
// distinct, and devices with 4+ voices in the spoken
// language give every persona a different voice.
// VOICE STEP (Dec 28, 2026): all four personas are real
// device voices at NATURAL pitch (1.0) — Patty the
// clearest woman in the pool, Sandy the next distinct
// one, Hadley a Spanish female voice when the device has
// one (her light Spanish accent on English words) and
// otherwise the next distinct woman, Henry the clearest
// real male voice. They share pitch BY DESIGN; the voice
// itself, and behind it four different rates (0.95 /
// 0.98 / 0.96 / 0.93), keep them four different people.
// The checks below assert the new mapping where the old
// one assumed the personas' shifted pitches. Run with:
//   npx tsc --ignoreConfig constants/voicePick.ts tests/voice.test.ts \
//     --outDir /tmp/fresh-voice-test \
//     --module commonjs --target es2022 --skipLibCheck
//   node /tmp/fresh-voice-test/tests/voice.test.js
// Exits non-zero on the first failed check.

import {
  chooserVoicesFor,
  hasMarkedUsFemaleVoice,
  personaIndex,
  rankedClearestVoices,
  rankedMaleVoices,
  rankedSpanishFemaleVoices,
  resolveAssignedSpeech,
  resolvePersonaSpeech,
  VOICE_PERSONAS,
  type VoiceLike,
} from '../constants/voicePick';

declare const process: { exit: (code: number) => never };

let passed = 0;
function check(name: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL: ${name}`);
    process.exit(1);
  }
  passed++;
}

const PICKS = VOICE_PERSONAS.map((p) => p.pick);
check('four personas', PICKS.length === 4);
check('persona order is the picker order',
  PICKS.join(',') === 'patty,sandy,hadley,henry');
check('unknown pick falls back to the first slot', personaIndex('nobody') === 0);

function voices(n: number, lang = 'en-US'): VoiceLike[] {
  // Deliberately unsorted identifiers: resolution must
  // sort them itself, never depend on device order.
  const out: VoiceLike[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push({ identifier: `en-us-x-v${i}`, name: `Voice ${i}`, language: lang });
  }
  return out;
}

for (const n of [0, 1, 2, 3, 5, 9]) {
  const list = voices(n);
  const speeches = PICKS.map((p) => resolvePersonaSpeech(list, 'en-US', p));
  check(`n=${n}: all four personas at natural pitch`,
    speeches.every((s) => s.pitch === 1.0));
  const triples = new Set(speeches.map((s) => `${s.voice}|${s.pitch}|${s.rate}`));
  check(`n=${n}: four distinct (voice, pitch, rate) triples`, triples.size === 4);
  if (n === 0) {
    check('n=0: no voice id, pitch still separates', speeches.every((s) => s.voice === null));
  }
  if (n >= 4) {
    const ids = new Set(speeches.map((s) => s.voice));
    check(`n=${n}: four distinct device voices`, ids.size === 4);
  }
  if (n === 1) {
    check('n=1: the single voice is shared, pitch separates',
      speeches.every((s) => s.voice === 'en-us-x-v0'));
  }
  // Determinism: same inputs, same answer.
  const again = PICKS.map((p) => resolvePersonaSpeech(list, 'en-US', p));
  check(`n=${n}: resolution is deterministic`,
    JSON.stringify(again) === JSON.stringify(speeches));
}

// Pitch and rate after the voice step: ALL FOUR sit at
// natural pitch (no shifting anywhere — that was the
// mud). They are told apart by voice, then by rate:
// Henry 0.93, Patty 0.95, Hadley 0.96, Sandy 0.98 —
// each slowed a touch for clarity, each a step apart,
// so even a device with no voice list at all can never
// collapse two personas into one sound.
{
  const s = PICKS.map((p) => resolvePersonaSpeech(voices(9), 'en-US', p));
  check('patty at natural pitch (1.0, unshifted)', s[0].pitch === 1.0);
  check('sandy at natural pitch (1.0, unshifted)', s[1].pitch === 1.0);
  check('hadley at natural pitch (1.0, unshifted)', s[2].pitch === 1.0);
  check('henry at natural pitch (1.0, unshifted)', s[3].pitch === 1.0);
  check('patty slowed for clarity (rate 0.95)', s[0].rate === 0.95);
  check('sandy slowed for clarity (rate 0.98)', s[1].rate === 0.98);
  check('hadley slowed for clarity (rate 0.96)', s[2].rate === 0.96);
  check('henry slowest and clearest (rate 0.93)', s[3].rate === 0.93);
  check('all four rates differ as a last resort',
    new Set(s.map((x) => x.rate)).size === 4);
}

// Language pool: the persona must pick from the SPOKEN
// language's voices when the device has them...
{
  const mixed: VoiceLike[] = [
    { identifier: 'es-1', name: 'ES 1', language: 'es-US' },
    { identifier: 'en-1', name: 'EN 1', language: 'en-US' },
    { identifier: 'es-2', name: 'ES 2', language: 'es-ES' },
    { identifier: 'en-2', name: 'EN 2', language: 'en-GB' },
  ];
  for (const p of PICKS) {
    const s = resolvePersonaSpeech(mixed, 'en-US', p);
    check(`language pool: ${p} speaks from the en voices`,
      s.voice === 'en-1' || s.voice === 'en-2');
  }
  // ...and fall back to the whole list when the device
  // has no voice for the spoken language.
  const fr = resolvePersonaSpeech(mixed, 'fr-FR', 'patty');
  check('language pool: no fr voices -> whole list is the pool', fr.voice !== null);
}

// The bug itself, as a regression check: no persona's
// resolution may depend on a voice being NAMED after it.
// This list carries exactly ONE female voice and no
// Spanish voice: Patty must land on her (the old banding
// sent Patty to the head of band 0, an unmarked network
// voice, at a shifted 1.30). Sandy and Hadley share the
// lone woman — rate tells the three apart — rather than
// any woman taking a man's voice at natural pitch.
// Henry takes the one male voice (his old banding sent
// him to a network voice at a shifted 0.72).
{
  const real: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_1', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#male_1', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-iom-network', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-tpd-network', name: 'English (United States)', language: 'en-US' },
  ];
  const s = PICKS.map((p) => resolvePersonaSpeech(real, 'en-US', p));
  check('real-world ids: patty takes the female voice', s[0].voice === 'en-us-x-sfg#female_1');
  check('real-world ids: sandy shares the lone woman', s[1].voice === 'en-us-x-sfg#female_1');
  check('real-world ids: hadley shares the lone woman too', s[2].voice === 'en-us-x-sfg#female_1');
  check('real-world ids: henry takes the male voice', s[3].voice === 'en-us-x-sfg#male_1');
  const triples = new Set(s.map((x) => `${x.voice}|${x.pitch}|${x.rate}`));
  check('real-world ids: four distinct triples', triples.size === 4);
}

// Two women on the device: Patty and Sandy must come
// out as two DIFFERENT women — the head of the ranked
// female list and the next one.
{
  const two: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_2', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#male_1', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_1', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#male_2', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-iom-network', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-tpd-network', name: 'English (United States)', language: 'en-US' },
  ];
  const patty = resolvePersonaSpeech(two, 'en-US', 'patty');
  const sandy = resolvePersonaSpeech(two, 'en-US', 'sandy');
  const hadley = resolvePersonaSpeech(two, 'en-US', 'hadley');
  check('two women: patty takes the first female voice', patty.voice === 'en-us-x-sfg#female_1');
  check('two women: sandy takes the second female voice', sandy.voice === 'en-us-x-sfg#female_2');
  check('two women: the women are different people', patty.voice !== sandy.voice);
  check('two women: both unshifted', patty.pitch === 1.0 && sandy.pitch === 1.0);
  check('two women: hadley shares the second woman (no third on the device)',
    hadley.voice === 'en-us-x-sfg#female_2' && hadley.rate === 0.96);
}

// Apple-style ids carry no gender mark: the known
// American women's names stand in, and the clearer
// edition of a voice outranks the compact download.
{
  const apple: VoiceLike[] = [
    { identifier: 'com.apple.voice.compact.en-US.Samantha', name: 'Samantha', language: 'en-US' },
    { identifier: 'com.apple.voice.premium.en-US.Samantha', name: 'Samantha (Premium)', language: 'en-US' },
    { identifier: 'com.apple.voice.compact.en-US.Ava', name: 'Ava', language: 'en-US' },
    { identifier: 'com.apple.voice.compact.en-US.Tom', name: 'Tom', language: 'en-US' },
    { identifier: 'com.apple.voice.compact.en-US.Aaron', name: 'Aaron', language: 'en-US' },
    { identifier: 'com.apple.voice.compact.en-US.Fred', name: 'Fred', language: 'en-US' },
  ];
  const patty = resolvePersonaSpeech(apple, 'en-US', 'patty');
  const sandy = resolvePersonaSpeech(apple, 'en-US', 'sandy');
  const hadley = resolvePersonaSpeech(apple, 'en-US', 'hadley');
  check('apple ids: patty takes the premium woman', patty.voice === 'com.apple.voice.premium.en-US.Samantha');
  check('apple ids: sandy takes the other woman', sandy.voice === 'com.apple.voice.compact.en-US.Ava');
  check('apple ids: no woman lands on Tom',
    patty.voice !== 'com.apple.voice.compact.en-US.Tom'
    && sandy.voice !== 'com.apple.voice.compact.en-US.Tom'
    && hadley.voice !== 'com.apple.voice.compact.en-US.Tom');
  check('apple ids: hadley takes the third woman (compact Samantha)',
    hadley.voice === 'com.apple.voice.compact.en-US.Samantha');
  const henry = resolvePersonaSpeech(apple, 'en-US', 'henry');
  check('apple ids: henry takes the warm professional man (Aaron, sample 2)',
    henry.voice === 'com.apple.voice.compact.en-US.Aaron');
  check('apple ids: henry passes over the plainer Tom and the novelty Fred',
    henry.voice !== 'com.apple.voice.compact.en-US.Tom'
    && henry.voice !== 'com.apple.voice.compact.en-US.Fred');
  check('apple ids: four different people',
    new Set([patty.voice, sandy.voice, hadley.voice, henry.voice]).size === 4);
}

// Hadley's accent: when the device carries Spanish
// female voices, she takes one — US Spanish ahead of
// European — while Patty and Sandy stay on the English
// women. Apple's Spanish women are found by name.
{
  const withSpanish: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_1', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_2', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#male_1', name: 'English (United States)', language: 'en-US' },
    { identifier: 'es-es-x-eea#female_1', name: 'Español (España)', language: 'es-ES' },
    { identifier: 'es-us-x-sfb#female_1', name: 'Español (Estados Unidos)', language: 'es-US' },
    { identifier: 'es-us-x-sfb#male_1', name: 'Español (Estados Unidos)', language: 'es-US' },
  ];
  const patty = resolvePersonaSpeech(withSpanish, 'en-US', 'patty');
  const sandy = resolvePersonaSpeech(withSpanish, 'en-US', 'sandy');
  const hadley = resolvePersonaSpeech(withSpanish, 'en-US', 'hadley');
  check('spanish pool: patty stays on the first English woman', patty.voice === 'en-us-x-sfg#female_1');
  check('spanish pool: sandy stays on the second English woman', sandy.voice === 'en-us-x-sfg#female_2');
  check('spanish pool: hadley takes the US Spanish woman', hadley.voice === 'es-us-x-sfb#female_1');
  check('spanish pool: hadley unshifted, slowed', hadley.pitch === 1.0 && hadley.rate === 0.96);
  check('spanish pool: three different women',
    new Set([patty.voice, sandy.voice, hadley.voice]).size === 3);
  const henry = resolvePersonaSpeech(withSpanish, 'en-US', 'henry');
  check('spanish pool: henry stays on the English man',
    henry.voice === 'en-us-x-sfg#male_1');

  const paulina: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_1', name: 'English (United States)', language: 'en-US' },
    { identifier: 'com.apple.voice.compact.es-MX.Paulina', name: 'Paulina', language: 'es-MX' },
  ];
  const h2 = resolvePersonaSpeech(paulina, 'en-US', 'hadley');
  check('spanish pool: apple Paulina found by name', h2.voice === 'com.apple.voice.compact.es-MX.Paulina');
}

// The new languages (Dec 28, 2026 — Ukrainian and
// Russian in, Portuguese and Dutch out) run through the
// SAME per-language selection as every other language:
// each persona takes their own natural voice of that
// language's pool, character preserved as far as the
// engine's list allows.
{
  const uk: VoiceLike[] = [
    { identifier: 'uk-ua-x-ukc#male_1', name: 'Українська', language: 'uk-UA' },
    { identifier: 'uk-ua-x-ukc#female_1', name: 'Українська', language: 'uk-UA' },
    { identifier: 'en-us-x-sfg#female_1', name: 'English (United States)', language: 'en-US' },
  ];
  const patty = resolvePersonaSpeech(uk, 'uk-UA', 'patty');
  const henry = resolvePersonaSpeech(uk, 'uk-UA', 'henry');
  check('ukrainian: patty takes the ukrainian woman', patty.voice === 'uk-ua-x-ukc#female_1');
  check('ukrainian: henry takes the ukrainian man', henry.voice === 'uk-ua-x-ukc#male_1');
  check('ukrainian: natural pitch holds', patty.pitch === 1.0 && henry.pitch === 1.0);

  const ru: VoiceLike[] = [
    { identifier: 'ru-ru-x-rus#female_1', name: 'Русский', language: 'ru-RU' },
    { identifier: 'ru-ru-x-rus#male_1', name: 'Русский', language: 'ru-RU' },
  ];
  const sandy = resolvePersonaSpeech(ru, 'ru-RU', 'sandy');
  const henryRu = resolvePersonaSpeech(ru, 'ru-RU', 'henry');
  check('russian: sandy takes the russian woman', sandy.voice === 'ru-ru-x-rus#female_1');
  check('russian: henry takes the russian man', henryRu.voice === 'ru-ru-x-rus#male_1');
}

// VOICE CORRECTION (Dec 28, 2026, 5:29 PM CT — Austin's
// by-ear FAIL of the voice build: "The voices are not
// correct. Go back to the ones I said yes to"). The
// shipped ranking sorted voice ENTRIES by clarity, but
// an Android Google TTS list is speakers × renditions:
// run on the list below, it gave Sandy the LOCAL edition
// of Patty's exact voice (sfg #female_1) — the same
// woman in a thinner recording. The speaker-aware
// ranking must give Sandy a different SPEAKER.
{
  const android: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_1-local', name: 'en-us-x-sfg#female_1-local', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_2-local', name: 'en-us-x-sfg#female_2-local', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_3-local', name: 'en-us-x-sfg#female_3-local', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_1-network', name: 'en-us-x-sfg#female_1-network', language: 'en-US' },
    { identifier: 'en-us-x-tpc#female_1-local', name: 'en-us-x-tpc#female_1-local', language: 'en-US' },
    { identifier: 'en-us-x-tpc#female_2-local', name: 'en-us-x-tpc#female_2-local', language: 'en-US' },
    { identifier: 'en-us-x-iog#male_1-local', name: 'en-us-x-iog#male_1-local', language: 'en-US' },
    { identifier: 'en-us-x-iog#male_2-local', name: 'en-us-x-iog#male_2-local', language: 'en-US' },
    { identifier: 'en-us-x-iog#male_1-network', name: 'en-us-x-iog#male_1-network', language: 'en-US' },
    { identifier: 'en-us-x-iom#male_1-local', name: 'en-us-x-iom#male_1-local', language: 'en-US' },
    { identifier: 'es-us-x-sfb#female_1-local', name: 'es-us-x-sfb#female_1-local', language: 'es-US' },
    { identifier: 'es-us-x-sfb#female_2-local', name: 'es-us-x-sfb#female_2-local', language: 'es-US' },
    { identifier: 'es-es-x-sfc#female_1-local', name: 'es-es-x-sfc#female_1-local', language: 'es-ES' },
  ];
  const patty = resolvePersonaSpeech(android, 'en-US', 'patty');
  const sandy = resolvePersonaSpeech(android, 'en-US', 'sandy');
  const hadley = resolvePersonaSpeech(android, 'en-US', 'hadley');
  const henry = resolvePersonaSpeech(android, 'en-US', 'henry');
  check('android: patty takes the clearest woman (sfg #female_1, network edition)',
    patty.voice === 'en-us-x-sfg#female_1-network');
  check('android: sandy takes a DIFFERENT SPEAKER (tpc), not patty\'s local edition',
    sandy.voice === 'en-us-x-tpc#female_1-local');
  check('android: patty and sandy are different people', patty.voice !== sandy.voice);
  check('android: hadley takes the US Spanish woman', hadley.voice === 'es-us-x-sfb#female_1-local');
  check('android: henry takes the head male speaker\'s base voice (iog #male_1, network)',
    henry.voice === 'en-us-x-iog#male_1-network');
  check('android: all four at natural pitch, four rates',
    [patty, sandy, hadley, henry].every((s) => s.pitch === 1.0) &&
    new Set([patty, sandy, hadley, henry].map((s) => s.rate)).size === 4);
  // No Spanish voices installed on the device: Hadley
  // falls back to the next English rendition that is
  // neither Patty's voice nor Sandy's.
  const noSpanish = android.filter((x) => !x.identifier.startsWith('es-'));
  const hadleyEn = resolvePersonaSpeech(noSpanish, 'en-US', 'hadley');
  check('android, no spanish installed: hadley takes sfg #female_2 (not patty, not sandy)',
    hadleyEn.voice === 'en-us-x-sfg#female_2-local');
  // The ranked men's list puts a different MAN ahead of
  // the head speaker's second rendition.
  const men = rankedMaleVoices(android, 'en-US');
  check('android: ranked men walk speakers before renditions',
    men[0].identifier === 'en-us-x-iog#male_1-network' &&
    men[1].identifier === 'en-us-x-iom#male_1-local' &&
    men[2].identifier === 'en-us-x-iog#male_2-local');
}

// VOICE CHOOSER (Dec 29, 2026): the slots the chooser
// screen offers, and how his own assignments resolve.
// Patty/Sandy: American English women ONLY (the marked
// '#female' ids) — no man and no other language may
// appear. Hadley leads with the Spanish women. Henry
// gets the American men. An assignment that is still
// installed speaks; a stale one falls back to the
// ranking instead of going silent.
{
  const android: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_1-local', name: 'en-us-x-sfg#female_1-local', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_1-network', name: 'en-us-x-sfg#female_1-network', language: 'en-US' },
    { identifier: 'en-us-x-tpc#female_1-local', name: 'en-us-x-tpc#female_1-local', language: 'en-US' },
    { identifier: 'en-us-x-iog#male_1-network', name: 'en-us-x-iog#male_1-network', language: 'en-US' },
    { identifier: 'en-gb-x-gba#female_1-local', name: 'en-gb-x-gba#female_1-local', language: 'en-GB' },
    { identifier: 'es-us-x-sfb#female_1-local', name: 'es-us-x-sfb#female_1-local', language: 'es-US' },
  ];
  const pattySlot = chooserVoicesFor(android, 'patty');
  check('chooser: patty slot is marked US women only',
    pattySlot.length > 0 &&
    pattySlot.every((v) => v.identifier.includes('#female')) &&
    pattySlot.every((v) => (v.language ?? '').toLowerCase() === 'en-us'));
  const sandySlot = chooserVoicesFor(android, 'sandy');
  check('chooser: sandy slot is marked US women only',
    sandySlot.length > 0 &&
    sandySlot.every((v) => v.identifier.includes('#female')) &&
    sandySlot.every((v) => (v.language ?? '').toLowerCase() === 'en-us'));
  const hadleySlot = chooserVoicesFor(android, 'hadley');
  check('chooser: hadley slot leads with the Spanish woman',
    hadleySlot.length > 0 && hadleySlot[0].identifier === 'es-us-x-sfb#female_1-local');
  const henrySlot = chooserVoicesFor(android, 'henry');
  check('chooser: henry slot is the American men',
    henrySlot.length > 0 &&
    henrySlot.every((v) => v.identifier.includes('#male')));
  check('chooser: this phone marks a US woman', hasMarkedUsFemaleVoice(android));
  const unmarked: VoiceLike[] = [
    { identifier: 'en-US-language', name: 'English (United States)', language: 'en-US' },
  ];
  check('chooser: unmarked phone reports no marked US woman',
    !hasMarkedUsFemaleVoice(unmarked));
  check('chooser: unmarked phone widens the women slots to en-US, never empty',
    chooserVoicesFor(unmarked, 'patty').length === 1 &&
    chooserVoicesFor(unmarked, 'patty')[0].identifier === 'en-US-language');
  const assigned = resolveAssignedSpeech(android, 'en-US', 'patty', {
    patty: 'en-us-x-tpc#female_1-local',
  });
  check('chooser: an installed assignment speaks, at the persona pitch/rate',
    assigned.voice === 'en-us-x-tpc#female_1-local' &&
    assigned.pitch === VOICE_PERSONAS[personaIndex('patty')].pitch &&
    assigned.rate === VOICE_PERSONAS[personaIndex('patty')].rate);
  const stale = resolveAssignedSpeech(android, 'en-US', 'patty', {
    patty: 'en-us-x-zzz#female_9-local',
  });
  check('chooser: a stale assignment falls back to the ranking, never silence',
    stale.voice === resolvePersonaSpeech(android, 'en-US', 'patty').voice);
  const none = resolveAssignedSpeech(android, 'en-US', 'sandy', {});
  check('chooser: no assignment is the ranking, unchanged',
    none.voice === resolvePersonaSpeech(android, 'en-US', 'sandy').voice);
}

// VOICE RE-ATTEMPT (Dec 31, 2026 — Austin's verdict on
// VoiceWeighSmoke: "not the ones that I picked"). The
// list shape that beat the earlier builds: ONE female
// speaker in several renditions. Patty and Sandy used
// to resolve independently, so Sandy took the rendition
// ADJACENT to Patty's — the same woman in a near-twin
// style. Picked as a pair, Sandy must take the
// rendition FARTHEST from Patty's, and both must come
// out real, non-null, and distinct on every realistic
// list. Chooser assignments must ride through the pair
// logic unchanged.
{
  const oneSpeaker: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_1-local', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_1-network', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_2-local', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_3-local', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#female_3-network', name: 'English (United States)', language: 'en-US' },
    { identifier: 'en-us-x-sfg#male_1-local', name: 'English (United States)', language: 'en-US' },
  ];
  const patty = resolvePersonaSpeech(oneSpeaker, 'en-US', 'patty');
  const sandy = resolvePersonaSpeech(oneSpeaker, 'en-US', 'sandy');
  check('one speaker: patty takes rendition 1, clearest edition',
    patty.voice === 'en-us-x-sfg#female_1-network');
  check('one speaker: sandy takes the FARTHEST rendition (3), not the neighbour (2)',
    sandy.voice === 'en-us-x-sfg#female_3-network');
  check('one speaker: patty and sandy are real, non-null, distinct voices',
    patty.voice !== null && sandy.voice !== null && patty.voice !== sandy.voice);
  const again = resolvePersonaSpeech(oneSpeaker, 'en-US', 'sandy');
  check('one speaker: the pair is deterministic', again.voice === sandy.voice);
  const assignedSandy = resolveAssignedSpeech(oneSpeaker, 'en-US', 'sandy', {
    sandy: 'en-us-x-sfg#female_2-local',
  });
  check('one speaker: a chooser assignment for sandy speaks unchanged',
    assignedSandy.voice === 'en-us-x-sfg#female_2-local');
  const plainPatty = resolveAssignedSpeech(oneSpeaker, 'en-US', 'patty', {
    sandy: 'en-us-x-sfg#female_2-local',
  });
  check('one speaker: patty stays the pair head when sandy is assigned',
    plainPatty.voice === patty.voice);
}

// ---------- SlimBarZoomLand (Jan 1, 2027): Patty and
// Hadley retried ----------
// Austin named these two: "Voices patty and Hadley try
// again." Two failure shapes get covered here: a Spanish
// woman the engine names with a name the old three-name
// list (Paulina / Monica / Angelica) never knew read as
// genderless, so Hadley never reached her; and a phone
// that marks NO voice's gender, where Patty and Sandy
// used to keep arbitrary identifier band slots and
// Hadley her own slot — the clarity order now carries
// all three women instead.
{
  // Spanish women by NAME only (no #female marker in
  // any identifier): Carmen is one of the names the
  // Jan 1 expansion added — invisible before it.
  const spanishByName: VoiceLike[] = [
    { identifier: 'en-us-x-sfg#female_1-local', name: 'English (United States)', language: 'en-US' },
    { identifier: 'voice-es-77', name: 'Carmen', language: 'es-MX' },
    { identifier: 'voice-es-78', name: 'Lucía', language: 'es-ES' },
    { identifier: 'voice-es-79', name: 'Paulina', language: 'es-US' },
  ];
  const rankedEs = rankedSpanishFemaleVoices(spanishByName);
  check('hadley pool: spanish women found by name alone',
    rankedEs.length === 3);
  check('hadley pool: US Spanish ranks first, then Mexican, then European',
    rankedEs[0].identifier === 'voice-es-79' &&
      rankedEs[1].identifier === 'voice-es-77' &&
      rankedEs[2].identifier === 'voice-es-78');
  const hadley = resolvePersonaSpeech(spanishByName, 'en-US', 'hadley');
  check('hadley takes the US Spanish woman (her approved light accent)',
    hadley.voice === 'voice-es-79');
  const hadleyMx = resolvePersonaSpeech(
    spanishByName.filter((v) => v.identifier !== 'voice-es-79'),
    'en-US',
    'hadley',
  );
  check('hadley falls to the Mexican Spanish woman when no US one exists',
    hadleyMx.voice === 'voice-es-77');
}
{
  // NO gender marks anywhere: four en-US voices told
  // apart only by edition (the clarity ladder).
  const unmarked: VoiceLike[] = [
    { identifier: 'v-alpha-compact', name: 'Alpha', language: 'en-US' },
    { identifier: 'v-beta', name: 'Beta', language: 'en-US' },
    { identifier: 'v-gamma-network', name: 'Gamma', language: 'en-US' },
    { identifier: 'v-delta-enhanced', name: 'Delta', language: 'en-US' },
  ];
  const clearest = rankedClearestVoices(unmarked, 'en-US');
  check('unmarked pool: clarity order is enhanced, network, plain, compact',
    clearest.map((v) => v.identifier).join(',') ===
      'v-delta-enhanced,v-gamma-network,v-beta,v-alpha-compact');
  const patty = resolvePersonaSpeech(unmarked, 'en-US', 'patty');
  const sandy = resolvePersonaSpeech(unmarked, 'en-US', 'sandy');
  const hadley = resolvePersonaSpeech(unmarked, 'en-US', 'hadley');
  check('unmarked pool: patty takes the clearest voice on the phone',
    patty.voice === 'v-delta-enhanced');
  check('unmarked pool: sandy takes the next distinct speaker',
    sandy.voice === 'v-gamma-network');
  check('unmarked pool: hadley takes the next distinct voice after the pair',
    hadley.voice === 'v-beta');
  check('unmarked pool: the three women are three different voices',
    new Set([patty.voice, sandy.voice, hadley.voice]).size === 3);
  const again = resolvePersonaSpeech(unmarked, 'en-US', 'hadley');
  check('unmarked pool: hadley is deterministic', again.voice === hadley.voice);
}

console.log(`voice.test: ${passed} checks passed`);
