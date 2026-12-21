import { findInstrument, findTuning, INSTRUMENTS } from '@shared/tuner/instruments';
import { prettyLabel } from '@shared/tuner/notes';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, ChipRow, Stepper } from '../components/controls';
import { tunerStore, useTunerPrefs } from '../state/hooks';
import { colors } from '../theme';

export function InstrumentSheet() {
  const prefs = useTunerPrefs();
  const inst = findInstrument(prefs.instrument);
  const current = findTuning(inst, prefs.tuning);
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={styles.sheet} contentContainerStyle={{ padding: 20, paddingBottom: 24 + insets.bottom }}>
      <View style={styles.head}>
        <Text style={styles.title}>Instrument</Text>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.done}>Done</Text>
        </Pressable>
      </View>

      <ChipRow scroll>
        {INSTRUMENTS.map((i) => (
          <Chip key={i.id} label={i.name} on={i.id === inst.id} onPress={() => tunerStore.set({ instrument: i.id, tuning: i.tunings[0].id })} />
        ))}
      </ChipRow>

      <Text style={styles.section}>TUNING</Text>
      <View style={{ gap: 8 }}>
        {inst.tunings.map((t) => {
          const on = t.id === current.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                void Haptics.selectionAsync();
                tunerStore.set({ tuning: t.id });
              }}
              style={({ pressed }) => [styles.tuning, on && styles.tuningOn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.tuningName}>{t.name}</Text>
              <Text style={styles.notes}>{t.notes.map(prettyLabel).join(' ')}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>CALIBRATION</Text>
      <View style={styles.calib}>
        <Text style={styles.calibLabel}>A4 =</Text>
        <Stepper value={prefs.a4} min={415} max={466} onChange={(a4) => tunerStore.set({ a4 })} format={(v) => `${v} Hz`} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.card },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  done: { color: colors.green, fontSize: 17, fontWeight: '600' },
  section: { color: colors.muted, fontSize: 13, fontWeight: '600', letterSpacing: 1, marginTop: 24, marginBottom: 10 },
  tuning: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 15, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.surface2 },
  tuningOn: { borderWidth: 2, borderColor: colors.green, paddingVertical: 13, paddingHorizontal: 14 },
  tuningName: { color: colors.text, fontSize: 16 },
  notes: { color: colors.muted, fontSize: 14, letterSpacing: 1 },
  calib: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calibLabel: { color: colors.muted, fontSize: 15 },
});
