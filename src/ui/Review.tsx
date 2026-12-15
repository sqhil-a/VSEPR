import { useState } from 'react'
import { ArrowRight, BookOpenCheck, ChevronRight, RotateCcw, Trophy } from 'lucide-react'
import { Sketch } from './Sketch'
import { solution, levels } from '../core/drawing'
import { byId, chart } from '../core/chemistry'
import { modes, type Settings } from '../core/options'
import {
  accuracy,
  mistakes,
  record,
  skills,
  type Attempt,
  type Progress,
  type Session,
  type Skill,
} from '../core/progress'
import { Status, timeText, dateText } from './common'
export function ReviewList({ attempts, retry }: { attempts: Attempt[]; retry: (a: Attempt) => void }) {
  return (
    <div className="reviews panel">
      {attempts.map((a, i) => (
        <details key={a.at + '-' + i}>
          <summary>
            <Status ok={a.ok} />
            <span>
              <b>{a.prompt}</b>
              <small>
                {skills[a.skill]} · {dateText(a.at)}{' '}
                {a.hint && a.drawingLevel !== 'Guided' ? ' · Hint used' : ''}
                {a.unsure ? ' · Unsure' : ''}
              </small>
            </span>
            <ChevronRight />
          </summary>
          <div className="review-detail">
            {a.sketch && (
              <div className="review-drawings">
                <div>
                  Your drawing
                  <Sketch marks={a.sketch} />
                </div>
                <div>
                  Chart view
                  <Sketch marks={solution(byId[a.id])} />
                </div>
              </div>
            )}
            <dl>
              <div>
                <dt>Your answer</dt>
                <dd>{a.response}</dd>
              </div>
              <div>
                <dt>Correct answer</dt>
                <dd>{a.correct}</dd>
              </div>
            </dl>
            <p>{a.explanation}</p>
            <button className="secondary" onClick={() => retry(a)}>
              <RotateCcw />
              Practice again
            </button>
          </div>
        </details>
      ))}
    </div>
  )
}
export function Notebook({
  progress,
  retry,
  train,
}: {
  progress: Progress
  retry: (a: Attempt) => void
  train: () => void
}) {
  const [skill, filter] = useState('all')
  const all = mistakes(progress.history)
  const list = all.filter((a) => skill === 'all' || a.skill === skill)
  return (
    <main className="page wrap fade narrow">
      <div className="page-title">
        <h1>Mistake notebook</h1>
        <button className="primary" onClick={train}>
          Weakness training <ArrowRight />
        </button>
      </div>
      {all.length ? (
        <>
          <div className="section-top">
            <span>
              {list.length} {list.length === 1 ? 'question' : 'questions'}
            </span>
            <select value={skill} aria-label="Skill" onChange={(e) => filter(e.target.value)}>
              <option value="all">All skills</option>
              {Object.entries(skills).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          {list.length ? (
            <ReviewList attempts={list} retry={retry} />
          ) : (
            <p>No mistakes for this skill.</p>
          )}
        </>
      ) : (
        <div className="panel blank">
          <BookOpenCheck />
          <h2>No mistakes yet</h2>
          <p>Missed questions, corrections and explanations will be saved here.</p>
        </div>
      )}
    </main>
  )
}
export type Summary = {
  s: Settings
  items: Attempt[]
  session: Session
  milestones: string[]
  best?: number
}
export function Results({
  summary,
  again,
  home,
  retry,
}: {
  summary: Summary
  again: (s: Settings) => void
  home: () => void
  retry: (a: Attempt) => void
}) {
  const { s, items, session, milestones, best } = summary
  const duration = (session.end - session.start) / 1000
  const speed = s.mode === 'speed',
    exam = s.mode === 'exam'
  const [onlyMissed, toggle] = useState(false)
  const right = items.filter((a) => a.ok).length
  const difficult = chart.filter((g) =>
    items.some((a) => a.id === g.id && (!a.ok || (a.hint && a.drawingLevel !== 'Guided') || a.unsure)),
  )
  const draw = s.mode === 'draw'
  const memory = draw && s.difficulty !== 'Advanced'
  function practiceDrawings(ids: string[]) {
    again({ ...s, difficulty: 'Advanced', ids, count: ids.length })
  }
  const complete = exam && right === 43
  return (
    <main className="wrap page narrow results fade">
      <div className="page-title">
        <h1>{exam ? 'Mastery exam results' : modes[s.mode][0] + ' results'}</h1>
        <button className="text" onClick={home}>
          Overview <ArrowRight />
        </button>
      </div>
      {(!!milestones.length || complete) && (
        <div className="milestone">
          <Trophy />
          {complete ? 'Perfect exam · 43 out of 43' : 'Mastered ' + milestones.join(', ')}
        </div>
      )}
      {draw && (
        <p className="drawing-score">
          {levels[s.difficulty][0]} ·{' '}
          {s.difficulty === 'Guided'
            ? 'Guided diagrams count as assisted practice.'
            : 'Scores use the first check of each diagram.'}
        </p>
      )}
      <div className="panel score">
        <div>
          <small>Accuracy</small>
          <b>{accuracy(items)}%</b>
        </div>
        <div>
          <small>Correct</small>
          <b>
            {right} / {items.length}
          </b>
        </div>
        <div>
          <small>Time</small>
          <b>{timeText(duration)}</b>
        </div>
        <div>
          <small>Avg. response</small>
          <b>
            {items.length
              ? (items.reduce((t, a) => t + a.ms, 0) / 1000 / items.length).toFixed(1) + 's'
              : '—'}
          </b>
        </div>
      </div>
      {speed && (
        <div className="info">
          Score <b>{session.score}</b> · Personal best <b>{best}</b> · Longest streak{' '}
          <b>{record(items, s.mode, session.start).best}</b>
        </div>
      )}
      {s.seconds > 0 && !speed && s.mode !== 'table' && items.length < s.count && (
        <p>Time expired with {s.count - items.length} unanswered. Accuracy covers submitted answers.</p>
      )}
      {items.length > 0 && (
        <section className="section-gap">
          <h2>Performance by skill</h2>
          {Object.entries(skills).map(([key, label]) => {
            const a = items.filter((i) => i.skill === (key as Skill))
            return a.length ? (
              <div className="skill" key={key}>
                <span>{label}</span>
                <div className="bar">
                  <div style={{ width: accuracy(a) + '%' }} />
                </div>
                <span>
                  {a.filter((i) => i.ok).length}/{a.length}
                </span>
              </div>
            ) : null
          })}
          {difficult.length > 0 && (
            <p>
              <b>Review next</b> · {difficult.map((g) => g.axe + ' ' + g.name).join(', ')}
            </p>
          )}
        </section>
      )}
      <div className="row result-actions">
        {memory && (
          <button
            className="primary"
            onClick={() => practiceDrawings([...new Set(items.map((a) => a.id))])}
          >
            Try from memory <ArrowRight />
          </button>
        )}
        {draw && !memory && difficult.length > 0 && (
          <button className="primary" onClick={() => practiceDrawings(difficult.map((g) => g.id))}>
            Review again <ArrowRight />
          </button>
        )}
        <button
          className={memory || (draw && difficult.length) ? 'secondary' : 'primary'}
          onClick={() => again(s)}
        >
          <RotateCcw />
          Study again
        </button>
        <button className="secondary" onClick={home}>
          Done
        </button>
      </div>
      {!!items.length && (
        <section className="section-gap">
          <div className="section-top">
            <h2>Answer review</h2>
            <button className="text" onClick={() => toggle(!onlyMissed)}>
              {onlyMissed ? 'Show all' : 'Missed only'}
            </button>
          </div>
          {onlyMissed && right === items.length ? (
            <p>All answers correct.</p>
          ) : (
            <ReviewList attempts={onlyMissed ? items.filter((a) => !a.ok) : items} retry={retry} />
          )}
          {exam && (
            <>
              <h2 className="section-gap">By geometry</h2>
              {chart.map((g) => {
                const list = items.filter((a) => byId[a.id] === g)
                return (
                  <div className="skill" key={g.id}>
                    <span>
                      {g.axe} · {g.name}
                    </span>
                    <span>
                      {[...new Set(list.filter((a) => !a.ok).map((a) => skills[a.skill]))].join(', ')}
                    </span>
                    <span>
                      {list.filter((a) => a.ok).length}/{list.length}
                    </span>
                  </div>
                )
              })}
            </>
          )}
        </section>
      )}
    </main>
  )
}
