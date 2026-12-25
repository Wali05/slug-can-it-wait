import { useCallback, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { useCrawl, usePrefersStill } from './hooks.ts'
import { addUp, isBack, MAX_WAIT, type Job, type Lane } from './jobs.ts'
import { JobRow } from './JobRow.tsx'
import { LONGEST_WAIT } from './models.ts'
import { money } from './words.ts'

const STOPS = [0, 5, 10, 15, 20, 25, 30]
const GROUND = '~ . ~ ~ - . ~ ~ . - ~ '.repeat(20)

interface Props {
  jobs: readonly Job[]
  lanes: Record<Lane, Job[]>
  refusedId: string | null
  movedId: string | null
  showTotal: boolean
  onWait: (id: string, minutes: number) => void
  onHold: (id: string, held: boolean) => void
  onRemove: (id: string) => void
  footnote: ReactNode
}

export function Timeline({ jobs, lanes, refusedId, movedId, showTotal, onWait, onHold, onRemove, footnote }: Props) {
  const still = usePrefersStill()
  const root = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLPreElement>(null)
  const { minute, playing, moveTo, toggle, position } = useCrawl(root, art, still)

  const totals = addUp(jobs)
  const back = jobs.filter((job) => isBack(job, minute)).length

  // Pull the slug by any part of its body. It moves as far as the pointer does.
  const grab = useRef<{ x: number; from: number } | null>(null)
  const startGrab = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    grab.current = { x: event.clientX, from: position.current }
    moveTo(position.current)
  }
  const pull = (event: PointerEvent) => {
    if (!grab.current || !track.current) return
    moveTo(grab.current.from + ((event.clientX - grab.current.x) / track.current.clientWidth) * MAX_WAIT)
  }
  const drop = () => {
    grab.current = null
  }

  // Jobs changing lanes slide to their new place, and keep keyboard focus when they get there.
  const rows = useRef(new Map<string, HTMLLIElement>())
  const inputs = useRef(new Map<string, HTMLInputElement>())
  const tops = useRef(new Map<string, number>())
  const focused = useRef<string | null>(null)
  const rowRef = useCallback((id: string, node: HTMLLIElement | null) => {
    if (node) rows.current.set(id, node)
    else rows.current.delete(id)
  }, [])
  const inputRef = useCallback((id: string, node: HTMLInputElement | null) => {
    if (node) inputs.current.set(id, node)
    else inputs.current.delete(id)
  }, [])
  const onFocus = useCallback((id: string) => {
    focused.current = id
  }, [])
  const waitFromRow = useCallback(
    (id: string, minutes: number) => {
      focused.current = id
      onWait(id, minutes)
    },
    [onWait],
  )

  const order = [...lanes.wait, '|', ...lanes.now].map((j) => (typeof j === 'string' ? j : j.id)).join(' ')
  const lastOrder = useRef(order)
  useLayoutEffect(() => {
    const changed = lastOrder.current !== order
    lastOrder.current = order
    for (const [id, row] of rows.current) {
      const top = row.offsetTop
      const before = tops.current.get(id)
      tops.current.set(id, top)
      if (!changed || still || before === undefined || before === top || !row.animate) continue
      row.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], {
        duration: 700,
        easing: 'cubic-bezier(0.3, 0.1, 0.2, 1)',
      })
    }
    if (changed && focused.current && document.activeElement === document.body) {
      inputs.current.get(focused.current)?.focus({ preventScroll: true })
    }
  })

  const list = (lane: Lane, empty: string) => (
    <ul className="rows" data-lane={lane}>
      {lanes[lane].map((job) => (
        <JobRow
          key={job.id}
          job={job}
          minute={minute}
          refused={refusedId === job.id}
          moved={movedId === job.id}
          rowRef={rowRef}
          inputRef={inputRef}
          onWait={waitFromRow}
          onHold={onHold}
          onFocus={onFocus}
          onRemove={onRemove}
        />
      ))}
      {lanes[lane].length === 0 && <li className="empty">{empty}</li>}
    </ul>
  )

  const count =
    totals.waiting === 0
      ? 'Nothing to wait for.'
      : back === totals.waiting
        ? `${back === 1 ? 'It’s' : `All ${back} are`} back.`
        : `${back} of ${totals.waiting} back.`

  return (
    <div className="timeline" ref={root}>
      <div className="lane-top">
        <div className="controls">
          {still ? (
            <button
              type="button"
              className="btn"
              onClick={() => moveTo(minute >= LONGEST_WAIT ? 0 : (Math.floor(minute / 5) + 1) * 5)}
            >
              {minute >= LONGEST_WAIT ? 'Back to the start' : 'Skip 5 minutes'}
            </button>
          ) : (
            <button type="button" className="btn" onClick={toggle}>
              {playing ? 'Pause' : minute >= LONGEST_WAIT ? 'Crawl again' : 'Crawl'}
            </button>
          )}
          <p className="status">
            <span>Minute {minute}.</span> <span>{count}</span>
          </p>
          <p className="small-total" data-show={showTotal} aria-hidden="true">
            {money(totals.planCents)}
            <span> a month</span>
          </p>
        </div>

        <div className="stage">
          <span className="ground" aria-hidden="true">
            {GROUND}
          </span>
          <div className="track" ref={track}>
            <input
              className="slug-input"
              type="range"
              min={0}
              max={LONGEST_WAIT}
              step={1}
              value={minute}
              aria-label="Minutes since the jobs were sent"
              aria-valuetext={`Minute ${minute}. ${count}`}
              onChange={(event) => moveTo(Number(event.target.value))}
            />
            <pre
              className="slug"
              ref={art}
              aria-hidden="true"
              onPointerDown={startGrab}
              onPointerMove={pull}
              onPointerUp={drop}
              onPointerCancel={drop}
            />
          </div>
        </div>

        <div className="axis" aria-hidden="true">
          <div className="track">
            {STOPS.map((stop) => (
              <span key={stop} style={{ left: `${(stop / MAX_WAIT) * 100}%` }} data-passed={stop <= minute}>
                {stop === 0 ? 'sent' : stop === 5 ? '5 min' : stop === MAX_WAIT ? '30+' : stop}
              </span>
            ))}
          </div>
        </div>
      </div>

      <section aria-labelledby="can-wait">
        <header className="lane-head">
          <h2 id="can-wait" tabIndex={-1}>Can wait</h2>
          <p>
            {totals.savedCents > 0
              ? `${money(totals.savedCents)} less a month. The slug ticks each one off as it comes back.`
              : 'Nothing here yet.'}
          </p>
        </header>
        {list('wait', jobs.length ? 'Drag a job’s handle past its mark and it moves up here.' : 'No jobs yet. Add one below.')}
      </section>

      <section aria-labelledby="needs-now">
        <header className="lane-head">
          <h2 id="needs-now">Needs it now</h2>
          {lanes.now.length > 0 && (
            <p>Same price as today. If a job can spare a few minutes, drag its handle to the right.</p>
          )}
        </header>
        {list('now', jobs.length ? 'Nothing here. Every job can wait.' : 'No jobs here either.')}
        {footnote}
      </section>
    </div>
  )
}
