import { anglesText, type Geometry, shapes } from './chemistry'

const normalized = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[\s‐‑–-]/g, '')
const aliases: Record<string, string> = {
  angular: 'bent',
  vshaped: 'bent',
  sawhorse: 'seesaw',
  tshaped: 'tshape',
  bentorangular: 'bent',
  angularorbent: 'bent',
  sawhorseorseesaw: 'seesaw',
  seesaworsawhorse: 'seesaw',
  trigonalpyramidal: 'trigonalpyramid',
  squarepyramidal: 'squarepyramid',
  trigonalbipyramidal: 'trigonalbipyramid',
  tetrahedron: 'tetrahedral',
  octahedron: 'octahedral',
  planartriangular: 'trigonalplanar',
  triangularplanar: 'trigonalplanar',
}
// Keep earlier attempts useful when the stored response is an alternative
// spelling or the adjectival form of a name from the sheet.
export function recordedShape(answer: string) {
  const name = normalized(answer)
  return shapes.find((s) => normalized(s) === (aliases[name] ?? name))
}
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => i || j),
  )
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length]
}
export function acceptsName(answer: string, expected: string) {
  const input = normalized(answer.replace(/\s*\/\s*/g, ' or '))
  const target = aliases[normalized(expected)] ?? normalized(expected)
  const canonical = aliases[input] ?? input
  if (canonical === target) return true
  if (!input || input.length > target.length + 2 || shapes.some((s) => normalized(s) === canonical))
    return false
  // Dropping "bi" changes the geometry. Never autocorrect one into the other.
  if (
    target.includes('pyramid') &&
    target.startsWith('trigonal') &&
    input.includes('bi') !== target.includes('bi')
  )
    return false
  const tolerance = target.length >= 10 ? 2 : 1
  const score = distance(input, target)
  return (
    score <= tolerance &&
    !shapes.some((s) => normalized(s) !== target && distance(input, normalized(s)) <= score)
  )
}
export function acceptsAngles(answer: string, expected: string) {
  const parse = (s: string) =>
    s
      .trim()
      .replace(/°/g, ' ')
      .split(/[,\s/;]+/)
      .filter(Boolean)
      .map(Number)
      .sort((a, b) => a - b)
  const a = parse(answer),
    b = parse(expected)
  return (
    a.length === b.length &&
    a.every((v, i) => Math.abs(v - b[i]) < 0.06 || (v === 109 && b[i] === 109.5))
  )
}
// Keep the chart's inequality signs. A smaller angle and a more strongly
// compressed one have distinct marks in the four-domain row.
export function acceptsChartAngles(answer: string, expected: string) {
  const parse = (s: string) =>
    s
      .trim()
      .replace(/≪|«/g, '<<')
      .replace(/<\s+/g, '<')
      .replace(/°/g, ' ')
      .replace(/\b109\.5\b/g, '109')
      .split(/[,\s/;]+/)
      .filter(Boolean)
      .sort()
  const given = parse(answer),
    wanted = parse(expected)
  return given.length === wanted.length && wanted.every((v, i) => given[i] === v)
}
export type TableVariant =
  | 'Label diagrams'
  | 'Blank table'
  | 'Drag and drop'
  | 'IB chart angles'
  | 'Bond angles'
  | 'Missing cells'
  | 'Complete mastery'
export const tableVariants: TableVariant[] = [
  'Label diagrams',
  'Blank table',
  'Drag and drop',
  'IB chart angles',
  'Bond angles',
  'Missing cells',
  'Complete mastery',
]
export function gradeCell(g: Geometry, variant: TableVariant, answer: string) {
  if (variant === 'IB chart angles') return acceptsChartAngles(answer, g.chartAngles.join(', '))
  return variant === 'Bond angles'
    ? acceptsAngles(answer, anglesText(g.angles))
    : acceptsName(answer, g.name)
}
