// Voice persona resolution — the pure half of
// constants/voice.ts (no React Native, no expo imports,
// so tests/voice.test.ts can run it under plain node).
//
// THE BUG this replaces (Austin's field catch, Dec 26,
// 2026, 2:47 PM CT — "I pick different person voice but
// same voice talks"): the old resolver searched the
// device's TTS voice list for a voice whose NAME contains
// the persona's name ('patty', 'sandy', 'hadley',
// 'henry'). No system voice is named any of those —
// Android and iOS voices carry ids like
// 'en-us-x-sfg#female_1' or 'com.apple.voice.super-
// compact.en-US.Samantha' — so the search missed every
// time, the speak call went out with NO voice at all,
// and all four picks fell back to the one system default.
//
// THE FIX: each persona is a spoken identity of its own —
// a deterministic SLOT in the device's voice list for the
// spoken language (so devices with several voices really
// do change voices between picks) PLUS its own pitch and
// rate (so the four sound different even on a device with
// a single TTS voice, where the slot alone could not
// separate them). Resolution is a pure function of the
// voice list + language + pick: same inputs, same voice,
// on both map displays and every speak.
//
// THE VOICE STEP (Austin, Dec 28, 2026, 2:11–2:15 PM CT —
// "Change voice to a clearer American English white
// female", then "Same preference different voice for
// sandy", then for Hadley "Maybe a little Spanish accent
// but in English American female"): pitch-shifting a
// voice up is what made Patty sound processed and muddy.
// Patty and Sandy now speak with REAL female voices the
// device itself offers for the spoken language — Patty
// takes the clearest one, Sandy the next distinct one,
// so the two women are two different people — and both
// run at NATURAL pitch (1.0, no shifting) at a slightly
// slowed rate for clarity. Hadley is the third woman: an
// American English voice with a light Spanish accent —
// the only honest way a speech engine makes that accent
// is a Spanish female voice reading the English words,
// so she takes the device's clearest Spanish woman
// (a US Spanish voice first, the closest thing to a
// Latina-American identity), also at natural pitch; a
// device with no Spanish voice gives her the next
// distinct English woman instead, and the accent waits
// on the device offering one. Only when a device offers
// no female voice at all do the women fall back to the
// slot voice, still at natural pitch, told apart by
// rate. Henry completes the set (2:17 PM CT — "White
// male American English"): the device's clearest real
// male voice at natural pitch too, so all four personas
// are natural voices now and no pitch shifting remains
// anywhere in the picker. Of the two male samples
// played for him (2:19 PM CT) he picked SAMPLE 2 — the
// warmer, slightly deeper, professional voice — so
// Henry's pick is aimed at that character: the fuller
// editions and the warm professional names rank first
// among the device's men. (Engines do not label one
// numbered male variant deeper than another; between
// equals the identifier decides, and his ear is the
// verdict.)
//
// THE VOICE CORRECTION (Austin's by-ear verdict on the
// voice build, Dec 28, 2026, 5:29 PM CT — "The voices
// are not correct. Go back to the ones I said yes to"):
// a REPEAT of the Dec 26 voices-differ complaint, and
// the audit found the miss in this ranking, on ANDROID.
// The clarity sort ranked individual voice ENTRIES, but
// an Android Google TTS list is not a list of people —
// it is SPEAKERS (the set code: en-us-x-SFG) × RENDITIONS
// of that one speaker (the #female_1/_2/_3 variants and
// the -local/-network editions of each). Run on a
// realistic Android list, the shipped ranking gave:
//   Patty  = sfg #female_1 (network edition)
//   Sandy  = sfg #female_1 (local edition)
// — the SAME woman, the SAME rendition, a slightly
// thinner recording of her. Not a different person at
// all. Hadley's no-Spanish fallback landed on another
// sfg rendition too, and Henry's character tokens
// (Aaron, Fred) are Apple names that never occur on
// Android, so his pick was raw identifier order. The
// ranking is now SPEAKER-AWARE: entries are grouped
// into speakers, each speaker contributes its clearest
// edition of each rendition, and the ranked list walks
// speaker by speaker — Patty takes the first speaker,
// Sandy the NEXT SPEAKER (a genuinely different woman),
// Hadley the next after that when she falls back to
// English, Henry the head male speaker's base voice.
// Apple lists are untouched by the change: every named
// Apple voice is its own speaker, so their order comes
// out exactly as before. What no ranking can do: a
// device offering ONE female speaker gives the women
// that one voice (renditions + rates apart), and
// Hadley's accent still needs a Spanish voice actually
// installed on the phone. His ear is still the verdict.

export interface VoiceLike {
  identifier: string;
  name?: string;
  language?: string;
}

export interface PersonaSpeech {
  /** System voice identifier to speak with, or null to
   *  let the device use its default voice (the persona's
   *  pitch/rate still apply). */
  voice: string | null;
  pitch: number;
  rate: number;
}

/**
 * The four personas, in picker order, each with its own
 * pitch and rate. Since the voice step (Dec 28, 2026)
 * ALL FOUR sit at NATURAL pitch (1.0) — real device
 * voices, three women and one man, told apart by the
 * voice itself and, as a last resort, by rate (Henry
 * 0.93, Patty 0.95, Hadley 0.96, Sandy 0.98 — every one
 * a touch slower than the engine's normal 1.0 so
 * directions land clearly, and every rate different so
 * no two personas can ever collapse into one sound).
 * No pitch shifting remains anywhere in the picker.
 */
export const VOICE_PERSONAS: { pick: string; pitch: number; rate: number }[] = [
  { pick: 'patty', pitch: 1.0, rate: 0.95 },
  { pick: 'sandy', pitch: 1.0, rate: 0.98 },
  { pick: 'hadley', pitch: 1.0, rate: 0.96 },
  { pick: 'henry', pitch: 1.0, rate: 0.93 },
];

/** Picker-order index of a persona pick (unknown = Patty's slot). */
export function personaIndex(pick: string): number {
  const i = VOICE_PERSONAS.findIndex((p) => p.pick === pick);
  return i >= 0 ? i : 0;
}

function langPrefix(language: string): string {
  return (language ?? '').toLowerCase().split(/[-_]/)[0];
}

/**
 * Female voices the device names as its own. Android's
 * Google TTS marks gender right in the identifier
 * ('en-us-x-sfg#female_1'); Apple's ids carry no gender
 * mark, so a short list of its well-known American
 * women's names stands in (Samantha is the long-time
 * en-US default). Matching is by whole token, never a
 * substring of a longer word.
 */
const FEMALE_NAME_TOKENS = [
  'samantha', 'ava', 'allison', 'susan', 'zoe', 'joelle', 'nicky',
  // Apple's Spanish women (Hadley's accent pool).
  'paulina', 'monica', 'angelica',
  // More Spanish women's names engines give their
  // Spanish female voices (SlimBarZoom, Jan 1, 2027 —
  // Austin: "Voices patty and Hadley try again"). The
  // three Apple names above were the whole Spanish
  // coverage, so a Spanish woman the engine named
  // Lucía, Carmen, Elena or any of these read as
  // genderless and Hadley never reached her. Whole-token
  // matching only, like the names above.
  'lucia', 'carmen', 'maria', 'elena', 'sofia',
  'valentina', 'camila', 'isabel', 'fernanda',
  'gabriela', 'rosa', 'ana', 'laura', 'marta',
  'cristina', 'beatriz', 'dolores', 'pilar',
  'mercedes', 'josefina', 'guadalupe', 'esperanza',
  'alejandra', 'daniela', 'natalia', 'carolina',
  'andrea', 'paola', 'ximena', 'marisol', 'luz',
];

/** Whole-word tokens of a voice's id + name, accents
 *  stripped so 'Mónica' reads as the token 'monica'. */
function voiceTokens(v: VoiceLike): string[] {
  const plain = `${v.identifier ?? ''} ${v.name ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return plain.split(/[^a-z]+/);
}

function isFemaleVoice(v: VoiceLike): boolean {
  const id = (v.identifier ?? '').toLowerCase();
  const name = (v.name ?? '').toLowerCase();
  if (id.includes('female') || name.includes('female')) return true;
  const tokens = voiceTokens(v);
  return FEMALE_NAME_TOKENS.some((t) => tokens.includes(t));
}

/**
 * Apple's American men, for ids with no gender mark.
 * 'female' CONTAINS 'male', so a voice is only a man
 * here when it is not first a woman.
 */
const MALE_NAME_TOKENS = ['tom', 'aaron', 'fred', 'daniel'];

function isMaleVoice(v: VoiceLike): boolean {
  if (isFemaleVoice(v)) return false;
  const id = (v.identifier ?? '').toLowerCase();
  const name = (v.name ?? '').toLowerCase();
  if (id.includes('male') || name.includes('male')) return true;
  const tokens = voiceTokens(v);
  return MALE_NAME_TOKENS.some((t) => tokens.includes(t));
}

/**
 * Clarity ranking among a device's female voices:
 * premium/enhanced/network editions of a voice are the
 * engine's clearer recordings; the compact ones are the
 * small, thinner downloads. Higher score = clearer.
 */
function clarityScore(v: VoiceLike): number {
  const id = (v.identifier ?? '').toLowerCase();
  let score = 0;
  if (id.includes('premium')) score += 3;
  if (id.includes('enhanced')) score += 2;
  if (id.includes('network')) score += 1;
  if (id.includes('compact')) score -= 3; // also catches super-compact
  return score;
}

function byIdentifier(a: VoiceLike, b: VoiceLike): number {
  return a.identifier < b.identifier ? -1 : a.identifier > b.identifier ? 1 : 0;
}

/**
 * Which SPEAKER a voice entry is, and which rendition
 * of that speaker. Android Google TTS ids carry both:
 * 'en-us-x-sfg#female_1-local' is speaker 'sfg',
 * rendition 1, local edition; the '-network' twin is
 * the same speaker and rendition in a fuller edition.
 * An id with no such pattern (Apple's named voices,
 * anything else) is its own speaker, rendition 0.
 */
function voiceSpeaker(v: VoiceLike): { key: string; variant: number } {
  const m = /-x-([a-z0-9]+)#(?:female|male)_(\d+)/i.exec(v.identifier ?? '');
  if (m) return { key: `set:${m[1].toLowerCase()}`, variant: parseInt(m[2], 10) };
  return { key: `id:${(v.identifier ?? '').toLowerCase()}`, variant: 0 };
}

/**
 * SPEAKER-AWARE order over a filtered voice list (the
 * voice correction, Dec 28, 2026). Entries are grouped
 * into speakers; a speaker's main list holds ONE entry
 * per rendition — the clearest edition of it — and its
 * leftover editions trail at the very end, where no
 * persona pick reaches. Speakers are ranked by their
 * head entry (group rank, then score, then key), and
 * the main list walks rendition rounds across speakers:
 * every speaker's first rendition before anyone's
 * second. Index 0/1/2 of the result are therefore three
 * DIFFERENT people whenever the device offers three
 * speakers — the property the shipped ranking lacked
 * on Android, where editions and renditions of one
 * speaker filled the top slots. On Apple lists every
 * voice is its own speaker and the order reduces to
 * group, score, identifier — exactly the old order.
 */
function speakerAwareOrder(
  voices: VoiceLike[],
  groupRank: (v: VoiceLike) => number,
  score: (v: VoiceLike) => number,
): VoiceLike[] {
  interface Spk {
    key: string;
    main: VoiceLike[];
    extra: VoiceLike[];
    head: VoiceLike;
  }
  const byKey = new Map<string, VoiceLike[]>();
  for (const v of voices) {
    const k = voiceSpeaker(v).key;
    const arr = byKey.get(k);
    if (arr) arr.push(v);
    else byKey.set(k, [v]);
  }
  const spks: Spk[] = [];
  for (const [key, vs] of byKey) {
    const sorted = vs.slice().sort((a, b) => {
      const va = voiceSpeaker(a).variant;
      const vb = voiceSpeaker(b).variant;
      if (va !== vb) return va - vb;
      const q = score(b) - score(a);
      if (q !== 0) return q;
      return byIdentifier(a, b);
    });
    const main: VoiceLike[] = [];
    const extra: VoiceLike[] = [];
    const seen = new Set<number>();
    for (const v of sorted) {
      const variant = voiceSpeaker(v).variant;
      if (!seen.has(variant)) {
        seen.add(variant);
        main.push(v);
      } else {
        extra.push(v);
      }
    }
    spks.push({ key, main, extra, head: main[0] });
  }
  spks.sort((a, b) => {
    const g = groupRank(a.head) - groupRank(b.head);
    if (g !== 0) return g;
    const q = score(b.head) - score(a.head);
    if (q !== 0) return q;
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  });
  const rankOf = new Map(spks.map((s, i) => [s.key, i] as const));
  const tagged = (list: VoiceLike[], s: Spk) =>
    list.map((v) => ({ v, rank: rankOf.get(s.key) ?? 0 }));
  const mainAll = spks.flatMap((s) => tagged(s.main, s));
  mainAll.sort((a, b) => {
    const va = voiceSpeaker(a.v).variant;
    const vb = voiceSpeaker(b.v).variant;
    if (va !== vb) return va - vb;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return byIdentifier(a.v, b.v);
  });
  const extraAll = spks.flatMap((s) => tagged(s.extra, s));
  extraAll.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const va = voiceSpeaker(a.v).variant;
    const vb = voiceSpeaker(b.v).variant;
    if (va !== vb) return va - vb;
    const q = score(b.v) - score(a.v);
    if (q !== 0) return q;
    return byIdentifier(a.v, b.v);
  });
  return [...mainAll.map((x) => x.v), ...extraAll.map((x) => x.v)];
}

/**
 * The pool's voices of one gender, speaker-aware,
 * clearest first: an exact locale match (en-US for
 * en-US) outranks a same-language neighbour (en-GB),
 * then clarity score, then identifier so the order is
 * stable on every device and every run. Patty takes
 * the head of this list, Sandy the next SPEAKER.
 */
function rankedByClarity(
  pool: VoiceLike[],
  language: string,
  pick: (v: VoiceLike) => boolean,
  score: (v: VoiceLike) => number = clarityScore,
): VoiceLike[] {
  const wantFull = (language ?? '').toLowerCase().replace(/_/g, '-');
  const localeRank = (v: VoiceLike): number =>
    (v.language ?? '').toLowerCase().replace(/_/g, '-') === wantFull ? 0 : 1;
  return speakerAwareOrder(pool.filter(pick), localeRank, score);
}

export function rankedFemaleVoices(
  pool: VoiceLike[],
  language: string,
): VoiceLike[] {
  return rankedByClarity(pool, language, isFemaleVoice);
}

/**
 * The whole pool in the same clarity order, no gender
 * filter (SlimBarZoom, Jan 1, 2027). Some engines mark
 * NO voice's gender; on those, this is the order Patty
 * and Sandy fall back to — clearest first, exact locale
 * first, speaker-aware — instead of the identifier band
 * slots, whose pick was whatever the band arithmetic
 * landed on.
 */
export function rankedClearestVoices(
  pool: VoiceLike[],
  language: string,
): VoiceLike[] {
  return rankedByClarity(pool, language, () => true);
}

/**
 * Henry's character score — sample 2 (Austin's pick,
 * Dec 28, 2026): warm, slightly deeper, professional.
 * Depth is a property of the voice itself, never pitch
 * shifting, so the ranking reaches for the voices that
 * carry that character: the fuller editions (the
 * clarity score's premium/enhanced/network-over-compact
 * ladder) and Apple's warm professional man, Aaron,
 * first among names; Fred — a novelty robot — ranks
 * last among men.
 */
function maleCharacterScore(v: VoiceLike): number {
  const tokens = voiceTokens(v);
  let score = clarityScore(v);
  if (tokens.includes('aaron')) score += 4;
  if (tokens.includes('daniel')) score += 1;
  if (tokens.includes('fred')) score -= 4;
  return score;
}

/** Henry's pool: the device's real male voices for the
 *  spoken language, warmest professional first. */
export function rankedMaleVoices(
  pool: VoiceLike[],
  language: string,
): VoiceLike[] {
  return rankedByClarity(pool, language, isMaleVoice, maleCharacterScore);
}

/**
 * Hadley's accent pool: the Spanish female voices from
 * the device's WHOLE list (they live outside the spoken
 * language's pool — that is the point). A Spanish voice
 * reading English text is what puts the light Spanish
 * accent on her English; no pitch trick can fake it.
 * Ranked US Spanish first — the Latina-American voice —
 * then Mexican, then European and any other Spanish,
 * clearest edition first, identifier as the stable
 * tiebreak.
 */
export function rankedSpanishFemaleVoices(voices: VoiceLike[]): VoiceLike[] {
  const regionRank = (v: VoiceLike): number => {
    const loc = (v.language ?? '').toLowerCase().replace(/_/g, '-');
    if (loc === 'es-us') return 0;
    if (loc === 'es-mx') return 1;
    if (loc === 'es-es') return 2;
    return 3;
  };
  return speakerAwareOrder(
    voices.filter((v) => langPrefix(v.language ?? '') === 'es' && isFemaleVoice(v)),
    regionRank,
    clarityScore,
  );
}

/**
 * Patty and Sandy picked as a PAIR (voice re-attempt,
 * Dec 31, 2026 — Austin's verdict on VoiceWeighSmoke:
 * "not the ones that I picked"). Patty heads the ranked
 * women. Sandy is chosen AGAINST Patty's pick, never
 * independently: a DIFFERENT SPEAKER when the ranked
 * list holds one (a genuinely different woman); on a
 * one-speaker phone, the rendition FARTHEST from
 * Patty's — never the neighbour, because the neighbour
 * rendition is the same woman in a near-twin style,
 * which is exactly what his ear kept rejecting when
 * Sandy simply took the next entry. A lone woman is
 * shared between them: there is no second voice on the
 * device to give her, and rate still tells them apart.
 */
function womanPair(women: VoiceLike[]): { patty: string; sandy: string } {
  const patty = women[0];
  if (women.length === 1) {
    return { patty: patty.identifier, sandy: patty.identifier };
  }
  const pattySpk = voiceSpeaker(patty);
  const otherSpeaker = women.find(
    (v) => voiceSpeaker(v).key !== pattySpk.key,
  );
  if (otherSpeaker) {
    return { patty: patty.identifier, sandy: otherSpeaker.identifier };
  }
  let sandy = women[1];
  let bestDist = -1;
  for (const v of women) {
    const dist = Math.abs(voiceSpeaker(v).variant - pattySpk.variant);
    if (dist > bestDist) {
      bestDist = dist;
      sandy = v;
    }
  }
  return { patty: patty.identifier, sandy: sandy.identifier };
}

/**
 * Resolve a persona pick to the speech parameters the
 * speak call must use. `voices` is the device's available
 * TTS list (expo-speech's shape); `language` is the
 * spoken language code from settings (e.g. 'en-US').
 *
 * Voice slot: the language-matching voices (same primary
 * language; the full list when none match), sorted by
 * identifier so the choice is stable, divided into four
 * equal bands — persona i takes the voice at the head of
 * band i. With 4+ voices every persona gets a different
 * voice; with fewer, neighbours may share a voice, so
 * pitch or rate still separates the picks.
 *
 * The women leave the slot system when the device
 * offers real female voices (voice step, Dec 28, 2026):
 * Patty takes the clearest female voice in the pool,
 * Sandy the next distinct one, Hadley a Spanish female
 * voice when the device has one (her light accent) and
 * otherwise the next distinct woman after the other
 * two. With fewer women than personas they share —
 * told apart by rate — rather than any woman speaking
 * in a man's voice at natural pitch. With no marked
 * women at all, Patty and Sandy take the pair off the
 * pool's clarity order (SlimBarZoom, Jan 1, 2027) and
 * Hadley — with no Spanish woman either — takes the
 * next distinct voice after that pair off the same
 * order (SlimBarZoomLand, Jan 1, 2027).
 * Henry likewise takes the clearest real male voice in
 * the pool when one exists, his slot voice otherwise.
 */
export function resolvePersonaSpeech(
  voices: VoiceLike[],
  language: string,
  pick: string,
): PersonaSpeech {
  const persona = VOICE_PERSONAS[personaIndex(pick)];
  const want = langPrefix(language);
  const inLang = voices.filter(
    (v) => !v.language || langPrefix(v.language) === want,
  );
  const pool = (inLang.length > 0 ? inLang : voices)
    .slice()
    .sort((a, b) => (a.identifier < b.identifier ? -1 : a.identifier > b.identifier ? 1 : 0));
  let voice: string | null = null;
  if (pool.length > 0) {
    const slot = Math.min(
      pool.length - 1,
      Math.floor((personaIndex(pick) * pool.length) / VOICE_PERSONAS.length),
    );
    voice = pool[slot].identifier;
  }
  // The women first: a real female voice of the device's
  // own beats any slot. Patty heads the ranked list and
  // Sandy is picked against her as a pair (womanPair —
  // a different speaker when the device has one, the
  // farthest rendition when it has only one speaker;
  // voice re-attempt Dec 31, 2026); a lone female
  // voice is shared (rate tells them apart) rather than
  // sending any woman to a man's voice. Hadley reaches
  // outside the pool for a Spanish woman — her accent —
  // and only when the device has none takes the next
  // distinct English woman after Patty and Sandy.
  if (persona.pick === 'patty' || persona.pick === 'sandy') {
    const women = rankedFemaleVoices(pool, language);
    if (women.length > 0) {
      const pair = womanPair(women);
      voice = persona.pick === 'patty' ? pair.patty : pair.sandy;
    } else {
      // NO MARKED WOMEN (SlimBarZoom, Jan 1, 2027 —
      // Austin: "Voices patty and Hadley try again").
      // Some engines mark no voice's gender at all; the
      // two women then kept their identifier band slots —
      // an arbitrary voice each, which is part of how
      // Patty kept missing the smoother woman Austin
      // approved (sample 3). They now take the pair off
      // the pool's CLARITY order instead: Patty the
      // clearest voice the phone offers for the language,
      // Sandy the clearest different speaker against her
      // — the same pair rule the marked-women path runs.
      // The marked path above is untouched. An empty
      // pool leaves the slot voice (or null) exactly as
      // before — womanPair needs at least one entry.
      const clearest = rankedClearestVoices(pool, language);
      if (clearest.length > 0) {
        const pair = womanPair(clearest);
        voice = persona.pick === 'patty' ? pair.patty : pair.sandy;
      }
    }
  } else if (persona.pick === 'hadley') {
    const spanish = rankedSpanishFemaleVoices(voices);
    if (spanish.length > 0) {
      voice = spanish[0].identifier;
    } else {
      const women = rankedFemaleVoices(pool, language);
      if (women.length > 0) {
        // The next woman who is NEITHER Patty nor Sandy
        // (pair-aware, Dec 31, 2026 — with pair selection
        // her old fixed index could land on Sandy's new
        // pick); a device with no third woman shares the
        // tail of the list, as before.
        const pair = womanPair(women);
        const third = women.find(
          (v) => v.identifier !== pair.patty && v.identifier !== pair.sandy,
        );
        voice = (third ?? women[Math.min(2, women.length - 1)]).identifier;
      } else {
        // NO SPANISH WOMAN AND NO MARKED WOMEN
        // (SlimBarZoomLand, Jan 1, 2027): the same
        // clarity-order fallback Patty and Sandy take
        // above — Hadley takes the next distinct voice
        // after their pair off the clarity order rather
        // than her identifier band slot, so on a phone
        // that marks no genders at all the three women
        // are still three different, clearest-first
        // voices, never the device default by silence.
        const clearest = rankedClearestVoices(pool, language);
        if (clearest.length > 0) {
          const pair = womanPair(clearest);
          const third = clearest.find(
            (v) => v.identifier !== pair.patty && v.identifier !== pair.sandy,
          );
          voice = (third ?? clearest[Math.min(2, clearest.length - 1)]).identifier;
        }
      }
    }
  } else if (persona.pick === 'henry') {
    // The man: a real male voice of the device's own,
    // clearest first. No male voice on the device ->
    // his slot voice carries him, at natural pitch,
    // his 0.93 rate still his own.
    const men = rankedMaleVoices(pool, language);
    if (men.length > 0) {
      voice = men[0].identifier;
    }
  }
  return { voice, pitch: persona.pitch, rate: persona.rate };
}

// ---------- The in-app voice chooser (VOICE CHOOSER
// step, Dec 29, 2026) ----------
// Austin's by-ear verdicts killed blind ranking twice
// (Dec 28, 5:29 PM and 6:36 PM CT — "Patty, sandy.
// Voices not the ones I chose"), and the reason is
// structural: the samples he approved live in the chat
// TTS catalog, which his phone's engine does not carry,
// so no ranking of the phone's list can be checked
// against them from a desk. The agreed fix, his spec
// the same evening: the app lists the voices ACTUALLY
// INSTALLED on his phone, he taps to hear each one and
// assigns Patty / Sandy / Hadley / Henry himself, and
// the assignment is what speaks from then on. These
// helpers are the chooser's pure half: which voices a
// persona's slot may offer, and how an assignment
// resolves to speech.
//
// The slot rules are Austin's, restated Dec 28, 6:36 PM
// CT: "Patty and sandy Voices American white English
// female." Their slots therefore offer AMERICAN ENGLISH
// FEMALE voices only. expo-speech exposes NO gender
// field (identifier / name / quality / language only),
// so "female" is the same evidence the ranking already
// uses: the gender the engine writes into the id
// ('#female_1' on Android) or a known woman's name
// (Apple). If a phone marks NO American woman that way,
// the women's slots honestly widen to every American
// English voice rather than showing an empty list —
// and the chooser screen says the filter found none,
// so he knows what he is hearing. Hadley's slot leads
// with the Spanish women (her light accent, the same
// pool her ranking uses) and then the American women;
// Henry's offers the American men, warmest first, and
// widens the same way if the phone marks no man.

function isExactLocale(v: VoiceLike, locale: string): boolean {
  return (v.language ?? '').toLowerCase().replace(/_/g, '-') === locale;
}

/** The voices one persona's chooser slot offers, best
 *  first, deduplicated by identifier. */
export function chooserVoicesFor(
  voices: VoiceLike[],
  pick: string,
): VoiceLike[] {
  const seen = new Set<string>();
  const out: VoiceLike[] = [];
  const push = (list: VoiceLike[]) => {
    for (const v of list) {
      if (!v.identifier || seen.has(v.identifier)) continue;
      seen.add(v.identifier);
      out.push(v);
    }
  };
  if (pick === 'patty' || pick === 'sandy') {
    const women = rankedFemaleVoices(voices, 'en-US');
    const us = women.filter((v) => isExactLocale(v, 'en-us'));
    push(us.length > 0 ? us : women);
    if (out.length === 0) {
      // No voice the phone marks as a woman: widen to
      // every American English voice, unranked by gender.
      push(voices.filter((v) => isExactLocale(v, 'en-us')));
    }
    return out;
  }
  if (pick === 'hadley') {
    push(rankedSpanishFemaleVoices(voices));
    const women = rankedFemaleVoices(voices, 'en-US');
    const us = women.filter((v) => isExactLocale(v, 'en-us'));
    push(us.length > 0 ? us : women);
    if (out.length === 0) {
      push(voices.filter((v) => isExactLocale(v, 'en-us')));
    }
    return out;
  }
  if (pick === 'henry') {
    const men = rankedMaleVoices(voices, 'en-US');
    const us = men.filter((v) => isExactLocale(v, 'en-us'));
    push(us.length > 0 ? us : men);
    if (out.length === 0) {
      push(voices.filter((v) => isExactLocale(v, 'en-us')));
    }
    return out;
  }
  return voices.slice();
}

/** Whether the phone marks ANY American English female
 *  voice — the chooser screen uses it to say plainly
 *  when Patty's and Sandy's slots had to widen. */
export function hasMarkedUsFemaleVoice(voices: VoiceLike[]): boolean {
  return rankedFemaleVoices(voices, 'en-US').some((v) =>
    isExactLocale(v, 'en-us'),
  );
}

/**
 * Resolve speech with the driver's own assignments in
 * front: an assigned voice that is still installed on
 * the device speaks with the persona's pitch and rate;
 * an assignment the device no longer has (a voice
 * removed by an engine update) falls back to the
 * ranking, so a persona can never go silent over a
 * stale pick. No assignment: the ranking, unchanged —
 * the Fix build's picks are the chooser's defaults.
 */
export function resolveAssignedSpeech(
  voices: VoiceLike[],
  language: string,
  pick: string,
  assignments: Record<string, string>,
): PersonaSpeech {
  const persona = VOICE_PERSONAS[personaIndex(pick)];
  const assigned = assignments?.[pick];
  if (assigned && voices.some((v) => v.identifier === assigned)) {
    return { voice: assigned, pitch: persona.pitch, rate: persona.rate };
  }
  return resolvePersonaSpeech(voices, language, pick);
}
