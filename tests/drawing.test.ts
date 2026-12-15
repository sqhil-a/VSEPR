import { describe, expect, it } from 'vitest'
import { byId, chart } from '../src/core/chemistry'
import { defaults, withMode } from '../src/core/options'
import {
  advice,
  distance,
  drawingDeck,
  grade,
  repair,
  solution,
  strokeTip,
  type Mark,
} from '../src/core/drawing'
import { fresh, load, save, mastery, mistakes, type Attempt } from '../src/core/progress'
import { makeQuestion } from '../src/core/questions'

const config = withMode(defaults, 'draw')

describe('IB HL drawing exercises', () => {
  it('covers each selected cell once per round and starts with wedges in guided mode', () => {
    expect(config.count).toBe(15)
    expect(drawingDeck(config)[0].id).toBe('4-0')
    for (const difficulty of ['Guided', 'Standard', 'Advanced'] as const) {
      const ids = ['3-1', '5-1', '6-2']
      const deck = drawingDeck({ ...config, difficulty, count: 8, ids })
      expect(deck).toHaveLength(8)
      for (const i of [0, 3])
        expect(
          deck
            .slice(i, i + 3)
            .map((g) => g.id)
            .sort(),
        ).toEqual(ids)
      expect(deck[2]).not.toBe(deck[3])
    }
    expect(drawingDeck({ ...config, ids: [] })).toEqual([])
  })
  it('uses two planar lines and one wedge each way for the entire tetrahedral row', () => {
    expect(solution(byId['4-0'])).toEqual([
      { angle: 270, depth: 'line', end: 'atom' },
      { angle: 195, depth: 'back', end: 'atom' },
      { angle: 135, depth: 'front', end: 'atom' },
      { angle: 20, depth: 'line', end: 'atom' },
    ])
    expect(
      solution(byId['4-2'])
        .filter((m) => m.end === 'pair')
        .map((m) => m.depth),
    ).toEqual(['back', 'front'])
    expect(distance(357, 3)).toBe(6)
  })
  for (const g of chart)
    it(g.axe + ' covers every domain and distinguishes depth, endpoint, and location', () => {
      const sites = solution(g)
      expect(advice[g.id]).toBeTruthy()
      expect(sites).toHaveLength(g.total)
      expect(sites.filter((m) => m.end === 'pair')).toHaveLength(g.pairs)
      for (const depth of ['front', 'back'])
        expect(sites.filter((m) => m.depth === depth)).toHaveLength(
          g.total < 4 ? 0 : g.total === 6 ? 2 : 1,
        )
      expect(grade(g, sites).ok).toBe(true)
      for (const m of sites) {
        expect(strokeTip(g, m)).toBeTruthy()
        const rest = sites.filter((n) => n !== m)
        expect(grade(g, rest).ok).toBe(false)
        expect(grade(g, [...rest, { ...m, end: m.end === 'pair' ? 'atom' : 'pair' }]).correct).toBe(
          g.total - 1,
        )
        expect(
          grade(g, [...rest, { ...m, depth: m.depth === 'front' ? 'back' : 'front' }]).correct,
        ).toBe(g.total - 1)
        expect(grade(g, [...rest, { ...m, angle: m.angle + 23 }]).ok).toBe(false)
      }
      expect(grade(g, [...sites, { ...sites[0] }]).ok).toBe(false)
      for (let i = 0; i < 24; i++) {
        const partial = repair(g, i)
        expect(partial).toHaveLength(g.total - 1)
        const result = grade(g, partial)
        expect(result.correct).toBe(g.total - 2)
        expect(result.errors).toHaveLength(2)
      }
      for (const sign of [-1, 1]) {
        const rotated = sites
          .map((m, i) => ({ ...m, angle: 45 + sign * m.angle + (i % 2 ? -8 : 7) }))
          .reverse()
        expect(grade(g, rotated, true).ok).toBe(true)
      }
      const flat: Mark[] = sites.map((m) => ({ ...m, depth: g.total >= 4 ? 'line' : 'back' }))
      expect(grade(g, flat, true).ok).toBe(false)
    })
  it('requires one consistent projection, even with the right counts', () => {
    const g = byId['4-0']
    const square = solution(g).map((m, i) => ({ ...m, angle: i * 90 }))
    expect(grade(g, square, true).ok).toBe(false)
  })
  it('stores drawing attempts without upgrading guided work to independent mastery', () => {
    const g = byId['4-0']
    const a: Attempt = {
      mode: 'draw',
      id: g.id,
      skill: 'drawing',
      hint: true,
      unsure: false,
      ms: 1200,
      at: Date.now(),
      ok: true,
      sketch: solution(g),
      drawingLevel: 'Guided',
      prompt: g.axe,
      correct: '',
      response: '',
      explanation: '',
    }
    expect(mastery(g, [a]).practiced.size).toBe(0)
    expect(mastery(g, [{ ...a, hint: false }]).practiced.has('drawing')).toBe(true)
    const missed: Attempt = { ...a, ok: false, sketch: a.sketch?.slice(1), drawingLevel: 'Advanced' }
    let json = ''
    save(
      { ...fresh(), history: [a, missed] },
      {
        setItem: (_, v) => {
          json = v
        },
      },
    )
    const history = load({ getItem: () => json }).history
    expect(mistakes(history)).toEqual([missed])
    expect(makeQuestion({ ...defaults, mode: 'weak' }, g, 0, history).mode).not.toBe('draw')
  })
})

const screenshot: Mark[] = [
  { angle: 276, depth: 'line', end: 'atom' },
  { angle: 173, depth: 'line', end: 'atom' },
  { angle: 87, depth: 'front', end: 'atom' },
  { angle: 29, depth: 'back', end: 'atom' },
]
it('accepts the reported AX4 view and rejects duplicate depth directions', () => {
  const g = byId['4-0']
  expect(grade(g, screenshot, true)).toMatchObject({ ok: true, correct: 4 })
  expect(
    grade(
      g,
      screenshot.map((m) => (m.depth === 'front' ? { ...m, depth: 'back' } : m)),
      true,
    ).ok,
  ).toBe(false)
})
for (const g of chart)
  it(g.axe + ' accepts the opposite viewing side, including rotations and reversed stroke order', () => {
    const reverse = solution(g)
      .map((m): Mark => ({
        ...m,
        depth: m.depth === 'front' ? 'back' : m.depth === 'back' ? 'front' : 'line',
      }))
      .reverse()
    expect(grade(g, reverse).ok).toBe(true)
    for (let n = 1; n < reverse.length; n++) {
      expect(grade(g, reverse.slice(0, n), false, true).correct).toBe(n)
    }
    for (const sign of [-1, 1]) {
      const sketch = reverse.map((m, i) => ({ ...m, angle: sign * m.angle + 61 + (i % 2 ? 12 : -12) }))
      expect(grade(g, sketch, true).ok).toBe(true)
      expect(grade(g, sketch.slice(1), true).ok).toBe(false)
    }
  })
it('checks all lone pair permutations, including equatorial and trans restrictions', () => {
  for (const g of chart) {
    const sites = solution(g)
    for (let mask = 0; mask < 1 << g.total; mask++) {
      const sketch = sites.map((m, i): Mark => ({ ...m, end: mask & (1 << i) ? 'pair' : 'atom' }))
      const pairs = sketch.filter((m) => m.end === 'pair')
      if (pairs.length !== g.pairs) continue
      const allowed =
        g.total === 5
          ? pairs.every((m) => m.angle !== 90 && m.angle !== 270)
          : g.total === 6
            ? pairs.filter((m) => pairs.some((n) => distance(m.angle, n.angle) === 180)).length ===
              2 * Math.floor(g.pairs / 2)
            : true
      expect(grade(g, sketch, true).ok, g.axe + ' ' + mask).toBe(allowed)
      expect(grade(g, sketch).ok).toBe(allowed)
    }
  }
})
it('accepts a planar equator with an opposing wedge pair', () => {
  for (const [id, angles] of [
    ['5-0', [90, 270, 0, 120, 240]],
    ['6-2', [45, 225, 0, 180, 90, 270]],
  ] as const) {
    const g = byId[id]
    const sketch = angles.map((angle, i): Mark => ({
      angle,
      depth: i === 0 ? 'front' : i === 1 ? 'back' : 'line',
      end: i < g.pairs ? 'pair' : 'atom',
    }))
    expect(grade(g, sketch, true).ok).toBe(true)
  }
})
