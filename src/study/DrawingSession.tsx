import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  CircleCheck,
  Eraser,
  Lightbulb,
  Redo2,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react'
import { chartAnglesText, type Geometry } from '../core/chemistry'
import {
  advice,
  strokeTip,
  depths,
  describe,
  drawingDeck,
  endName,
  grade,
  levels,
  nearest,
  repair,
  solution,
  summary,
  tools,
  where,
  type Depth,
  type End,
  type Mark,
} from '../core/drawing'
import type { Settings } from '../core/options'
import type { Attempt } from '../core/progress'
import { ChartDiagram } from '../ui/ChartDiagram'
import { StrokeIcon } from '../ui/Sketch'
import { DrawingPad } from './DrawingPad'
import { WedgeLesson } from './WedgeLesson'
import './drawing.css'

type SessionProps = {
  s: Settings
  record: (items: Attempt[]) => void
  finish: (items: Attempt[]) => void
}
export default function DrawingSession({ s, record, finish }: SessionProps) {
  const [deck] = useState(() => drawingDeck(s))
  const [index, jump] = useState(0)
  const [attempts, set] = useState<Attempt[]>([])
  return (
    <Exercise
      key={index}
      g={deck[index]}
      s={s}
      index={index}
      submit={(item) => {
        record([item])
        set([...attempts, item])
      }}
      next={() => {
        if (index + 1 === deck.length) finish(attempts)
        else {
          jump(index + 1)
          window.scrollTo(0, 0)
        }
      }}
    />
  )
}

type ExerciseProps = {
  s: Settings
  g: Geometry
  index: number
  submit: (a: Attempt) => void
  next: () => void
}
function Exercise({ s, g, index, submit, next }: ExerciseProps) {
  const guided = s.difficulty === 'Guided',
    free = s.difficulty === 'Advanced'
  const [start] = useState(() => Date.now())
  const [initial] = useState(() =>
    s.difficulty === 'Standard' ? repair(g, Math.floor(Math.random() * 24)) : [],
  )
  const [stack, setStack] = useState<Mark[][]>([initial])
  const [position, seek] = useState(0)
  const marks = stack[position]
  const [depth, choose] = useState<Depth>('line')
  const [end, selectEnd] = useState<End>('atom')
  const [erase, remove] = useState(false)
  const [lesson, teach] = useState(false)
  const [hint, reveal] = useState(false)
  const [first, save] = useState<Attempt>()
  const [complete, lock] = useState(false)
  const [message, warn] = useState('')
  const [answer, show] = useState(false)
  const [checked, stamp] = useState(false)
  const sites = solution(g)
  const evaluation = grade(g, marks, free)
  const guidedOrder = [...evaluation.sites].sort(
    (a, b) => depths.indexOf(a.expected.depth) - depths.indexOf(b.expected.depth),
  )
  const step = guidedOrder.find((row) => row.actual && !row.ok) ?? guidedOrder.find((row) => !row.ok)
  const goal = step?.expected
  const correction = evaluation.sites.find((row) => !row.ok)?.expected
  const last = index + 1 === s.count
  const tool = erase ? null : { depth, end }
  const showingMistakes = !!first && !complete
  const count = g.bonds + ' bonds · ' + g.pairs + ' lone pair' + (g.pairs === 1 ? '' : 's')
  function selectStroke(d: Depth) {
    choose(d)
    remove(false)
  }
  function selectTip(t: End) {
    selectEnd(t)
    remove(false)
  }
  function change(i: number) {
    seek(i)
    warn('')
    stamp(false)
    show(false)
  }
  function update(list: Mark[]) {
    setStack([...stack.slice(0, position + 1), list])
    change(position + 1)
  }
  function place(angle: number, del = false) {
    if (complete) return
    const old = nearest(marks, angle, 0)
    if ((erase || del) && !old) return
    const others = marks.filter((m) => m !== old)
    if (!erase && !del) {
      if (others.length >= g.total) {
        warn('All sites are occupied. Tap a mark to replace it or erase one first.')
        return
      }
      if (old?.depth === depth && old.end === end) return
      others.push({ angle, depth, end })
    }
    update(others)
  }
  function check() {
    if (!marks.length || (guided && !evaluation.ok)) return
    if (!first) {
      const a: Attempt = {
        id: g.id,
        mode: 'draw',
        skill: 'drawing',
        drawingLevel: s.difficulty,
        prompt: g.axe + ' · ' + g.name + ' · ' + levels[s.difficulty][0],
        response: summary(marks),
        correct: summary(sites),
        sketch: marks,
        explanation: [...evaluation.errors, advice[g.id]].join(' '),
        ok: evaluation.ok,
        hint: hint || guided,
        unsure: false,
        ms: Date.now() - start,
        at: Date.now(),
      }
      save(a)
      submit(a)
    }
    warn('')
    stamp(true)
    lock(evaluation.ok)
    show(false)
  }
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]') || e.altKey) return
      const key = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z' && !complete) {
          e.preventDefault()
          change(Math.min(stack.length - 1, Math.max(0, position + (e.shiftKey ? 1 : -1))))
        }
        return
      }
      if (e.target instanceof HTMLButtonElement && key === 'enter') return
      if (key === 'enter' && !e.repeat) {
        if (complete) next()
        else if (!checked) check()
      }
      if (complete) return
      if (/^[1-3]$/.test(key)) selectStroke(depths[+key - 1])
      if (key === 'x' || key === 'l') selectTip(key === 'x' ? 'atom' : 'pair')
      if (key === 'e') remove(!erase)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  const prompt = guided ? 'Follow the guides' : free ? 'Draw from memory' : 'Repair the diagram'
  return (
    <section className="drawing-session fade">
      <div className="progress-caption">
        <span>
          {levels[s.difficulty][0]} · {index + 1} of {s.count}
        </span>
        <button className="text mint" onClick={() => teach(true)}>
          <BookOpen />
          Wedge lesson
        </button>
      </div>
      <div className="bar">
        <div style={{ width: ((index + (first ? 1 : 0)) / s.count) * 100 + '%' }} />
      </div>
      <div className="drawing-heading">
        <h1>
          {g.name} <span>{g.axe}</span>
        </h1>
        <span>{count}</span>
      </div>
      <div className="draw-workspace panel">
        <div className="paper artboard">
          <div className="draw-edit row">
            <span>
              {marks.length} / {g.total} sites
            </span>
            {!complete && (
              <>
                <button
                  className="icon"
                  aria-label="Undo"
                  title="Undo"
                  disabled={!position}
                  onClick={() => change(position - 1)}
                >
                  <Undo2 />
                </button>
                <button
                  className="icon"
                  aria-label="Redo"
                  title="Redo"
                  disabled={position === stack.length - 1}
                  onClick={() => change(position + 1)}
                >
                  <Redo2 />
                </button>
                <button
                  className="icon"
                  title="Reset diagram"
                  aria-label="Reset diagram"
                  disabled={marks === initial}
                  onClick={() => update(initial)}
                >
                  <RotateCcw />
                </button>
              </>
            )}
          </div>
          <div className="draw-stage">
            <DrawingPad
              marks={marks}
              guides={free ? [] : sites}
              tool={tool}
              place={place}
              next={guided ? goal : showingMistakes ? correction : undefined}
              result={first ? evaluation : undefined}
              locked={complete}
            />
          </div>
          <small className="pad-legend">
            {complete
              ? summary(sites)
              : erase
                ? 'Tap a mark to erase it.'
                : 'Drag from E or tap ' + (free ? 'to draw' : 'a site') + '. Tap a mark to replace it.'}
          </small>
        </div>
        <div className="draw-side">
          {complete ? (
            <div className="draw-complete" role="status">
              <CircleCheck />
              <h2>{first?.ok ? 'Correct diagram' : 'Diagram corrected'}</h2>
              <p>{advice[g.id]}</p>
              <ChartDiagram g={g} />
              <small>IB HL chart · {chartAnglesText(g)}</small>
              {!first?.ok && <small>First attempt saved in Mistakes.</small>}
            </div>
          ) : (
            <>
              <div className="draw-controls">
                <div className="row draw-label">
                  <h3>Stroke</h3>
                  <button
                    className="text"
                    aria-pressed={erase}
                    title="Eraser (E)"
                    onClick={() => remove(!erase)}
                  >
                    <Eraser />
                    Erase
                  </button>
                </div>
                <div className="stroke-buttons" role="group" aria-label="Stroke">
                  {depths.map((d, i) => (
                    <button
                      key={d}
                      title={tools[d][0] + ' (' + (i + 1) + ')'}
                      aria-pressed={!erase && depth === d}
                      onClick={() => selectStroke(d)}
                    >
                      <StrokeIcon depth={d} />
                      <span>
                        {tools[d][0]}
                        <small>{tools[d][1]}</small>
                      </span>
                      <kbd>{i + 1}</kbd>
                    </button>
                  ))}
                </div>
                <div className="draw-ends" role="group" aria-label="End with">
                  <button
                    title="Atom (X)"
                    aria-pressed={!erase && end === 'atom'}
                    onClick={() => selectTip('atom')}
                  >
                    <X />
                    Atom
                  </button>
                  <button
                    title="Lone pair (L)"
                    aria-pressed={!erase && end === 'pair'}
                    onClick={() => selectTip('pair')}
                  >
                    <b>••</b>Lone pair
                  </button>
                </div>
              </div>
              <div className="draw-instruction" aria-live="polite">
                {message ? (
                  <p className="bad">{message}</p>
                ) : showingMistakes ? (
                  <>
                    <b className={evaluation.ok ? 'mint' : 'bad'}>
                      {evaluation.correct} of {g.total} sites correct
                    </b>
                    <p>
                      {evaluation.extras.length
                        ? 'Erase a circled mark, then draw in the empty site.'
                        : (evaluation.errors[0] ?? 'Check your corrected diagram.')}
                    </p>
                    <button className="text" onClick={() => show(!answer)}>
                      {answer ? 'Hide chart' : 'Show chart'}
                    </button>
                    {answer && <ChartDiagram g={g} />}
                  </>
                ) : guided ? (
                  <>
                    <b className={step?.actual ? 'bad' : 'mint'}>
                      {goal
                        ? (step?.actual
                            ? 'Correct ' + where(goal.angle).toLowerCase()
                            : where(goal.angle)) +
                          ' · ' +
                          describe(goal)
                        : 'All sites drawn'}
                    </b>
                    <p>
                      {goal
                        ? (step?.actual && step.actual.end !== goal.end
                            ? 'End with ' + endName(goal) + '. '
                            : '') + strokeTip(g, goal)
                        : advice[g.id]}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="row draw-label">
                      <b>{prompt}</b>
                      {!hint && (
                        <button className="text" onClick={() => reveal(true)}>
                          <Lightbulb />
                          Hint
                        </button>
                      )}
                    </div>
                    <p>
                      {hint
                        ? advice[g.id]
                        : free
                          ? 'Use the IB chart layout. You can rotate or mirror it. Include all lone pairs.'
                          : 'One site is empty and one mark is wrong. Fill the gap and replace the error.'}
                    </p>
                  </>
                )}
              </div>
            </>
          )}
          <div className="draw-submit">
            {showingMistakes && (
              <button className="text" onClick={next}>
                {last ? 'Results' : 'Next'}
              </button>
            )}
            {complete ? (
              <button className="primary" onClick={next}>
                {last ? 'See results' : 'Next diagram'} <ArrowRight />
              </button>
            ) : (
              <button
                className="primary"
                disabled={!marks.length || checked || (guided && !evaluation.ok)}
                onClick={check}
              >
                <Check />
                {first ? 'Check again' : 'Check diagram'}
              </button>
            )}
          </div>
        </div>
      </div>
      <p className="draw-note">
        {showingMistakes
          ? 'Your first check counts toward your score. You can practice corrections here.'
          : 'E is the central atom in the chart. X is a bonded atom. Two dots mark a lone pair. A stroke to dots shows direction only.'}
      </p>
      {lesson && <WedgeLesson close={() => teach(false)} />}
    </section>
  )
}
