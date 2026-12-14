import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, RotateCcw, Timer, X } from 'lucide-react'
import {
  chart,
  anglesText,
  chartAnglesText,
  chartExplanation,
  row,
  counts,
  domains,
  describe,
  type Geometry,
} from '../core/chemistry'
import { type Attempt, accuracy } from '../core/progress'
import { poolFor, type Settings } from '../core/options'
import { gradeCell, acceptsName, acceptsAngles } from '../core/validation'
import { shuffle } from '../core/questions'
import { ChartDiagram } from '../ui/ChartDiagram'
import { Modal, timeText } from '../ui/common'

type Answers = Record<string, string>
type Props = {
  s: Settings
  exam: boolean
  finish: (a: Attempt[]) => void
  record: (a: Attempt[]) => void
}
export default function TableLab({ s, exam, finish, record }: Props) {
  const variant = exam ? 'Complete mastery' : s.variant
  const instant = !exam && variant !== 'Complete mastery' && s.instant
  const diagrams = variant === 'Label diagrams',
    ibAngles = variant === 'IB chart angles',
    angles = ibAngles || variant === 'Bond angles',
    drag = variant === 'Drag and drop'
  const solution = (g: Geometry) =>
    ibAngles ? chartAnglesText(g) : angles ? anglesText(g.angles) : g.chartName
  const [run, setRun] = useState(0)
  const create = () => {
    const pool = poolFor(s)
    return variant === 'Missing cells'
      ? shuffle(pool).slice(0, Math.max(1, Math.round((s.missing * pool.length) / 100)))
      : pool
  }
  const [active, setActive] = useState(create)
  const complete = variant === 'Complete mastery'
  const allHeaders = complete ? counts.flatMap((n) => ['name-' + n, 'angle-' + n]) : []
  const [headers, setHeaders] = useState(allHeaders)
  const [bank, setBank] = useState(() => shuffle(active.map((g) => g.name)))
  const [input, change] = useState<Answers>({})
  const [checked, setChecked] = useState<Answers>({})
  const [hints, hint] = useState<string[]>([])
  const [picked, pick] = useState('')
  const [results, grade] = useState<Attempt[]>([])
  const [prior, store] = useState<Attempt[]>([])
  const [confirm, ask] = useState(false)
  const start = useRef(Date.now())
  const [elapsed, tick] = useState(0)
  const refs = useRef<Record<string, HTMLElement | null>>({})
  const graded = results.length > 0
  const timedOut = !!s.seconds && elapsed >= s.seconds
  const ids = chart.filter((g) => active.includes(g)).map((g) => g.id)
  const total = ids.length + headers.length
  const completed = [...ids, ...headers].filter((id) => input[id]?.trim()).length
  const errors = results.filter((a) => !a.ok)
  const check = () => {
    if (graded) return
    const ms = Date.now() - start.current
    const attempts = active.map((g): Attempt => {
      const response = input[g.id]?.trim() || ''
      const first = checked[g.id] ?? response
      return {
        at: Date.now(),
        id: g.id,
        mode: 'table',
        subtype: ibAngles ? 'chart' : 'table',
        skill: angles ? 'angle' : 'table',
        prompt:
          g.total +
          ' domains, ' +
          g.pairs +
          ' lone pairs · ' +
          (ibAngles ? 'IB chart angles' : angles ? 'Ideal bond angles' : 'Molecular geometry'),
        response: first || 'Blank',
        correct: solution(g),
        explanation: ibAngles ? chartExplanation(g) : describe(g) + (angles ? ' ' + g.note : ''),
        ms: ms / total,
        hint: hints.includes(g.id),
        unsure: false,
        ok: gradeCell(g, variant, first),
      }
    })
    for (const key of headers) {
      const g = chart.find((g) => g.total === Number(key.at(-1)))!
      const name = key.startsWith('name')
      const correct = name ? g.electron : anglesText(g.ideal)
      const response = input[key]?.trim() || 'Blank'
      attempts.push({
        id: g.id,
        at: Date.now(),
        ms: ms / total,
        mode: 'table',
        skill: name ? 'electron' : 'angle',
        subtype: key,
        prompt: g.total + ' domains · ' + (name ? 'Electron geometry' : 'Ideal domain angles'),
        response,
        correct,
        explanation:
          g.total +
          ' domains give a ' +
          g.electron.toLowerCase() +
          ' arrangement with ideal angles of ' +
          anglesText(g.ideal) +
          '.',
        ok: name ? acceptsName(response, correct) : acceptsAngles(response, correct),
        unsure: false,
        hint: false,
      })
    }
    if (exam) finish(attempts)
    else {
      grade(attempts)
      record(attempts)
      tick(Math.floor(ms / 1000))
    }
  }
  useEffect(() => {
    if (graded) return
    const timer = setInterval(() => tick(Math.floor((Date.now() - start.current) / 1000)), 300)
    return () => clearInterval(timer)
  }, [graded, run])
  useEffect(() => {
    if (timedOut && !graded) {
      ask(false)
      check()
    }
  }, [timedOut, graded])
  function restart(retry: boolean) {
    const next = retry
      ? chart.filter((g) =>
          errors.some((a) => (a.subtype === 'table' || a.subtype === 'chart') && a.id === g.id),
        )
      : create()
    setHeaders(retry ? headers.filter((k) => errors.some((a) => a.subtype === k)) : allHeaders)
    setActive(next)
    setBank(shuffle(next.map((g) => g.name)))
    change({})
    grade([])
    setChecked({})
    hint([])
    pick('')
    store([...prior, ...results])
    ask(false)
    start.current = Date.now()
    tick(0)
    setRun(run + 1)
  }
  function mark(id: string, v: string) {
    if (instant && v.trim()) setChecked((old) => ({ ...old, [id]: v.trim() }))
  }
  function put(id: string, v: string) {
    if (!v || graded || checked[id]) return
    change({ ...input, [id]: v })
    mark(id, v)
    pick('')
  }
  function navigate(e: KeyboardEvent, g: Geometry) {
    const order = counts.flatMap((n) => [
      ...headers.filter((k) => k.endsWith('-' + n)),
      ...ids.filter((k) => k.startsWith(n + '-')),
    ])
    const i = order.indexOf(g.id)
    const key = e.key
    let next = ''
    if (key === 'Enter' && !drag) next = order[(i + 1) % order.length]
    if (key === 'ArrowDown' || key === 'ArrowUp')
      next = g.total + (key === 'ArrowUp' ? -1 : 1) + '-' + g.pairs
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (e.target instanceof HTMLInputElement && e.target.value && !e.altKey) return
      next = order[i + (key === 'ArrowLeft' ? -1 : 1)]
    }
    if (next) {
      e.preventDefault()
      refs.current[next]?.focus()
    }
  }
  const canHint = s.hints && !exam && ['Blank table', 'Missing cells'].includes(variant)
  return (
    <div className="table-lab fade">
      <div className="section-top">
        <h1>{exam ? 'Part 1 · Blank table' : variant}</h1>
        <div className="row">
          <span className="clock">
            <Timer />
            {timeText(s.seconds ? Math.max(0, s.seconds - elapsed) : elapsed)}
          </span>
          <button
            className="icon"
            aria-label="Reset table"
            title="Reset table"
            onClick={() => (completed ? ask(true) : restart(false))}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      <p>
        {complete
          ? 'For each row enter its electron domain geometry and all ideal domain angles, then name each molecular geometry. Separate angles with commas.'
          : ibAngles
            ? 'Enter the angle labels from the IB HL chart. Use < or << for compression. Separate different values with commas.'
            : angles
              ? 'Enter all ideal X–A–X bond angles in degrees. Separate values with commas. Ignore distortions.'
              : drag
                ? 'Drag a name into a cell, or select a name and then a cell. Names can repeat.'
                : diagrams
                  ? 'Name each shape on the IB HL chart. E is the central atom, X is a bonded atom and two dots represent a lone pair.'
                  : 'Enter the molecular geometry for each open cell. Rows count total domains, columns count lone pairs.'}
        {instant && !graded && ' Your first entry is graded when you leave a cell.'}
      </p>
      {drag && !graded && (
        <div className="bank">
          {[...new Set(bank)].map((name) => (
            <button
              draggable
              key={name}
              aria-pressed={picked === name}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', name)}
              onClick={() => pick(picked === name ? '' : name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="chart-scroll">
        <div className={'table-grid ' + (complete ? 'complete' : '')} key={run}>
          <b>{complete ? 'Domains · Geometry & angles' : 'Total domains'}</b>
          {[0, 1, 2, 3, 4].map((n) => (
            <b key={n}>
              {n === 0 ? (
                <>
                  <span>Basic geometry</span>0 lone pairs
                </>
              ) : (
                n + ' lone pair' + (n === 1 ? '' : 's')
              )}
            </b>
          ))}
          {counts.map((n) => (
            <div className="rowcells" key={n}>
              <div className="rowtitle">
                <span className="domain-count">{n}</span>
                {complete && (
                  <div>
                    {['name-', 'angle-'].map((prefix) => {
                      const key = prefix + n,
                        name = prefix === 'name-'
                      const result = results.find((a) => a.subtype === key)
                      const label = name ? 'Electron geometry' : 'Domain angles'
                      return headers.includes(key) ? (
                        <div key={key} className={result ? (result.ok ? 'good' : 'bad') : ''}>
                          <input
                            aria-label={n + ' domains, ' + label}
                            ref={(el) => {
                              refs.current[key] = el
                            }}
                            value={input[key] ?? ''}
                            placeholder={label}
                            autoComplete="off"
                            spellCheck={false}
                            readOnly={graded}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                refs.current[
                                  name && headers.includes('angle-' + n)
                                    ? 'angle-' + n
                                    : (ids.find((id) => id.startsWith(n + '-')) ??
                                      headers[headers.indexOf(key) + 1])
                                ]?.focus()
                              }
                              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                                e.preventDefault()
                                refs.current[prefix + (n + (e.key === 'ArrowDown' ? 1 : -1))]?.focus()
                              }
                            }}
                            onChange={(e) => change({ ...input, [key]: e.target.value })}
                          />
                          {result && !result.ok && <small className="bad">{result.correct}</small>}
                        </div>
                      ) : (
                        <small key={key}>{name ? domains[n].name : anglesText(domains[n].angles)}</small>
                      )
                    })}
                  </div>
                )}
              </div>
              {row(n).map((g) => {
                const id = g.id,
                  enabled = active.includes(g)
                const answer = input[id] ?? ''
                const evaluated = enabled && (graded || checked[id] !== undefined)
                const ok = gradeCell(g, variant, answer)
                const label = n + ' domains, ' + g.pairs + ' lone pairs'
                const target = {
                  ref: (el: HTMLElement | null) => {
                    refs.current[id] = el
                  },
                  'aria-label': label,
                  onKeyDown: (e: KeyboardEvent) => navigate(e, g),
                }
                return (
                  <div
                    key={id}
                    className={
                      'labcell ' +
                      (evaluated ? (ok ? 'correct' : 'incorrect') : enabled ? 'active' : 'fixed')
                    }
                  >
                    {enabled ? (
                      <>
                        {angles && <b>{g.chartName}</b>}
                        {(diagrams || hints.includes(id)) && <ChartDiagram g={g} />}
                        {drag ? (
                          <button
                            {...target}
                            aria-disabled={evaluated}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault()
                              const name = e.dataTransfer.getData('text/plain')
                              if (bank.some((n) => n === name)) put(id, name)
                            }}
                            onClick={() =>
                              picked ? put(id, picked) : !evaluated && change({ ...input, [id]: '' })
                            }
                          >
                            {answer || '+'}
                          </button>
                        ) : (
                          <input
                            {...target}
                            autoComplete="off"
                            spellCheck={false}
                            placeholder={angles ? '°' : '…'}
                            readOnly={evaluated}
                            value={answer}
                            onBlur={() => mark(id, answer)}
                            onChange={(e) => change({ ...input, [id]: e.target.value })}
                          />
                        )}
                        {canHint && !evaluated && !hints.includes(id) && (
                          <button className="cellhint" onClick={() => hint([...hints, id])}>
                            Hint
                          </button>
                        )}
                        {evaluated && (
                          <small aria-live="polite">
                            {ok ? (
                              <>
                                <Check /> Correct
                              </>
                            ) : (
                              <>
                                <X />
                                {solution(g)}
                              </>
                            )}
                          </small>
                        )}
                      </>
                    ) : (
                      <>
                        {variant === 'Missing cells' || prior.length ? (
                          <b>{solution(g)}</b>
                        ) : (
                          <span>—</span>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
              {Array.from({ length: 6 - n }, (_, i) => (
                <i className="invalid" key={i} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="labfooter">
        <b>
          {graded
            ? accuracy(results) + '% accuracy · ' + (total - errors.length) + '/' + total + ' correct'
            : completed + ' / ' + total + ' filled'}
        </b>
        <div className="row">
          {graded && !!errors.length && (
            <button className="secondary" onClick={() => restart(true)}>
              Retry incorrect ({errors.length})
            </button>
          )}
          {graded ? (
            <button className="primary" onClick={() => finish([...prior, ...results])}>
              View results
            </button>
          ) : (
            <button className="primary" onClick={check}>
              {exam ? 'Submit & continue' : 'Check answers'}
            </button>
          )}
        </div>
      </div>
      {confirm && (
        <Modal title="Reset this table?" close={() => ask(false)}>
          <p className="inset">Your entries will be cleared. Graded attempts stay in your history.</p>
          <footer className="modal-footer">
            <button className="text" onClick={() => ask(false)}>
              Cancel
            </button>
            <button className="secondary" onClick={() => restart(false)}>
              Reset table
            </button>
          </footer>
        </Modal>
      )}
    </div>
  )
}
