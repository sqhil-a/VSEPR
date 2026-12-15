import { useRef, useState, type PointerEvent } from 'react'
import { describe, nearest, normalize, where, type Mark, type Grade } from '../core/drawing'
import { point } from '../core/projection'
import { Center, Ray } from '../ui/Sketch'

export function localPoint(e: PointerEvent<SVGSVGElement>) {
  const matrix = e.currentTarget.getScreenCTM()!
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
}

type PadProps = {
  marks: Mark[]
  guides: Mark[]
  markAt: ((angle: number) => Mark) | null
  place: (angle: number, erase?: boolean) => void
  next?: Mark
  result?: Grade
  locked: boolean
}

export function DrawingPad({ marks, guides, markAt, place, next, result, locked }: PadProps) {
  const pointer = useRef<number | null>(null)
  const [preview, show] = useState<number>()
  const [cursor, aim] = useState<number>()
  const sites = guides.length ? guides : (result?.sites.map((s) => s.expected) ?? [])
  const choice = cursor ?? next?.angle ?? sites[0]?.angle ?? 270
  const [focused, focus] = useState(false)
  const snap = (a: number) =>
    guides.length
      ? nearest(guides, a)!.angle
      : (nearest(marks, a, 14)?.angle ?? normalize(Math.round(a)))
  const active = locked ? undefined : (preview ?? (focused ? snap(choice) : undefined))
  const angleAt = (e: PointerEvent<SVGSVGElement>) => {
    const { x, y } = localPoint(e)
    if (Math.hypot(x, y) < 35) return
    return snap((Math.atan2(y, x) * 180) / Math.PI)
  }
  const cancel = () => {
    pointer.current = null
    show(undefined)
  }
  function move(delta: number) {
    if (guides.length) {
      const sorted = guides.map((m) => m.angle).sort((a, b) => a - b)
      aim(sorted[(sorted.indexOf(choice) + delta + sorted.length) % sorted.length])
    } else aim(normalize(choice + delta * 5))
  }
  const cursorMark = nearest(marks, choice, 14)
  return (
    <>
      <svg
        viewBox="-152 -152 304 304"
        role="application"
        aria-label="Drawing pad"
        aria-describedby="pad-keys"
        tabIndex={locked ? -1 : 0}
        className="drawing-pad"
        onFocus={(e) => focus(e.target.matches(':focus-visible'))}
        onBlur={() => focus(false)}
        onKeyDown={(e) => {
          if (locked || e.altKey || e.ctrlKey || e.metaKey) return
          if (
            ![
              'ArrowLeft',
              'ArrowRight',
              'ArrowUp',
              'ArrowDown',
              'Enter',
              ' ',
              'Delete',
              'Backspace',
            ].includes(e.key)
          )
            return
          e.preventDefault()
          focus(true)
          if (e.key.startsWith('Arrow')) move(e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1)
          else {
            place(snap(choice), ['Delete', 'Backspace'].includes(e.key))
            if (next) aim(undefined)
          }
        }}
        onPointerDown={(e) => {
          if (locked || e.button !== 0 || pointer.current !== null) return
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          pointer.current = e.pointerId
          focus(false)
          show(angleAt(e))
        }}
        onPointerMove={(e) => {
          if (pointer.current === e.pointerId) show(angleAt(e))
        }}
        onPointerUp={(e) => {
          if (pointer.current !== e.pointerId) return
          const angle = angleAt(e)
          cancel()
          if (angle !== undefined && !locked) place(angle)
        }}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
      >
        {!locked &&
          sites.map((m) => {
            const filled = marks.some((n) => n.angle === m.angle)
            const row = result?.sites.find((s) => s.expected.angle === m.angle)
            if (filled || row?.actual) return null
            const [x, y] = point(m.angle, 124)
            const hot = m.angle === next?.angle
            return (
              <g
                key={m.angle}
                className={'draw-guide' + (hot ? ' current' : '')}
                data-site-angle={m.angle}
              >
                <path
                  d={'M' + point(m.angle, 23) + 'L' + point(m.angle, 101)}
                  strokeDasharray="3 6"
                  strokeWidth="1.5"
                  stroke="currentColor"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={18}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="currentColor"
                  fillOpacity={hot ? 0.13 : 0.04}
                />
                <circle cx={x} cy={y} r={hot ? 4 : 2.5} fill="currentColor" />
              </g>
            )
          })}
        {marks.map((m) => {
          const wrong =
            m.angle === next?.angle || (result && !result.sites.some((s) => s.actual === m && s.ok))
          const [x, y] = point(m.angle, 124)
          return (
            <g
              key={m.angle}
              style={{ color: wrong ? 'var(--red)' : locked ? 'var(--mint)' : undefined }}
              opacity={active === m.angle ? 0.24 : 1}
            >
              {wrong && (
                <circle
                  cx={x}
                  cy={y}
                  r={19}
                  stroke="currentColor"
                  fill="currentColor"
                  fillOpacity=".07"
                />
              )}
              <Ray mark={m} />
            </g>
          )
        })}
        {active !== undefined && (
          <g color={markAt ? 'var(--mint)' : 'var(--red)'} opacity={preview === undefined ? 0.65 : 0.95}>
            {markAt && <Ray mark={markAt(active)} />}
            <circle
              cx={point(active, 124)[0]}
              cy={point(active, 124)[1]}
              r={21}
              fill="none"
              stroke="currentColor"
              strokeDasharray="3 3"
              strokeWidth={2}
            />
          </g>
        )}
        <Center />
      </svg>
      <small id="pad-keys" className="visually-hidden">
        Arrow keys aim. Space draws. Delete erases. Keys 1 to 3 choose the stroke. X selects an atom and
        L a lone pair.
      </small>
      {focused && !locked && (
        <small className="pad-aim" aria-live="polite">
          {where(choice)} · {choice}° · {cursorMark ? describe(cursorMark) : 'Empty'} · ← → aim · Space
          draws
        </small>
      )}
    </>
  )
}
