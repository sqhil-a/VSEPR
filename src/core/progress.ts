import { byId, chart, type Geometry } from './chemistry'
import { defaults, type Settings, type Mode } from './options'
import { grade, advice, type Mark } from './drawing'
export const skills = {
  molecular: 'Molecular geometry',
  electron: 'Electron geometry',
  angle: 'Bond angles',
  visual: 'Visual identification',
  reverse: 'Reverse recall',
  drawing: 'Diagram drawing',
  table: 'Table reconstruction',
}
export type Skill = keyof typeof skills
export interface Attempt {
  id: string
  mode: Mode
  skill: Skill
  prompt: string
  response: string
  correct: string
  explanation: string
  ok: boolean
  hint: boolean
  unsure: boolean
  ms: number
  at: number
  formula?: string
  subtype?: string
  targetAngle?: number
  sketch?: Mark[]
  drawingLevel?: Settings['difficulty']
}
export interface Session {
  start: number
  end: number
  mode: Mode
  total: number
  right: number
  best: number
  score: number
  done: boolean
  duration?: number
}
export interface Progress {
  history: Attempt[]
  sessions: Session[]
  last: Settings
  sound: boolean
  reduced: boolean
}
export const fresh = (): Progress => ({
  history: [],
  sessions: [],
  last: defaults,
  sound: false,
  reduced: false,
})
export const storageKey = 'vsepr.study.v1'
// Only promote former misses with a saved sketch. Never revoke earlier credit.
function creditEquivalentDrawings(progress: Progress) {
  const credited = new Set<Attempt>()
  for (const a of progress.history) {
    if (a.ok || a.mode !== 'draw' || !Array.isArray(a.sketch)) continue
    const g = byId[a.id]
    if (!g || a.sketch.length !== g.total || !a.sketch.every((m) => m && Number.isFinite(m.angle)))
      continue
    if (!grade(g, a.sketch, a.drawingLevel === 'Advanced').ok) continue
    a.ok = true
    a.correct = a.response
    a.explanation = 'Equivalent view. ' + advice[g.id]
    credited.add(a)
  }
  if (credited.size) {
    for (const session of progress.sessions) {
      if (session.mode !== 'draw') continue
      const items = progress.history.filter(
        (a) => a.mode === 'draw' && a.at >= session.start && a.at <= session.end,
      )
      if (items.length === session.total && items.some((a) => credited.has(a))) {
        Object.assign(session, record(items, 'draw', session.start, session.done, session.end))
      }
    }
  }
  return progress
}

export function load(storage?: Pick<Storage, 'getItem'>): Progress {
  try {
    const data = JSON.parse((storage ?? localStorage).getItem(storageKey) ?? 'null')
    if (data && Array.isArray(data.history) && Array.isArray(data.sessions) && data.last?.ids?.length)
      return creditEquivalentDrawings({ ...fresh(), ...data })
  } catch {
    /* Private browsing or unreadable data. Keep the app usable. */
  }
  return fresh()
}
export function save(data: Progress, storage?: Pick<Storage, 'setItem'>) {
  try {
    ;(storage ?? localStorage).setItem(storageKey, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export const day = 86400000
function dateIndex(date: number) {
  const d = new Date(date)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / day
}
export function streak(history: Attempt[], now = Date.now()) {
  const dates = new Set(history.map((a) => dateIndex(a.at)))
  let end = dateIndex(now)
  if (!dates.has(end)) end--
  let n = 0
  while (dates.has(end - n)) n++
  return n
}
export function accuracy(attempts: Attempt[]) {
  return ratio(attempts.filter((a) => a.ok).length, attempts.length)
}
export function ratio(right: number, total: number) {
  return total ? Math.round((100 * right) / total) : 0
}
export const levels = ['Unseen', 'Learning', 'Familiar', 'Proficient', 'Mastered']
const slowLimits: Partial<Record<Mode, number>> = {
  draw: 45000,
  build: 24000,
  formula: 20000,
  table: 18000,
  exam: 18000,
  recall: 12000,
}
export function slow(a: Attempt) {
  return a.ms > (slowLimits[a.mode] ?? 10000)
}
// Retrieval strength is earned through unassisted recalls. Three skills and
// reviews on different days are needed before a geometry can be mastered.
export function mastery(g: Geometry, history: Attempt[], now = Date.now()) {
  const items = history.filter((a) => a.id === g.id)
  const practiced = new Set<Skill>(),
    dates = new Set<number>()
  let strength = 0,
    due = 0,
    lastGood = 0,
    interval = 0
  for (const a of items) {
    const clean = a.ok && !a.unsure && !a.hint
    if (clean) {
      practiced.add(a.skill)
      dates.add(dateIndex(a.at))
      lastGood = a.at
    }
    if (!a.ok) strength *= 0.52
    else strength = Math.min(8, strength + (clean ? (slow(a) ? 0.75 : 1) : 0.25))
    interval = !a.ok
      ? 0
      : !clean
        ? 10 * 60000
        : Math.min(35, Math.pow(2, Math.floor(strength) - 1)) * day
    due = a.at + interval
  }
  const recent = items.slice(-8)
  const reliability = accuracy(recent) / 100
  const diversity = Math.min(1, practiced.size / 3)
  const decay = lastGood
    ? Math.pow(
        0.5,
        Math.max(0, now - lastGood - Math.max(interval, day)) / (Math.max(interval, day) * 2),
      )
    : 1
  const raw = (Math.min(1, strength / 6) * 65 + diversity * 20 + 15 * reliability) * decay
  const score = Math.min(
    Math.round(raw),
    dates.size < 2 || practiced.size < 3 || strength < 5 || !items.at(-1)?.ok ? 84 : 100,
  )
  const level = !items.length ? 0 : score < 35 ? 1 : score < 65 ? 2 : score < 85 ? 3 : 4
  const risk = recent.reduce(
    (sum, a, i) =>
      sum +
      Math.pow(0.7, recent.length - 1 - i) * (!a.ok ? 4 : a.hint || a.unsure ? 2 : slow(a) ? 1 : 0),
    0,
  )
  const priority = 1 + (100 - score) / 40 + risk * 2 + (items.length && due <= now ? 3 : 0)
  return {
    g,
    score,
    level,
    priority,
    due,
    seen: items.length,
    risk,
    accuracy: accuracy(items),
    practiced,
  }
}
export const metrics = (history: Attempt[], now = Date.now()) =>
  chart.map((g) => mastery(g, history, now))
export type Metric = ReturnType<typeof mastery>
export function mistakes(history: Attempt[]) {
  const seen = new Set<string>()
  return history
    .filter((a) => !a.ok)
    .reverse()
    .filter((a) => {
      const key = [a.id, a.skill, a.prompt].join('|')
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}
export function record(
  history: Attempt[],
  mode: Mode,
  start: number,
  done = true,
  end = Date.now(),
): Session {
  let best = 0,
    run = 0
  for (const a of history) {
    run = a.ok ? run + 1 : 0
    best = Math.max(run, best)
  }
  const right = history.filter((a) => a.ok).length
  return {
    mode,
    start,
    end,
    total: history.length,
    right,
    best,
    score: Math.max(0, 2 * right - history.length),
    done,
  }
}
