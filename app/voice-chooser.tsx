// Voice Chooser (VOICE CHOOSER step, Dec 29, 2026).
//
// Why this screen exists, in Austin's own verdicts:
// blind voice ranking missed his ear twice (Dec 28,
// 5:29 PM and 6:36 PM CT — "Patty, sandy. Voices not
// the ones I chose"), because the samples he approved
// live in the chat TTS catalog, which his phone's
// speech engine does not carry — no ranking of the
// phone's list can be checked against them from a
// desk. The agreed fix, his spec the same evening:
// the app lists the voices ACTUALLY INSTALLED on the
// phone, he taps one to hear it, and assigns Patty /
// Sandy / Hadley / Henry himself. The assignment is
// persisted in settings (voiceAssignments) and is what
// speaks from then on (constants/voice resolveSpeech →
// constants/voicePick resolveAssignedSpeech); a persona
// with no assignment keeps the ranking — the Fix
// build's picks are the defaults this screen starts
// from, shown as "App's pick" under each name.
//
// Slot rules (Austin, Dec 28, 6:36 PM CT): "Patty and
// sandy Voices American white English female" — their
// slots offer American English female voices only.
// expo-speech exposes NO gender field (identifier /
// name / quality / language only), so "female" is read
// from the evidence the engine itself writes: the
// gender in the voice id ('#female_1' on Android) or a
// known woman's name (Apple). If the phone marks no
// American woman that way, the women's slots widen to
// every American English voice rather than showing an
// empty list — and the screen SAYS so, plainly, under
// the section. Hadley's slot leads with the Spanish
// women (her light accent) then the American women;
// Henry's offers the American men. The candidate
// shaping is pure: constants/voicePick chooserVoicesFor.

import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNav } from '../constants/navStore';
import { getSettings, updateSettings, useSettings } from '../constants/settings';
import { DAY_THEME, NIGHT_THEME, type ThemePalette } from '../constants/theme';
import { resetVoiceResolution } from '../constants/voice';
import {
  chooserVoicesFor,
  hasMarkedUsFemaleVoice,
  resolvePersonaSpeech,
  VOICE_PERSONAS,
  type VoiceLike,
} from '../constants/voicePick';

/** The line every preview speaks — the approved sample
 *  script's opening, so a tap here sounds like the
 *  samples he judged (Dec 28, 2026). */
const SAMPLE_LINE =
  "Drive safe. Let's roll. In half a mile, turn right onto Smelser Road.";

function voiceLabel(v: VoiceLike): string {
  const lang = (v.language ?? '').replace(/_/g, '-');
  const name = v.name ?? v.identifier;
  return lang ? `${name} · ${lang}` : name;
}

/** The patched speech module's voice stamp (voice fix,
 *  Dec 30, 2026): what the last speak asked for, what
 *  the engine read back as its current voice, and the
 *  setVoice result code. Read after a preview tap so a
 *  pick that never reaches the engine shows its step
 *  right here instead of failing silently. Null where
 *  the patched function does not exist. */
function readVoiceStamp(): string | null {
  try {
    const fn = (Speech as unknown as Record<string, unknown>)[
      'getTtsDiagnostics'
    ];
    if (typeof fn !== 'function') return null;
    const d = (fn as () => Record<string, unknown> | null)();
    if (!d || d['lastVoiceRequested'] == null) return null;
    const req = String(d['lastVoiceRequested']);
    const applied = d['lastVoiceApplied'];
    const result = d['lastSetVoiceResult'];
    return applied != null && String(applied) === req
      ? `Engine check: set to ${req} (result ${String(result)}).`
      : `Engine check: asked for ${req}, engine is set to ${
          applied == null ? 'nothing' : String(applied)
        } (result ${String(result)}).`;
  } catch {
    return null;
  }
}

function PersonaSection({
  pick,
  title,
  blurb,
  voices,
  assigned,
  defaultId,
  widened,
  theme,
  onPreview,
}: {
  pick: string;
  title: string;
  blurb: string;
  voices: VoiceLike[];
  assigned: string | undefined;
  defaultId: string | undefined;
  widened: boolean;
  theme: ThemePalette;
  onPreview: () => void;
}) {
  const persona = VOICE_PERSONAS.find((p) => p.pick === pick);
  const currentId = assigned ?? defaultId;

  const preview = (v: VoiceLike) => {
    try {
      Speech.stop();
    } catch {}
    Speech.speak(SAMPLE_LINE, {
      voice: v.identifier,
      language: v.language,
      pitch: persona?.pitch ?? 1,
      rate: persona?.rate ?? 1,
    });
    onPreview();
  };

  const assign = (identifier: string | null) => {
    const next = { ...(getSettings().voiceAssignments ?? {}) };
    if (identifier) next[pick] = identifier;
    else delete next[pick];
    updateSettings({ voiceAssignments: next });
    resetVoiceResolution();
  };

  return (
    <View style={styles.section}>
      <Text style={[styles.persona, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.blurb, { color: theme.textDim }]}>{blurb}</Text>
      {widened ? (
        <Text style={[styles.note, { color: theme.danger }]}>
          This phone does not mark any voice as an American woman, so this
          list shows every American English voice it has. Tap to hear each
          one and pick the woman you want.
        </Text>
      ) : null}
      {voices.length === 0 ? (
        <Text style={[styles.note, { color: theme.textDim }]}>
          No voices found on this phone for this slot.
        </Text>
      ) : null}
      {voices.map((v) => {
        const isCurrent = v.identifier === currentId;
        const isAssigned = v.identifier === assigned;
        return (
          <View
            key={v.identifier}
            style={[
              styles.row,
              { backgroundColor: theme.panel, borderColor: theme.panelBorder },
              isCurrent && { borderColor: theme.accent },
            ]}>
            <Pressable style={styles.rowMain} onPress={() => preview(v)}>
              <Text style={[styles.rowName, { color: theme.text }]}>
                {isCurrent ? '● ' : ''}
                {voiceLabel(v)}
              </Text>
              <Text style={[styles.rowSub, { color: theme.textDim }]}>
                {isAssigned
                  ? 'Your pick — tap to hear her again'
                  : isCurrent
                    ? "App's pick — tap to hear"
                    : 'Tap to hear'}
              </Text>
            </Pressable>
            {isAssigned ? (
              <Pressable
                style={[styles.useBtn, { borderColor: theme.panelBorder }]}
                onPress={() => assign(null)}>
                <Text style={[styles.useBtnText, { color: theme.textDim }]}>
                  Reset
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={[styles.useBtn, { backgroundColor: theme.accent }]}
                onPress={() => assign(v.identifier)}>
                <Text style={[styles.useBtnText, { color: '#fff' }]}>
                  Use for {title}
                </Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}

export default function VoiceChooserScreen() {
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;

  const [voices, setVoices] = useState<VoiceLike[] | null>(null);
  useEffect(() => {
    let live = true;
    Speech.getAvailableVoicesAsync()
      .then((list) => {
        if (live) setVoices(list as VoiceLike[]);
      })
      .catch(() => {
        if (live) setVoices([]);
      });
    return () => {
      live = false;
      try {
        Speech.stop();
      } catch {}
    };
  }, []);

  const assignments = settings.voiceAssignments ?? {};
  const markedWomen = voices ? hasMarkedUsFemaleVoice(voices) : true;

  // Voice stamp (voice fix, Dec 30, 2026): after a
  // preview tap, read the engine's own record of the
  // last voice request and show it under the subtitle —
  // asked-for vs actually-set, in plain words.
  const [stamp, setStamp] = useState<string | null>(null);
  const notePreview = () => {
    setTimeout(() => setStamp(readVoiceStamp()), 700);
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.chrome }]}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40 }}>
      <Pressable onPress={() => router.back()} hitSlop={10}>
        <Text style={[styles.back, { color: theme.accent }]}>‹ More</Text>
      </Pressable>
      <Text style={[styles.title, { color: theme.text }]}>Choose voices</Text>
      <Text style={[styles.sub, { color: theme.textDim }]}>
        These are the voices on THIS phone. Tap one to hear it, then tap
        “Use for …” to make it that voice. Your picks are saved and speak
        from then on.
      </Text>
      {stamp ? (
        <Text style={[styles.sub, { color: theme.textDim }]}>{stamp}</Text>
      ) : null}
      {voices == null ? (
        <Text style={[styles.sub, { color: theme.textDim }]}>
          Reading the voices on this phone…
        </Text>
      ) : (
        <>
          <PersonaSection
            pick="patty"
            title="Patty"
            blurb="American English female voices on this phone."
            voices={chooserVoicesFor(voices, 'patty')}
            assigned={assignments.patty}
            defaultId={
              resolvePersonaSpeech(voices, settings.speechLanguage, 'patty').voice ??
              undefined
            }
            widened={!markedWomen}
            theme={theme}
            onPreview={notePreview}
          />
          <PersonaSection
            pick="sandy"
            title="Sandy"
            blurb="American English female voices on this phone."
            voices={chooserVoicesFor(voices, 'sandy')}
            assigned={assignments.sandy}
            defaultId={
              resolvePersonaSpeech(voices, settings.speechLanguage, 'sandy').voice ??
              undefined
            }
            widened={!markedWomen}
            theme={theme}
            onPreview={notePreview}
          />
          <PersonaSection
            pick="hadley"
            title="Hadley"
            blurb="Spanish female voices first (her light accent), then American English female."
            voices={chooserVoicesFor(voices, 'hadley')}
            assigned={assignments.hadley}
            defaultId={
              resolvePersonaSpeech(voices, settings.speechLanguage, 'hadley').voice ??
              undefined
            }
            widened={false}
            theme={theme}
            onPreview={notePreview}
          />
          <PersonaSection
            pick="henry"
            title="Henry"
            blurb="American English male voices on this phone."
            voices={chooserVoicesFor(voices, 'henry')}
            assigned={assignments.henry}
            defaultId={
              resolvePersonaSpeech(voices, settings.speechLanguage, 'henry').voice ??
              undefined
            }
            widened={false}
            theme={theme}
            onPreview={notePreview}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { fontSize: 17, fontWeight: '700', paddingHorizontal: 16 },
  title: {
    fontSize: 28,
    fontWeight: '900',
    paddingHorizontal: 16,
    marginTop: 6,
  },
  sub: {
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
  },
  section: { paddingHorizontal: 16, marginTop: 18 },
  persona: { fontSize: 21, fontWeight: '900' },
  blurb: { fontSize: 13, fontWeight: '600', marginTop: 2, marginBottom: 8 },
  note: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
    gap: 10,
  },
  rowMain: { flex: 1 },
  rowName: { fontSize: 16, fontWeight: '800' },
  rowSub: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  useBtn: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  useBtnText: { fontSize: 13, fontWeight: '800' },
});
