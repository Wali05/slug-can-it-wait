import { getModel, type Model } from './models.ts'

/** The end of the timeline. A job parked here can wait 30 minutes or more. */
export const MAX_WAIT = 30

export const WAITING_ON_YOU = 'Someone is waiting on this one.'

export interface Job {
  id: string
  name: string
  modelId: string
  /** Spend today, in whole cents a month. */
  spendCents: number
  /** How many minutes the job can wait for its result. */
  canWaitMin: number
  /** A person is watching for the answer, so it never moves. */
  live: boolean
  sample: boolean
}

const text = 'deepseek-v4.1-flash'
const sample = (
  id: string,
  name: string,
  modelId: string,
  dollars: number,
  canWaitMin: number,
  live = false,
): Job => ({ id, name, modelId, spendCents: dollars * 100, canWaitMin, live, sample: true })

/** A made-up team. Waits and discounts are Slug's, but these jobs and this spend are not. */
export const SAMPLE_JOBS: readonly Job[] = [
  sample('support-chat', 'Support chat replies', text, 420, 0, true),
  sample('search-answers', 'Search answers', text, 150, 0, true),
  sample('pr-review', 'PR review comments', text, 90, 5),
  sample('ticket-tagging', 'Overnight ticket tagging', text, 240, 30),
  sample('release-evals', 'Release evals', text, 180, 30),
  sample('product-photos', 'Product photo clean-up', 'qwen-image-edit-2511', 300, 25),
  sample('article-audio', 'Article audio', 'qwen3-tts-1.7b', 120, 15),
  sample('launch-clips', 'Launch clips', 'minimax-h3', 300, 15),
]

export type Lane = 'wait' | 'now'

export interface Verdict {
  model: Model
  lane: Lane
  why: 'live' | 'short' | 'just-fits' | 'fits'
  /** Extra minutes the job would need to be given. 0 when it fits. */
  shortByMin: number
  /** What it would cost with Slug, whether or not it fits. */
  slugCents: number
  /** What it costs in this plan. */
  costCents: number
  savedCents: number
}

export function clampWait(minutes: number): number {
  if (!Number.isFinite(minutes)) return 0
  return Math.min(MAX_WAIT, Math.max(0, Math.round(minutes)))
}

export function discounted(cents: number, savingPct: number): number {
  return Math.round((cents * (100 - savingPct)) / 100)
}

export function judge(job: Job): Verdict {
  const model = getModel(job.modelId)
  const slugCents = discounted(job.spendCents, model.savingPct)
  const shortByMin = Math.max(0, model.waitMin - job.canWaitMin)
  const why = job.live
    ? 'live'
    : shortByMin > 0
      ? 'short'
      : job.canWaitMin === model.waitMin
        ? 'just-fits'
        : 'fits'
  const lane: Lane = why === 'live' || why === 'short' ? 'now' : 'wait'
  const costCents = lane === 'wait' ? slugCents : job.spendCents
  return { model, lane, why, shortByMin, slugCents, costCents, savedCents: job.spendCents - costCents }
}

/** Gives a job more or less time. A live job stays where it is and says so. */
export function setWait(job: Job, minutes: number): { job: Job; refused: boolean } {
  const canWaitMin = clampWait(minutes)
  if (job.live) return { job, refused: canWaitMin > 0 }
  return { job: canWaitMin === job.canWaitMin ? job : { ...job, canWaitMin }, refused: false }
}

/** Splits jobs into lanes. Waiting jobs sort by when they come back. Jobs you could move come before live ones. */
export function sortIntoLanes(jobs: readonly Job[], laneOf: (job: Job) => Lane = (j) => judge(j).lane) {
  const wait = jobs.filter((j) => laneOf(j) === 'wait')
  const now = jobs.filter((j) => laneOf(j) === 'now')
  wait.sort((a, b) => getModel(a.modelId).waitMin - getModel(b.modelId).waitMin)
  now.sort((a, b) => Number(a.live) - Number(b.live))
  return { wait, now }
}

export interface Totals {
  todayCents: number
  planCents: number
  savedCents: number
  savedPct: number
  waiting: number
  count: number
}

export function addUp(jobs: readonly Job[]): Totals {
  let todayCents = 0
  let planCents = 0
  let waiting = 0
  for (const job of jobs) {
    const verdict = judge(job)
    todayCents += job.spendCents
    planCents += verdict.costCents
    if (verdict.lane === 'wait') waiting++
  }
  const savedCents = todayCents - planCents
  const savedPct = todayCents === 0 ? 0 : Math.round((savedCents / todayCents) * 100)
  return { todayCents, planCents, savedCents, savedPct, waiting, count: jobs.length }
}

/** Waiting jobs whose results have arrived, if everything was sent at minute 0. */
export function isBack(job: Job, minute: number): boolean {
  const { lane, model } = judge(job)
  return lane === 'wait' && minute >= model.waitMin
}

// Adding a job

export interface Draft {
  name: string
  modelId: string
  spend: string
  canWaitMin: number
  live: boolean
}

export const MAX_NAME = 48
const MAX_SPEND = 1_000_000

export type DraftErrors = Partial<Record<'name' | 'spend', string>>

/** Reads "$1,200.50" as 120050 cents. Returns null for anything that is not a plain amount. */
export function parseDollars(input: string): number | null {
  const cleaned = input.trim().replace(/^\$\s*/, '')
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{1,2})?$/.test(cleaned) || !/\d/.test(cleaned)) return null
  return Math.round(Number(cleaned.replaceAll(',', '')) * 100)
}

export function jobFromDraft(draft: Draft, id: string): { job: Job } | { errors: DraftErrors } {
  const errors: DraftErrors = {}
  const name = draft.name.trim().replace(/\s+/g, ' ')
  if (!name) errors.name = 'Give the job a name.'
  else if (name.length > MAX_NAME) errors.name = `Keep it under ${MAX_NAME + 1} characters.`

  const spendCents = parseDollars(draft.spend)
  if (spendCents === null) errors.spend = 'Enter a monthly amount, like 120 or 1,200.50.'
  else if (spendCents === 0) errors.spend = 'Enter more than $0.'
  else if (spendCents > MAX_SPEND * 100) errors.spend = 'Keep it to $1,000,000 or less.'

  if (errors.name || errors.spend || spendCents === null) return { errors }
  return {
    job: {
      id,
      name,
      modelId: getModel(draft.modelId).id,
      spendCents,
      canWaitMin: draft.live ? 0 : clampWait(draft.canWaitMin),
      live: draft.live,
      sample: false,
    },
  }
}
