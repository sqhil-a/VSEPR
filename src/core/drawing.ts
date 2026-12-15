import { type Geometry } from './chemistry'
import { drawings } from './projection'
import { poolFor, type Settings } from './options'

export const depths = ['line', 'front', 'back'] as const
export type Depth = (typeof depths)[number]
export type End = 'atom' | 'pair'
export type Mark = { angle: number; depth: Depth; end: End }
export const tools = {
  line: ['Line', 'In the page'],
  front: ['Solid wedge', 'Toward you'],
  back: ['Dashed wedge', 'Away from you'],
}
export const levels = {
  Guided: ['Guided', 'Follow the highlighted sites one stroke at a time.'],
  Standard: ['Repair', 'Complete the missing site and correct one wrong mark.'],
  Advanced: ['From memory', 'Draw the entire diagram on a blank pad. Rotations and reflections count.'],
}

export function solution(g: Geometry): Mark[] {
  return drawings[g.id].sites.map(([angle, depth], i) => ({
    angle: normalize(angle),
    depth: depth ?? 'line',
    end: i < g.bonds ? 'atom' : 'pair',
  }))
}

// Begin with all three kinds of stroke, then change just one lone pair at a time.
const order = [4, 5, 6, 2, 3]
export function drawingDeck(s: Settings) {
  const pool = poolFor(s)
  if (!pool.length) return []
  pool.sort((a, b) => order.indexOf(a.total) - order.indexOf(b.total))
  const deck: Geometry[] = []
  while (deck.length < s.count) {
    const group = [...pool]
    if (s.difficulty !== 'Guided') {
      for (let i = group.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[group[i], group[j]] = [group[j], group[i]]
      }
      if (group.length > 1 && group[0] === deck.at(-1)) group.push(group.shift()!)
    }
    deck.push(...group)
  }
  return deck.slice(0, s.count)
}

export function repair(g: Geometry, offset: number) {
  const sites = solution(g)
  const wedges = sites.filter((m) => m.depth !== 'line')
  const candidates = wedges.length ? wedges : sites
  const wrong = candidates[offset % candidates.length]
  const others = sites.filter((m) => m !== wrong)
  const gap = others[Math.floor(offset / candidates.length) % others.length]
  return sites
    .filter((m) => m !== gap)
    .map((m): Mark => {
      if (m !== wrong) return m
      if (g.pairs && offset % 3 === 1) return { ...m, end: m.end === 'pair' ? 'atom' : 'pair' }
      return {
        ...m,
        depth:
          m.depth === 'front' ? 'back' : m.depth === 'back' ? 'front' : offset % 2 ? 'back' : 'front',
      }
    })
}

export const normalize = (angle: number) => ((angle % 360) + 360) % 360
export const distance = (a: number, b: number) => Math.abs(normalize(a - b + 180) - 180)
export function nearest(marks: Mark[], angle: number, tolerance = 180) {
  let closest: Mark | undefined
  for (const m of marks) {
    const d = distance(m.angle, angle)
    if (d <= tolerance) {
      closest = m
      tolerance = d
    }
  }
  return closest
}
export function where(angle: number) {
  const a = normalize(angle)
  if (distance(a, 0) < 14) return 'Right'
  if (distance(a, 180) < 14) return 'Left'
  if (distance(a, 90) < 14) return 'Bottom'
  if (distance(a, 270) < 14) return 'Top'
  return (a > 180 ? 'Upper ' : 'Lower ') + (a > 90 && a < 270 ? 'left' : 'right')
}
export const endName = (m: Mark) => (m.end === 'pair' ? 'two dots' : 'X')
export const describe = (m: Mark) => tools[m.depth][0] + ' to ' + endName(m)
export const nameMark = (m: Mark) => where(m.angle) + ' · ' + describe(m)

export function summary(marks: Mark[]) {
  return depths
    .map((d) => {
      const n = marks.filter((m) => m.depth === d).length
      return n ? n + ' ' + tools[d][0].toLowerCase() + (n === 1 ? '' : 's') : ''
    })
    .filter(Boolean)
    .join(', ')
}

function match(target: Mark[], marks: Mark[]) {
  // The closest pair of chart sites are 48° apart, so the 18° windows never overlap.
  return target.map((expected) => {
    const actual = nearest(marks, expected.angle, 18)
    const ok = actual?.depth === expected.depth && actual.end === expected.end
    return { expected, actual, ok }
  })
}
export function grade(g: Geometry, marks: Mark[], free = false) {
  const reference = solution(g)
  let best = match(reference, marks)
  if (free && marks.length) {
    // Fit a single rigid view for the whole drawing, never rotate individual bonds.
    // Fit positions first, then resolve symmetries by depth and atom/pair identity.
    let high = -Infinity
    for (const sign of [1, -1]) {
      for (let rotation = 0; rotation < 360; rotation += 2) {
        const target = reference.map((m) => ({ ...m, angle: normalize(sign * m.angle + rotation) }))
        const fitted = match(target, marks)
        let score = 0
        for (const { actual, expected, ok } of fitted) {
          if (actual)
            score +=
              1000 +
              (ok ? 100 : 0) +
              (expected.end === actual.end ? 4 : 0) +
              (expected.depth === actual.depth ? 4 : 0) -
              distance(actual.angle, expected.angle) * 0.1
        }
        if (score > high) {
          best = fitted
          high = score
        }
      }
    }
  }
  const extras = marks.filter((m) => !best.some((row) => row.actual === m))
  const correct = best.filter((row) => row.ok).length
  const errors = best
    .filter((row) => !row.ok)
    .map(({ expected: m, actual }) => {
      const label = where(m.angle) + ' · '
      if (!actual) return label + 'Add a ' + tools[m.depth][0].toLowerCase() + ' to ' + endName(m) + '.'
      const depth =
        m.depth === 'line'
          ? 'a line in the page'
          : m.depth === 'front'
            ? 'a solid wedge toward you'
            : 'a dashed wedge away from you'
      if (m.depth === actual.depth)
        return (
          label + 'Keep the ' + tools[m.depth][0].toLowerCase() + '. End it with ' + endName(m) + '.'
        )
      return label + 'Use ' + depth + (m.end !== actual.end ? ' ending in ' + endName(m) : '') + '.'
    })
  for (const m of extras) errors.push(where(m.angle) + ' · Erase or reposition this mark.')
  return { sites: best, extras, correct, errors, ok: !errors.length }
}
export type Grade = ReturnType<typeof grade>

export const advice: Record<string, string> = {
  '2-0': 'Put both X atoms on one straight line through E. Both bonds lie in the page.',
  '3-0': 'All three bonds lie in the page. Space the lines evenly at 120°.',
  '3-1': 'Keep all three domains in the page. Replace the top X with a pair of dots.',
  '4-0': 'Two lines set the plane. The other two bonds point to opposite sides of the page.',
  '4-1':
    'Start with a tetrahedron. Replace the top X with two dots and keep one bond in front and one behind.',
  '4-2': 'Here the two X atoms lie in the page. Use the two wedges to show the lone pairs above them.',
  '5-0':
    'Draw the two axial bonds vertically. At the equator, use one line, one solid wedge and one dashed wedge.',
  '5-1': 'Place the lone pair on the right, at the equator. Keep the two axial bonds and both wedges.',
  '5-2':
    'Put both lone pairs at the equator. This leaves two axial X atoms and one equatorial X in a T.',
  '5-3': 'All three equatorial sites hold lone pairs. The two axial bonds form a straight line.',
  '6-0':
    'Start with a vertical axis. Tilt the equatorial square, with two bonds near you and two farther away.',
  '6-1': 'Keep the four wedges for the square base. Replace the bottom axial X with two dots.',
  '6-2':
    'The lone pairs sit opposite each other on the vertical axis. The four X atoms form a tilted square in this view.',
  '6-3':
    'Keep two opposite axial bonds and one equatorial bond. The other three equatorial sites hold lone pairs.',
  '6-4':
    'The four lone pairs fill the equatorial square. Keep the two axial X atoms opposite each other.',
}

export function strokeTip(g: Geometry, m: Mark) {
  const pair = m.end === 'pair'
  if (g.total === 2) return 'Keep both bonds in the page, on opposite sides of E.'
  if (g.total === 3)
    return pair
      ? 'Put two dots at the top. The lone pair stays in the same plane as the bonds.'
      : 'Space three directions evenly in the page. No wedges are needed.'
  if (g.total === 4) {
    if (m.depth === 'line')
      return pair
        ? 'The top site holds the lone pair. Choose Lone pair to replace X with dots.'
        : 'Use a plain line for a bond in the plane of the page.'
    if (pair)
      return m.depth === 'front'
        ? 'This lone pair points toward you. End the filled wedge with two dots.'
        : 'This lone pair points behind the page. Add dots at the wide end of the dashes.'
    return m.depth === 'front'
      ? 'This bond comes toward you. Fill the triangle, with its tip at E.'
      : 'This bond recedes. Draw short crossbars near E and longer ones near X.'
  }
  const axial = m.angle === 270 || m.angle === 90
  if (axial)
    return pair
      ? 'This axial site holds a lone pair. Keep the vertical line and end it with dots.'
      : 'The axial bonds run straight up and down in this view.'
  if (m.depth === 'line')
    return pair
      ? 'Lone pairs prefer equatorial sites here. Place two dots to the right of E.'
      : 'This equatorial bond lies in the page between the vertical bonds.'
  const side = m.depth === 'front' ? 'near' : 'far'
  const position = g.total === 5 ? 'equatorial triangle' : 'equatorial square'
  return (
    'This ' +
    (pair ? 'lone pair' : 'bond') +
    ' sits on the ' +
    side +
    ' side of the ' +
    position +
    '. ' +
    (m.depth === 'front' ? 'Fill the wedge.' : 'Use widening crossbars.')
  )
}
