import { useState, useRef, type PointerEvent } from 'react'
import { ArrowRight, RotateCcw, ArrowLeftRight } from 'lucide-react'
import { Modal } from '../ui/common'
import { depths, tools, type Depth } from '../core/drawing'
import { StrokeIcon } from '../ui/Sketch'
import { localPoint } from './DrawingPad'

type Segment = [number, number, number, number]
const lessons: Record<Depth, { text: string; strokes: Segment[]; steps: string[] }> = {
  front: {
    text: 'The bond comes toward you. The thin tip sits next to E and the broad end sits next to X.',
    strokes: [
      [70, 92, 250, 54],
      [70, 92, 250, 130],
      [250, 54, 250, 130],
    ],
    steps: [
      'Start beside E. Draw the upper edge out toward X.',
      'From the same tip, draw the lower edge.',
      'Join the two ends with a short line.',
      'Tap inside the triangle to shade it solid.',
    ],
  },
  back: {
    text: 'The bond recedes behind the page. Draw separate crossbars that grow longer as you move away from E.',
    strokes: Array.from(
      { length: 6 },
      (_, i) => [78 + 34 * i, 92 - (6 + 6.4 * i), 78 + 34 * i, 92 + (6 + 6.4 * i)] as Segment,
    ),
    steps: [
      'Start with a short crossbar near E.',
      'Draw a slightly longer one, parallel to the first.',
      'Leave a gap between strokes.',
      'Keep the crossbars at right angles to the bond.',
      'Make the next one longer again.',
      'Finish with the widest crossbar nearest X.',
    ],
  },
  line: {
    text: 'Both atoms lie in the page. Use one even stroke and leave a little space at each letter.',
    strokes: [[70, 92, 250, 92]],
    steps: ['Draw a single line from E toward X.'],
  },
}
type XY = { x: number; y: number }
function follows(path: XY[], [x, y, u, v]: Segment) {
  const near = (p: XY, a: number, b: number) => Math.hypot(p.x - a, p.y - b) < 21
  const first = path[0],
    last = path[path.length - 1]
  if (!(near(first, x, y) && near(last, u, v)) && !(near(last, x, y) && near(first, u, v))) return false
  const size = Math.hypot(u - x, v - y)
  if (Math.hypot(first.x - last.x, first.y - last.y) < size * 0.45) return false
  return path.every((p) => Math.abs((p.y - y) * (u - x) - (p.x - x) * (v - y)) / size < 16)
}
// Rotate a single bond and the page around their common horizontal axis.
// The dotted segment connects X to its projection on the paper.
function DepthView({ depth, tilt, flipped }: { depth: Depth; tilt: number; flipped: boolean }) {
  const rad = (tilt * Math.PI) / 180
  const offset = depth === 'line' ? 0 : depth === 'front' ? 1 : -1
  const height = 92 - offset * 66 * Math.sin(rad)
  const left = flipped ? 245 : 75,
    right = 320 - left
  const edge = 67 * Math.cos(rad)
  const plane = (
    <g>
      <rect
        x="18"
        y={92 - edge}
        width="284"
        height={2 * edge}
        rx="4"
        stroke="#6c807b"
        fill="#394946"
        fillOpacity=".55"
      />
      <path d={'M' + left + ' 92H' + right} stroke="var(--mint)" strokeWidth="2" strokeDasharray="4 4" />
      <text
        x="160"
        y={offset < 0 ? 78 - edge : 113 + edge}
        textAnchor="middle"
        fill="var(--dim)"
        fontSize="12"
      >
        Page
      </text>
    </g>
  )
  const bond = (
    <g>
      <path
        d={'M' + left + ' 92L' + right + ' ' + height}
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d={'M' + right + ' 92V' + height}
        stroke="var(--mint)"
        strokeDasharray="3 3"
        strokeWidth="1.5"
      />
      <circle cx={right} cy={height} r="15" fill="currentColor" />
      <text x={right} y={height + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--bg)">
        X
      </text>
    </g>
  )
  return (
    <svg
      className="trace paper depth-view"
      viewBox="0 0 320 184"
      aria-label={'Tilted page · ' + tools[depth][1]}
      role="img"
    >
      {offset < 0 ? bond : plane}
      {offset < 0 ? plane : bond}
      <circle cx={left} cy="92" r="15" fill="var(--mint)" />
      <text x={left} y="97" textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--bg)">
        E
      </text>
    </svg>
  )
}

export function WedgeLesson({ close }: { close: () => void }) {
  const [depth, choose] = useState<Depth>('front')
  const [step, advance] = useState(0)
  const [tilt, setTilt] = useState(0)
  const [flipped, flip] = useState(false)
  const [error, say] = useState('')
  const [path, draw] = useState<XY[]>([])
  const pen = useRef<number | null>(null)
  const { text, strokes, steps } = lessons[depth]
  const done = step === steps.length
  const shade = depth === 'front' && step === 3
  const next = depth === 'front' ? 'back' : depth === 'back' ? 'line' : null
  const pt = (e: PointerEvent<SVGSVGElement>) => {
    const { x, y } = localPoint(e)
    return { x: flipped ? 320 - x : x, y }
  }
  function clear() {
    draw([])
    pen.current = null
  }
  function go(i: number) {
    setTilt(0)
    clear()
    say('')
    advance(i)
  }
  function start(d: Depth) {
    choose(d)
    go(0)
    setTilt(tilt)
  }
  return (
    <Modal title="Wedge lesson" close={close}>
      <section className="lesson inset">
        <div className="segments" role="group" aria-label="Practice stroke">
          {depths.map((d) => (
            <button key={d} aria-pressed={depth === d} onClick={() => start(d)}>
              <StrokeIcon depth={d} />
              {tools[d][0]}
            </button>
          ))}
        </div>
        <p>{text}</p>
        {tilt ? (
          <DepthView tilt={tilt} depth={depth} flipped={flipped} />
        ) : (
          <svg
            role="img"
            aria-label={'Trace ' + tools[depth][0]}
            viewBox="0 0 320 184"
            className="trace paper"
            onPointerDown={(e) => {
              if (done || pen.current !== null || e.button !== 0) return
              e.preventDefault()
              pen.current = e.pointerId
              e.currentTarget.setPointerCapture(e.pointerId)
              say('')
              draw([pt(e)])
            }}
            onPointerMove={(e) => {
              if (pen.current === e.pointerId) {
                const xy = pt(e)
                draw((p) => [...p, xy])
              }
            }}
            onPointerUp={(e) => {
              if (pen.current !== e.pointerId) return
              const end = pt(e)
              if (
                shade
                  ? end.x >= 70 && end.x <= 250 && Math.abs(end.y - 92) <= ((end.x - 70) * 38) / 180
                  : follows([...path, end], strokes[step])
              )
                go(step + 1)
              else {
                clear()
                say(
                  shade
                    ? 'Tap near the wide end, inside the outline.'
                    : 'Trace the highlighted stroke from one dot to the other.',
                )
              }
            }}
            onPointerCancel={clear}
            onLostPointerCapture={clear}
          >
            <g textAnchor="middle" fill="currentColor" fontSize="25" fontWeight="560">
              <text x={flipped ? 283 : 37} y="101" fill="var(--mint)">
                E
              </text>
              <text x={flipped ? 37 : 283} y="101">
                X
              </text>
            </g>
            <g transform={flipped ? 'translate(320 0) scale(-1 1)' : undefined}>
              {(shade || done) && depth === 'front' && (
                <path
                  d="M70 92 L250 54V130Z"
                  opacity={done ? 1 : 0.2}
                  fill={done ? 'currentColor' : 'var(--mint)'}
                />
              )}
              {strokes.map(([x, y, u, v], i) => (
                <g key={i}>
                  <path
                    d={'M' + x + ' ' + y + 'L' + u + ' ' + v}
                    stroke={step === i ? 'var(--mint)' : 'currentColor'}
                    strokeWidth={i < step ? (depth === 'back' ? 4 : 2.7) : 1.8}
                    strokeDasharray={i < step ? undefined : '4 4'}
                    opacity={i > step ? 0.25 : 1}
                  />
                  {i === step && (
                    <g fill="var(--mint)">
                      <circle cx={x} cy={y} r={4} />
                      <circle cx={u} cy={v} r={4} />
                    </g>
                  )}
                </g>
              ))}
              <polyline
                points={path.map((p) => p.x + ',' + p.y).join(' ')}
                fill="none"
                stroke="var(--mint)"
                strokeWidth="3.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          </svg>
        )}
        <div className="row tilt">
          <label htmlFor="page-tilt">Tilt page</label>
          <input
            id="page-tilt"
            type="range"
            min={0}
            max={90}
            step={1}
            value={tilt}
            onChange={(e) => setTilt(+e.target.value)}
          />
          {tilt ? (
            <span className="mint">{tilt}°</span>
          ) : (
            <button className="text mint" onClick={() => setTilt(90)}>
              Side view
            </button>
          )}
        </div>
        {tilt ? (
          <p aria-live="polite">
            {depth === 'line'
              ? 'X and E both stay in the page.'
              : depth === 'front'
                ? 'X sits in front of the page, toward you. On paper, fill the wedge.'
                : 'X sits behind the page, away from you. On paper, use dashes.'}
          </p>
        ) : (
          <>
            <div className="row trace-status">
              <span className="mint">
                {done ? 'Complete' : 'Step ' + (step + 1) + ' of ' + steps.length}
              </span>
              <button
                className="text"
                onClick={() => {
                  flip(!flipped)
                  go(0)
                }}
              >
                <ArrowLeftRight />
                Flip
              </button>
              <button className="text" onClick={() => go(0)}>
                <RotateCcw />
                Reset
              </button>
            </div>
            <p aria-live="polite">
              {error ||
                steps[step] ||
                (depth === 'back'
                  ? 'The gaps stay open. Leave the triangle edges out.'
                  : depth === 'front'
                    ? 'The filled wedge widens toward the viewer.'
                    : 'Use this line for every bond in a trigonal planar drawing.')}
            </p>
          </>
        )}
      </section>
      <footer className="modal-footer">
        <button className="text" onClick={close}>
          Back to diagram
        </button>
        {tilt ? (
          <button className="primary" onClick={() => setTilt(0)}>
            Trace stroke
          </button>
        ) : !done ? (
          <button className="secondary" onClick={() => go(step + 1)}>
            {shade ? 'Show shading' : 'Show stroke'}
          </button>
        ) : (
          <button className="primary" onClick={() => (next ? start(next) : close())}>
            {next ? tools[next][0] : 'Done'} <ArrowRight />
          </button>
        )}
      </footer>
    </Modal>
  )
}
