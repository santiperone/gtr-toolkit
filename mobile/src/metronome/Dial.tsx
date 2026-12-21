import { clampBpm, MAX_BPM, MIN_BPM } from '@shared/metronome/pattern';
import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { metronomeStore } from '../state/hooks';
import { colors } from '../theme';

const R = 86;
const C = 2 * Math.PI * R;
const DEG_PER_BPM = 3;

interface Props {
  bpm: number;
  size: number;
  children?: React.ReactNode;
}

/** Drag-to-rotate jog wheel: every few degrees of rotation is one BPM, with a haptic tick. */
function createJogWheel(size: number) {
  // Gesture state lives in this closure; the dial centre is in page coordinates
  // because locationX/Y become unreliable once the finger leaves the view.
  let cx = 0;
  let cy = 0;
  let last = 0;
  let acc = 0;
  const angle = (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;

  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { locationX, locationY, pageX, pageY } = e.nativeEvent;
      cx = pageX - locationX + size / 2;
      cy = pageY - locationY + size / 2;
      last = angle(pageX, pageY);
      acc = 0;
    },
    onPanResponderMove: (e) => {
      const a = angle(e.nativeEvent.pageX, e.nativeEvent.pageY);
      let delta = a - last;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      last = a;
      acc += delta;
      const steps = Math.trunc(acc / DEG_PER_BPM);
      if (!steps) return;
      acc -= steps * DEG_PER_BPM;
      const current = metronomeStore.get().bpm;
      const next = clampBpm(current + steps);
      if (next !== current) {
        void Haptics.selectionAsync();
        metronomeStore.set({ bpm: next });
      }
    },
  });
}

/** Rotary tempo dial with the BPM arc, ticks and knob. */
export function Dial({ bpm, size, children }: Props) {
  const pan = useMemo(() => createJogWheel(size), [size]);

  const frac = (bpm - MIN_BPM) / (MAX_BPM - MIN_BPM);
  const ang = ((135 + frac * 270) * Math.PI) / 180;
  const ticks = useMemo(
    () =>
      Array.from({ length: 55 }, (_, i) => {
        const a = ((135 + (i / 54) * 270) * Math.PI) / 180;
        const major = i % 9 === 0;
        const r1 = major ? 70 : 74;
        return (
          <Line
            key={i}
            x1={100 + r1 * Math.cos(a)}
            y1={100 + r1 * Math.sin(a)}
            x2={100 + 78 * Math.cos(a)}
            y2={100 + 78 * Math.sin(a)}
            stroke={major ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.12)'}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        );
      }),
    [],
  );

  return (
    <View style={{ width: size, height: size }} {...pan.panHandlers}>
      <Svg width={size} height={size} viewBox="0 0 200 200" pointerEvents="none">
        <Circle cx={100} cy={100} r={R} fill="none" stroke={colors.surface} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${0.75 * C} ${C}`} rotation={135} origin="100, 100" />
        <Circle cx={100} cy={100} r={R} fill="none" stroke={colors.green} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${Math.max(0.001, frac * 0.75 * C)} ${C}`} rotation={135} origin="100, 100" />
        {ticks}
        <Circle cx={100 + R * Math.cos(ang)} cy={100 + R * Math.sin(ang)} r={7} fill="#fff" />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

export function BpmReadout({ bpm, size }: { bpm: number; size: number }) {
  return (
    <>
      <Text style={[styles.bpm, { fontSize: Math.min(84, size * 0.3) }]}>{bpm}</Text>
      <Text style={styles.label}>BPM</Text>
    </>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  bpm: { color: colors.text, fontWeight: '700', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  label: { color: colors.muted, fontSize: 14, letterSpacing: 3, marginTop: 2 },
});
