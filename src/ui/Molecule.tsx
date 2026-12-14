import { useEffect, useId, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Quaternion, Vector3, Euler } from 'three'
import { positions, sites, type Geometry, type Site, type Count } from '../core/chemistry'

type Props = {
  g: Geometry
  showPairs?: boolean
  cage?: boolean
  angles?: boolean
  labels?: boolean
  rotate?: boolean
  flat?: boolean
  mini?: boolean
  hero?: boolean
  layout?: Site[]
  place?: (i: number) => void
  variation?: number
  reset?: number
  animate?: boolean
}
const base: Record<Count, number[]> = {
  2: [0, 0.24, -0.18],
  3: [0.16, 0.1, 0],
  4: [0.52, 0.34, -0.34],
  5: [0.46, 0.09, 0.07],
  6: [0.58, 0.78, -0.09],
}
function initial(total: Count, variation: number, flat: boolean) {
  const [x, y, z] = base[total]
  return new Quaternion().setFromEuler(
    new Euler(
      flat ? (total > 3 ? x : 0) : x + variation * 0.13,
      flat ? (total > 3 ? y : 0) : y + variation * 0.37,
      flat ? 0 : z + variation * 0.55,
      'ZXY',
    ),
  )
}
type Site3D = { p: Vector3; v: Vector3; i: number; site: Site }
const dotAngle = (a: Vector3, b: Vector3) => Math.round((10 * a.angleTo(b) * 180) / Math.PI) / 10
const colors = [
  ['#effef9', '#b0f6df', '#6ad9b7', '#39a487', '#1c6555', '#448873'],
  ['#ffffff', '#fafbfc', '#d7dbe0', '#a6abb3', '#686e78', '#929aa0'],
]
function Paint({ id }: { id: string }) {
  return (
    <defs>
      {colors.map((c, n) => (
        <radialGradient key={n} id={id + n} cx=".33" cy=".22" r=".81" fx=".33" fy=".22">
          {['0%', '17%', '50%', '76%', '94%', '100%'].map((offset, i) => (
            <stop key={i} offset={offset} stopColor={c[i]} />
          ))}
        </radialGradient>
      ))}
      <radialGradient id={id + 'shine'} cx="0.34" cy=".22" r=".36">
        <stop stopColor="#fff" stopOpacity=".48" />
        <stop offset=".48" stopColor="#fff" stopOpacity=".09" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={id + 'stick'} x2="0" y2="1">
        {['#4d5559', '#858f96', '#d2d9df', '#adb5bb', '#717a84', '#41474e', '#737d83'].map(
          (color, i) => (
            <stop key={i} offset={i / 6} stopColor={color} />
          ),
        )}
      </linearGradient>
      <linearGradient id={id + 'shade'}>
        <stop stopColor="#050b0e" stopOpacity=".62" />
        <stop offset=".18" stopColor="#071415" stopOpacity=".55" />
        <stop offset=".42" stopColor="#111" stopOpacity="0" />
        <stop offset=".7" stopColor="#111" stopOpacity="0" />
        <stop offset="1" stopColor="#0a1012" stopOpacity=".58" />
      </linearGradient>
      <radialGradient id={id + 'pair'} cy=".4">
        <stop stopColor="#aaffdf" stopOpacity=".27" />
        <stop offset="1" stopColor="#82e2c6" stopOpacity=".1" />
      </radialGradient>
    </defs>
  )
}
function AngleArcs({ visible, hero, mask }: { visible: Site3D[]; hero: boolean; mask: string }) {
  const atoms = visible.filter((a) => a.site === 'bond')
  const obstacles = visible.map(({ p, site }) => ({
    x: p.x * (site === 'bond' ? 88 : 65),
    y: -p.y * (site === 'bond' ? 88 : 65),
  }))
  obstacles.push({ x: 0, y: 0 })
  const all = atoms.flatMap((a, i) =>
    atoms.slice(i + 1).map((b) => ({ a, b, angle: dotAngle(a.v, b.v) })),
  )
  // Pick the least foreshortened representative for each distinct angle.
  const best = new Map<number, (typeof all)[number]>()
  function weight({ a, b }: (typeof all)[number]) {
    return Math.abs(a.p.clone().cross(b.p).z) + 0.2 * (a.p.z + b.p.z)
  }
  for (const item of all) {
    if (!best.has(item.angle) || weight(item) > weight(best.get(item.angle)!)) best.set(item.angle, item)
  }
  return (
    <g>
      {[...best.values()].slice(0, hero ? 1 : 3).map(({ a, b, angle }) => {
        const axis = a.p.clone().cross(b.p).normalize()
        if (angle === 180)
          axis
            .copy(a.p)
            .cross(new Vector3(-a.p.y, a.p.x, 0))
            .normalize()
        const arc = (t: number) => a.p.clone().applyAxisAngle(axis, (t * angle * Math.PI) / 180)
        const r = angle === 180 ? (best.size > 1 ? 60 : 64) : angle === 90 ? 39 : 46
        const points = Array.from({ length: 41 }, (_, k) => {
          const v = arc(k / 40)
          return [v.x * r, -v.y * r].join(',')
        })
        // Project a label near the arc, avoiding atoms and earlier labels.
        const candidates = [0.5, 0.4, 0.6, 0.3, 0.7].flatMap((t) => {
          const mid = arc(t)
          return [r + 17, r + 30, r + 47].map((radius) => {
            const x = mid.x * radius,
              y = -mid.y * radius
            const center = x + (x > 22 ? 12 : x < -22 ? -12 : 0)
            const space = Math.min(...obstacles.map((o) => Math.hypot((o.x - center) * 0.82, o.y - y)))
            return {
              x,
              y,
              center,
              cost: Math.max(0, 31 - space) * 6 + Math.abs(0.5 - t) * 50 + (radius - r - 17) * 0.24,
            }
          })
        })
        const { x, y, center } = candidates.sort((a, b) => a.cost - b.cost)[0]
        obstacles.push({ x: center, y })
        return (
          <g key={angle} fill="#97eacd">
            <polyline
              mask={mask}
              points={points.join(' ')}
              stroke="#8ee6c7"
              opacity=".88"
              strokeWidth="1.1"
              fill="none"
            />
            <text
              x={x}
              y={y + 3}
              textAnchor={x > 22 ? 'start' : x < -22 ? 'end' : 'middle'}
              fontSize={hero ? 11 : 10}
              fontWeight="500"
              stroke="#191c1d"
              strokeWidth="3"
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              {angle}°
            </text>
          </g>
        )
      })}
    </g>
  )
}
export function Molecule({
  g,
  showPairs = true,
  cage = false,
  angles = false,
  labels = false,
  rotate = false,
  flat = false,
  mini = false,
  hero = false,
  layout,
  place,
  variation = 0,
  reset = 0,
  animate = false,
}: Props) {
  const id = useId().replace(/[^a-z0-9]/gi, '')
  const original = useMemo(() => initial(g.total, variation, flat), [g.total, variation, flat, reset])
  const [pose, setPose] = useState(original)
  const drag = useRef<{ x: number; y: number; d: number } | null>(null)
  useEffect(() => {
    setPose(original)
  }, [original])
  const turn = (x: number, y: number) =>
    setPose((p) =>
      new Quaternion()
        .setFromEuler(new Euler(y, x, 0))
        .multiply(p)
        .normalize(),
    )
  useEffect(() => {
    if (!rotate || flat) return
    let frame = 0,
      prev = performance.now()
    function tick(t: number) {
      if (!drag.current) turn(Math.min(50, t - prev) * 0.00042, 0)
      prev = t
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [rotate, flat])
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    d.x = e.clientX
    d.y = e.clientY
    d.d += Math.abs(dx) + Math.abs(dy)
    turn(dx * 0.012, dy * 0.012)
  }
  const items = (layout ?? sites(g)).map((site, i) => {
    const v = new Vector3(...positions[g.total][i])
    const p = v.clone().applyQuaternion(pose)
    return { p, v, i, site }
  })
  const R = mini ? 83 : hero ? 94 : 88
  const visible = items.filter(({ site }) => site !== 'lone' || showPairs)
  const sphere = (x: number, y: number, r: number, center = false) => (
    <g>
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={flat ? (center ? '#86e3c3' : '#dee3e6') : 'url(#' + id + (center ? 0 : 1) + ')'}
      />
      {!flat && <circle cx={x} cy={y} r={r} fill={'url(#' + id + 'shine)'} />}
      {labels && (
        <text x={x} y={y + 4} fontSize="13" fontWeight="600" fill="#152322" textAnchor="middle">
          {center ? 'A' : 'X'}
        </text>
      )}
    </g>
  )
  const layers: { depth: number; content: ReactNode; key: string }[] = []
  const centerRadius = mini ? 32 : hero ? 30 : 24
  layers.push({ key: 'center', depth: 0, content: sphere(0, 0, centerRadius, true) })
  for (const { p, site, i } of visible) {
    const k = flat || mini ? 1 : 1 + p.z * 0.12
    const x = p.x * R * k,
      y = -p.y * R * k
    const d = Math.hypot(x, y),
      rot = (Math.atan2(y, x) * 180) / Math.PI
    const rad = (mini ? 23 : hero ? 21.5 : 17.5) * k
    const l = site === 'lone'
    const w = mini ? 14 : hero ? 11 : 9
    if (site === 'bond') {
      const silhouette = Math.sqrt(Math.max(0, 1 - p.z * p.z))
      const start = p.z > 0 ? Math.max(0, centerRadius * silhouette - w * 0.38) : 0
      const length = Math.max(0, d - start - (p.z <= 0 ? Math.max(0, rad * silhouette - w * 0.4) : 0))
      const wedge = flat && Math.abs(p.z) > 0.3
      const end = d - rad + 1
      layers.push({
        depth: p.z * 0.4 - 0.001,
        key: 'b' + i,
        content: (
          <g transform={'rotate(' + rot + ')'}>
            {wedge ? (
              p.z > 0 ? (
                <path d={'M 20 0 L ' + end + ' -7 L ' + end + ' 7 Z'} fill="#dbdfe1" />
              ) : (
                Array.from({ length: 7 }, (_, i) => {
                  const x = 23 + ((end - 23) * i) / 6
                  return (
                    <line
                      key={i}
                      x1={x}
                      x2={x}
                      y1={-1 - i}
                      y2={1 + i}
                      strokeWidth={2}
                      stroke="#aeb5b9"
                    />
                  )
                })
              )
            ) : (
              <>
                <rect
                  x={start}
                  y={-w / 2}
                  width={length}
                  height={w}
                  rx={w / 2}
                  fill={flat ? '#a6adb2' : 'url(#' + id + 'stick)'}
                />
                {!flat && (
                  <rect
                    x={start}
                    y={-w / 2}
                    width={length}
                    height={w}
                    rx={w / 2}
                    fill={'url(#' + id + 'shade)'}
                  />
                )}
              </>
            )}
          </g>
        ),
      })
    }
    layers.push({
      depth: p.z,
      key: 's' + i,
      content: (
        <g
          role={place ? 'button' : undefined}
          tabIndex={place ? 0 : undefined}
          aria-label={
            place
              ? 'Position ' +
                (i + 1) +
                ', ' +
                site +
                (g.total === 5 ? (i < 2 ? ', axial' : ', equatorial') : '')
              : undefined
          }
          onKeyDown={(e) => {
            if (place && [' ', 'Enter'].includes(e.key)) {
              e.preventDefault()
              e.stopPropagation()
              place(i)
            }
          }}
          onClick={() => {
            if ((drag.current?.d ?? 0) < 5) place?.(i)
          }}
          className={place ? 'placement' : ''}
        >
          <g key={site} className={animate ? 'arrive' : ''}>
            {l ? (
              <g transform={'rotate(' + rot + ')'}>
                <ellipse
                  cx={d * 0.64}
                  cy={0}
                  rx={Math.max(17, d * 0.42)}
                  ry={mini ? 22 : 18}
                  fill={'url(#' + id + 'pair)'}
                  stroke="#8ce6c8"
                  strokeOpacity=".64"
                  strokeWidth={mini ? 3 : 1}
                />
                <circle cx={d * 0.78} cy={-6} r={mini ? 5 : 3.6} fill="#9ff1d6" />
                <circle cx={d * 0.78} cy={6} r={mini ? 5 : 3.6} fill="#9ff1d6" />
              </g>
            ) : site === 'empty' ? (
              <circle
                cx={x}
                cy={y}
                r={17}
                fill="#242928"
                stroke="#91a09e"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            ) : (
              sphere(x, y, rad)
            )}
            {place && (
              <>
                <circle cx={x} cy={y} r={22} fill="transparent" />
                <text
                  x={x}
                  y={y + 4}
                  fill={site === 'bond' ? '#222' : '#fff'}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                >
                  {i + 1}
                </text>
              </>
            )}
          </g>
        </g>
      ),
    })
  }
  const interactive = !mini && !flat
  return (
    <svg
      className={'molecule ' + (interactive ? 'interactive' : '')}
      viewBox={mini ? '-116 -116 232 232' : '-158 -122 316 244'}
      role={place ? 'group' : 'img'}
      aria-hidden={mini || undefined}
      aria-label={
        interactive
          ? 'Idealized molecule. Drag or use arrow keys to rotate.'
          : 'Idealized molecular diagram'
      }
      tabIndex={interactive ? 0 : undefined}
      onPointerDown={(e) => {
        if (!interactive) return
        drag.current = { x: e.clientX, y: e.clientY, d: 0 }
        ;(e.target as Element).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (e.buttons) move(e)
      }}
      onPointerCancel={() => (drag.current = null)}
      onPointerUp={() => {
        setTimeout(() => {
          drag.current = null
        }, 0)
      }}
      onKeyDown={(e) => {
        if (!interactive || !e.key.startsWith('Arrow')) return
        e.preventDefault()
        turn(
          e.key === 'ArrowLeft' ? -0.15 : e.key === 'ArrowRight' ? 0.15 : 0,
          e.key === 'ArrowDown' ? 0.15 : e.key === 'ArrowUp' ? -0.15 : 0,
        )
      }}
    >
      <Paint id={id} />
      {cage && (
        <g
          stroke={hero ? '#9cb1aa' : '#93b4a8'}
          strokeOpacity={hero ? 0.53 : 0.68}
          strokeWidth=".9"
          strokeDasharray="3 3"
          fill="none"
        >
          {items.flatMap(({ p, v }, i) =>
            items.slice(i + 1).map(({ p: b, v: u }, j) => {
              if (dotAngle(v, u) === 180 && items.length > 2) return null
              const f = (p: Vector3) => R * (flat ? 1 : 1 + p.z * 0.12)
              return (
                <line
                  key={i + '-' + j}
                  x1={p.x * f(p)}
                  x2={b.x * f(b)}
                  y1={-p.y * f(p)}
                  y2={-b.y * f(b)}
                />
              )
            }),
          )}
          {items.map(({ p }, i) => (
            <line key={'r' + i} x1={0} y1={0} x2={p.x * R} y2={-p.y * R} />
          ))}
        </g>
      )}
      {layers
        .sort((a, b) => a.depth - b.depth)
        .map((s) => (
          <g key={s.key}>{s.content}</g>
        ))}
      {angles && (
        <>
          <defs>
            <mask
              id={id + 'cutout'}
              maskUnits="userSpaceOnUse"
              x="-158"
              y="-122"
              width="316"
              height="244"
            >
              <rect x="-158" y="-122" width="316" height="244" fill="white" />
              <circle r={centerRadius} fill="black" />
              {visible
                .filter((a) => a.site === 'bond')
                .map(({ i, p }) => {
                  const k = flat ? 1 : 1 + p.z * 0.12
                  return (
                    <circle
                      key={i}
                      cx={p.x * R * k}
                      cy={-p.y * R * k}
                      r={(hero ? 21.5 : 17.5) * k}
                      fill="black"
                    />
                  )
                })}
            </mask>
          </defs>
          <AngleArcs visible={visible} hero={hero} mask={'url(#' + id + 'cutout)'} />
        </>
      )}
    </svg>
  )
}
