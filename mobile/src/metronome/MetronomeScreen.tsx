import { applyPreset, groupingLabel, groupingsFor, MAX_BEATS, tempoName, type Accent, type PracticePreset, type Subdivision } from '@shared/metronome/pattern';
import { SOUNDS } from '@shared/metronome/sounds';
import Slider from '@react-native-community/slider';
import { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { Brand, Card, Chip, ChipRow, RepeatButton, Stepper, Toggle } from '../components/controls';
import { colors } from '../theme';
import { BpmReadout, Dial } from './Dial';
import { useMetronome } from './useMetronome';

const SUBDIVISIONS: { v: Subdivision; sym: string; label: string }[] = [
  { v: 1, sym: '♩', label: 'Beat' },
  { v: 2, sym: '♫', label: '8ths' },
  { v: 3, sym: '♪³', label: 'Triplets' },
  { v: 4, sym: '♬', label: '16ths' },
];

export function MetronomeScreen() {
  const m = useMetronome();
  const { s } = m;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const dialSize = Math.min(width * 0.68, height * 0.34, 290);

  const presets: { id: PracticePreset; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'backbeat', label: s.beats === 4 ? '2 & 4' : 'Evens' },
    { id: 'one', label: 'Only 1' },
    { id: 'last', label: `Only ${s.beats}` },
  ];
  const groupings = groupingsFor(s.beats);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 24 }}>
      <View style={styles.header}>
        <View>
          <Brand />
          <Text style={styles.sub}>{tempoName(s.bpm)}</Text>
        </View>
        <View style={styles.sigBadge}>
          <Text style={styles.sigText}>
            {s.beats}/{s.noteValue}
            {s.grouping ? ` · ${groupingLabel(s.grouping)}` : ''}
          </Text>
        </View>
      </View>

      <Beats accents={s.accents} grouping={s.grouping} current={m.running ? (m.beat?.beat ?? -1) : -1} onPress={m.cycleAccent} />

      <View style={{ alignItems: 'center', marginTop: 10 }}>
        <Dial bpm={s.bpm} size={dialSize}>
          <Pulse beat={m.beat} size={dialSize} />
          <BpmReadout bpm={s.bpm} size={dialSize} />
        </Dial>
      </View>

      <View style={styles.transport}>
        <RepeatButton label="Slower" onStep={() => m.setBpm(m.s.bpm - 1)} style={styles.round}>
          <Text style={styles.roundText}>−</Text>
        </RepeatButton>
        <Pressable accessibilityLabel={m.running ? 'Stop' : 'Start'} onPress={() => void m.toggle()} style={({ pressed }) => [styles.play, m.running && styles.playOn, pressed && { transform: [{ scale: 0.94 }] }]}>
          <Svg width={38} height={38} viewBox="0 0 24 24">
            {m.running ? <Rect x={6} y={6} width={12} height={12} rx={2.5} fill={colors.greenInk} /> : <Path d="M9 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L10.5 4.64A1 1 0 0 0 9 5.5z" fill={colors.greenInk} />}
          </Svg>
        </Pressable>
        <RepeatButton label="Faster" onStep={() => m.setBpm(m.s.bpm + 1)} style={styles.round}>
          <Text style={styles.roundText}>+</Text>
        </RepeatButton>
      </View>

      <TapButton onTap={m.tap} />

      <View style={styles.cards}>
        <Card title="Time signature">
          <View style={styles.row}>
            <Stepper value={s.beats} min={1} max={MAX_BEATS} onChange={(b) => m.setMeter(b)} />
            <Text style={styles.slash}>/</Text>
            <View style={styles.noteValues}>
              {([2, 4, 8, 16] as const).map((v) => (
                <Chip key={v} label={String(v)} on={v === s.noteValue} onPress={() => m.setMeter(s.beats, v)} style={styles.noteChip} />
              ))}
            </View>
          </View>
          {groupings.length > 0 && (
            <View style={[styles.row, { marginTop: 14 }]}>
              <Text style={styles.label}>Grouping</Text>
              <View style={{ flex: 1 }}>
                <ChipRow scroll>
                  {[null, ...groupings].map((g) => (
                    <Chip key={groupingLabel(g)} label={groupingLabel(g)} on={groupingLabel(g) === groupingLabel(s.grouping)} onPress={() => m.setGrouping(g)} />
                  ))}
                </ChipRow>
              </View>
            </View>
          )}
        </Card>

        <Card title="Subdivision">
          <View style={[styles.chipRowNoWrap]}>
            {SUBDIVISIONS.map((d) => (
              <Chip key={d.v} label={d.sym} sub={d.label} on={d.v === s.subdivision} onPress={() => m.set({ subdivision: d.v })} />
            ))}
          </View>
        </Card>

        <Card title="Practice" note="tap beats above to accent / mute">
          <View style={styles.chipRowNoWrap}>
            {presets
              .filter((p) => s.beats > 1 || p.id === 'all')
              .map((p) => (
                <Chip key={p.id} label={p.label} on={applyPreset(p.id, s.beats, s.grouping).join() === s.accents.join()} onPress={() => m.applyPreset(p.id)} style={{ flexGrow: 1, paddingHorizontal: 8 }} />
              ))}
          </View>
          <View style={[styles.row, { marginTop: 14, justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 10 }]}>
            <View style={styles.row}>
              <Toggle small value={s.gap.enabled} onChange={(enabled) => m.set({ gap: { ...s.gap, enabled } })} />
              <Text style={styles.text}>Mute bars</Text>
            </View>
            <View style={[styles.row, { gap: 6, opacity: s.gap.enabled ? 1 : 0.4 }]}>
              <Stepper small value={s.gap.play} min={1} max={16} onChange={(play) => m.set({ gap: { ...s.gap, play, enabled: true } })} />
              <Text style={styles.label}>on</Text>
              <Stepper small value={s.gap.mute} min={1} max={16} onChange={(mute) => m.set({ gap: { ...s.gap, mute, enabled: true } })} />
              <Text style={styles.label}>off</Text>
            </View>
          </View>
        </Card>

        <Card title="Sound">
          <ChipRow>
            {SOUNDS.map((x) => (
              <Chip key={x.id} label={x.name} on={x.id === s.sound} onPress={() => m.set({ sound: x.id })} />
            ))}
          </ChipRow>
          <View style={[styles.row, { marginTop: 14 }]}>
            <Text style={styles.speaker}>🔈</Text>
            <Slider
              style={{ flex: 1, height: 36 }}
              minimumValue={0}
              maximumValue={1}
              value={s.volume}
              onValueChange={(volume) => m.set({ volume })}
              minimumTrackTintColor={colors.green}
              maximumTrackTintColor={colors.surface2}
              thumbTintColor="#fff"
            />
            <Text style={styles.speaker}>🔊</Text>
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

function Beats({ accents, grouping, current, onPress }: { accents: Accent[]; grouping: number[] | null; current: number; onPress: (i: number) => void }) {
  const groups = grouping ?? [accents.length];
  let i = 0;
  return (
    <View style={styles.beats}>
      {groups.map((size, g) => (
        <View key={g} style={[styles.beatGroup, { flex: grouping ? size : undefined }]}>
          {Array.from({ length: size }, () => {
            const idx = i++;
            if (idx >= accents.length) return null;
            const a = accents[idx];
            const now = idx === current;
            return (
              <Pressable
                key={idx}
                accessibilityLabel={`Beat ${idx + 1}: ${a}`}
                onPress={() => onPress(idx)}
                style={[styles.beat, grouping ? { flex: 1 } : { width: 46 }, a === 'mute' && styles.beatMute, now && { transform: [{ translateY: -3 }] }, now && a === 'mute' && { borderColor: '#fff' }]}
              >
                <View
                  style={[
                    styles.beatFill,
                    { height: a === 'accent' ? '100%' : a === 'normal' ? '50%' : '0%' },
                    { backgroundColor: now ? (a === 'accent' ? colors.green : '#fff') : a === 'accent' ? '#4a4b52' : '#3b3c42' },
                  ]}
                />
                <Text style={[styles.beatNum, now && a !== 'mute' && { color: '#111' }]}>{idx + 1}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Pulse({ beat, size }: { beat: { time: number; level: string | null; sub: number } | null; size: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!beat) return;
    v.setValue(1);
    Animated.timing(v, { toValue: 0, duration: 320, useNativeDriver: true }).start();
  }, [beat, v]);
  const level = beat?.level ?? 'silent';
  const bg = level === 'accent' ? 'rgba(31,211,143,0.35)' : level === 'normal' ? 'rgba(255,255,255,0.13)' : level === 'sub' ? 'rgba(255,255,255,0.06)' : 'transparent';
  const d = size * 0.66;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: d,
        height: d,
        borderRadius: d / 2,
        backgroundColor: bg,
        borderWidth: level === 'silent' ? 1.5 : 0,
        borderColor: 'rgba(255,255,255,0.15)',
        opacity: v,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.12, 0.92] }) }],
      }}
    />
  );
}

function TapButton({ onTap }: { onTap: () => void }) {
  const [flash] = useState(() => new Animated.Value(0));
  return (
    <Pressable
      onPressIn={() => {
        onTap();
        flash.setValue(1);
        Animated.timing(flash, { toValue: 0, duration: 300, useNativeDriver: false }).start();
      }}
      style={{ alignSelf: 'center', width: '84%', maxWidth: 330, marginTop: 18 }}
    >
      <Animated.View style={[styles.tap, { backgroundColor: flash.interpolate({ inputRange: [0, 1], outputRange: [colors.surface, colors.green] }) }]}>
        <Text style={styles.tapText}>TAP TEMPO</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 22, paddingTop: 12 },
  sub: { color: colors.muted, fontSize: 16, marginTop: 4 },
  sigBadge: { marginTop: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.surface },
  sigText: { color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
  beats: { flexDirection: 'row', justifyContent: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 4 },
  beatGroup: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  beat: { maxWidth: 46, minWidth: 14, height: 66, borderRadius: 14, backgroundColor: colors.surface, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 },
  beatMute: { backgroundColor: 'transparent', borderWidth: 2, borderColor: '#3a3b41' },
  beatFill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  beatNum: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  transport: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 30, marginTop: 4 },
  round: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  roundText: { color: colors.text, fontSize: 30, fontWeight: '300' },
  play: { width: 86, height: 86, borderRadius: 43, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', shadowColor: colors.green, shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  playOn: { backgroundColor: '#fff', shadowColor: '#fff', shadowOpacity: 0.15 },
  tap: { height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tapText: { color: colors.text, fontWeight: '700', letterSpacing: 2.6, fontSize: 15 },
  cards: { gap: 12, paddingHorizontal: 16, paddingTop: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  slash: { color: colors.muted, fontSize: 30, fontWeight: '300' },
  noteValues: { flexDirection: 'row', gap: 6 },
  noteChip: { width: 38, paddingHorizontal: 0 },
  label: { color: colors.muted, fontSize: 15 },
  text: { color: colors.text, fontSize: 16 },
  chipRowNoWrap: { flexDirection: 'row', gap: 8 },
  speaker: { fontSize: 18, opacity: 0.7 },
});
