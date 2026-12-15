import mark from './mark.svg?inline'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useMemo } from 'react'
import {
  BookOpen,
  LayoutDashboard,
  Keyboard,
  Layers,
  NotebookPen,
  Settings as Gear,
  X,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import './style.css'
import { defaults, modes, target, withMode, type Settings } from './core/options'
import { byId, type Geometry } from './core/chemistry'
import { load, metrics, record, save, type Attempt } from './core/progress'
import { Modal, Toggle } from './ui/common'
import { Overview, type Actions } from './ui/Overview'
import { Practice, Setup } from './ui/Practice'
import { Explorer, Reference } from './ui/Reference'
import { Results, Notebook, type Summary } from './ui/Review'
import TableLab from './study/TableLab'
import DrawingSession from './study/DrawingSession'
import Questions from './study/Questions'
const nav = [
  ['Overview', LayoutDashboard],
  ['Practice', Layers],
  ['Reference', BookOpen],
  ['Mistakes', NotebookPen],
] as const
type Run = { s: Settings; start: number; offset: number; replay?: Attempt; table?: Attempt[] }
function App() {
  const [progress, set] = useState(() => load())
  const [stored, storedOk] = useState(true)
  const [page, setPage] = useState(
    location.hash === '#reference' ? 2 : location.hash === '#drawing' ? 1 : 0,
  )
  const [modal, open] = useState<'keys' | 'settings' | 'leave' | Settings | Geometry | undefined>(() =>
    location.hash === '#drawing' ? withMode(defaults, 'draw') : undefined,
  )
  const [run, setRun] = useState<Run>()
  const [summary, report] = useState<Summary>()
  const data = useMemo(() => metrics(progress.history), [progress.history])
  const reduced = progress.reduced
  const scroll = () => window.scrollTo(0, 0)
  const go = (i: number) => {
    open(undefined)
    report(undefined)
    setRun(undefined)
    setPage(i)
    if (location.protocol !== 'file:')
      history.replaceState(null, '', location.pathname + location.search + (i === 2 ? '#reference' : ''))
    scroll()
  }
  useEffect(() => {
    const followLink = () => {
      if (run) return
      if (location.hash === '#drawing') {
        report(undefined)
        setPage(1)
        open(withMode(defaults, 'draw'))
      } else go(location.hash === '#reference' ? 2 : 0)
    }
    window.addEventListener('hashchange', followLink)
    return () => window.removeEventListener('hashchange', followLink)
  }, [run])
  const close = () => {
    if (location.hash === '#drawing' && location.protocol !== 'file:')
      history.replaceState(null, '', location.pathname + location.search)
    open(undefined)
  }
  useEffect(() => {
    storedOk(save(progress))
  }, [progress])
  useEffect(() => {
    document.body.classList.toggle('reduced', reduced)
  }, [reduced])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (modal || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'Escape' && run) {
        e.preventDefault()
        open('leave')
        return
      }
      if (run || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.key === '?') open('keys')
      if (e.key === ',') open('settings')
      if (/^[1-4]$/.test(e.key)) go(+e.key - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const begin = (s: Settings, replay?: Attempt) => {
    close()
    report(undefined)
    scroll()
    setRun({ s, start: Date.now(), offset: progress.history.length, replay })
    if (!replay) set((p) => ({ ...p, last: s }))
  }
  const actions: Actions = {
    start: (s) => begin(s),
    configure: open,
    explore: open,
    practice: () => go(1),
  }
  function replay(a: Attempt) {
    const tableMode = a.skill === 'electron' ? 'choice' : a.skill === 'angle' ? 'angles' : 'recall'
    const s = withMode(target(byId[a.id]), a.mode === 'table' ? tableMode : a.mode)
    if (a.mode === 'draw') {
      begin({ ...s, difficulty: a.drawingLevel ?? 'Guided', count: 1 }, a)
      return
    }
    begin(
      { ...s, count: 3, mode: a.mode === 'speed' ? 'choice' : s.mode, seconds: 0, hints: true },
      a.mode === 'speed' ? { ...a, mode: 'choice' } : a,
    )
  }
  const add = (a: Attempt[]) => set((p) => ({ ...p, history: [...p.history, ...a] }))
  const bests = useMemo<Record<number, number>>(
    () =>
      Object.fromEntries(
        [30, 60, 120].map((duration) => [
          duration,
          Math.max(
            0,
            ...progress.sessions
              .filter((s) => s.mode === 'speed' && s.done && s.duration === duration)
              .map((s) => s.score),
          ),
        ]),
      ),
    [progress.sessions],
  )
  function finish(items: Attempt[], done = true) {
    if (!run) return
    const { s, start, offset } = run
    const session = { ...record(items, s.mode, start, done), duration: s.seconds }
    if (items.length || done) set((p) => ({ ...p, sessions: [...p.sessions, session] }))
    if (done) {
      const initial = metrics(progress.history.slice(0, offset))
      const now = metrics([...progress.history.slice(0, offset), ...items])
      report({
        s,
        items,
        session,
        milestones: now.filter((m, i) => m.level === 4 && initial[i].level < 4).map((m) => m.g.axe),
        best: Math.max(bests[s.seconds] ?? 0, session.score),
      })
    }
    close()
    setRun(undefined)
    scroll()
  }
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="logo" onClick={() => (run ? open('leave') : go(0))}>
            <img src={mark} alt="" />
            VSEPR
          </button>
          {run ? (
            <div className="session-name">{modes[run.s.mode][0]}</div>
          ) : (
            <nav>
              {nav.map(([name, Icon], i) => (
                <button
                  aria-current={page === i && !summary ? 'page' : undefined}
                  onClick={() => go(i)}
                  key={name}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </nav>
          )}
          <div className="tools">
            {run ? (
              <button className="text" onClick={() => open('leave')}>
                <X />
                End session
              </button>
            ) : (
              <>
                <button
                  className="icon"
                  title="Keyboard shortcuts (?)"
                  aria-label="Keyboard shortcuts"
                  onClick={() => open('keys')}
                >
                  <Keyboard />
                </button>
                <button
                  className="icon"
                  title="Settings (,)"
                  aria-label="Settings"
                  onClick={() => open('settings')}
                >
                  <Gear />
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      {!stored && (
        <p role="alert" className="bad wrap">
          Storage unavailable. New progress will only last for this visit.
        </p>
      )}
      {run ? (
        <main className="wrap study" key={run.start}>
          {run.s.mode === 'draw' ? (
            <DrawingSession s={run.s} record={add} finish={finish} />
          ) : run.s.mode === 'table' || (run.s.mode === 'exam' && !run.table) ? (
            <TableLab
              s={run.s}
              exam={run.s.mode === 'exam'}
              record={add}
              finish={(items) => {
                if (run.s.mode !== 'exam') finish(items)
                else {
                  add(items)
                  setRun({ ...run, table: items })
                  scroll()
                }
              }}
            />
          ) : (
            <Questions
              s={run.s}
              history={progress.history}
              sound={progress.sound}
              replay={run.replay}
              record={add}
              finish={(a) => finish([...(run.table ?? []), ...a])}
            />
          )}
        </main>
      ) : summary ? (
        <Results summary={summary} again={actions.start} home={() => go(0)} retry={replay} />
      ) : page === 0 ? (
        <Overview progress={progress} data={data} actions={actions} />
      ) : page === 1 ? (
        <Practice actions={actions} />
      ) : page === 2 ? (
        <Reference actions={actions} />
      ) : (
        <Notebook progress={progress} retry={replay} train={() => open(withMode(defaults, 'weak'))} />
      )}
      {modal === 'settings' ? (
        <Modal title="Settings" close={close}>
          <div className="inset">
            <Toggle
              label="Speed challenge sounds"
              on={progress.sound}
              toggle={() => set({ ...progress, sound: !progress.sound })}
            />
            <Toggle
              label="Reduce motion"
              on={reduced}
              toggle={() => set({ ...progress, reduced: !reduced })}
            />
            <h3>Mastery</h3>
            <p>
              Practice each shape across at least three skills on different days. Independent recalls
              count most. Hints, uncertainty and errors bring a shape back sooner. Mastery fades when
              reviews are overdue.
            </p>
            <p>Study data stays in this browser.</p>
          </div>
        </Modal>
      ) : modal === 'keys' ? (
        <Modal title="Keyboard shortcuts" close={close}>
          <dl className="inset">
            {[
              ['Switch sections', '1 – 4'],
              ['Select an answer', '1 – 4'],
              ['Submit or continue', 'Enter'],
              ['Move between cells', 'Tab'],
              ['Move in table', 'Arrow keys'],
              ['Drawing tools', '1 – 3'],
              ['Atom, lone pair or eraser', 'X / L / E'],
              ['Aim on drawing pad', '← / →'],
              ['Rotate focused model', 'Arrow keys'],
              ['Select focused site', 'Space'],
              ['Settings', ','],
              ['Show shortcuts', '?'],
              ['Close or end session', 'Esc'],
            ].map(([name, key]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  <kbd>{key}</kbd>
                </dd>
              </div>
            ))}
          </dl>
        </Modal>
      ) : modal === 'leave' ? (
        <Modal title="End this session?" close={close}>
          <p className="inset">
            Submitted answers will stay in your history. Your current work will be closed.
          </p>
          <footer className="modal-footer">
            <button className="text" onClick={close}>
              Keep studying
            </button>
            <button
              className="secondary"
              onClick={() => finish(progress.history.slice(run!.offset), false)}
            >
              End session
            </button>
          </footer>
        </Modal>
      ) : (
        modal &&
        ('mode' in modal ? (
          <Setup initial={modal} start={actions.start} close={close} bests={bests} />
        ) : (
          <Explorer initial={modal} start={actions.start} close={close} />
        ))
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
