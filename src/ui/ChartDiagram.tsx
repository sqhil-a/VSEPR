import { chartAnglesText, type Geometry } from '../core/chemistry'

// Projected directions on the worksheet, in clockwise degrees from the right.
// List bonded sites first and lone pairs last, just like the 3D coordinate data.
// Arcs refer to the particular bonds annotated in this projection.
type Direction = [number, ('front' | 'back')?]
type Arc = [start: number, end: number, labelX: number, labelY: number, index?: number]
type Sketch = { sites: Direction[]; arcs: Arc[] }
const top: Direction = [-90],
  bottom: Direction = [90],
  right: Direction = [0]
const behind: Direction = [204, 'back'],
  toward: Direction = [156, 'front']
const square: Direction[] = [behind, [336, 'back'], [24, 'front'], toward]
const base5: Direction[] = [top, bottom, right, behind, toward]
const base6: Direction[] = [top, bottom, ...square]
const lower: Arc = [30, 150, 0, 32]
const across: Arc = [-90, 90, 43, -19]
const upper: Arc = [-90, 0, 40, -22]
const side: [number, number, number, number] = [156, 204, -56, 0]
const drawings: Record<string, Sketch> = {
  '2-0': { sites: [[180], right], arcs: [[180, 360, 29, -24]] },
  '3-0': { sites: [top, [30], [150]], arcs: [[-90, 30, 42, -12]] },
  '3-1': { sites: [[30], [150], top], arcs: [lower] },
  '4-0': { sites: [top, [195, 'back'], [135, 'front'], [20]], arcs: [[-90, 20, 41, -15]] },
  '4-1': { sites: [[195, 'back'], [135, 'front'], [25], top], arcs: [[25, 135, 10, 34]] },
  '4-2': { sites: [[30], [150], [235, 'back'], [290, 'front']], arcs: [lower] },
  '5-0': { sites: base5, arcs: [upper, [...side, 1]] },
  '5-1': {
    sites: [top, bottom, behind, toward, right],
    arcs: [
      [204, 270, -38, -32],
      [...side, 1],
    ],
  },
  '5-2': { sites: base5, arcs: [upper] },
  '5-3': { sites: base5, arcs: [across] },
  '6-0': { sites: base6, arcs: [[-90, -24, 31, -33]] },
  '6-1': { sites: [top, ...square, bottom], arcs: [[-90, -24, 31, -33], side] },
  '6-2': { sites: [...square, top, bottom], arcs: [side] },
  '6-3': {
    sites: [top, bottom, [24, 'front'], behind, toward, [336, 'back']],
    arcs: [[24, 90, 31, 33]],
  },
  '6-4': { sites: base6, arcs: [[-90, 90, 34, -33]] },
}
const point = (degrees: number, r: number) => {
  const a = (degrees * Math.PI) / 180
  return [r * Math.cos(a), r * Math.sin(a)]
}
export function ChartDiagram({ g }: { g: Geometry }) {
  const { sites, arcs } = drawings[g.id]
  return (
    <svg
      className="chart-diagram"
      role="img"
      viewBox="-80 -46 160 92"
      aria-label={
        g.bonds + ' bonded atoms, ' + g.pairs + ' lone pairs. Chart angles ' + chartAnglesText(g)
      }
    >
      {sites.map(([a, depth], i) => {
        const lone = i >= g.bonds
        const [x, y] = point(a, 36)
        return (
          <g key={i} data-site={lone ? 'pair' : 'atom'}>
            <g transform={'rotate(' + a + ')'} stroke="currentColor" fill="none" strokeWidth="1.45">
              {depth === 'front' ? (
                <path d="M9 0 L29 -4.3 L29 4.3 Z" />
              ) : depth === 'back' ? (
                [0, 1, 2, 3, 4, 5].map((j) => (
                  <path
                    key={j}
                    d={'M' + (10 + 3.5 * j) + ' ' + (-0.9 - 0.7 * j) + 'v' + (1.8 + 1.4 * j)}
                  />
                ))
              ) : (
                <path d="M9 0H29" />
              )}
              {lone && (
                <g fill="var(--mint)" stroke="none">
                  <circle cx="36" cy="-3.3" r="2.45" />
                  <circle cx="36" cy="3.3" r="2.45" />
                </g>
              )}
            </g>
            {!lone && (
              <text x={x} y={y + 4.4}>
                X
              </text>
            )}
          </g>
        )
      })}
      <text y="4.4" fill="var(--mint)">
        E
      </text>
      {arcs.map(([start, end, x, y, index = 0], i) => {
        const radius = end - start === 180 ? 23 : 18
        return (
          <g key={i} fill="var(--mint)">
            <path
              d={
                'M' +
                point(start, radius) +
                ' A' +
                radius +
                ' ' +
                radius +
                ' 0 0 1 ' +
                point(end, radius)
              }
              stroke="currentColor"
              strokeWidth="1.3"
              fill="none"
              opacity=".8"
            />
            <text x={x} y={y + 4} className="angle-mark">
              {g.chartAngles[index]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
