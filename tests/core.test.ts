import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import {
  chart,
  positions,
  sites,
  validBuild,
  totalDomains,
  anglesText,
  byId,
  shapes,
  type Geometry,
  type Site,
} from '../src/core/chemistry'
import { defaults, withMode } from '../src/core/options'
import { acceptsAngles, acceptsName, gradeCell, tableVariants } from '../src/core/validation'
import { isCorrect, makeQuestion, nextGeometry } from '../src/core/questions'
import { day, fresh, load, mastery, save, streak, type Attempt, record } from '../src/core/progress'

const expected = [
  ['Linear', '180°', 'Linear'],
  ['Trigonal planar', '120°', 'Trigonal planar|Bent'],
  ['Tetrahedral', '109.5°', 'Tetrahedral|Trigonal pyramidal|Bent'],
  ['Trigonal bipyramidal', '90°, 120°, 180°', 'Trigonal bipyramidal|Seesaw|T-shaped|Linear'],
  ['Octahedral', '90°, 180°', 'Octahedral|Square pyramidal|Square planar|T-shaped|Linear'],
]
const now = new Date(2026, 10, 12, 14).getTime()
function attempt(g: Geometry, extra: Partial<Attempt> = {}): Attempt {
  return {
    at: now,
    id: g.id,
    mode: 'choice',
    skill: 'molecular',
    hint: false,
    unsure: false,
    response: g.name,
    correct: g.name,
    prompt: 'Shape?',
    explanation: g.why,
    ok: true,
    ms: 2100,
    ...extra,
  }
}
describe('All 15 chart cells', () => {
  it('contains every cell exactly once', () => {
    expect(chart).toHaveLength(15)
    expect(new Set(chart.map((g) => g.id)).size).toBe(15)
    expect(chart.flatMap((g) => g.examples.map((e) => e.formula))).toEqual(
      expect.arrayContaining([
        'CO₂',
        'BeCl₂',
        'BF₃',
        'CH₄',
        'NH₃',
        'H₂O',
        'PCl₅',
        'SF₄',
        'ClF₃',
        'XeF₂',
        'SF₆',
        'BrF₅',
        'XeF₄',
      ]),
    )
  })
  it.each(chart)('$axe has the correct geometry, total and angles', (g) => {
    const [electron, angles, names] = expected[g.total - 2]
    expect(g.name).toBe(names.split('|')[g.pairs])
    expect(g.electron).toBe(electron)
    expect(g.bonds + g.pairs).toBe(g.total)
    expect(totalDomains(g.bonds, g.pairs)).toBe(g.total)
    expect(anglesText(g.ideal)).toBe(angles)
    const atoms = positions[g.total].slice(0, g.bonds).map((v) => new Vector3(...v))
    const actual = atoms.flatMap((v, i) =>
      atoms.slice(i + 1).map((b) => Math.round((v.angleTo(b) * 1800) / Math.PI) / 10),
    )
    expect([...new Set(actual)].sort((a, b) => a - b)).toEqual(g.angles)
    expect(validBuild(g, sites(g))).toBe(true)
  })
  it('rejects invalid counts', () => {
    for (const [b, l] of [
      [1, 3],
      [2, -1],
      [3, 4],
      [2.5, 0.5],
      [6, 1],
    ])
      expect(() => totalDomains(b, l)).toThrow()
  })
  it('accepts equivalent builds, with lone pairs equatorial or trans where required', () => {
    const b: Site = 'bond',
      l: Site = 'lone'
    expect(validBuild(byId['5-1'], [b, b, l, b, b])).toBe(true)
    expect(validBuild(byId['5-1'], [l, b, b, b, b])).toBe(false)
    expect(validBuild(byId['6-2'], [l, l, b, b, b, b])).toBe(true)
    expect(validBuild(byId['6-2'], [l, b, b, b, l, b])).toBe(false)
    expect(validBuild(byId['6-3'], [l, b, l, b, l, b])).toBe(false)
    expect(validBuild(byId['6-4'], [l, l, b, b, l, l])).toBe(true)
    expect(validBuild(byId['3-1'], ['empty', b, l])).toBe(false)
  })
})
describe('Validation', () => {
  it.each([
    ['ANGULAR', 'Bent'],
    ['Sawhorse', 'Seesaw'],
    ['T shape', 'T-shaped'],
    ['Trigonal pyramid', 'Trigonal pyramidal'],
    ['tetrahderal', 'Tetrahedral'],
    ['Octahedrl', 'Octahedral'],
  ])('accepts %s for %s', (s, n) => expect(acceptsName(s, n)).toBe(true))
  it('never accepts a different geometry', () => {
    for (const a of shapes) for (const b of shapes) expect(acceptsName(a, b)).toBe(a === b)
    expect(acceptsName('Trigonal pyramid', 'Trigonal bipyramidal')).toBe(false)
    expect(acceptsName('', 'Bent')).toBe(false)
  })
  it('requires the entire ideal angle set, in any order', () => {
    expect(acceptsAngles('180° 90,120', '90°, 120°, 180°')).toBe(true)
    expect(acceptsAngles('90', '90°, 180°')).toBe(false)
    expect(acceptsAngles('107°', '109.5°')).toBe(false)
  })
  it.each(tableVariants)('grades %s without confusing molecular and electron angles', (variant) => {
    for (const g of chart) {
      expect(gradeCell(g, variant, variant === 'Bond angles' ? anglesText(g.angles) : g.name)).toBe(true)
      expect(gradeCell(g, variant, '')).toBe(false)
    }
    if (variant === 'Bond angles') expect(gradeCell(byId['5-3'], variant, '90,120,180')).toBe(false)
  })
})
describe('Question integrity', () => {
  it.each(chart)('$axe questions have valid answers and distractors', (g) => {
    for (const mode of [
      'choice',
      'recall',
      'angles',
      'reverse',
      'build',
      'formula',
      'visual',
      'speed',
      'weak',
    ] as const) {
      if (mode === 'formula' && !g.examples.length) continue
      const s = withMode(defaults, mode)
      const history: Attempt[] = []
      for (let i = 0; i < 6; i++) {
        const q = makeQuestion(s, g, i, history)
        if (mode === 'choice') expect(q.options.length).toBe(4)
        if (q.kind === 'choice' || q.kind === 'multi') {
          expect(new Set(q.options).size).toBe(q.options.length)
          for (const a of q.answers) expect(q.options).toContain(a)
        }
        expect(isCorrect(q, q.answers, sites(g))).toBe(true)
        expect(isCorrect(q, [])).toBe(false)
        if (mode === 'formula') expect(g.examples.map((e) => e.formula)).toContain(q.formula)
        if (mode === 'visual' || mode === 'formula')
          expect(q.subtype).toBe(['molecular', 'electron', 'bonds', 'pairs', 'total', 'angles'][i])
        history.push(attempt(g, { mode }))
      }
    }
  })
  it('never asks about missing information when lone pairs are hidden', () => {
    for (const g of chart) {
      const history: Attempt[] = []
      for (let i = 0; i < 12; i++) {
        const q = makeQuestion({ ...defaults, mode: 'visual', showPairs: false }, g, i, history)
        expect(['molecular', 'bonds']).toContain(q.subtype)
        expect(q.pairs).toBe(false)
        history.push(attempt(g, { mode: 'visual' }))
      }
    }
  })
  it('includes every valid reverse answer, including all linear, bent and T variants', () => {
    for (const g of chart) {
      const q = makeQuestion(withMode(defaults, 'reverse'), g, 0)
      expect(q.answers).toEqual(chart.filter((i) => i.name === g.name).map((i) => i.axe))
      if (q.answers.length > 1) expect(isCorrect(q, q.answers.slice(1))).toBe(false)
    }
  })
  it('respects scope and reuses previous errors for contrast', () => {
    const g = byId['6-1'],
      wrong = attempt(g, { ok: false, response: 'Trigonal pyramidal' })
    const s = { ...withMode(defaults, 'weak'), ids: [g.id] }
    expect(nextGeometry(s, [wrong], [wrong], 1)).toBe(g)
    expect(makeQuestion(s, g, 0, [wrong]).options.sort()).toEqual([
      'Square pyramidal',
      'Trigonal pyramidal',
    ])
  })
})
describe('Learning and storage', () => {
  const g = chart[3]
  const reviews = Array.from({ length: 6 }, (_, i) =>
    attempt(g, {
      skill: (['visual', 'angle', 'molecular'] as const)[i % 3],
      at: i < 3 ? now - day : now,
    }),
  )
  it('requires repeated independent recalls across days and skills, and decays', () => {
    expect(mastery(g, [], now).level).toBe(0)
    expect(mastery(g, [attempt(g)], now).level).toBe(1)
    expect(
      mastery(
        g,
        reviews.map((a) => ({ ...a, at: now })),
        now,
      ).level,
    ).toBeLessThan(4)
    expect(
      mastery(
        g,
        reviews.map((a) => ({ ...a, hint: true })),
        now,
      ).level,
    ).toBeLessThan(4)
    expect(mastery(g, reviews, now).level).toBe(4)
    expect(mastery(g, reviews, now + day * 180).level).toBeLessThan(4)
    expect(mastery(g, [...reviews, attempt(g, { ok: false })], now).level).toBeLessThan(4)
    expect(mastery(chart[0], reviews, now).level).toBe(0)
    expect(streak(reviews, now)).toBe(2)
  })
  it('weights mistakes, confidence and speed', () => {
    const weight = (a: Partial<Attempt>) => mastery(g, [attempt(g, a)], now).priority
    for (const a of [{ ok: false }, { ms: 20000 }, { unsure: true }, { hint: true }])
      expect(weight(a)).toBeGreaterThan(weight({}))
    expect(record([attempt(g), attempt(g), attempt(g, { ok: false })], 'speed', now).score).toBe(1)
  })
  it('persists history, session settings and preferences, and handles unavailable storage', () => {
    const p = { ...fresh(), history: reviews, sound: true, last: withMode(defaults, 'visual') }
    const store = new Map<string, string>()
    expect(save(p, { setItem: (k, v) => store.set(k, v) })).toBe(true)
    expect(load({ getItem: (k) => store.get(k) ?? null })).toEqual(p)
    expect(load({ getItem: () => '{' })).toEqual(fresh())
    expect(
      save(p, {
        setItem: () => {
          throw Error()
        },
      }),
    ).toBe(false)
  })
})
