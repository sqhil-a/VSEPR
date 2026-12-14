import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  ArrowRight,
  Check,
  CircleHelp,
  CornerDownLeft,
  Flame,
  Lightbulb,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react'
import { byId, row, counts, type Site, type Count, type Geometry, axe } from '../core/chemistry'
import { type Settings, modes } from '../core/options'
import { isCorrect, makeQuestion, nextGeometry, type Question } from '../core/questions'
import { type Attempt } from '../core/progress'
import { ChartDiagram } from '../ui/ChartDiagram'
import { Molecule } from '../ui/Molecule'
import { Segments, timeText } from '../ui/common'

function Builder({
  layout,
  change,
  locked,
}: {
  layout: Site[]
  change: (l: Site[]) => void
  locked: boolean
}) {
  const n = layout.length as Count
  const [site, choose] = useState<Site>('bond')
  const [reset, resetView] = useState(0)
  const place = (i: number) =>
    change(layout.map((s, k) => (k === i ? (s === site ? 'empty' : site) : s)))
  return (
    <div className="builder">
      <div className="builder-view">
        <Molecule
          key={n}
          g={row(n)[0]}
          cage
          animate
          layout={layout}
          reset={reset}
          place={locked ? undefined : place}
        />
        <button className="icon" aria-label="Reset camera" onClick={() => resetView(reset + 1)}>
          <RotateCcw />
        </button>
      </div>
      <div className="builder-tools">
        <b>Total domains</b>
        <Segments
          label="Total domains"
          options={counts}
          value={n}
          change={(v) => {
            if (!locked && v !== n) change(Array(v).fill('empty'))
          }}
        />
        <b>Place on a numbered site</b>
        {(['bond', 'lone', 'empty'] as Site[]).map((s, i) => (
          <button key={s} disabled={locked} aria-pressed={site === s} onClick={() => choose(s)}>
            <i className={s} />
            {['Bonded atom', 'Lone pair', 'Clear site'][i]}{' '}
            <span>{layout.filter((v) => v === s).length}</span>
          </button>
        ))}
        <small>Drag the model to rotate it.</small>
      </div>
    </div>
  )
}
function playTone(ok: boolean) {
  try {
    const ctx = new AudioContext()
    const oscillator = ctx.createOscillator(),
      gain = ctx.createGain()
    oscillator.frequency.value = ok ? 660 : 240
    oscillator.connect(gain).connect(ctx.destination)
    gain.gain.setValueAtTime(0.032, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    oscillator.start()
    oscillator.stop(ctx.currentTime + 0.13)
    oscillator.onended = () => void ctx.close()
  } catch {
    /* Sound is optional on browsers with restricted audio. */
  }
}
function questionDetail(q: Question, layout: Site[]) {
  if (q.kind !== 'build') return ''
  const bonds = layout.filter((s) => s === 'bond').length,
    pairs = layout.filter((s) => s === 'lone').length
  return axe(bonds, pairs) + ' · ' + layout.map((v, i) => i + 1 + ' ' + v).join(', ')
}
type Props = {
  s: Settings
  history: Attempt[]
  sound: boolean
  record: (a: Attempt[]) => void
  finish: (a: Attempt[]) => void
  replay?: Attempt
}
export default function Questions({ s, history, sound, record, finish, replay }: Props) {
  const speed = s.mode === 'speed',
    exam = s.mode === 'exam'
  const start = useRef(Date.now()),
    began = useRef(Date.now())
  const [remaining, tick] = useState(s.seconds)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [feedback, setFeedback] = useState<Attempt>()
  const [answer, setAnswer] = useState<string[]>([])
  const [layout, change] = useState<Site[]>(() => Array(4).fill('empty'))
  const [hint, show] = useState(false),
    [unsure, flag] = useState(false)
  const [view, reset] = useState(0)
  const [serial, bump] = useState(0)
  const retries = useRef<{ at: number; attempt: Attempt }[]>([])
  const timer = useRef<number>(0)
  const [q, setQ] = useState(() =>
    makeQuestion(s, replay ? byId[replay.id] : nextGeometry(s, history, [], 0), 0, history, replay),
  )
  const [pose, setPose] = useState(() => Math.random() * 2 - 1)
  const input = useRef<HTMLInputElement>(null)
  const typed = ['name', 'number', 'angles'].includes(q.kind)
  const guided = s.difficulty === 'Guided' && s.hints
  const last = !speed && attempts.length >= s.count
  const answered = !!feedback
  const valid = q.kind === 'build' ? !layout.includes('empty') : !!answer[0]?.trim()
  useEffect(() => {
    if (!speed) window.scrollTo(0, 0)
    input.current?.focus({ preventScroll: true })
  }, [serial])
  useEffect(() => {
    if (!s.seconds) return
    const t = setInterval(
      () => tick(Math.max(0, s.seconds - Math.floor((Date.now() - start.current) / 1000))),
      100,
    )
    return () => {
      clearInterval(t)
      clearTimeout(timer.current)
    }
  }, [s.seconds])
  useEffect(() => {
    if (s.seconds && remaining === 0) finish(attempts)
  }, [remaining])
  function advance(list: Attempt[], latest: Attempt[]) {
    if (!speed && list.length >= s.count) {
      finish(list)
      return
    }
    const index = list.length
    // Space retries among fresh questions, including when several answers were missed in a row.
    const due = retries.current.findIndex(
      (r) =>
        r.at <= index &&
        (index === s.count - 1 || list.at(-1)?.id !== r.attempt.id || s.ids.length === 1),
    )
    const retry = due < 0 ? undefined : retries.current.splice(due, 1)[0].attempt
    let g: Geometry
    if (retry) g = byId[retry.id]
    else if (replay) g = byId[replay.id]
    else g = nextGeometry(s, latest, list, index)
    const next = makeQuestion(s, g, index, latest, retry)
    setQ(next)
    setFeedback(undefined)
    setAnswer([])
    show(false)
    flag(false)
    change(Array(4).fill('empty'))
    bump((n) => n + 1)
    setPose(Math.random() * 2 - 1)
    began.current = Date.now()
  }
  function submit(values = answer, skipped = false) {
    if (answered) return
    const ok = !skipped && isCorrect(q, values, layout)
    const attempt: Attempt = {
      id: q.g.id,
      mode: q.mode,
      skill: q.skill,
      subtype: q.subtype,
      formula: q.formula,
      targetAngle: q.targetAngle,
      at: Date.now(),
      ms: Date.now() - began.current,
      prompt: (q.model ? q.g.axe : q.context) + ' · ' + q.task,
      response: skipped ? 'Skipped' : questionDetail(q, layout) || values.join(', '),
      correct: q.answers.join(', '),
      ok,
      hint: hint || guided,
      unsure,
      explanation: q.explanation,
    }
    const list = [...attempts, attempt],
      latest = [...history, attempt]
    setAttempts(list)
    record([attempt])
    if (
      !ok &&
      !exam &&
      s.instant &&
      !retries.current.some((r) => r.attempt.id === attempt.id && r.attempt.subtype === attempt.subtype)
    ) {
      retries.current.push({
        at: speed ? list.length + 3 : Math.min(s.count - 1, list.length + 2),
        attempt,
      })
    }
    if (!s.instant) {
      advance(list, latest)
      return
    }
    setFeedback(attempt)
    if (speed) {
      if (sound) playTone(ok)
      timer.current = window.setTimeout(() => advance(list, latest), ok ? 275 : 720)
    }
  }
  function pick(v: string) {
    if (answered) return
    if (q.kind === 'multi')
      setAnswer(answer.includes(v) ? answer.filter((i) => i !== v) : [...answer, v])
    else {
      setAnswer([v])
      submit([v])
    }
  }
  function shortcut(e: KeyboardEvent | globalThis.KeyboardEvent) {
    if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
    if (e.key === 'Enter') {
      if ((e.target as HTMLElement).closest('[role="button"]')) return
      if (answered && !speed) {
        e.preventDefault()
        advance(attempts, history)
      } else if (!answered && valid && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        submit()
      }
    }
    if (e.target instanceof HTMLInputElement || answered) return
    if (/^[1-9]$/.test(e.key) && q.options[+e.key - 1] && !typed && q.kind !== 'build') {
      e.preventDefault()
      pick(q.options[+e.key - 1])
    }
  }
  useEffect(() => {
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })
  const index = attempts.length + (answered ? 0 : 1)
  const optionName =
    q.kind === 'multi'
      ? 'Select all that apply'
      : typed && q.kind === 'angles'
        ? q.subtype === 'chart'
          ? 'Use < or << for compression and commas between different angles.'
          : 'Use degrees, separated by commas.'
        : ''
  const streak = attempts.length - attempts.findLastIndex((a) => !a.ok) - 1
  const showOptions = q.kind === 'choice' || q.kind === 'multi'
  const options = q.options
  return (
    <div className="quiz">
      <div className="progress-caption">
        <span>{speed ? 'Question ' + index : (exam ? 'Part 2 · ' : '') + index + ' / ' + s.count}</span>
        {speed && (
          <span>
            <Flame />
            {streak} in a row
          </span>
        )}
        {s.seconds > 0 && (
          <span className={remaining <= 5 ? 'bad' : ''}>
            <Timer />
            {timeText(remaining)}
          </span>
        )}
      </div>
      <div className="bar">
        <div style={{ width: (speed ? remaining / s.seconds : index / s.count) * 100 + '%' }} />
      </div>
      <section className="question panel fade" key={serial}>
        <div className="eyebrow">
          {q.subtype === 'electron' && typed ? 'Electron geometry' : modes[q.mode][0]}
        </div>
        {q.model ? (
          <div className="question-model">
            <Molecule variation={pose} reset={view} g={q.g} showPairs={q.pairs} />
            <button
              className="icon"
              aria-label="Reset camera"
              title="Reset camera"
              onClick={() => reset(view + 1)}
            >
              <RotateCcw />
            </button>
            <small>{q.context} · Drag to rotate</small>
          </div>
        ) : (
          q.kind !== 'build' && (
            <div className={'context ' + (q.formula ? 'formula' : '')}>{q.context}</div>
          )
        )}
        <h1 className={q.model || q.kind === 'build' ? 'task prominent' : 'task'}>{q.task}</h1>
        {optionName && <small>{optionName}</small>}
        {q.kind === 'build' && <Builder layout={layout} change={change} locked={answered} />}
        {typed && (
          <input
            className="answer-input"
            aria-label="Your answer"
            ref={input}
            inputMode={q.kind === 'number' ? 'numeric' : 'text'}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            readOnly={answered}
            placeholder={q.kind === 'angles' ? 'Enter angle values' : 'Type your answer'}
            value={answer[0] ?? ''}
            onChange={(e) => setAnswer([e.target.value])}
          />
        )}
        {showOptions && (
          <div className={'choices ' + (options.length > 6 ? 'many' : '')}>
            {options.map((o, i) => (
              <button
                key={o}
                aria-pressed={answer.includes(o)}
                onClick={() => pick(o)}
                aria-disabled={answered}
                className={
                  answered
                    ? q.answers.includes(o)
                      ? 'correct'
                      : answer.includes(o)
                        ? 'incorrect'
                        : ''
                    : ''
                }
              >
                {i < 9 && <kbd>{i + 1}</kbd>} {o}{' '}
                {answered && q.answers.includes(o) ? (
                  <Check />
                ) : answered && answer.includes(o) ? (
                  <X />
                ) : (
                  answer.includes(o) && <Check />
                )}
              </button>
            ))}
          </div>
        )}
        {(guided || hint) && !answered && (
          <div className="hint">
            <Lightbulb />
            {q.hint}
          </div>
        )}
        {feedback && !speed ? (
          <div role="status" className={'feedback ' + (feedback.ok ? 'pass' : 'miss')}>
            <b>
              {feedback.ok ? (
                <>
                  <Check />
                  Correct
                </>
              ) : (
                <>
                  <X />
                  Correct answer · {feedback.correct}
                </>
              )}
            </b>
            {q.subtype === 'chart' && <ChartDiagram g={q.g} />}
            <p>{feedback.explanation}</p>
            {!feedback.ok && q.kind === 'build' && (
              <div className="correct-model">
                <Molecule g={q.g} cage />
                <small>One valid arrangement</small>
              </div>
            )}
            <button className="primary" autoFocus onClick={() => advance(attempts, history)}>
              {last ? 'View results' : 'Continue'} <CornerDownLeft />
            </button>
          </div>
        ) : (
          !speed && (
            <div className="question-tools">
              {s.hints && !guided && !hint && (
                <button className="text" aria-pressed={hint} onClick={() => show(true)}>
                  <Lightbulb />
                  {q.formula ? 'Lewis hint' : 'Hint'}
                </button>
              )}
              <button className="text" aria-pressed={unsure} onClick={() => flag(!unsure)}>
                <CircleHelp />
                Unsure
              </button>
              <span />
              <button className="text" onClick={() => submit([], true)}>
                Skip
              </button>
              {q.kind !== 'choice' && (
                <button className="primary" disabled={!valid} onClick={() => submit()}>
                  {s.instant ? 'Check' : 'Submit'} <ArrowRight />
                </button>
              )}
            </div>
          )
        )}
      </section>
    </div>
  )
}
