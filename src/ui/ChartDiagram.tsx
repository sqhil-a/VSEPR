import { chartAnglesText, type Geometry } from '../core/chemistry'

import { drawings, point } from '../core/projection'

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
                <path fill="currentColor" d="M9 0 L29 -4.3 L29 4.3 Z" />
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
