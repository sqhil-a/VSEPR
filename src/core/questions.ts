import {
  chart,
  chartAnglesText,
  chartExplanation,
  bondPair,
  describe,
  anglesText,
  domains,
  electronNames,
  shapes,
  counts,
  row,
  type Geometry,
  type Site,
  validBuild,
} from './chemistry'
import { type Settings, poolFor, type Mode } from './options'
import { type Attempt, type Skill, mastery } from './progress'
import { acceptsAngles, acceptsChartAngles, acceptsName, recordedShape } from './validation'

export function shuffle<T>(list: readonly T[]) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const random = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
const related: Record<string, string[]> = {
  Seesaw: ['T-shape', 'Tetrahedral', 'Square Planar'],
  Bent: ['Linear', 'Trigonal Planar', 'T-shape'],
  Linear: ['Bent', 'T-shape'],
  'Square Pyramid': ['Trigonal Pyramid', 'Trigonal Bipyramid', 'Square Planar'],
  'Trigonal Pyramid': ['Square Pyramid', 'Trigonal Planar', 'Trigonal Bipyramid'],
  'Square Planar': ['Square Pyramid', 'Tetrahedral', 'Seesaw'],
  'Trigonal Bipyramid': ['Trigonal Pyramid', 'Square Pyramid', 'Seesaw'],
}
export function choices(g: Geometry, history: Attempt[]) {
  const confusions = history
    .filter((a) => a.id === g.id && !a.ok)
    .map((a) => recordedShape(a.response))
    .filter((s) => s !== undefined)
  const wrong = [
    ...new Set([
      ...confusions.reverse(),
      ...shuffle([...(related[g.name] ?? []), ...row(g.total).map((i) => i.name), g.electron]),
      ...shuffle(shapes),
    ]),
  ].filter((s) => s !== g.name)
  return shuffle([g.name, ...wrong.slice(0, 3)])
}
export type Question = {
  g: Geometry
  mode: Mode
  skill: Skill
  subtype: string
  task: string
  context: string
  kind: 'name' | 'angles' | 'number' | 'choice' | 'multi' | 'build'
  options: string[]
  answers: string[]
  hint: string
  explanation: string
  model: boolean
  pairs: boolean
  formula?: string
  targetAngle?: number
}
const properties = ['molecular', 'electron', 'bonds', 'pairs', 'total', 'angles']
const tasks: Record<string, string> = {
  molecular: 'What is the molecular geometry?',
  electron: 'What is the electron domain geometry?',
  bonds: 'How many bonding domains are there?',
  pairs: 'How many lone pairs are on the central atom?',
  total: 'How many electron domains are there in total?',
  angles: 'Which ideal X–A–X bond angles are present?',
}
const examOrder: Mode[] = ['recall', 'visual', 'angles', 'formula', 'reverse', 'choice']
const angleOrder = ['chart', 'ideal', 'diagram', 'match', 'contain', 'distort', 'approx']
const chartChoices = [...new Set(chart.map(chartAnglesText))]
const angleChoices = [...new Set(chart.map((g) => anglesText(g.angles)))]
const multi = (options: string[], answers: string[]) => ({
  kind: 'multi' as const,
  options: shuffle(options),
  answers,
})
const style = (g: Geometry) => g.axe + ' · ' + g.chartName
const hintRule =
  'Add bonding domains and lone pairs to find the electron arrangement. Name only the positions of the atoms for the molecular shape.'
export function makeQuestion(
  s: Settings,
  g: Geometry,
  index: number,
  history: Attempt[] = [],
  retry?: Partial<Attempt>,
): Question {
  const advanced = s.difficulty === 'Advanced'
  const guided = s.difficulty === 'Guided'
  const tableRetry: Mode =
    retry?.skill === 'angle' ? 'angles' : retry?.skill === 'electron' ? 'choice' : 'recall'
  const mode =
    retry?.mode === 'table'
      ? tableRetry
      : (retry?.mode ??
        (s.mode === 'mixed'
          ? (guided
              ? (['choice', 'visual', 'choice', 'angles', 'recall'] as Mode[])
              : ([
                  'choice',
                  'visual',
                  'recall',
                  'angles',
                  'reverse',
                  'formula',
                  'build',
                  'choice',
                  'recall',
                  'visual',
                ] as Mode[]))[index % (guided ? 5 : 10)]
          : s.mode === 'exam'
            ? examOrder[index % 6]
            : s.mode))
  const q: Question = {
    g,
    mode,
    skill: 'molecular',
    subtype: 'molecular',
    context: bondPair(g.bonds, g.pairs),
    task: tasks.molecular,
    kind: 'choice',
    answers: [g.name],
    options: choices(g, history),
    hint: hintRule,
    explanation: describe(g) + ' ' + style(g) + '.',
    model: false,
    pairs: true,
  }
  const setProperty = (property: string, typed = false) => {
    q.subtype = property
    q.task = tasks[property]
    const answer: Record<string, string> = {
      molecular: g.name,
      electron: g.electron,
      bonds: String(g.bonds),
      total: String(g.total),
      pairs: String(g.pairs),
      angles: anglesText(g.angles),
    }
    q.answers = [answer[property]]
    q.skill = property === 'angles' ? 'angle' : property === 'molecular' ? 'molecular' : 'electron'
    if (property === 'angles') {
      q.options = shuffle(angleChoices)
      q.explanation += ' Ideal bond angles are ' + anglesText(g.angles) + '. ' + g.note
    } else if (property === 'electron')
      q.options = shuffle([
        g.electron,
        ...shuffle(electronNames.filter((n) => n !== g.electron)).slice(0, 3),
      ])
    else if (property !== 'molecular')
      q.options = shuffle([
        answer[property],
        ...shuffle(
          (property === 'pairs' ? ['0', '1', '2', '3', '4'] : ['2', '3', '4', '5', '6']).filter(
            (n) => n !== answer[property],
          ),
        ).slice(0, 3),
      ])
    if (typed)
      q.kind =
        property === 'angles'
          ? 'angles'
          : ['molecular', 'electron'].includes(property)
            ? 'name'
            : 'number'
  }
  if (mode === 'choice') {
    if (
      s.mode === 'exam' ||
      retry?.skill === 'electron' ||
      (!retry && s.mode === 'mixed' && index % 10 === 7)
    )
      setProperty(
        'electron',
        s.mode === 'exam' || retry?.mode === 'table' || (advanced && s.mode !== 'choice'),
      )
    if (advanced && s.mode === 'choice' && index % 2) q.context = g.axe
    q.hint =
      g.total +
      ' total domains. ' +
      (g.pairs
        ? 'The ' +
          g.electron.toLowerCase() +
          ' arrangement includes lone pairs. Name only the bonded positions.'
        : hintRule)
    if (q.skill === 'electron') q.hint = hintRule
  } else if (mode === 'recall') {
    q.kind = 'name'
    if (advanced)
      q.context =
        index % 2
          ? g.axe
          : g.total + ' total domains with ' + g.pairs + ' lone pair' + (g.pairs === 1 ? '' : 's')
    q.hint = g.pairs
      ? 'Start from ' +
        g.electron.toLowerCase() +
        ' electron geometry and ignore the lone pair positions.'
      : g.why
  } else if (mode === 'weak') {
    const local = history
      .filter((a) => a.id === g.id)
      .slice(-8)
      .reverse()
    const mistakes = local.filter((a) => !a.ok)
    const counts = new Map<string, number>()
    for (const a of mistakes) {
      const shape = recordedShape(a.response)
      if (shape && shape !== g.name) counts.set(shape, (counts.get(shape) ?? 0) + 1)
    }
    const mostConfused = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
    const worst = mistakes.find((a) => a.mode !== 'draw')
    if (mostConfused && index % 2 === 0) {
      q.options = shuffle([g.name, mostConfused])
      q.task = 'Which shape matches this arrangement?'
      const other = chart
        .filter((i) => i.name === mostConfused)
        .map((item) => item.axe)
        .join(' or ')
      q.explanation += ' ' + mostConfused + ' would require ' + other + '.'
    } else if (worst && worst.mode !== 'weak') return makeQuestion(s, g, index, history, worst)
    else if (index % 2 || advanced) setProperty('molecular', true)
  } else if (mode === 'visual' || (mode === 'formula' && g.examples.length)) {
    const visual = mode === 'visual'
    const visible = s.showPairs || s.mode === 'exam'
    const valid = visual && !visible ? ['molecular', 'bonds'] : properties
    const offset =
      s.mode === 'exam'
        ? (visual ? [0, 4, 1] : [3, 0, 5])[Math.floor(index / 6)]
        : history.filter((a) => a.mode === mode).length
    const prop =
      retry?.subtype && valid.includes(retry.subtype) ? retry.subtype : valid[offset % valid.length]
    setProperty(prop, advanced || s.mode === 'exam')
    q.model = visual
    if (visual) {
      q.skill = 'visual'
      q.pairs = visible
      q.context = visible ? 'Idealized model' : 'Lone pairs hidden'
      q.hint = 'Count white atoms for bonds. Each dotted lobe represents one lone pair.'
      if (!visible)
        q.explanation =
          'The ' +
          g.bonds +
          ' visible atoms form a ' +
          g.name.toLowerCase() +
          ' shape. Hidden lone pairs cannot always be inferred.'
    } else {
      const ex = g.examples.find((e) => e.formula === retry?.formula) ?? random(g.examples)
      q.formula = ex.formula
      q.context = ex.formula + (['BeCl₂', 'PCl₅'].includes(ex.formula) ? ' (g)' : '')
      q.hint = ex.lewis
      q.explanation = ex.lewis + ' ' + q.explanation
    }
  } else if (mode === 'build') {
    q.kind = 'build'
    q.skill = 'visual'
    q.context = 'Build the molecule'
    q.task =
      guided || (!advanced && index % 2) || chart.filter((i) => i.name === g.name).length > 1
        ? 'Construct ' + g.axe
        : 'Construct ' + g.name.toLowerCase() + ' geometry'
    q.answers = [style(g)]
    q.hint =
      g.total === 5
        ? 'Lone pairs prefer equatorial sites in a trigonal bipyramid.'
        : g.total === 6
          ? 'Place lone pairs opposite one another whenever possible.'
          : 'X counts bonded atoms. E counts lone pairs. Add them to choose the number of sites.'
  } else if (mode === 'angles') {
    q.skill = 'angle'
    const n = history.filter((a) => a.mode === 'angles').length
    const variation =
      retry?.subtype ??
      (s.mode === 'exam'
        ? ['ideal', 'diagram', 'chart'][Math.floor(index / 6)]
        : angleOrder[n % angleOrder.length])
    q.subtype = variation
    q.hint =
      'Look for opposite sites (180°), perpendicular directions (90°) and triangles in a plane (120°).'
    if (variation === 'chart') {
      q.task = 'Which angle labels appear in this cell of the IB HL chart?'
      q.context = g.axe + ' · ' + g.chartName
      q.kind = guided ? 'choice' : 'angles'
      q.answers = [chartAnglesText(g)]
      q.options = shuffle([
        ...q.answers,
        ...shuffle(chartChoices.filter((a) => a !== q.answers[0])).slice(0, 3),
      ])
      q.hint =
        'Use only the marked angles. The chart uses 109° for tetrahedral sites, < for compression and ≪ for greater compression.'
      q.explanation = chartExplanation(g)
    } else if (variation === 'diagram' || variation === 'table') {
      q.model = true
      q.context = 'Idealized model'
      setProperty('angles', !guided)
      q.subtype = 'diagram'
    } else if (variation === 'contain' || variation === 'match') {
      const a = retry?.targetAngle ?? random(g.ideal)
      q.targetAngle = a
      const match = variation === 'match'
      q.context = match ? anglesText(g.ideal) : a + '°'
      q.task = match
        ? 'Which electron geometry has exactly this set of ideal angles?'
        : 'Which electron geometries include this ideal angle?'
      const answers = counts
        .filter((c) => (domains[c].angles as readonly number[]).includes(a))
        .map((c) => domains[c].name)
      if (match) {
        q.answers = [g.electron]
        q.options = shuffle(electronNames)
      } else Object.assign(q, multi(electronNames, answers))
      q.explanation = q.answers
        .map((name) => name + ' · ' + anglesText(chart.find((i) => i.electron === name)!.ideal))
        .join('. ')
    } else if (variation === 'approx' && g.total === 4 && g.pairs) {
      q.context = g.examples[0].formula
      q.task = 'Which value is closest to the observed bond angle in this molecule?'
      q.options = shuffle(['104.5°', '107°', '109.5°', '120°'])
      q.answers = [g.pairs === 1 ? '107°' : '104.5°']
      q.explanation = g.note + ' The ideal tetrahedral angle is about 109.5°.'
      q.hint = 'For these hydrides, two lone pairs compress the bond angle more than one.'
    } else if (
      variation === 'distort' &&
      [3, 4, 5, 6].includes(g.total) &&
      [1, 2].includes(g.pairs) &&
      !(g.total === 6 && g.pairs === 2)
    ) {
      q.context = g.examples[0].formula
      const angle = g.total === 6 ? 'apex–base' : g.total === 5 ? 'axial–equatorial' : 'bond'
      q.task = 'How does lone pair repulsion change the ' + angle + ' angle from ' + g.ideal[0] + '°?'
      q.options = shuffle(['Increase', 'Decrease', 'No change'])
      q.answers = ['Decrease']
      q.explanation = g.note
      q.hint = 'A lone pair occupies more angular space near the central atom than a bonding pair.'
    } else {
      q.subtype = 'ideal'
      q.context = g.electron
      q.task = 'What are the ideal angles between electron domains?'
      q.answers = [anglesText(g.ideal)]
      q.options = shuffle(angleChoices)
      if (!guided) q.kind = 'angles'
      q.explanation =
        g.total +
        ' domains give ' +
        g.electron.toLowerCase() +
        ' angles of ' +
        q.answers[0] +
        '. ' +
        (g.pairs
          ? 'For ' +
            g.axe +
            ', only ' +
            anglesText(g.angles) +
            ' occur between bonds in the ideal model. '
          : '') +
        g.note
    }
  } else if (mode === 'reverse') {
    q.skill = 'reverse'
    const family = retry
      ? retry.subtype === 'family'
      : history.filter((a) => a.mode === 'reverse').length % 2 === 1
    q.subtype = family ? 'family' : 'axe'
    if (family) {
      q.context = g.total + ' electron domains'
      q.task = 'Which molecular shapes can occur in this row?'
      Object.assign(
        q,
        multi(
          shapes,
          row(g.total).map((i) => i.name),
        ),
      )
      q.explanation = row(g.total).map(style).join(' · ')
    } else {
      q.context = g.name
      q.task = 'Which bonding and lone pair counts can give this shape?'
      const relevant = chart.filter((i) => i.name === g.name)
      const bank = [
        ...relevant,
        ...shuffle(chart.filter((i) => i.name !== g.name)).slice(
          0,
          (advanced ? 10 : 6) - relevant.length,
        ),
      ]
      Object.assign(
        q,
        multi(
          bank.map((i) => i.axe),
          relevant.map((i) => i.axe),
        ),
      )
      q.explanation = relevant.map((i) => i.axe + ' has ' + bondPair(i.bonds, i.pairs) + '.').join(' ')
    }
    q.hint = 'Use every row from 2 to 6 domains. X counts bonded atoms and E counts lone pairs.'
  } else if (mode === 'formula') {
    q.mode = 'recall'
    q.kind = 'name'
  }
  return q
}

export function isCorrect(q: Question, input: string[], layout: Site[] = []) {
  switch (q.kind) {
    case 'name':
      return acceptsName(input[0] ?? '', q.answers[0])
    case 'angles':
      return q.subtype === 'chart'
        ? acceptsChartAngles(input[0] ?? '', q.answers[0])
        : acceptsAngles(input[0] ?? '', q.answers[0])
    case 'build':
      return validBuild(q.g, layout)
    default:
      return input.length === q.answers.length && q.answers.every((a) => input.includes(a))
  }
}
export function nextGeometry(s: Settings, history: Attempt[], recent: Attempt[], index: number) {
  let available = poolFor(s)
  if (
    ((s.mode === 'exam' && examOrder[index % 6] === 'formula') ||
      (s.mode === 'mixed' && index % 10 === 5)) &&
    available.some((g) => g.examples.length)
  )
    available = available.filter((g) => g.examples.length)
  const angleType = angleOrder[history.filter((a) => a.mode === 'angles').length % angleOrder.length]
  if (s.mode === 'angles' && angleType === 'approx') {
    const approx = available.filter((g) => g.total === 4 && g.pairs)
    if (approx.length) available = approx
  }
  if (s.mode === 'angles' && angleType === 'distort') {
    const distortion = available.filter((g) => g.pairs === 1 || (g.pairs === 2 && g.total !== 6))
    if (distortion.length) available = distortion
  }
  if (available.length === 1) return available[0]
  const window = recent.slice(-Math.min(available.length - 1, s.mode === 'weak' ? 2 : 4))
  const eligible = available.filter((g) => !window.some((a) => a.id === g.id))
  const candidates = eligible.length ? eligible : available
  if (!s.focus || s.mode === 'exam') {
    const unasked = candidates.filter((g) => !recent.some((a) => a.id === g.id))
    return random(unasked.length ? unasked : candidates)
  }
  return candidates
    .map((g) => ({ g, w: mastery(g, history).priority * (0.45 + Math.random()) }))
    .sort((a, b) => b.w - a.w)[0].g
}
