import { formatCents, STATE_COLORS, type Reading } from '@shared/tuner/reading';
import { memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Line, Path, Pattern, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme';
import type { TrailPoint } from './controller';

const TRAVEL = 0.38; // fraction of the width for ±50 cents
const BUBBLE_TOP = 14;
const BUBBLE = 66;
const IDLE_BUBBLE = 52;
const STEP = 2.6; // px per trail point

interface Props {
  reading: Reading | null;
  trail: readonly (TrailPoint | null)[];
  frame: number;
  height: number;
}

/** Grid, centre line, sliding note bubble and the pitch trail flowing down from it. */
export function Meter({ reading, trail, frame, height }: Props) {
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(x, {
      toValue: reading ? reading.x : 0,
      duration: reading ? 80 : 400,
      easing: reading ? Easing.linear : Easing.out(Easing.back(1.5)),
      useNativeDriver: true,
    }).start();
  }, [reading, x]);

  const state = reading?.state;
  const color = state ? STATE_COLORS[state] : '#fff';
  const size = reading ? BUBBLE : IDLE_BUBBLE;
  const translateX = x.interpolate({ inputRange: [-1, 1], outputRange: [-width * TRAVEL, width * TRAVEL] });

  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.centerLine} />
      <Text style={[styles.accidental, { left: 26 }]}>♭</Text>
      <Text style={[styles.accidental, { right: 26 }]}>♯</Text>
      {width > 0 && <TrailView trail={trail} frame={frame} width={width} height={height} />}
      <Animated.View
        style={[
          styles.bubble,
          {
            width: size,
            height: size,
            marginLeft: -size / 2,
            top: BUBBLE_TOP + (BUBBLE - size) / 2,
            borderColor: color,
            backgroundColor: reading ? color : 'transparent',
            transform: [{ translateX }],
          },
          state === 'good' && styles.glow,
        ]}
      >
        <Text style={[styles.note, { color: state === 'off' ? '#fff' : '#111' }]}>{reading?.label ?? ''}</Text>
        <View style={[styles.pointer, { borderTopColor: color }]} />
      </Animated.View>
      {reading && (
        <Animated.Text style={[styles.cents, { transform: [{ translateX }] }]}>{formatCents(reading.cents)}</Animated.Text>
      )}
    </View>
  );
}

const TrailView = memo(
  function TrailView({ trail, width, height }: { trail: readonly (TrailPoint | null)[]; frame: number; width: number; height: number }) {
    const top = BUBBLE_TOP + BUBBLE / 2;
    const half = width * TRAVEL;
    const segs = [];
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const y1 = top + (i - 1) * STEP;
      if (!a || !b || y1 > height) continue;
      segs.push(
        <Line
          key={i}
          x1={width / 2 + a.x * half}
          y1={y1}
          x2={width / 2 + b.x * half}
          y2={y1 + STEP}
          stroke={b.color}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={Math.max(0, 1 - i / trail.length) * 0.9}
        />,
      );
    }
    return (
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        {segs}
      </Svg>
    );
  },
  (a, b) => a.frame === b.frame && a.width === b.width && a.height === b.height,
);

/** Subtle square grid that fades out at the top and bottom, like the reference design. */
export function GridBackground({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="grid" width={30} height={30} patternUnits="userSpaceOnUse" x={width / 2 % 30}>
          <Path d="M30 0H0V30" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
        </Pattern>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.bg} stopOpacity={1} />
          <Stop offset="0.25" stopColor={colors.bg} stopOpacity={0} />
          <Stop offset="0.7" stopColor={colors.bg} stopOpacity={0} />
          <Stop offset="1" stopColor={colors.bg} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#grid)" />
      <Rect width={width} height={height} fill="url(#fade)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  centerLine: { position: 'absolute', left: '50%', top: -120, bottom: 0, width: 1.5, marginLeft: -0.75, backgroundColor: 'rgba(255,255,255,0.22)' },
  accidental: { position: 'absolute', top: 20, fontSize: 40, color: '#8d8e95', fontWeight: '300' },
  bubble: { position: 'absolute', left: '50%', borderRadius: 999, borderWidth: 3.5, alignItems: 'center', justifyContent: 'center' },
  glow: { shadowColor: colors.green, shadowOpacity: 0.7, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
  note: { fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
  pointer: {
    position: 'absolute',
    bottom: -12,
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  cents: {
    position: 'absolute',
    top: BUBBLE_TOP + BUBBLE + 16,
    left: '50%',
    width: 60,
    marginLeft: -30,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
