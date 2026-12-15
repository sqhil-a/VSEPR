import { chart, type Geometry } from './chemistry'
import type { TableVariant } from './validation'

export const modes = {
  choice: ['Multiple choice', 'Pick the molecular geometry'],
  recall: ['Rapid recall', 'Type the shape from memory'],
  draw: ['Diagram drawing', 'Practice solid and dashed wedges'],
  table: ['Table labelling', 'Reconstruct the VSEPR chart'],
  visual: ['Visual identification', 'Read a 3D model'],
  build: ['Build the molecule', 'Place atoms and lone pairs'],
  angles: ['Bond angles', 'Recall angles and distortions'],
  reverse: ['Reverse recall', 'Work backwards from a shape'],
  formula: ['Molecular formulas', 'Apply VSEPR to real molecules'],
  speed: ['Speed challenge', 'Race the clock'],
  weak: ['Weakness training', 'Review mistakes and slow answers'],
  mixed: ['Mixed practice', 'A mix of question types'],
  exam: ['Final mastery exam', 'Full chart and 18 questions'],
}
export type Mode = keyof typeof modes
export type Settings = {
  mode: Mode
  count: number
  ids: string[]
  difficulty: 'Guided' | 'Standard' | 'Advanced'
  seconds: number
  instant: boolean
  hints: boolean
  focus: boolean
  variant: TableVariant
  missing: number
  showPairs: boolean
}
export const defaults: Settings = {
  mode: 'mixed',
  count: 10,
  ids: chart.map((g) => g.id),
  difficulty: 'Standard',
  seconds: 0,
  instant: true,
  hints: true,
  focus: true,
  variant: 'Label diagrams',
  missing: 50,
  showPairs: true,
}
export function withMode(s: Settings, mode: Mode): Settings {
  if (mode === 'draw')
    return {
      ...s,
      mode,
      difficulty: 'Guided',
      count: s.ids.length,
      seconds: 0,
      instant: true,
      hints: true,
      focus: false,
    }
  if (mode === 'table' && s.variant === 'Complete mastery')
    return { ...s, mode, ids: defaults.ids, seconds: 0, instant: false }
  if (mode === 'exam') return { ...defaults, mode, count: 18, hints: false, instant: false }
  return {
    ...s,
    mode,
    seconds: mode === 'speed' ? 60 : s.mode === 'speed' ? 0 : s.seconds,
    instant: mode === 'speed' || s.instant,
    focus: mode === 'weak' || s.focus,
    hints: mode === 'speed' ? false : s.hints,
  }
}
export const poolFor = (s: Settings) =>
  chart.filter((g) => s.ids.includes(g.id) && (s.mode !== 'formula' || g.examples.length))
export function target(g: Geometry): Settings {
  return { ...defaults, ids: [g.id], count: 5 }
}
export const presets: [string, Partial<Settings>][] = [
  [
    'Learn the basics',
    { mode: 'choice', ids: chart.filter((g) => g.total <= 4).map((g) => g.id), difficulty: 'Guided' },
  ],
  ...[4, 5, 6].map(
    (n) =>
      [
        'Master ' + n + ' electron domains',
        { ids: chart.filter((g) => g.total === n).map((g) => g.id) },
      ] as [string, Partial<Settings>],
  ),
  ['Bond angle revision', { mode: 'angles' }],
  ['Full chart memorization', { mode: 'table', variant: 'Blank table' }],
  [
    'IB exam preparation',
    { mode: 'mixed', count: 20, difficulty: 'Advanced', instant: false, hints: false },
  ],
]
