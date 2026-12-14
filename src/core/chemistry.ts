export const counts = [2, 3, 4, 5, 6] as const
export type Count = (typeof counts)[number]
export const domains = {
  2: { name: 'Linear', angles: [180] },
  3: { name: 'Trigonal Planar', angles: [120] },
  4: { name: 'Tetrahedral', angles: [109.5] },
  5: { name: 'Trigonal Bipyramid', angles: [90, 120, 180] },
  6: { name: 'Octahedral', angles: [90, 180] },
} as const
export type ElectronGeometry = (typeof domains)[Count]['name']
export type Shape =
  | ElectronGeometry
  | 'Bent'
  | 'Trigonal Pyramid'
  | 'Seesaw'
  | 'T-shape'
  | 'Square Pyramid'
  | 'Square Planar'
// The supplied IB HL chart annotates selected angles, including qualitative
// compression. These annotations are separate from the ideal 3D coordinates.
type ChartAngle = '180°' | '120°' | '<120°' | '109°' | '<109°' | '≪109°' | '90°' | '<90°'
export type Site = 'bond' | 'lone' | 'empty'
export type Point = [number, number, number]
const triangle = (i: number): Point => [
  Math.cos((i * Math.PI * 2) / 3),
  0,
  Math.sin((i * Math.PI * 2) / 3),
]
const up: Point = [0, 1, 0],
  down: Point = [0, -1, 0],
  left: Point = [-1, 0, 0],
  right: Point = [1, 0, 0]
// For each row the last n sites are the n lone pairs. In the octahedron
// the first two, middle two and last two sites are trans pairs.
export const positions: Record<Count, Point[]> = {
  2: [left, right],
  3: [[-Math.sqrt(3) / 2, -0.5, 0], [Math.sqrt(3) / 2, -0.5, 0], up],
  4: [
    ...[0, 1, 2].map((i) => {
      const [x, , z] = triangle(i)
      const r = Math.sqrt(8) / 3
      return [x * r, -1 / 3, z * r] as Point
    }),
    up,
  ],
  5: [up, down, triangle(0), triangle(1), triangle(2)],
  6: [left, right, [0, 0, 1], [0, 0, -1], up, down],
}
export function totalDomains(bonds: number, pairs: number) {
  if (
    !Number.isInteger(bonds) ||
    !Number.isInteger(pairs) ||
    bonds < 2 ||
    pairs < 0 ||
    bonds + pairs > 6
  )
    throw new RangeError('Outside the VSEPR chart')
  return (bonds + pairs) as Count
}
export const anglesText = (angles: readonly number[]) => angles.map((n) => n + '°').join(', ')
export const bondPair = (b: number, l: number) =>
  b + ' bonding domains and ' + l + ' lone pair' + (l === 1 ? '' : 's')
export const sub = (n: number) => '₀₁₂₃₄₅₆'[n]
export const axe = (bonds: number, pairs: number) =>
  'AX' + sub(bonds) + (pairs ? 'E' + (pairs > 1 ? sub(pairs) : '') : '')
export const keyFor = (total: Count, pairs: number) => total + '-' + pairs
export type Example = { formula: string; lewis: string }
export interface Geometry {
  id: string
  total: Count
  bonds: number
  pairs: number
  name: Shape
  chartName: string
  chartAngles: ChartAngle[]
  electron: ElectronGeometry
  axe: string
  ideal: readonly number[]
  angles: number[]
  note: string
  why: string
  examples: Example[]
}
function geometry(
  bonds: number,
  pairs: number,
  name: Shape,
  chartAngles: ChartAngle[],
  angles: number[],
  note: string,
  why: string,
  examples: [string, string][] = [],
): Geometry {
  const total = totalDomains(bonds, pairs)
  return {
    id: keyFor(total, pairs),
    total,
    bonds,
    pairs,
    name,
    chartName: name === 'Bent' ? 'Bent or Angular' : name === 'Seesaw' ? 'Sawhorse or Seesaw' : name,
    chartAngles,
    axe: axe(bonds, pairs),
    electron: domains[total].name,
    ideal: domains[total].angles,
    angles,
    note,
    why,
    examples: examples.map(([formula, lewis]) => ({ formula, lewis })),
  }
}
export const chart: Geometry[] = [
  geometry(
    2,
    0,
    'Linear',
    ['180°'],
    [180],
    '180° in CO₂. Both double bonds count as one domain each.',
    'Two domains are farthest apart on opposite sides of the central atom.',
    [
      ['CO₂', 'O=C=O. Carbon has no lone pairs. Each double bond counts as one domain.'],
      ['BeCl₂', 'Cl–Be–Cl. The isolated gas-phase monomer has no lone pairs on Be.'],
    ],
  ),
  geometry(
    3,
    0,
    'Trigonal Planar',
    ['120°'],
    [120],
    '120° in BF₃.',
    'Three equal domains spread out in one plane, forming a triangle around the central atom.',
    [['BF₃', 'B forms three single B–F bonds. It has an incomplete octet and no lone pairs.']],
  ),
  geometry(
    2,
    1,
    'Bent',
    ['<120°'],
    [120],
    'Often below 120°. SO₂ is close to 119°.',
    'One corner of a planar triangle holds a lone pair. The two bond directions form a bent shape.',
    [
      [
        'SO₂',
        'Two S–O bonding regions and one lone pair on S. Resonance does not change the domain count.',
      ],
    ],
  ),
  geometry(
    4,
    0,
    'Tetrahedral',
    ['109°'],
    [109.5],
    'About 109.5° in CH₄.',
    'Four bonds point toward the vertices of a tetrahedron. Every pair of bond directions makes the same angle.',
    [['CH₄', 'Carbon has four single C–H bonds and no lone pairs.']],
  ),
  geometry(
    3,
    1,
    'Trigonal Pyramid',
    ['<109°'],
    [109.5],
    'About 107° in NH₃. A lone pair compresses the H–N–H angles.',
    'A lone pair occupies one tetrahedral site. The three bonded atoms form a triangular base below the central atom.',
    [['NH₃', 'Three N–H bonds use six electrons. The remaining two form one lone pair on N.']],
  ),
  geometry(
    2,
    2,
    'Bent',
    ['≪109°'],
    [109.5],
    'About 104.5° in H₂O. Two lone pairs compress the H–O–H angle.',
    'Two lone pairs occupy two tetrahedral sites. The bonds at the other two sites form a bent shape.',
    [['H₂O', 'H–O–H. Oxygen retains four nonbonding electrons, grouped into two pairs.']],
  ),
  geometry(
    5,
    0,
    'Trigonal Bipyramid',
    ['90°', '120°'],
    [90, 120, 180],
    '90° between axial and equatorial sites, 120° in the equatorial plane and 180° across the axis.',
    'Three equatorial bonds form a triangle. Two axial bonds point above and below its plane.',
    [['PCl₅', 'The gas-phase molecule has five single P–Cl bonds and no lone pairs on P.']],
  ),
  geometry(
    4,
    1,
    'Seesaw',
    ['<90°', '<120°'],
    [90, 120, 180],
    'In SF₄ the axial–equatorial, equatorial–equatorial and axial–axial angles are smaller than their ideal values.',
    'A lone pair takes an equatorial site to have only two 90° neighbours. Two axial and two equatorial bonds remain.',
    [['SF₄', 'S forms four single bonds to F. Two electrons remain on S as a lone pair.']],
  ),
  geometry(
    3,
    2,
    'T-shape',
    ['<90°'],
    [90, 180],
    'In ClF₃ the bond angles are slightly below 90° and 180°.',
    'Two lone pairs take equatorial sites, leaving one equatorial bond and two opposing axial bonds.',
    [['ClF₃', 'Three single Cl–F bonds leave four nonbonding electrons on the central Cl.']],
  ),
  geometry(
    2,
    3,
    'Linear',
    ['180°'],
    [180],
    '180° in XeF₂. Only the two axial bonds contribute to the bond angle.',
    'Three lone pairs fill the equatorial plane. The two atoms lie on opposite ends of the axis.',
    [['XeF₂', 'F–Xe–F. Six nonbonding electrons on Xe make three lone pairs.']],
  ),
  geometry(
    6,
    0,
    'Octahedral',
    ['90°'],
    [90, 180],
    '90° between adjacent bonds and 180° between opposite bonds in SF₆.',
    'Six bonds form three perpendicular axes. Four atoms form a square with two more above and below it.',
    [['SF₆', 'The central sulfur has six single S–F bonds and no lone pairs.']],
  ),
  geometry(
    5,
    1,
    'Square Pyramid',
    ['<90°'],
    [90, 180],
    'In BrF₅ the apex-to-base angles are about 85°. The lone pair pushes the base bonds toward the apex.',
    'One site of an octahedron holds a lone pair. Four bonds form a square base and a fifth points to the apex.',
    [['BrF₅', 'Five single bonds to F leave two nonbonding electrons on Br.']],
  ),
  geometry(
    4,
    2,
    'Square Planar',
    ['90°'],
    [90, 180],
    '90° and 180° in XeF₄. Opposing lone pairs balance each other.',
    'Two lone pairs minimize mutual repulsion by taking opposite sites. The four remaining atoms form a square.',
    [['XeF₄', 'Xe has four single Xe–F bonds and four nonbonding electrons.']],
  ),
  geometry(
    3,
    3,
    'T-shape',
    ['<90°'],
    [90, 180],
    'The chart marks the T corner as <90°. The ideal octahedral directions are 90° and 180° apart.',
    'Two lone pairs sit opposite each other and a third takes another site. A trans pair of bonds and one perpendicular bond make a T.',
  ),
  geometry(
    2,
    4,
    'Linear',
    ['180°'],
    [180],
    '180° in the idealized chart.',
    'Four lone pairs fill a square plane and the two remaining bonds point in opposite directions.',
  ),
]
export const chartAnglesText = (g: Geometry) => g.chartAngles.join(', ')
export const chartExplanation = (g: Geometry) =>
  g.axe + ' · ' + g.chartName + ' · ' + chartAnglesText(g) + ' on the chart. ' + g.note
export const byId = Object.fromEntries(chart.map((g) => [g.id, g]))
export const row = (n: Count) => chart.filter((g) => g.total === n)
export const shapes = [...new Set(chart.map((g) => g.name))]
export const electronNames = counts.map((n) => domains[n].name)
export const describe = (g: Geometry) =>
  g.bonds + ' + ' + g.pairs + ' = ' + g.total + ' domains (' + g.electron.toLowerCase() + '). ' + g.why
export function sites(g: Geometry): Site[] {
  return positions[g.total].map((_, i) => (i < g.bonds ? 'bond' : 'lone'))
}
export function validBuild(g: Geometry, layout: Site[]) {
  if (
    layout.length !== g.total ||
    layout.includes('empty') ||
    layout.filter((s) => s === 'bond').length !== g.bonds
  )
    return false
  if (g.total === 5) return layout[0] === 'bond' && layout[1] === 'bond'
  if (g.total === 6) {
    const opposite = [0, 2, 4].filter((i) => layout[i] === 'lone' && layout[i + 1] === 'lone').length
    return opposite === Math.floor(g.pairs / 2)
  }
  return true
}
