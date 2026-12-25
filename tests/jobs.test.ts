import { describe, expect, it } from 'vitest'
import {
  addUp,
  clampWait,
  discounted,
  isBack,
  jobFromDraft,
  judge,
  MAX_WAIT,
  parseDollars,
  SAMPLE_JOBS,
  setWait,
  sortIntoLanes,
  type Draft,
  type Job,
} from '../src/jobs.ts'
import { getModel, LONGEST_WAIT, MODELS } from '../src/models.ts'

const job = (id: string): Job => {
  const found = SAMPLE_JOBS.find((j) => j.id === id)
  if (!found) throw new Error(id)
  return found
}
const withWaits = (waits: Record<string, number>) =>
  SAMPLE_JOBS.map((j) => (waits[j.id] === undefined ? j : setWait(j, waits[j.id]!).job))
const make = (modelId: string, canWaitMin: number, extra: Partial<Job> = {}): Job => ({
  id: 'x',
  name: 'X',
  modelId,
  spendCents: 100_00,
  canWaitMin,
  live: false,
  sample: false,
  ...extra,
})

describe('what Slug publishes', () => {
  it.each([
    ['qwen3-tts-1.7b', 5, 50],
    ['deepseek-v4.1-flash', 10, 62],
    ['ming-image-0.2-design', 10, 50],
    ['pika-h3-flex', 15, 25],
    ['qwen-image-edit-2511', 15, 90],
    ['minimax-h3', 20, 50],
  ])('%s waits ~%i min and costs %i%% less', (id, waitMin, savingPct) => {
    expect(getModel(id)).toMatchObject({ waitMin, savingPct })
  })

  it('has six models, and the longest wait is 20 minutes', () => {
    expect(MODELS).toHaveLength(6)
    expect(LONGEST_WAIT).toBe(20)
  })

  // Text is left out: 62% covers an input and an output price that differ.
  it.each(MODELS.filter((m) => m.kind !== 'Text'))('$name: the prices agree with the discount', (m) => {
    const price = (s: string) => Number(s.replace('$', ''))
    expect(1 - price(m.slugPrice) / price(m.comparePrice)).toBeCloseTo(m.savingPct / 100, 10)
  })
})

describe('savings', () => {
  it.each([
    [240_00, 62, 91_20],
    [300_00, 90, 30_00],
    [120_00, 50, 60_00],
    [100_00, 25, 75_00],
    [33_33, 62, 12_67],
    [1, 50, 1],
    [0, 90, 0],
  ])('%i cents at %i%% less is %i', (cents, pct, expected) => {
    expect(discounted(cents, pct)).toBe(expected)
  })

  it('adds up the sample team: $1,800.00 becomes $1,209.60', () => {
    expect(addUp(SAMPLE_JOBS)).toEqual({
      todayCents: 1800_00,
      planCents: 1209_60,
      savedCents: 590_40,
      savedPct: 33,
      waiting: 4,
      count: 8,
    })
  })

  it('gives PR review comments 10 minutes: $1,153.80', () => {
    expect(addUp(withWaits({ 'pr-review': 10 }))).toMatchObject({ planCents: 1153_80, savedCents: 646_20, waiting: 5 })
  })

  it('gives launch clips 20 minutes as well: $1,003.80, with both live jobs untouched', () => {
    const totals = addUp(withWaits({ 'pr-review': 10, 'launch-clips': 20 }))
    expect(totals).toMatchObject({ planCents: 1003_80, savedCents: 796_20, savedPct: 44, waiting: 6 })
  })

  it('saves nothing when nothing can wait', () => {
    const none = SAMPLE_JOBS.map((j) => setWait(j, 0).job)
    expect(addUp(none)).toMatchObject({ planCents: 1800_00, savedCents: 0, savedPct: 0, waiting: 0 })
  })

  it('handles an empty list', () => {
    expect(addUp([])).toEqual({ todayCents: 0, planCents: 0, savedCents: 0, savedPct: 0, waiting: 0, count: 0 })
  })
})

describe('does it fit the wait?', () => {
  it.each(MODELS)('$name needs ~$waitMin min: one less is short, exact only just fits, one more fits', (m) => {
    expect(judge(make(m.id, m.waitMin - 1))).toMatchObject({ lane: 'now', why: 'short', shortByMin: 1, savedCents: 0 })
    expect(judge(make(m.id, m.waitMin))).toMatchObject({ lane: 'wait', why: 'just-fits', shortByMin: 0 })
    expect(judge(make(m.id, m.waitMin + 1))).toMatchObject({ lane: 'wait', why: 'fits', shortByMin: 0 })
  })

  it('still says what a short job would cost', () => {
    expect(judge(job('pr-review'))).toMatchObject({ costCents: 90_00, slugCents: 34_20, shortByMin: 5 })
  })

  it('keeps waits whole and on the timeline', () => {
    expect([-4, 7.6, 99, Number.NaN].map(clampWait)).toEqual([0, 8, MAX_WAIT, 0])
  })

  it('lists waiting jobs in the order they come back, and movable jobs before live ones', () => {
    const { wait, now } = sortIntoLanes(SAMPLE_JOBS)
    expect(wait.map((j) => j.id)).toEqual(['article-audio', 'ticket-tagging', 'release-evals', 'product-photos'])
    expect(now.map((j) => j.id)).toEqual(['pr-review', 'launch-clips', 'support-chat', 'search-answers'])
  })

  it('ticks jobs off as the slug passes their wait, and never ticks a job that is not waiting', () => {
    const backAt = (minute: number) => SAMPLE_JOBS.filter((j) => isBack(j, minute)).map((j) => j.id)
    expect(backAt(4)).toEqual([])
    expect(backAt(5)).toEqual(['article-audio'])
    expect(backAt(10)).toEqual(['ticket-tagging', 'release-evals', 'article-audio'])
    expect(backAt(20)).toEqual(['ticket-tagging', 'release-evals', 'product-photos', 'article-audio'])
  })
})

describe('live jobs', () => {
  it.each(['support-chat', 'search-answers'])('%s refuses to be slowed down', (id) => {
    const result = setWait(job(id), 25)
    expect(result.refused).toBe(true)
    expect(result.job).toBe(job(id))
    expect(judge(result.job)).toMatchObject({ lane: 'now', why: 'live', savedCents: 0 })
  })

  it('does not complain when left at now', () => {
    expect(setWait(job('support-chat'), 0).refused).toBe(false)
  })

  it('stays in the now lane even if its stored wait is long', () => {
    expect(judge(make('qwen3-tts-1.7b', 30, { live: true })).lane).toBe('now')
  })

  it('lets every other job move', () => {
    expect(setWait(job('pr-review'), 12)).toMatchObject({ refused: false, job: { canWaitMin: 12 } })
  })
})

describe('adding a job', () => {
  const draft: Draft = { name: 'Churn digest', modelId: 'deepseek-v4.1-flash', spend: '60', canWaitMin: 15, live: false }

  it('builds a job that joins the totals', () => {
    const result = jobFromDraft({ ...draft, name: '  Churn   digest ' }, 'mine-1')
    if (!('job' in result)) throw new Error('expected a job')
    expect(result.job).toEqual({
      id: 'mine-1',
      name: 'Churn digest',
      modelId: 'deepseek-v4.1-flash',
      spendCents: 60_00,
      canWaitMin: 15,
      live: false,
      sample: false,
    })
    expect(addUp([...SAMPLE_JOBS, result.job])).toMatchObject({ todayCents: 1860_00, planCents: 1232_40, waiting: 5 })
  })

  it('pins a live job to now', () => {
    expect(jobFromDraft({ ...draft, live: true }, 'a')).toMatchObject({ job: { live: true, canWaitMin: 0 } })
  })

  it('explains what is missing', () => {
    expect(jobFromDraft({ ...draft, name: ' ', spend: '' }, 'a')).toEqual({
      errors: { name: 'Give the job a name.', spend: 'Enter a monthly amount, like 120 or 1,200.50.' },
    })
    expect(jobFromDraft({ ...draft, spend: '0' }, 'a')).toEqual({ errors: { spend: 'Enter more than $0.' } })
    expect(jobFromDraft({ ...draft, spend: '1000001' }, 'a')).toHaveProperty('errors.spend')
    expect(jobFromDraft({ ...draft, name: 'x'.repeat(49) }, 'a')).toHaveProperty('errors.name')
  })

  it.each([
    ['120', 120_00],
    ['$1,200.50', 1200_50],
    [' 0.5 ', 50],
    ['.75', 75],
    ['19.99', 19_99],
  ])('reads %j as %i cents', (input, cents) => {
    expect(parseDollars(input)).toBe(cents)
  })

  it.each(['', '$', '.', '-5', 'abc', '1e5', '12.345', '1,20', '5 6'])('does not guess at %j', (input) => {
    expect(parseDollars(input)).toBeNull()
  })
})
