import { useId, useRef, useState, type FormEvent } from 'react'
import { discounted, jobFromDraft, MAX_NAME, parseDollars, WAITING_ON_YOU, type Draft, type DraftErrors, type Job } from './jobs.ts'
import { getModel, MODELS } from './models.ts'
import { minutes, money } from './words.ts'
import { WaitSlider } from './WaitSlider.tsx'

const EMPTY: Draft = { name: '', modelId: 'deepseek-v4.1-flash', spend: '', canWaitMin: 15, live: false }
const newId = () => `mine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function AddJob({ onAdd }: { onAdd: (job: Job) => void }) {
  const [draft, setDraft] = useState(EMPTY)
  const [errors, setErrors] = useState<DraftErrors>({})
  const nameInput = useRef<HTMLInputElement>(null)
  const spendInput = useRef<HTMLInputElement>(null)
  const id = useId()

  const edit = (change: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...change }))
    setErrors((e) => ({
      name: change.name === undefined ? e.name : undefined,
      spend: change.spend === undefined ? e.spend : undefined,
    }))
  }

  const model = getModel(draft.modelId)
  const fits = !draft.live && draft.canWaitMin >= model.waitMin
  const spend = parseDollars(draft.spend)

  function preview() {
    if (draft.live) return WAITING_ON_YOU
    if (!fits) return `It can wait ${minutes(draft.canWaitMin)}. Slug needs ~${model.waitMin}.`
    if (!spend) return `~${model.waitMin} min is fine, so this one can wait.`
    return `This one can wait. ${money(spend)} becomes ${money(discounted(spend, model.savingPct))}.`
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const result = jobFromDraft(draft, newId())
    if ('errors' in result) {
      setErrors(result.errors)
      const first = result.errors.name ? nameInput : spendInput
      first.current?.focus()
      return
    }
    onAdd(result.job)
    setDraft({ ...EMPTY, modelId: draft.modelId })
    setErrors({})
    nameInput.current?.focus()
  }

  return (
    <form className="add" onSubmit={submit} noValidate>
      <label htmlFor={`${id}-name`}>What’s the job?</label>
      <input
        id={`${id}-name`}
        ref={nameInput}
        type="text"
        autoComplete="off"
        maxLength={MAX_NAME}
        placeholder="Weekly churn digest"
        value={draft.name}
        onChange={(event) => edit({ name: event.target.value })}
        aria-invalid={Boolean(errors.name)}
        aria-describedby={errors.name ? `${id}-name-error` : undefined}
      />
      {errors.name && (
        <p className="error" id={`${id}-name-error`}>
          {errors.name}
        </p>
      )}

      <label htmlFor={`${id}-model`}>Which model does it use?</label>
      <select id={`${id}-model`} value={draft.modelId} onChange={(event) => edit({ modelId: event.target.value })}>
        {MODELS.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} ({m.kind.toLowerCase()}, ~{m.waitMin} min)
          </option>
        ))}
      </select>

      <label htmlFor={`${id}-spend`}>What does it cost a month?</label>
      <div className="dollars">
        <span aria-hidden="true">$</span>
        <input
          id={`${id}-spend`}
          ref={spendInput}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="60"
          value={draft.spend}
          onChange={(event) => edit({ spend: event.target.value })}
          aria-invalid={Boolean(errors.spend)}
          aria-describedby={errors.spend ? `${id}-spend-error` : undefined}
        />
      </div>
      {errors.spend && (
        <p className="error" id={`${id}-spend-error`}>
          {errors.spend}
        </p>
      )}

      <label className="check">
        <input type="checkbox" checked={draft.live} onChange={(event) => edit({ live: event.target.checked })} />
        Someone is watching for the answer
      </label>

      {!draft.live && (
        <div className="how-long">
          <p aria-hidden="true">
            How long can it wait? <b>{minutes(draft.canWaitMin)}</b>
          </p>
          <WaitSlider
            label="How long can it wait?"
            valueText={`${minutes(draft.canWaitMin)}, ${fits ? 'fits' : 'too short'}`}
            value={draft.canWaitMin}
            mark={model.waitMin}
            fits={fits}
            onChange={(canWaitMin) => edit({ canWaitMin })}
          />
        </div>
      )}

      <p className="preview">{preview()}</p>
      <button type="submit" className="btn btn-main">
        Add this job
      </button>
    </form>
  )
}
