import { memo, useId } from 'react'
import { isBack, judge, WAITING_ON_YOU, type Job } from './jobs.ts'
import { handleText, money, reason } from './words.ts'
import { WaitSlider } from './WaitSlider.tsx'

interface Props {
  job: Job
  /** Where the slug is. */
  minute: number
  refused: boolean
  moved: boolean
  rowRef: (id: string, node: HTMLLIElement | null) => void
  inputRef: (id: string, node: HTMLInputElement | null) => void
  onWait: (id: string, minutes: number) => void
  onHold: (id: string, held: boolean) => void
  onFocus: (id: string) => void
  onRemove: (id: string) => void
}

export const JobRow = memo(function JobRow({ job, minute, refused, moved, ...on }: Props) {
  const { id } = job
  const whyId = useId()
  const { model, lane, why, slugCents, costCents } = judge(job)
  const fits = lane === 'wait'
  const back = isBack(job, minute)

  return (
    <li
      className="row"
      data-why={why}
      data-back={back}
      data-moved={moved}
      ref={(node) => {
        on.rowRef(id, node)
        return () => on.rowRef(id, null)
      }}
    >
      <div className="job">
        <h3>
          <span className="box" aria-hidden="true">
            {fits ? (back ? '[x]' : '[ ]') : ' - '}
          </span>
          <span>{job.name}</span>
        </h3>
        <p className="meta">
          {model.name}
          {!job.sample && (
            <>
              {' · '}
              <button type="button" className="link" onClick={() => on.onRemove(id)} aria-label={`Remove ${job.name}`}>
                Remove
              </button>
            </>
          )}
        </p>
      </div>

      <div className="time">
        <WaitSlider
          label={`How long ${job.name} can wait`}
          valueText={handleText(job)}
          describedBy={whyId}
          value={job.canWaitMin}
          mark={job.live ? undefined : model.waitMin}
          fits={fits}
          live={job.live}
          onChange={(minutes) => on.onWait(id, minutes)}
          onHold={(held) => on.onHold(id, held)}
          onFocus={() => on.onFocus(id)}
          inputRef={(node) => {
            on.inputRef(id, node)
            return () => on.inputRef(id, null)
          }}
        />
        <p className="why" id={whyId} data-refused={refused}>
          <span>{refused ? WAITING_ON_YOU : reason(job, back)}</span>
          {why === 'short' && (
            <button type="button" className="link" onClick={() => on.onWait(id, model.waitMin)}>
              Give it {model.waitMin} min and pay {money(slugCents)}
            </button>
          )}
        </p>
      </div>

      <p className="cost">
        {fits && (
          <>
            <span className="sr-only">Was </span>
            <s>{money(job.spendCents)}</s>
            <span className="sr-only">, now </span>
          </>
        )}
        <strong>{money(costCents)}</strong>
        {fits && <small>{model.savingPct}% less</small>}
      </p>
    </li>
  )
})
