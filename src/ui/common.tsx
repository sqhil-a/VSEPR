import { useEffect, useRef, type ReactNode } from 'react'
import {
  Boxes,
  CircleCheck,
  Cuboid,
  FlaskConical,
  Grid2x2,
  Keyboard,
  Layers3,
  ListChecks,
  Orbit,
  PenTool,
  DraftingCompass as ProtractorIcon,
  Repeat2,
  ScanEye,
  Timer,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { Mode } from '../core/options'
export const icons: Record<Mode, LucideIcon> = {
  choice: ListChecks,
  recall: Keyboard,
  table: Grid2x2,
  draw: PenTool,
  visual: ScanEye,
  build: Cuboid,
  angles: ProtractorIcon,
  reverse: Repeat2,
  formula: FlaskConical,
  speed: Timer,
  weak: Orbit,
  mixed: Layers3,
  exam: Boxes,
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const box = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            close()
        }
      }}
    >
      <div className="modal-header">
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Toggle({
  label,
  on,
  toggle,
  disabled = false,
}: {
  label: string
  on: boolean
  toggle: () => void
  disabled?: boolean
}) {
  return (
    <button className="toggle" role="switch" aria-checked={on} disabled={disabled} onClick={toggle}>
      <span>{label}</span>
      <i />
    </button>
  )
}
export function Segments<T extends string | number>({
  value,
  options,
  change,
  label,
}: {
  value: T
  options: readonly T[]
  change: (value: T) => void
  label: string
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} aria-pressed={value === o} onClick={() => change(o)}>
          {o}
        </button>
      ))}
    </div>
  )
}
export function Status({ ok }: { ok: boolean }) {
  return ok ? <CircleCheck className="good" /> : <X className="bad" />
}
export const timeText = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
export const dateText = (ms: number) =>
  new Date(ms).toLocaleDateString('en', { month: 'short', day: 'numeric' })
