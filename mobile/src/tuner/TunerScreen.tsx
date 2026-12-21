import { STATE_COLORS } from '@shared/tuner/reading';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Brand, Toggle } from '../components/controls';
import { colors } from '../theme';
import { Headstock } from './Headstock';
import { GridBackground, Meter } from './Meter';
import { useTuner } from './useTuner';

export function TunerScreen() {
  const t = useTuner();
  const insets = useSafeAreaInsets();
  const { height: winH, width: winW } = useWindowDimensions();
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [display, setDisplay] = useState({ w: 0, h: 0 });
  const meterHeight = Math.max(110, Math.min(200, winH * 0.16));

  const r = t.reading;
  const hintStyle =
    t.status !== 'listening' ? styles.hintCta : r?.state === 'good' || (!r && t.tuned.size && t.tuned.size === t.strings.length) ? styles.hintGood : null;
  const hintColor = r && r.state !== 'good' ? STATE_COLORS[r.state] : undefined;

  const onHint = () => {
    if (t.status === 'denied') void Linking.openSettings();
    else if (t.status !== 'listening') void t.start();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={{ flexShrink: 1 }}>
          <Brand />
          <Link href="/instrument" asChild>
            <Pressable style={styles.instrumentBtn} hitSlop={8}>
              <Text style={styles.instrumentName}>{t.instrument.name}</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </Link>
          <Text style={styles.sub}>{t.chromatic ? `A4 = ${t.prefs.a4} Hz` : `${t.tuning.name}${t.prefs.a4 !== 440 ? ` · A4 ${t.prefs.a4}` : ''}`}</Text>
        </View>
        {!t.chromatic && (
          <View style={styles.auto}>
            <Text style={styles.autoLabel}>AUTO</Text>
            <Toggle value={t.prefs.auto} onChange={t.setAuto} />
          </View>
        )}
      </View>

      <View style={styles.display} onLayout={(e) => setDisplay({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {display.w > 0 && <GridBackground width={display.w} height={display.h} />}
        <Meter reading={r} trail={t.trail} frame={t.frame} height={meterHeight} />
        <Pressable onPress={onHint} style={({ pressed }) => [styles.hint, hintStyle, pressed && { opacity: 0.85 }]}>
          <Text style={[styles.hintText, hintStyle === styles.hintCta && styles.hintTextCta, hintStyle === styles.hintGood && styles.hintTextGood, hintColor ? { color: hintColor } : null]}>
            {t.status === 'starting' ? 'Starting microphone…' : t.hint}
          </Text>
        </Pressable>
      </View>

      <View style={styles.stage} onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {t.chromatic ? (
          <View style={styles.chromatic}>
            <Text style={[styles.bigNote, { fontSize: Math.min(winW * 0.42, stage.h * 0.46) || 120, color: r ? STATE_COLORS[r.state] : '#3c3d43' }]}>
              {r?.label ?? '–'}
              <Text style={styles.octave}>{r ? r.octave : ''}</Text>
            </Text>
            <Text style={styles.hz}>{r ? `${r.hz.toFixed(1)} Hz` : t.listening ? 'Play any note' : 'Chromatic'}</Text>
          </View>
        ) : (
          <Headstock
            notes={t.tuning.notes}
            active={t.activeString}
            state={r?.state ?? null}
            tuned={t.tuned}
            maxWidth={stage.w}
            maxHeight={stage.h}
            onPeg={t.selectString}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 22, paddingTop: 12, zIndex: 2 },
  instrumentBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  instrumentName: { color: colors.text, fontSize: 21, fontWeight: '500' },
  chevron: { color: colors.muted, fontSize: 28, lineHeight: 28, marginTop: -2 },
  sub: { color: colors.muted, fontSize: 16, marginTop: 4 },
  auto: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  autoLabel: { color: colors.text, fontSize: 15, letterSpacing: 0.6 },
  display: { paddingBottom: 4 },
  hint: {
    alignSelf: 'center',
    width: '88%',
    maxWidth: 420,
    paddingVertical: 18,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: '#2a2b2f',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  hintCta: { backgroundColor: colors.green },
  hintGood: {},
  hintText: { color: colors.text, fontSize: 18, textAlign: 'center' },
  hintTextCta: { color: colors.greenInk, fontWeight: '600' },
  hintTextGood: { color: colors.green, fontWeight: '600' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 10, overflow: 'hidden' },
  chromatic: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: -30 },
  bigNote: { fontWeight: '700', letterSpacing: -4 },
  octave: { fontSize: 48, color: colors.muted, fontWeight: '600', letterSpacing: 0 },
  hz: { color: colors.muted, fontSize: 18, fontVariant: ['tabular-nums'] },
});
