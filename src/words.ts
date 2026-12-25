import { addUp, judge, MAX_WAIT, sortIntoLanes, WAITING_ON_YOU, type Job } from './jobs.ts'
import { READ_ON, type Model } from './models.ts'

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export const money = (cents: number) => dollars.format(cents / 100)
export const minutes = (n: number) => (n >= MAX_WAIT ? `${MAX_WAIT}+ min` : `${n} min`)
export const wait = (model: Model) => `~${model.waitMin} min${model.toFirstToken ? ' to first token' : ''}`
export const jobCount = (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`

/** Why a job with some give in it still does not fit. */
const tooShort = (job: Job, model: Model) =>
  `${job.canWaitMin === 0 ? 'No time to spare' : `Can wait ${minutes(job.canWaitMin)}`}. Slug needs ~${model.waitMin}.`

/** The one-line reason under each job's track. */
export function reason(job: Job, back = false): string {
  const { why, model } = judge(job)
  if (why === 'live') return 'Needs its answer in seconds.'
  if (why === 'short') return tooShort(job, model)
  const arrives = model.toFirstToken
    ? `First token ${back ? 'arrived at' : 'in'} ~${model.waitMin} min`
    : `Back ${back ? 'at' : 'in'} ~${model.waitMin} min`
  return why === 'just-fits' ? `${arrives}. That only just fits.` : `${arrives}. It can wait ${minutes(job.canWaitMin)}.`
}

/** What a screen reader hears as a job's handle moves. */
export function handleText(job: Job): string {
  const { why, shortByMin } = judge(job)
  if (why === 'live') return `Now. ${WAITING_ON_YOU}`
  const time = job.canWaitMin >= MAX_WAIT ? `${MAX_WAIT} minutes or more` : `${job.canWaitMin} minutes`
  if (why === 'short') return `${time}, ${shortByMin} short`
  return `${time}, ${why === 'just-fits' ? 'only just fits' : 'fits'}`
}

/** The plan as plain ASCII, so it survives Slack, email and commit messages. */
export function planText(jobs: readonly Job[]): string {
  if (jobs.length === 0) return 'CAN IT WAIT?\n\nNo jobs yet.'
  const lanes = sortIntoLanes(jobs)
  const totals = addUp(jobs)

  const waiting = lanes.wait.map((job) => {
    const { model, slugCents } = judge(job)
    return [
      `- ${job.name}`,
      `  ${model.name}, ${wait(model)}`,
      `  ${money(job.spendCents)} -> ${money(slugCents)} (${model.savingPct}% less)`,
    ].join('\n')
  })
  const staying = lanes.now.map((job) => {
    const { why, model } = judge(job)
    const because = why === 'live' ? WAITING_ON_YOU : tooShort(job, model)
    return `- ${job.name}\n  ${money(job.spendCents)}. ${because}`
  })

  const label = (s: string) => s.padEnd(11)
  const sampleCount = jobs.filter((j) => j.sample).length
  const source =
    sampleCount === 0
      ? ''
      : sampleCount === jobs.length
        ? 'These jobs and their spend are sample data.\n'
        : `${sampleCount} of these ${jobs.length} jobs, and their spend, are sample data.\n`

  return [
    'CAN IT WAIT?',
    '',
    `CAN WAIT (${lanes.wait.length})`,
    waiting.length ? waiting.join('\n') : '- Nothing yet',
    '',
    `NEEDS IT NOW (${lanes.now.length})`,
    staying.length ? staying.join('\n') : '- Nothing',
    '',
    'EACH MONTH',
    `${label('Today')}${money(totals.todayCents)}`,
    `${label('With Slug')}${money(totals.planCents)}`,
    `${label('Saved')}${money(totals.savedCents)} (${totals.savedPct}%)`,
    '',
    'TO TRY IT',
    'Change the base URL. The API is OpenAI- and Anthropic-compatible.',
    'Prepaid credits start at $5. No rate limits per key.',
    '',
    `${source}Waits and discounts are the ones published on slugllm.com, read ${READ_ON}.`,
    'Savings assume you pay the price Slug compares against today.',
    'Unofficial sketch by Wali Ahed Hussain, wali.codes. Not made by Slug.',
  ].join('\n')
}
