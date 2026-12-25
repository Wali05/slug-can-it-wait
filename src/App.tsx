import { useCallback, useMemo, useRef, useState } from 'react'
import { AddJob } from './AddJob.tsx'
import { useInView } from './hooks.ts'
import { addUp, judge, SAMPLE_JOBS, setWait, sortIntoLanes, WAITING_ON_YOU, type Job, type Lane } from './jobs.ts'
import { SITE } from './models.ts'
import { Plan } from './Plan.tsx'
import { Sources } from './Sources.tsx'
import { Timeline } from './Timeline.tsx'
import { jobCount, money, planText } from './words.ts'

export function App() {
  const [jobs, setJobs] = useState<readonly Job[]>(SAMPLE_JOBS)
  // A row stays in its lane while its handle is held, so it never moves out from under the pointer.
  const [held, setHeld] = useState<{ id: string; lane: Lane } | null>(null)
  const [refusedId, setRefusedId] = useState<string | null>(null)
  const [movedId, setMovedId] = useState<string | null>(null)
  const [heard, setHeard] = useState('')
  const latest = useRef({ jobs, held })
  latest.current = { jobs, held }

  const totalRef = useRef<HTMLDivElement>(null)
  const totalInView = useInView(totalRef)

  const announceMove = useCallback((job: Job, all: readonly Job[]) => {
    const lane = judge(job).lane
    setMovedId(job.id)
    setHeard(`${job.name} ${lane === 'wait' ? 'can wait' : 'needs it now'}. ${money(addUp(all).planCents)} a month.`)
  }, [])

  const onWait = useCallback(
    (id: string, minutes: number) => {
      const { jobs, held } = latest.current
      const job = jobs.find((j) => j.id === id)
      if (!job) return
      const result = setWait(job, minutes)
      setRefusedId(result.refused ? id : null)
      if (result.refused) return setHeard(`${job.name}: ${WAITING_ON_YOU}`)
      if (result.job === job) return
      const next = jobs.map((j) => (j.id === id ? result.job : j))
      latest.current = { jobs: next, held }
      setJobs(next)
      if (!held && judge(job).lane !== judge(result.job).lane) announceMove(result.job, next)
    },
    [announceMove],
  )

  const onHold = useCallback(
    (id: string, holding: boolean) => {
      const { jobs, held } = latest.current
      const job = jobs.find((j) => j.id === id)
      const next = holding && job ? { id, lane: judge(job).lane } : null
      latest.current = { jobs, held: next }
      setHeld(next)
      if (!holding && held && job && judge(job).lane !== held.lane) announceMove(job, jobs)
    },
    [announceMove],
  )

  const onRemove = useCallback((id: string) => {
    const job = latest.current.jobs.find((j) => j.id === id)
    setJobs((all) => all.filter((j) => j.id !== id))
    setHeard(job ? `Removed ${job.name}.` : '')
    document.getElementById('can-wait')?.focus()
  }, [])

  const onAdd = useCallback(
    (job: Job) => {
      const next = [...latest.current.jobs, job]
      setJobs(next)
      announceMove(job, next)
    },
    [announceMove],
  )

  const lanes = useMemo(
    () => sortIntoLanes(jobs, (job) => (held?.id === job.id ? held.lane : judge(job).lane)),
    [held, jobs],
  )
  const totals = addUp(jobs)
  const samples = jobs.filter((job) => job.sample).length
  const whose = samples === 0 ? 'for your jobs' : samples === jobs.length ? 'for the sample team' : 'in total'

  return (
    <>
      <header className="top wrap">
        <p>An unofficial sketch for Slug</p>
        <a href={SITE}>slugllm.com</a>
      </header>

      <main>
        <section className="hero wrap">
          <div>
            <h1>Can it wait?</h1>
            <p className="lede">
              <a href={SITE}>Slug</a> runs AI models for less if you can wait about 5 to 20 minutes.{' '}
              {samples > 0 ? 'Here’s a made-up team’s list of jobs. ' : 'Add your team’s jobs below. '}
              Tell each one how long it has, and see which ones can go slow.
            </p>
          </div>
          <div className="total" ref={totalRef}>
            <p className="amount">{money(totals.planCents)}</p>
            <p>
              a month {whose}
              <br />
              {totals.savedCents > 0
                ? `${money(totals.savedCents)} less than ${money(totals.todayCents)} today (${totals.savedPct}%)`
                : jobs.length > 0
                  ? 'Same as today, until something can wait'
                  : 'No jobs yet'}
            </p>
          </div>
        </section>

        <div className="wrap">
          <Timeline
            jobs={jobs}
            lanes={lanes}
            refusedId={refusedId}
            movedId={movedId}
            showTotal={!totalInView}
            onWait={onWait}
            onHold={onHold}
            onRemove={onRemove}
            footnote={
              <p className="footnote">
                {samples > 0 ? `${samples === jobs.length ? 'All' : samples} of these are sample data. ` : ''}
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    setJobs((all) =>
                      samples > 0 ? all.filter((job) => !job.sample) : [...SAMPLE_JOBS, ...all],
                    )
                  }
                >
                  {samples > 0 ? 'Clear the sample jobs' : 'Bring back the sample team'}
                </button>
              </p>
            }
          />

          <section className="band yours" aria-labelledby="yours">
            <div>
              <h2 id="yours">Add one of yours</h2>
              <p className="lede">It joins the list above. Nothing you type leaves this page.</p>
              <AddJob onAdd={onAdd} />
            </div>
            <div>
              <h2>Take the plan with you</h2>
              <p className="lede">
                {jobCount(totals.waiting)} can wait, {totals.count - totals.waiting} can’t. Plain text, ready to paste.
              </p>
              <Plan text={planText(jobs)} />
            </div>
          </section>

          <Sources />
        </div>
      </main>

      <footer className="wrap">
        <p>
          The idea of paying less for work that can wait, and having a slug for a mascot, belong to{' '}
          <a href={SITE}>slugllm.com</a>. This slug was drawn from scratch. Not made by or affiliated with Slug.
        </p>
        <p>
          Built by Wali Ahed Hussain, <a href="https://wali.codes">wali.codes</a>
        </p>
      </footer>

      <p className="sr-only" role="status">
        {heard}
      </p>
    </>
  )
}
