import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts } from '../theme';

export function Brand() {
  return (
    <Text style={styles.brand}>
      tune<Text style={{ color: colors.green }}>kit</Text>
    </Text>
  );
}

export function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>
        {title.toUpperCase()}
        {note ? <Text style={styles.cardNote}> — {note}</Text> : null}
      </Text>
      {children}
    </View>
  );
}

interface ChipProps {
  label: ReactNode;
  sub?: string;
  on: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

export function Chip({ label, sub, on, onPress, style }: ChipProps) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.chip, sub ? styles.chipTall : null, on && styles.chipOn, pressed && { opacity: 0.7 }, style]}
    >
      <Text style={[styles.chipText, sub ? styles.chipSym : null, on && styles.chipTextOn]}>{label}</Text>
      {sub ? <Text style={[styles.chipSub, on && styles.chipTextOn]}>{sub}</Text> : null}
    </Pressable>
  );
}

export function ChipRow({ children, scroll }: { children: ReactNode; scroll?: boolean }) {
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={{ marginRight: -16 }}>
        {children}
        <View style={{ width: 8 }} />
      </ScrollView>
    );
  }
  return <View style={styles.chipRow}>{children}</View>;
}

/** Calls fn on press, then repeats while held. */
export function RepeatButton({ onStep, style, children, label }: { onStep: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; label: string }) {
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; rep?: ReturnType<typeof setInterval> }>({});
  const stop = () => {
    clearTimeout(timers.current.delay);
    clearInterval(timers.current.rep);
  };
  useEffect(() => stop, []);
  return (
    <Pressable
      accessibilityLabel={label}
      onPressIn={() => {
        void Haptics.selectionAsync();
        onStep();
        timers.current.delay = setTimeout(() => (timers.current.rep = setInterval(onStep, 70)), 400);
      }}
      onPressOut={stop}
      style={({ pressed }) => [style, pressed && { transform: [{ scale: 0.92 }], backgroundColor: colors.surface2 }]}
    >
      {children}
    </Pressable>
  );
}

export function Stepper({ value, onChange, min, max, small, format }: { value: number; onChange: (v: number) => void; min: number; max: number; small?: boolean; format?: (v: number) => string }) {
  const btn = small ? styles.stepBtnSmall : styles.stepBtn;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <View style={styles.stepper}>
      <RepeatButton label="Decrease" onStep={() => onChange(clamp(value - 1))} style={btn}>
        <Text style={[styles.stepSign, small && { fontSize: 20 }]}>−</Text>
      </RepeatButton>
      <Text style={[styles.stepValue, small && { fontSize: 16, minWidth: 24 }]}>{format ? format(value) : value}</Text>
      <RepeatButton label="Increase" onStep={() => onChange(clamp(value + 1))} style={btn}>
        <Text style={[styles.stepSign, small && { fontSize: 20 }]}>+</Text>
      </RepeatButton>
    </View>
  );
}

/** iOS-style switch in the app's green, matching the web version. */
export function Toggle({ value, onChange, small }: { value: boolean; onChange: (v: boolean) => void; small?: boolean }) {
  const w = small ? 50 : 66;
  const h = small ? 30 : 38;
  const knob = h - 8;
  const [anim] = useState(() => new Animated.Value(value ? 1 : 0));
  useEffect(() => {
    Animated.spring(anim, { toValue: value ? 1 : 0, useNativeDriver: false, bounciness: 8, speed: 20 }).start();
  }, [value, anim]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => {
        void Haptics.selectionAsync();
        onChange(!value);
      }}
    >
      <Animated.View
        style={{
          width: w,
          height: h,
          borderRadius: h / 2,
          backgroundColor: anim.interpolate({ inputRange: [0, 1], outputRange: ['#3a3b41', colors.green] }),
          padding: 4,
        }}
      >
        <Animated.View
          style={{
            width: knob,
            height: knob,
            borderRadius: knob / 2,
            backgroundColor: '#fff',
            shadowColor: '#000',
            shadowOpacity: 0.3,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 2 },
            transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, w - knob - 8] }) }],
          }}
        />
      </Animated.View>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  brand: { fontFamily: fonts.rounded, fontSize: 40, fontWeight: '800', letterSpacing: -1.5, color: colors.text, lineHeight: 44 },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 16 },
  cardTitle: { fontSize: 13, fontWeight: '600', letterSpacing: 1, color: colors.muted, marginBottom: 12 },
  cardNote: { fontWeight: '400', letterSpacing: 0, opacity: 0.75 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, backgroundColor: colors.surface2, alignItems: 'center' },
  chipTall: { flex: 1, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 4 },
  chipOn: { backgroundColor: colors.green },
  chipText: { color: colors.text, fontSize: 15, fontWeight: '500' },
  chipTextOn: { color: colors.greenInk, fontWeight: '700' },
  chipSym: { fontSize: 22, lineHeight: 28 },
  chipSub: { color: colors.text, fontSize: 12, opacity: 0.8 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface2, borderRadius: 999 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepBtnSmall: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepSign: { color: colors.text, fontSize: 24, fontWeight: '300' },
  stepValue: { color: colors.text, fontSize: 19, fontWeight: '700', minWidth: 38, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
