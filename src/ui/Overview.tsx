import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCheck,
  ChevronRight,
  Clock3,
  Crosshair,
  Flame,
  Layers,
  SlidersHorizontal,
  Target,
  Trophy,
  History,
  Activity,
} from 'lucide-react'
import { chart, counts, row, byId, type Geometry } from '../core/chemistry'
import { accuracy, skills, levels, ratio, streak, type Progress, type Metric } from '../core/progress'
import { modes, defaults, target, poolFor, withMode, type Mode, type Settings } from '../core/options'
import { icons, dateText } from './common'
import { Molecule } from './Molecule'

export type Actions = {
  configure: (s: Settings) => void
  start: (s: Settings) => void
  explore: (g: Geometry) => void
  practice: () => void
}
export const highlights: Mode[] = ['choice', 'recall', 'table', 'visual', 'speed']
export function ModeRow({ mode, click }: { mode: Mode; click: () => void }) {
  const Icon = icons[mode]
  return (
    <button className="mode" onClick={click}>
      <span className="tile-icon">
        <Icon />
      </span>
      <span>
        <b>{modes[mode][0]}</b>
        <small>{modes[mode][1]}</small>
      </span>
      <ChevronRight />
    </button>
  )
}
function Heatmap({ data, start }: { data: Metric[]; start: Actions['start'] }) {
  const [hover, setHover] = useState<Metric>()
  return (
    <section className="panel map">
      <div className="section-top">
        <h2>Geometry mastery</h2>
        <div className="legend">
          Unseen{' '}
          <div>
            {levels.map((l, n) => (
              <i className={'level l' + n} key={l} title={l} />
            ))}
          </div>{' '}
          Mastered
        </div>
      </div>
      <div className="heat">
        <span className="axis">Domains</span>
        {[0, 1, 2, 3, 4].map((n) => (
          <span key={n}>{n} LP</span>
        ))}
        {counts.map((n) => {
          const list = data.filter((d) => d.g.total === n)
          const score = Math.round(list.reduce((total, item) => total + item.score, 0) / list.length)
          return (
            <div className="rowcells" key={n}>
              <div className="rowtitle">
                <b>{n}</b>
                <span>{score}%</span>
              </div>
              {list.map((item) => (
                <button
                  key={item.g.id}
                  className={'level l' + item.level}
                  aria-label={item.g.axe + ', ' + item.g.name + ', ' + levels[item.level] + '. Practice'}
                  onFocus={() => setHover(item)}
                  onBlur={() => setHover(undefined)}
                  onMouseEnter={() => setHover(item)}
                  onMouseLeave={() => setHover(undefined)}
                  onClick={() => start(target(item.g))}
                >
                  <Molecule g={item.g} mini />
                  <b>{item.g.axe}</b>
                </button>
              ))}
              {Array.from({ length: 5 - list.length }, (_, i) => (
                <i className="invalid" key={i} />
              ))}
            </div>
          )
        })}
      </div>
      <div className="map-caption">
        {hover ? (
          <>
            <b>{hover.g.name}</b> · {levels[hover.level]} · {hover.score}%
          </>
        ) : (
          <>
            Select a geometry to practice <span>LP = lone pairs</span>
          </>
        )}
      </div>
    </section>
  )
}
export function Overview({
  progress,
  data,
  actions,
}: {
  progress: Progress
  data: Metric[]
  actions: Actions
}) {
  const { last, history, sessions } = progress
  const resume = history.length > 0
  const current = resume ? last : defaults
  const percent = Math.round(data.reduce((s, m) => s + m.score, 0) / 15)
  const weak = data
    .filter((m) => m.seen && m.level < 4)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 4)
  const hero = chart[3]
  const title = modes[current.mode][0]
  const included = poolFor(current)
  const due = data.filter((d) => d.seen && d.due <= Date.now())
  const domains = new Set(included.map((g) => g.total))
  const pool =
    included.length === 1
      ? included[0].axe
      : domains.size === 1 && row(included[0].total).length === included.length
        ? included[0].total + ' domains'
        : inclusive(included.length)
  function inclusive(n: number) {
    return n === 15 ? 'All geometries' : n + ' geometries'
  }
  return (
    <main className="wrap overview fade">
      <section className="hero panel">
        <div className="dotfield" />
        <div className="hero-content">
          <div className="eyebrow">
            <Layers />
            {resume ? 'Last session' : 'Study session'}
          </div>
          <h1>{title}</h1>
          <div className="details">
            {current.mode !== 'speed' && (
              <span>
                {current.mode === 'table'
                  ? current.variant
                  : current.mode === 'exam'
                    ? '25 fields + 18 questions'
                    : current.count + (current.count === 1 ? ' question' : ' questions')}
              </span>
            )}
            <span>{pool}</span>
            <span>
              {current.seconds
                ? current.seconds + ' sec'
                : '~' +
                  (current.mode === 'table'
                    ? 5
                    : current.mode === 'exam'
                      ? 15
                      : Math.ceil(current.count / 2)) +
                  ' min'}
            </span>
          </div>
          <div className="row">
            <button className="primary" onClick={() => actions.start(current)}>
              {resume ? 'Continue studying' : 'Start studying'}
              <ArrowRight />
            </button>
            <button className="secondary" onClick={() => actions.configure(current)}>
              <SlidersHorizontal />
              Customize
            </button>
          </div>
        </div>
        <div className="hero-art">
          <Molecule g={hero} hero cage angles />
        </div>
        <button
          className="structure-link"
          title="Explore tetrahedral geometry"
          onClick={() => actions.explore(hero)}
        >
          <b>{hero.axe}</b> Tetrahedral <ArrowUpRight />
        </button>
      </section>
      <section className="stats" aria-label="Progress">
        <div className="primary-stat">
          <svg viewBox="0 0 56 56" aria-hidden="true">
            <circle cx="28" cy="28" r="24" pathLength={100} />
            <circle cx="28" cy="28" r="24" strokeDasharray={percent + ' 100'} pathLength={100} />
            <circle cx="28" cy="4" r="2.5" fill="var(--mint)" stroke="none" />
          </svg>
          <div>
            <span>Overall mastery</span>
            <strong>{percent}%</strong>
          </div>
        </div>
        <div>
          <span>
            <Trophy />
            Mastered
          </span>
          <strong>
            {data.filter((d) => d.level === 4).length}
            <small> / 15</small>
          </strong>
        </div>
        <div>
          <span>
            <Flame />
            Study streak
          </span>
          <strong>
            {streak(history)}
            <small> {streak(history) === 1 ? 'day' : 'days'}</small>
          </strong>
        </div>
        <div>
          <span>
            <CheckCheck />
            Questions
          </span>
          <strong>{history.length}</strong>
        </div>
        <div>
          <span>
            <Target />
            Accuracy
          </span>
          <strong>{history.length ? accuracy(history) + '%' : '—'}</strong>
        </div>
      </section>
      <div className="dashboard">
        <Heatmap data={data} start={actions.start} />
        <section className="panel quick">
          <div className="section-top">
            <h2>Quick practice</h2>
            <button className="text mint" onClick={actions.practice}>
              All modes <ArrowRight />
            </button>
          </div>
          {highlights.map((mode) => (
            <ModeRow mode={mode} key={mode} click={() => actions.configure(withMode(defaults, mode))} />
          ))}
        </section>
        <section className="panel history">
          <div className="section-top">
            <h2>Recent sessions</h2>
            <History />
          </div>
          {sessions.length ? (
            sessions
              .slice(-4)
              .reverse()
              .map((sess) => (
                <div className="historyRow" key={sess.start}>
                  <b>{modes[sess.mode][0]}</b>
                  <span>{dateText(sess.end)}</span>
                  <span>
                    {sess.right}/{sess.total}
                  </span>
                  {ratio(sess.right, sess.total)}%
                </div>
              ))
          ) : (
            <div className="empty-mini">
              <Clock3 />
              Your study history will appear here.
            </div>
          )}
        </section>
        <section className="panel history">
          <div className="section-top">
            <h2>Needs practice</h2>
            {due.length ? (
              <button
                className="text mint"
                onClick={() =>
                  actions.configure({ ...withMode(defaults, 'weak'), ids: due.map((d) => d.g.id) })
                }
              >
                {due.length} due <ArrowRight />
              </button>
            ) : (
              <Activity />
            )}
          </div>
          {weak.length ? (
            weak.map(({ g, score }) => (
              <button
                key={g.id}
                className="historyRow"
                onClick={() => actions.start(target(byId[g.id]))}
              >
                <b>{g.name}</b>
                <span>{g.axe}</span>
                {score}% <ChevronRight />
              </button>
            ))
          ) : (
            <div className="empty-mini">
              <Crosshair />
              {history.length ? 'All studied geometries mastered.' : 'Practice to identify weak spots.'}
            </div>
          )}
        </section>
        {!!history.length && (
          <section className="panel progress-skills">
            <div className="section-top">
              <h2>Accuracy by skill</h2>
              <small>All sessions</small>
            </div>
            <div>
              {Object.entries(skills).map(([key, label]) => {
                const attempts = history.filter((a) => a.skill === key)
                return (
                  <div className="skill" key={key}>
                    <span>{label}</span>
                    <div className="bar">
                      <div style={{ width: accuracy(attempts) + '%' }} />
                    </div>
                    <span>{attempts.length ? accuracy(attempts) + '%' : '—'}</span>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
