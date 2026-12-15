import { ArrowRight, Check, ChevronRight, GraduationCap } from 'lucide-react'
import { useState } from 'react'
import { chart, counts, row, type Geometry } from '../core/chemistry'
import { modes, defaults, presets, poolFor, withMode, type Settings, type Mode } from '../core/options'
import { levels } from '../core/drawing'
import { tableVariants } from '../core/validation'
import { icons, Modal, Segments, Toggle } from './common'
import { ModeRow, type Actions } from './Overview'
export function Practice({ actions }: { actions: Actions }) {
  return (
    <main className="wrap fade page">
      <div className="page-title">
        <h1>Practice</h1>
        <button className="primary" onClick={() => actions.configure(defaults)}>
          Mixed practice <ArrowRight />
        </button>
      </div>
      <div className="practice-layout">
        <section>
          <h3>Study modes</h3>
          <div className="mode-bank panel">
            {(Object.keys(modes) as Mode[])
              .filter((mode) => mode !== 'exam' && mode !== 'mixed')
              .map((mode) => (
                <ModeRow
                  mode={mode}
                  key={mode}
                  click={() => actions.configure(withMode(defaults, mode))}
                />
              ))}
          </div>
        </section>
        <section>
          <h3>Presets</h3>
          <div className="panel presets">
            {presets.map(([name, p]) => (
              <button key={name} onClick={() => actions.configure({ ...defaults, ...p })}>
                {name}
                <ChevronRight />
              </button>
            ))}
          </div>
          <button
            className="panel exam-btn"
            onClick={() => actions.configure(withMode(defaults, 'exam'))}
          >
            <GraduationCap />
            <span>
              Final mastery exam<small>Full chart and 18 questions</small>
            </span>
            <ArrowRight />
          </button>
        </section>
      </div>
    </main>
  )
}
export function Setup({
  initial,
  start,
  close,
  bests,
}: {
  initial: Settings
  start: Actions['start']
  close: () => void
  bests: Record<number, number>
}) {
  const [s, set] = useState(initial)
  const update = (patch: Partial<Settings>) => {
    // Keep the default drawing round at one pass through the selection.
    const followSelection = s.mode === 'draw' && s.count === s.ids.length
    set({ ...s, ...patch, ...(followSelection && patch.ids ? { count: patch.ids.length } : {}) })
  }
  const Icon = icons[s.mode]
  const exam = s.mode === 'exam',
    draw = s.mode === 'draw',
    table = s.mode === 'table',
    speed = s.mode === 'speed',
    full = table && s.variant === 'Complete mastery'
  const ids = s.ids
  const pool = poolFor(s)
  const toggle = (geos: Geometry[]) => {
    const keys = geos.map((g) => g.id)
    update({
      ids: keys.every((k) => ids.includes(k))
        ? ids.filter((k) => !keys.includes(k))
        : [...new Set([...ids, ...keys])],
    })
  }
  return (
    <Modal title="Session setup" close={close}>
      <div className="setup scroll">
        <label className="mode-select">
          <Icon />
          <select
            aria-label="Study mode"
            value={s.mode}
            onChange={(e) => set(withMode({ ...s, hints: true, instant: true }, e.target.value as Mode))}
          >
            {Object.entries(modes).map(([k, [name]]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {exam ? (
          <div className="info">
            <b>25 chart entries and 18 questions</b>
            <p>
              Reconstruct the blank table, then answer three questions each on typed recall, visual
              identification, angles, formulas, reverse recall and electron geometry.
            </p>
            <p>Hints are off. You’ll see your results after both parts.</p>
          </div>
        ) : (
          <>
            {draw && (
              <div className="drawing-setup">
                <div className="segments" role="group" aria-label="Drawing exercise">
                  {(Object.keys(levels) as Settings['difficulty'][]).map((key) => (
                    <button
                      key={key}
                      aria-pressed={s.difficulty === key}
                      onClick={() => update({ difficulty: key })}
                    >
                      {levels[key][0]}
                    </button>
                  ))}
                </div>
                <p>{levels[s.difficulty][1]} Includes a hands-on wedge lesson.</p>
              </div>
            )}
            {table && (
              <>
                <label className="field">
                  Table format
                  <select
                    value={s.variant}
                    onChange={(e) => {
                      const variant = e.target.value as Settings['variant']
                      update({
                        variant,
                        instant: variant !== 'Complete mastery',
                        ids: variant === 'Complete mastery' ? defaults.ids : s.ids,
                      })
                    }}
                  >
                    {tableVariants.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                {s.variant === 'Missing cells' && (
                  <label className="field">
                    Hidden cells · {s.missing}%
                    <input
                      type="range"
                      min="10"
                      step="5"
                      max="95"
                      value={s.missing}
                      onChange={(e) => update({ missing: +e.target.value })}
                    />
                  </label>
                )}
                {full && (
                  <p>
                    Rebuild all 15 cells, five electron geometries and five angle sets without hints.
                    Answers are graded together.
                  </p>
                )}
                {s.variant === 'IB chart angles' && (
                  <p>Recall the printed angle labels, including the signs for lone pair compression.</p>
                )}
                {s.variant === 'Bond angles' && (
                  <p>Enter all ideal angles between bonds, ignoring lone pair distortions.</p>
                )}
              </>
            )}
            {speed ? (
              <>
                <div className="field">
                  Duration
                  <Segments
                    label="Duration"
                    value={s.seconds + 's'}
                    options={['30s', '60s', '120s']}
                    change={(v) => update({ seconds: parseInt(v) })}
                  />
                </div>
                <p>
                  One point per correct answer, minus one per miss. Personal best ·{' '}
                  {bests[s.seconds] ?? 0}
                </p>
              </>
            ) : (
              !table && (
                <label className="field">
                  {draw ? 'Diagrams' : 'Questions'}
                  <input
                    className="numeric"
                    type="number"
                    min="1"
                    max="100"
                    value={s.count || ''}
                    onChange={(e) => update({ count: Math.min(100, Math.floor(+e.target.value)) })}
                  />
                </label>
              )
            )}
            {!full && (
              <>
                <div className="field">
                  Electron domains
                  <div className="filter-counts">
                    {counts.map((n) => {
                      const list = row(n).filter((g) => s.mode !== 'formula' || g.examples.length)
                      return (
                        <button
                          key={n}
                          aria-pressed={list.every((g) => ids.includes(g.id))}
                          onClick={() => toggle(list)}
                        >
                          {n}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <details>
                  <summary>
                    Specific geometries <span>{pool.length} selected</span>
                  </summary>
                  <button
                    className="text mint"
                    onClick={() => update({ ids: ids.length ? [] : defaults.ids })}
                  >
                    {ids.length ? 'Clear selection' : 'Select all'}
                  </button>
                  {chart
                    .filter((g) => s.mode !== 'formula' || g.examples.length)
                    .map((g) => (
                      <button
                        className="pick"
                        key={g.id}
                        aria-pressed={ids.includes(g.id)}
                        onClick={() => toggle([g])}
                      >
                        <i>{ids.includes(g.id) && <Check />}</i>
                        {g.name}
                        <span>{g.axe}</span>
                      </button>
                    ))}
                </details>
              </>
            )}
            {s.mode === 'visual' && (
              <Toggle
                label="Show lone pairs"
                on={s.showPairs}
                toggle={() => update({ showPairs: !s.showPairs })}
              />
            )}
            {!draw && !table && !speed && (
              <div className="field">
                Difficulty
                <Segments
                  label="Difficulty"
                  value={s.difficulty}
                  options={['Guided', 'Standard', 'Advanced']}
                  change={(difficulty) => update({ difficulty })}
                />
              </div>
            )}
            {!draw && !table && s.mode !== 'weak' && (
              <Toggle
                label="Focus on weak geometries"
                on={s.focus}
                toggle={() => update({ focus: !s.focus })}
              />
            )}
            {s.mode === 'weak' && (
              <p>
                Questions adapt to your errors, slow responses and confidence. New learners start with a
                diagnostic mix.
              </p>
            )}
            {!draw && !speed && (
              <>
                <label className="field">
                  Time limit
                  <select
                    aria-label="Time limit"
                    value={s.seconds}
                    onChange={(e) => update({ seconds: +e.target.value })}
                  >
                    {[0, 60, 120, 300, 600, 900].map((t) => (
                      <option value={t} key={t}>
                        {t ? t / 60 + ' min' : 'Untimed'}
                      </option>
                    ))}
                  </select>
                </label>
                {!full && (
                  <>
                    <Toggle
                      label="Immediate feedback"
                      on={s.instant}
                      toggle={() => update({ instant: !s.instant })}
                    />
                    {(!table || s.variant === 'Blank table' || s.variant === 'Missing cells') && (
                      <Toggle
                        label="Allow hints"
                        on={s.hints}
                        toggle={() => update({ hints: !s.hints })}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
      <footer className="modal-footer">
        <span>
          {!pool.length
            ? 'Select at least one geometry'
            : !table && !speed && s.count < 1
              ? draw
                ? 'Set a diagram count'
                : 'Set a question count'
              : ''}
        </span>
        <button
          className="primary"
          disabled={!pool.length || (!table && !speed && s.count < 1)}
          onClick={() => start(s)}
        >
          {exam ? 'Begin exam' : 'Start session'}
          <ArrowRight />
        </button>
      </footer>
    </Modal>
  )
}
