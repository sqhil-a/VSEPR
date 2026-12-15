import { nameMark, type Depth, type Mark } from '../core/drawing'
import { point } from '../core/projection'

export function Stroke({ depth }: { depth: Depth }) {
  if (depth === 'line')
    return <path d="M20 0H101" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  if (depth === 'front') return <path d="M18 0L101 -12V12Z" fill="currentColor" />
  return (
    <g stroke="currentColor" strokeWidth="3.4">
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={'M' + (21 + i * 9.7) + ' ' + (-1.6 - i * 1.3) + 'v' + (3.2 + i * 2.6)} />
      ))}
    </g>
  )
}

export function StrokeIcon({ depth }: { depth: Depth }) {
  return (
    <svg viewBox="14 -18 92 36" width="49" aria-hidden="true" className="stroke-icon">
      <Stroke depth={depth} />
    </svg>
  )
}

export function Center() {
  return (
    <text x="0" y="9" fontSize="27" fill="var(--mint)" textAnchor="middle" fontWeight="580">
      E
    </text>
  )
}
export function Ray({ mark }: { mark: Mark }) {
  const [x, y] = point(mark.angle, 124)
  return (
    <g data-depth={mark.depth} data-end={mark.end}>
      <g transform={'rotate(' + mark.angle + ')'}>
        <Stroke depth={mark.depth} />
        {mark.end === 'pair' && (
          <g fill="currentColor">
            <circle cx={124} cy={-6} r={4.3} />
            <circle cx={124} cy={6} r={4.3} />
          </g>
        )}
      </g>
      {mark.end === 'atom' && (
        <text x={x} y={y + 8} textAnchor="middle" fontSize="23" fontWeight="500" fill="currentColor">
          X
        </text>
      )}
    </g>
  )
}
export function Sketch({ marks }: { marks: Mark[] }) {
  return (
    <svg
      className="sketch"
      viewBox="-150 -150 300 300"
      role="img"
      aria-label={marks.map(nameMark).join(', ') || 'Empty diagram'}
    >
      {marks.map((m) => (
        <Ray key={m.angle} mark={m} />
      ))}
      <Center />
    </svg>
  )
}
