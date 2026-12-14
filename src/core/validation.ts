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
  tshape: 'tshaped',
  trigonalpyramid: 'trigonalpyramidal',
  squarepyramid: 'squarepyramidal',
  trigonalbipyramid: 'trigonalbipyramidal',
  tetrahedron: 'tetrahedral',
  octahedron: 'octahedral',
  planartriangular: 'trigonalplanar',
  triangularplanar: 'trigonalplanar',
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
  const input = normalized(answer),
    target = normalized(expected)
  const canonical = aliases[input] ?? input
  if (canonical === target) return true
  if (!input || shapes.some((s) => normalized(s) === canonical)) return false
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
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.06)
}
export type TableVariant =
  | 'Label diagrams'
  | 'Blank table'
  | 'Drag and drop'
  | 'Bond angles'
  | 'Missing cells'
  | 'Complete mastery'
export const tableVariants: TableVariant[] = [
  'Label diagrams',
  'Blank table',
  'Drag and drop',
  'Bond angles',
  'Missing cells',
  'Complete mastery',
]
export function gradeCell(g: Geometry, variant: TableVariant, answer: string) {
  return variant === 'Bond angles'
    ? acceptsAngles(answer, anglesText(g.angles))
    : acceptsName(answer, g.name)
}
