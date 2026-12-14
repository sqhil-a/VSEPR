import { useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react'
import { anglesText, byId, chart, counts, domains, keyFor, row, type Geometry } from '../core/chemistry'
import { defaults, target } from '../core/options'
import { Molecule } from './Molecule'
import { Modal, Segments, Toggle } from './common'
import type { Actions } from './Overview'
export function Reference({ actions }: { actions: Actions }) {
  return (
    <main className="wrap page fade">
      <div className="page-title">
        <h1>VSEPR reference</h1>
        <button className="secondary" onClick={() => actions.configure({ ...defaults, mode: 'table' })}>
          Practice chart <ArrowRight />
        </button>
      </div>
      <div className="ref-intro">
        <span>
          <b>Electron domains</b> = bonding domains + lone pairs
        </span>
        <span>Single, double and triple bonds each count as one domain.</span>
      </div>
      <div className="chart-scroll">
        <div className="reference-grid">
          <b>Electron geometry</b>
          {[0, 1, 2, 3, 4].map((n) => (
            <b key={n}>
              {n} lone pair{n !== 1 ? 's' : ''}
            </b>
          ))}
          {counts.map((n) => (
            <div key={n} className="rowcells">
              <div className="ref-row">
                <small>{n} domains</small>
                <b>{domains[n].name}</b>
                <small>{anglesText(domains[n].angles)}</small>
              </div>
              {row(n).map((g) => (
                <button key={g.id} onClick={() => actions.explore(g)}>
                  <Molecule mini g={g} />
                  <b>{g.name}</b>
                  <small>{g.axe}</small>
                </button>
              ))}
              {Array.from({ length: 6 - n }, (_, i) => (
                <i className="invalid" key={i} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="keyline">
        <span>
          <b>A</b> Central atom
        </span>
        <span>
          <b>X</b> Bonded atom
        </span>
        <span>
          <b>E</b> Lone pair
        </span>
        <span>Angles are idealized.</span>
      </div>
      <details className="panel guide">
        <summary>How to read the chart</summary>
        <p>
          Count each atom bonded to the central atom once. Add the lone pairs on the central atom to find
          the row. That row gives the electron domain geometry, including lone pairs.
        </p>
        <p>
          Move across to the column for the number of lone pairs. The cell names the shape traced by the
          bonded atoms alone. For NH₃, three N–H bonds and one lone pair give four domains and a trigonal
          pyramidal shape.
        </p>
        <p>
          Use the ideal electron angles as a starting point. Lone pairs can compress bond angles. Open
          any cell to compare its ideal angles with real examples. Formulas refer to isolated molecules.
        </p>
      </details>
    </main>
  )
}
export function Explorer({
  initial,
  close,
  start,
}: {
  initial: Geometry
  close: () => void
  start: Actions['start']
}) {
  const [g, select] = useState(initial)
  const [flat, setFlat] = useState(false),
    [pairs, setPairs] = useState(true),
    [angles, setAngles] = useState(false),
    [cage, setCage] = useState(false),
    [rotate, setRotate] = useState(false),
    [labels, setLabels] = useState(false)
  const [reset, resetView] = useState(0)
  const setPairsCount = (delta: number) => select(byId[keyFor(g.total, g.pairs + delta)])
  const step = (n: number) => select(chart[(chart.indexOf(g) + n + 15) % 15])
  return (
    <Modal title="Geometry explorer" wide close={close}>
      <div className="explorer scroll">
        <div>
          <div className="stage">
            <div className="dotfield" />
            <Molecule
              g={g}
              animate
              showPairs={pairs}
              angles={angles}
              cage={cage}
              labels={labels}
              flat={flat}
              rotate={rotate}
              reset={reset}
            />
            <div className="view-controls">
              <Segments
                label="View"
                options={['2D', '3D']}
                value={flat ? '2D' : '3D'}
                change={(v) => {
                  setFlat(v === '2D')
                  setRotate(false)
                }}
              />
              <button
                aria-label="Reset camera"
                title="Reset camera"
                className="icon"
                onClick={() => {
                  setRotate(false)
                  resetView(reset + 1)
                }}
              >
                <RotateCcw />
              </button>
            </div>
            <small>
              {flat && g.total > 3
                ? 'Solid wedge toward you · Dashed away'
                : flat
                  ? 'Idealized projection'
                  : 'Idealized model · Drag to rotate'}
            </small>
          </div>
          <div className="display-options">
            <Toggle label="Lone pairs" on={pairs} toggle={() => setPairs(!pairs)} />
            <Toggle label="Bond angles" on={angles} toggle={() => setAngles(!angles)} />
            <Toggle label="Domain arrangement" on={cage} toggle={() => setCage(!cage)} />
            <Toggle label="Atom labels" on={labels} toggle={() => setLabels(!labels)} />
            <Toggle label="Auto-rotate" on={rotate} disabled={flat} toggle={() => setRotate(!rotate)} />
          </div>
        </div>
        <div className="facts">
          <div className="section-top">
            <span className="mint">{g.axe}</span>
            <div className="row">
              <button aria-label="Previous geometry" className="icon" onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="Next geometry" className="icon" onClick={() => step(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
          <h1>{g.name}</h1>
          <p>{g.why}</p>
          <dl>
            <div>
              <dt>Lone pairs</dt>
              <dd className="stepper">
                <button
                  className="icon"
                  disabled={!g.pairs}
                  aria-label="Remove lone pair"
                  onClick={() => setPairsCount(-1)}
                >
                  <Minus />
                </button>
                {g.pairs}
                <button
                  className="icon"
                  aria-label="Add lone pair"
                  disabled={g.bonds === 2}
                  onClick={() => setPairsCount(1)}
                >
                  <Plus />
                </button>
              </dd>
            </div>
            <div>
              <dt>Bonding domains</dt>
              <dd>{g.bonds}</dd>
            </div>
            <div>
              <dt>Total domains</dt>
              <dd>{g.total}</dd>
            </div>
            <div>
              <dt>Electron geometry</dt>
              <dd>{g.electron}</dd>
            </div>
            <div>
              <dt>Ideal domain angles</dt>
              <dd>{anglesText(g.ideal)}</dd>
            </div>
            <div>
              <dt>Ideal bond angles</dt>
              <dd>{anglesText(g.angles)}</dd>
            </div>
            {g.examples.length > 0 && (
              <div>
                <dt>Examples</dt>
                <dd>{g.examples.map((e) => e.formula).join(', ')}</dd>
              </div>
            )}
          </dl>
          <p>{g.note}</p>
          <button className="primary" onClick={() => start(target(g))}>
            Practice {g.axe}
            <ArrowRight />
          </button>
        </div>
      </div>
    </Modal>
  )
}
