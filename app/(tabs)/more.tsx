// More tab — every setting, in driver words, no deeper
// than this one screen (design §5: ≤2 taps from anywhere).
// A switch for everything that talks; OFF means OFF. Only
// switches that do something today are shown — anything
// held for the next build is named in the build report,
// never faked here with a dead switch.

import { router } from 'expo-router';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNav } from '../../constants/navStore';
import {
  SPEECH_LANGUAGES,
  updateSettings,
  useSettings,
  VOICE_PICKS,
  type Settings,
} from '../../constants/settings';
import {
  DAY_THEME,
  NIGHT_THEME,
  RAINBOW_ROUTE_COLORS,
  ROUTE_COLOR_PICKS,
  type RouteColorPick,
  type ThemePalette,
} from '../../constants/theme';
import { resetVoiceResolution, speak } from '../../constants/voice';
import { TRUCK_MAKES } from '../../constants/vehicles';

function Section({ title, theme, children }: { title: string; theme: ThemePalette; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.accent }]}>{title}</Text>
      {children}
    </View>
  );
}

function SwitchRow({
  label,
  value,
  onChange,
  theme,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  theme: ThemePalette;
}) {
  return (
    <View style={[styles.row, { backgroundColor: theme.panel }]}>
      <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: theme.switchOn, false: '#5A6270' }}
        thumbColor="#FFF"
      />
    </View>
  );
}

function ChoiceRow<T extends string>({
  options,
  value,
  onPick,
  theme,
}: {
  options: { key: T; label: string }[];
  value: T;
  onPick: (v: T) => void;
  theme: ThemePalette;
}) {
  return (
    <View style={styles.choiceWrap}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          style={[
            styles.choice,
            {
              backgroundColor: value === o.key ? theme.accent : theme.panel,
              borderColor: theme.panelBorder,
            },
          ]}
          onPress={() => onPick(o.key)}>
          <Text
            style={[
              styles.choiceText,
              { color: value === o.key ? '#FFF' : theme.text },
            ]}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// Route sheet step (Austin, Dec 25, 2026, 1:27 AM CT:
// "Show colors. Not words"): the route color is picked
// from CIRCLES that show the actual colors — the way the
// old app did it — never word buttons. The picked circle
// wears a white ring. Rainbow's circle is its six stripes.
// Big enough for a thumb: 58 dp dots in 70 dp rings,
// wrapping 4 + 3.
function RouteColorRow({
  value,
  onPick,
}: {
  value: RouteColorPick;
  onPick: (v: RouteColorPick) => void;
}) {
  return (
    <View style={styles.colorWrap}>
      {ROUTE_COLOR_PICKS.map((o) => (
        <Pressable
          key={o.key}
          onPress={() => onPick(o.key)}
          style={[
            styles.colorRing,
            { borderColor: value === o.key ? '#FFFFFF' : 'transparent' },
          ]}>
          {o.key === 'rainbow' ? (
            <View style={[styles.colorDot, styles.colorStripes]}>
              {RAINBOW_ROUTE_COLORS.map((c) => (
                <View key={c} style={{ flex: 1, backgroundColor: c }} />
              ))}
            </View>
          ) : (
            <View
              style={[
                styles.colorDot,
                { backgroundColor: o.color ?? '#00B0FF' },
              ]}
            />
          )}
        </Pressable>
      ))}
    </View>
  );
}

function StepperRow({
  label,
  display,
  onMinus,
  onPlus,
  theme,
}: {
  label: string;
  display: string;
  onMinus: () => void;
  onPlus: () => void;
  theme: ThemePalette;
}) {
  return (
    <View style={[styles.row, { backgroundColor: theme.panel }]}>
      <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable style={[styles.stepBtn, { borderColor: theme.panelBorder }]} onPress={onMinus}>
          <Text style={[styles.stepBtnText, { color: theme.text }]}>−</Text>
        </Pressable>
        <Text style={[styles.stepVal, { color: theme.accent }]}>{display}</Text>
        <Pressable style={[styles.stepBtn, { borderColor: theme.panelBorder }]} onPress={onPlus}>
          <Text style={[styles.stepBtnText, { color: theme.text }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function MoreScreen() {
  const settings = useSettings();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const night =
    settings.nightMode === 'night' ||
    (settings.nightMode === 'auto' && nav.night);
  const theme = night ? NIGHT_THEME : DAY_THEME;
  const set = (patch: Partial<Settings>) => updateSettings(patch);
  const profile = settings.truckProfile;
  const setProfile = (patch: Partial<Settings['truckProfile']>) =>
    updateSettings({ truckProfile: { ...profile, ...patch } });

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.chrome }]}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 120 }}>
      <Text style={[styles.title, { color: theme.text }]}>More</Text>

      <Section title="My truck" theme={theme}>
        <View style={styles.pickerGrid}>
          {TRUCK_MAKES.filter((t) => t.key !== 'pacman').map((t) => (
            <Pressable
              key={t.key}
              style={[
                styles.pickerCard,
                {
                  backgroundColor: theme.panel,
                  borderColor: settings.truckMake === t.key ? theme.accent : 'transparent',
                },
              ]}
              onPress={() => set({ truckMake: t.key })}>
              <Image source={t.image} style={styles.pickerImg} resizeMode="contain" />
              <Text style={[styles.pickerLabel, { color: theme.text }]}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <SwitchRow
          label="Bobtail (no trailer)"
          value={settings.bobtail}
          onChange={(v) => set({ bobtail: v })}
          theme={theme}
        />
      </Section>

      <Section title="Miles & fuel" theme={theme}>
        <Pressable
          style={[styles.row, { backgroundColor: theme.panel }]}
          onPress={() => router.push('/mile-keeper')}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>
            Mile Keeper (two mile trackers)
          </Text>
          <Text style={[styles.rowLabel, { color: theme.accent }]}>›</Text>
        </Pressable>
        <Pressable
          style={[styles.row, { backgroundColor: theme.panel }]}
          onPress={() => router.push('/ifta')}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>
            IFTA (miles + fuel by state)
          </Text>
          <Text style={[styles.rowLabel, { color: theme.accent }]}>›</Text>
        </Pressable>
        <Pressable
          style={[styles.row, { backgroundColor: theme.panel }]}
          onPress={() => router.push('/truck-brands')}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>
            Truck Stops by Brand (announce at 10 miles)
          </Text>
          <Text style={[styles.rowLabel, { color: theme.accent }]}>›</Text>
        </Pressable>
        {/* MORE A–Z step (Dec 29, 2026 — Austin: "on the
            MORE button, add ALL TRUCK STOPS in
            ALPHABETICAL ORDER"): every stop in the
            bundle, A–Z, one tap from here. */}
        <Pressable
          style={[styles.row, { backgroundColor: theme.panel }]}
          onPress={() => router.push('/all-stops')}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>
            All Truck Stops (A–Z)
          </Text>
          <Text style={[styles.rowLabel, { color: theme.accent }]}>›</Text>
        </Pressable>
      </Section>

      <Section title="Truck size (for routing)" theme={theme}>
        <StepperRow
          label="Height"
          display={`${profile.heightFt.toFixed(1)} ft`}
          onMinus={() =>
            setProfile({
              heightFt: Math.max(8, Math.round((profile.heightFt - 0.1) * 10) / 10),
            })
          }
          onPlus={() =>
            setProfile({
              heightFt: Math.min(15, Math.round((profile.heightFt + 0.1) * 10) / 10),
            })
          }
          theme={theme}
        />
        <StepperRow
          label="Weight"
          display={`${Math.round(profile.weightLb / 1000)}k lb`}
          onMinus={() => setProfile({ weightLb: Math.max(10000, profile.weightLb - 2000) })}
          onPlus={() => setProfile({ weightLb: Math.min(120000, profile.weightLb + 2000) })}
          theme={theme}
        />
        <StepperRow
          label="Length"
          display={`${Math.round(profile.lengthFt)} ft`}
          onMinus={() => setProfile({ lengthFt: Math.max(20, profile.lengthFt - 2) })}
          onPlus={() => setProfile({ lengthFt: Math.min(90, profile.lengthFt + 2) })}
          theme={theme}
        />
        <SwitchRow
          label="Hauling hazmat"
          value={profile.hazmat}
          onChange={(v) => setProfile({ hazmat: v })}
          theme={theme}
        />
      </Section>

      <Section title="Driving screen" theme={theme}>
        <SwitchRow
          label="Direction Letter"
          value={settings.directionLetter}
          onChange={(v) => set({ directionLetter: v })}
          theme={theme}
        />
        {/* SIMPLE step (Dec 28, 2026): the "Weigh chip on
            map" switch row is gone — the chip it governed
            was removed from the map entirely, and the weigh
            distance rides the Weigh tile on the driving
            screen. The weighChip field stays in the
            settings blob so old settings still parse. */}
        <Text style={[styles.subLabel, { color: theme.textDim }]}>Night look</Text>
        <ChoiceRow
          options={[
            { key: 'auto' as const, label: 'Auto (sun)' },
            { key: 'day' as const, label: 'Day' },
            { key: 'night' as const, label: 'Night' },
          ]}
          value={settings.nightMode}
          onPick={(v) => set({ nightMode: v })}
          theme={theme}
        />
        <Text style={[styles.subLabel, { color: theme.textDim }]}>Route color</Text>
        <RouteColorRow
          value={settings.routeColor}
          onPick={(v) => set({ routeColor: v })}
        />
      </Section>

      <Section title="Voice" theme={theme}>
        <SwitchRow
          label="Voice directions"
          value={settings.voiceOn}
          onChange={(v) => set({ voiceOn: v })}
          theme={theme}
        />
        <Text style={[styles.subLabel, { color: theme.textDim }]}>Voice</Text>
        <ChoiceRow
          options={VOICE_PICKS}
          value={settings.voicePick}
          onPick={(v) => {
            set({ voicePick: v });
            resetVoiceResolution();
          }}
          theme={theme}
        />
        {/* VOICE CHOOSER step (Dec 29, 2026): pick each
            voice BY EAR from the voices actually on this
            phone — tap to hear, assign per persona. */}
        <Pressable
          style={[styles.row, { backgroundColor: theme.panel }]}
          onPress={() => router.push('/voice-chooser')}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>
            Choose voices (hear them first)
          </Text>
          <Text style={[styles.rowLabel, { color: theme.accent }]}>›</Text>
        </Pressable>
        <Text style={[styles.subLabel, { color: theme.textDim }]}>Voice language (screen stays English)</Text>
        <ChoiceRow
          options={SPEECH_LANGUAGES.map((l) => ({ key: l.code, label: l.label }))}
          value={settings.speechLanguage}
          onPick={(v) => set({ speechLanguage: v })}
          theme={theme}
        />
        <SwitchRow
          label="CB style voice"
          value={settings.cbVoice}
          onChange={(v) => set({ cbVoice: v })}
          theme={theme}
        />
        <SwitchRow
          label="Horn when you arrive"
          value={settings.arrivalHorn}
          onChange={(v) => set({ arrivalHorn: v })}
          theme={theme}
        />
        <SwitchRow
          label="Weigh station announcements"
          value={settings.announceWeigh}
          onChange={(v) => set({ announceWeigh: v })}
          theme={theme}
        />
        <Pressable
          style={[styles.testBtn, { backgroundColor: theme.accent }]}
          onPress={() => speak('In one mile, turn right. Hammer Lane is rolling.')}>
          <Text style={styles.testBtnText}>Hear the voice</Text>
        </Pressable>
      </Section>

      <Section title="Routing" theme={theme}>
        <SwitchRow
          label="Avoid tolls"
          value={settings.avoidTolls}
          onChange={(v) => set({ avoidTolls: v })}
          theme={theme}
        />
        <SwitchRow
          label="Avoid highways"
          value={settings.avoidHighways}
          onChange={(v) => set({ avoidHighways: v })}
          theme={theme}
        />
        <SwitchRow
          label="Avoid ferries"
          value={settings.avoidFerries}
          onChange={(v) => set({ avoidFerries: v })}
          theme={theme}
        />
        <SwitchRow
          label="Shortest route (not fastest)"
          value={settings.shortest}
          onChange={(v) => set({ shortest: v })}
          theme={theme}
        />
      </Section>

      <Section title="Systems (turn off anything that misbehaves)" theme={theme}>
        <SwitchRow
          label="Traffic lines"
          value={settings.trafficLines}
          onChange={(v) => set({ trafficLines: v })}
          theme={theme}
        />
        <SwitchRow
          label="Weather radar"
          value={settings.radarOverlay}
          onChange={(v) => set({ radarOverlay: v })}
          theme={theme}
        />
        <SwitchRow
          label="Animated weather"
          value={settings.animatedWeather}
          onChange={(v) => set({ animatedWeather: v })}
          theme={theme}
        />
        <SwitchRow
          label="Stop markers on map"
          value={settings.poiBadges}
          onChange={(v) => set({ poiBadges: v })}
          theme={theme}
        />
        <SwitchRow
          label="Road I've driven (grey trail)"
          value={settings.drivenTrail}
          onChange={(v) => set({ drivenTrail: v })}
          theme={theme}
        />
      </Section>

      <Section title="Help" theme={theme}>
        <Pressable
          style={[styles.row, { backgroundColor: theme.panel }]}
          onPress={() => router.push('/diagnostics')}>
          <Text style={[styles.rowLabel, { color: theme.text }]}>
            Diagnostics (error + freeze log)
          </Text>
          <Text style={[styles.rowLabel, { color: theme.accent }]}>›</Text>
        </Pressable>
        <Text style={[styles.fine, { color: theme.textDim }]}>
          Hammer Lane Fresh — the new system. It rides beside your current app;
          nothing here replaces it until you say so.
        </Text>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 24, fontWeight: '900', paddingHorizontal: 16, paddingBottom: 6 },
  section: { paddingHorizontal: 12, marginTop: 14, gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '900', letterSpacing: 0.6, paddingHorizontal: 4 },
  subLabel: { fontSize: 14, fontWeight: '700', paddingHorizontal: 4, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowLabel: { fontSize: 17, fontWeight: '700', flex: 1, paddingRight: 10 },
  colorWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 4, marginTop: 2 },
  colorRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginBottom: 10,
  },
  colorDot: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  colorStripes: { flexDirection: 'row', overflow: 'hidden' },
  choiceWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  choiceText: { fontSize: 15, fontWeight: '800' },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickerCard: {
    width: '31.5%',
    borderRadius: 12,
    borderWidth: 2,
    padding: 6,
    alignItems: 'center',
  },
  pickerImg: { width: '100%', height: 52 },
  pickerLabel: { fontSize: 12, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 22, fontWeight: '900' },
  stepVal: { fontSize: 17, fontWeight: '900', minWidth: 74, textAlign: 'center' },
  testBtn: { borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 2 },
  testBtnText: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  fine: { fontSize: 13, fontWeight: '600', paddingHorizontal: 4, lineHeight: 18 },
});
