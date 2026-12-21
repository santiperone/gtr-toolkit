import { BUTTON_X, headstockSvg, HS_WIDTH, layoutHeadstock, stringPaths } from '@shared/tuner/headstock';
import { prettyLabel } from '@shared/tuner/notes';
import { STATE_COLORS, type TuneState } from '@shared/tuner/reading';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { colors } from '../theme';

interface Props {
  notes: string[];
  active: number | null;
  state: TuneState | null;
  tuned: ReadonlySet<number>;
  /** Space available; the headstock scales to show everything down to the nut. */
  maxWidth: number;
  maxHeight: number;
  onPeg: (index: number) => void;
}

export function Headstock({ notes, active, state, tuned, maxWidth, maxHeight, onPeg }: Props) {
  const n = notes.length;
  const layout = useMemo(() => layoutHeadstock(n), [n]);
  const paths = useMemo(() => stringPaths(n), [n]);
  const need = layout.nutY + 40;
  const width = Math.max(0, Math.min(maxWidth, 440, ((maxHeight - 10) * HS_WIDTH) / need));
  const height = (width * layout.height) / HS_WIDTH;
  const scale = width / HS_WIDTH;
  const activeColor = state ? STATE_COLORS[state] : '#fff';

  if (width <= 0) return null;
  return (
    <View style={{ width, height }}>
      <Artwork strings={n} width={width} height={height} />
      <Svg width={width} height={height} viewBox={`0 0 ${HS_WIDTH} ${layout.height}`} style={StyleSheet.absoluteFill} pointerEvents="none">
        {paths.map((p) => {
          const on = p.index === active;
          return (
            <Path
              key={p.index}
              d={p.d}
              fill="none"
              strokeLinecap="round"
              stroke={on ? activeColor : '#d9d9dc'}
              strokeWidth={on ? p.width + 1.2 : p.width}
              strokeOpacity={on ? 1 : 0.95}
            />
          );
        })}
      </Svg>
      {layout.pegs.map((peg) => {
        const on = peg.index === active;
        const size = 56 * scale;
        const cx = (peg.side === 'left' ? BUTTON_X : HS_WIDTH - BUTTON_X) * scale;
        const bg = on ? (state ? STATE_COLORS[state] : '#fff') : '#2a2b2f';
        const fg = on ? (state === 'off' ? '#fff' : state === 'close' ? '#2a1f00' : state === 'good' ? colors.greenInk : '#111') : colors.text;
        return (
          <Pressable
            key={peg.index}
            accessibilityLabel={`String ${prettyLabel(notes[peg.index])}`}
            onPress={() => onPeg(peg.index)}
            style={({ pressed }) => [
              styles.peg,
              { width: size, height: size, borderRadius: size / 2, left: cx - size / 2, top: peg.y * scale - size / 2, backgroundColor: bg },
              on && state === 'good' && styles.glow,
              pressed && { transform: [{ scale: 0.93 }] },
            ]}
          >
            <Text style={[styles.pegText, { fontSize: 28 * scale, color: fg }]}>{prettyLabel(notes[peg.index])}</Text>
            {tuned.has(peg.index) && (
              <View style={[styles.check, { width: size * 0.38, height: size * 0.38, borderRadius: size }]}>
                <Text style={[styles.checkMark, { fontSize: size * 0.24 }]}>✓</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** The wood, binding, tuners and nut: static, so it's parsed once per string count. */
const Artwork = memo(function Artwork({ strings, width, height }: { strings: number; width: number; height: number }) {
  const xml = useMemo(() => headstockSvg(strings, { strings: false, grain: false }), [strings]);
  return <SvgXml xml={xml} width={width} height={height} />;
});

const styles = StyleSheet.create({
  peg: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pegText: { fontWeight: '500' },
  glow: { shadowColor: colors.green, shadowOpacity: 0.6, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  check: { position: 'absolute', top: -2, right: -2, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: colors.greenInk, fontWeight: '900' },
});
