import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from 'react'
import { clampWait, MAX_WAIT } from './jobs.ts'

interface Props {
  label: string
  valueText: string
  value: number
  onChange: (minutes: number) => void
  /** Slug's published wait, drawn as a mark on the track. Left out when a job is live. */
  mark?: number
  fits?: boolean
  /** The handle can be tugged but always goes back to now. */
  live?: boolean
  onHold?: (held: boolean) => void
  onFocus?: () => void
  inputRef?: Ref<HTMLInputElement>
  describedBy?: string
}

// Text-character rules, clipped to length by their container.
const DASHES = '-'.repeat(200)
const TRAIL = '~~-~.~~~-~~.~-~~~'.repeat(14)

/** A live handle gives a little, then less and less. */
const tugOf = (minutes: number) => 3 * (1 - Math.exp(-minutes / 8))

export function WaitSlider(props: Props) {
  const { label, valueText, value, onChange, mark, fits = false, live = false, onHold, onFocus } = props
  const [tug, setTug] = useState(0)
  const [held, setHeld] = useState(false)
  const letGo = useRef<ReturnType<typeof setTimeout>>(undefined)
  const endHold = useRef<() => void>(undefined)

  useEffect(
    () => () => {
      clearTimeout(letGo.current)
      endHold.current?.()
    },
    [],
  )

  function hold() {
    endHold.current?.()
    setHeld(true)
    onHold?.(true)
    const release = () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      endHold.current = undefined
      setHeld(false)
      setTug(0)
      onHold?.(false)
    }
    endHold.current = release
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
  }

  function change(minutes: number) {
    onChange(minutes)
    if (!live) return
    setTug(tugOf(minutes))
    clearTimeout(letGo.current)
    if (!endHold.current) letGo.current = setTimeout(() => setTug(0), 220)
  }

  function onKeyDown(event: KeyboardEvent) {
    const jump = event.key === 'PageUp' ? 5 : event.key === 'PageDown' ? -5 : 0
    if (!jump) return
    event.preventDefault()
    change(clampWait(value + jump))
  }

  const at = live ? tug : value
  const style = { '--at': at, '--mark': mark ?? 0 } as CSSProperties

  return (
    <div className="slider" data-fits={fits} data-live={live} data-held={held} style={style}>
      <span className="rail" aria-hidden="true" />
      <span className="span" aria-hidden="true">
        {DASHES}
      </span>
      {fits && (
        <span className="trail" aria-hidden="true">
          {TRAIL}
        </span>
      )}
      {mark !== undefined && <span className="mark" aria-hidden="true" />}
      <input
        ref={props.inputRef}
        type="range"
        min={0}
        max={MAX_WAIT}
        step={1}
        value={live ? 0 : value}
        aria-label={label}
        aria-valuetext={valueText}
        aria-describedby={props.describedBy}
        onChange={(event) => change(Number(event.target.value))}
        onKeyDown={onKeyDown}
        onPointerDown={hold}
        onFocus={onFocus}
      />
      <span className="handle" aria-hidden="true" />
    </div>
  )
}
