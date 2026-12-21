export const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

const LETTER_OFFSETS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Parses "E2", "C#4", "Eb3" (or with ♯/♭) into a MIDI note number. */
export function parseNote(name: string): number {
  const m = /^([A-G])([#♯b♭]?)(-?\d)$/.exec(name.trim());
  if (!m) throw new Error(`Invalid note: ${name}`);
  let n = LETTER_OFFSETS[m[1]];
  if (m[2] === '#' || m[2] === '♯') n += 1;
  if (m[2] === 'b' || m[2] === '♭') n -= 1;
  return (Number(m[3]) + 1) * 12 + n;
}

export function midiToFreq(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq: number, a4 = 440): number {
  return 69 + 12 * Math.log2(freq / a4);
}

export function centsBetween(freq: number, target: number): number {
  return 1200 * Math.log2(freq / target);
}

export function noteName(midi: number): string {
  return NOTE_NAMES[((midi % 12) + 12) % 12];
}

export function noteOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

/** Display label without octave, using ♯/♭ glyphs. */
export function prettyLabel(name: string): string {
  return name.replace(/-?\d+$/, '').replace('#', '♯').replace(/(?<=[A-G])b/, '♭');
}
