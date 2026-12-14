import { parseNote } from './notes';

export interface Tuning {
  id: string;
  name: string;
  /** Lowest-pitched (or first) string first. */
  notes: string[];
}

export interface Instrument {
  id: string;
  name: string;
  tunings: Tuning[];
}

const t = (id: string, name: string, notes: string): Tuning => ({ id, name, notes: notes.split(' ') });

export const INSTRUMENTS: Instrument[] = [
  {
    id: 'guitar6',
    name: '6-String Guitar',
    tunings: [
      t('standard', 'Standard', 'E2 A2 D3 G3 B3 E4'),
      t('halfdown', 'Half Step Down', 'Eb2 Ab2 Db3 Gb3 Bb3 Eb4'),
      t('wholedown', 'Full Step Down', 'D2 G2 C3 F3 A3 D4'),
      t('dropd', 'Drop D', 'D2 A2 D3 G3 B3 E4'),
      t('dropcs', 'Drop C♯', 'C#2 G#2 C#3 F#3 A#3 D#4'),
      t('dropc', 'Drop C', 'C2 G2 C3 F3 A3 D4'),
      t('doubledropd', 'Double Drop D', 'D2 A2 D3 G3 B3 D4'),
      t('dadgad', 'DADGAD', 'D2 A2 D3 G3 A3 D4'),
      t('opend', 'Open D', 'D2 A2 D3 F#3 A3 D4'),
      t('openg', 'Open G', 'D2 G2 D3 G3 B3 D4'),
      t('opene', 'Open E', 'E2 B2 E3 G#3 B3 E4'),
      t('openc', 'Open C', 'C2 G2 C3 G3 C4 E4'),
    ],
  },
  {
    id: 'guitar7',
    name: '7-String Guitar',
    tunings: [t('standard', 'Standard', 'B1 E2 A2 D3 G3 B3 E4'), t('dropa', 'Drop A', 'A1 E2 A2 D3 G3 B3 E4')],
  },
  {
    id: 'bass4',
    name: '4-String Bass',
    tunings: [
      t('standard', 'Standard', 'E1 A1 D2 G2'),
      t('dropd', 'Drop D', 'D1 A1 D2 G2'),
      t('halfdown', 'Half Step Down', 'Eb1 Ab1 Db2 Gb2'),
    ],
  },
  {
    id: 'bass5',
    name: '5-String Bass',
    tunings: [t('standard', 'Standard', 'B0 E1 A1 D2 G2')],
  },
  {
    id: 'ukulele',
    name: 'Ukulele',
    tunings: [
      t('standard', 'Standard (High G)', 'G4 C4 E4 A4'),
      t('lowg', 'Low G', 'G3 C4 E4 A4'),
      t('baritone', 'Baritone', 'D3 G3 B3 E4'),
    ],
  },
  { id: 'violin', name: 'Violin', tunings: [t('standard', 'Standard', 'G3 D4 A4 E5')] },
  { id: 'viola', name: 'Viola', tunings: [t('standard', 'Standard', 'C3 G3 D4 A4')] },
  { id: 'cello', name: 'Cello', tunings: [t('standard', 'Standard', 'C2 G2 D3 A3')] },
  { id: 'mandolin', name: 'Mandolin', tunings: [t('standard', 'Standard', 'G3 D4 A4 E5')] },
  { id: 'banjo', name: 'Banjo (5-String)', tunings: [t('openg', 'Open G', 'G4 D3 G3 B3 D4'), t('doublec', 'Double C', 'G4 C3 G3 C4 D4')] },
  { id: 'chromatic', name: 'Chromatic', tunings: [t('chromatic', 'Any note', '')] },
];

export function findInstrument(id: string): Instrument {
  return INSTRUMENTS.find((i) => i.id === id) ?? INSTRUMENTS[0];
}

export function findTuning(inst: Instrument, id: string): Tuning {
  return inst.tunings.find((x) => x.id === id) ?? inst.tunings[0];
}

export function tuningMidi(tuning: Tuning): number[] {
  return tuning.notes.filter(Boolean).map(parseNote);
}

export function isChromatic(inst: Instrument): boolean {
  return inst.id === 'chromatic';
}
