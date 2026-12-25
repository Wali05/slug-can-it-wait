import { describe, expect, it } from 'vitest'
import { SAMPLE_JOBS, setWait, type Job } from '../src/jobs.ts'
import { drawSlug, SLUG_COLS, SLUG_ROWS } from '../src/slug.ts'
import { handleText, planText, reason } from '../src/words.ts'

const job = (id: string) => SAMPLE_JOBS.find((j) => j.id === id)!
const mine: Job = {
  id: 'mine',
  name: 'Podcast voiceover',
  modelId: 'qwen3-tts-1.7b',
  spendCents: 80_00,
  canWaitMin: 30,
  live: false,
  sample: false,
}

describe('reasons', () => {
  it('says first token for text and back for everything else', () => {
    expect(reason(job('release-evals'))).toBe('First token in ~10 min. It can wait 30+ min.')
    expect(reason(job('release-evals'), true)).toBe('First token arrived at ~10 min. It can wait 30+ min.')
    expect(reason(job('product-photos'))).toBe('Back in ~15 min. It can wait 25 min.')
  })

  it('says how a job falls short, or only just fits', () => {
    expect(reason(job('pr-review'))).toBe('Can wait 5 min. Slug needs ~10.')
    expect(reason(setWait(job('pr-review'), 0).job)).toBe('No time to spare. Slug needs ~10.')
    expect(reason(setWait(job('pr-review'), 10).job)).toBe('First token in ~10 min. That only just fits.')
  })

  it('reads handles aloud with their verdict', () => {
    expect(handleText(job('support-chat'))).toBe('Now. Someone is waiting on this one.')
    expect(handleText(job('launch-clips'))).toBe('15 minutes, 5 short')
    expect(handleText(job('ticket-tagging'))).toBe('30 minutes or more, fits')
  })
})

describe('the plan', () => {
  it('matches the sample team line for line', () => {
    expect(planText(SAMPLE_JOBS)).toBe(`CAN IT WAIT?

CAN WAIT (4)
- Article audio
  Qwen3-TTS 1.7B, ~5 min
  $120.00 -> $60.00 (50% less)
- Overnight ticket tagging
  DeepSeek V4.1 Flash, ~10 min to first token
  $240.00 -> $91.20 (62% less)
- Release evals
  DeepSeek V4.1 Flash, ~10 min to first token
  $180.00 -> $68.40 (62% less)
- Product photo clean-up
  Qwen Image Edit 2511, ~15 min
  $300.00 -> $30.00 (90% less)

NEEDS IT NOW (4)
- PR review comments
  $90.00. Can wait 5 min. Slug needs ~10.
- Launch clips
  $300.00. Can wait 15 min. Slug needs ~20.
- Support chat replies
  $420.00. Someone is waiting on this one.
- Search answers
  $150.00. Someone is waiting on this one.

EACH MONTH
Today      $1,800.00
With Slug  $1,209.60
Saved      $590.40 (33%)

TO TRY IT
Change the base URL. The API is OpenAI- and Anthropic-compatible.
Prepaid credits start at $5. No rate limits per key.

These jobs and their spend are sample data.
Waits and discounts are the ones published on slugllm.com, read 25 Dec 2026.
Savings assume you pay the price Slug compares against today.
Unofficial sketch by Wali Ahed Hussain, wali.codes. Not made by Slug.`)
  })

  it('is plain ASCII', () => {
    expect(planText([...SAMPLE_JOBS, mine])).toMatch(/^[\x20-\x7e\n]+$/)
  })

  it('only calls sample jobs sample data', () => {
    expect(planText([...SAMPLE_JOBS, mine])).toContain('8 of these 9 jobs, and their spend, are sample data.')
    expect(planText([mine])).not.toContain('sample data')
    expect(planText([mine])).toContain('NEEDS IT NOW (0)\n- Nothing\n')
  })

  it('copes with no jobs at all', () => {
    expect(planText([])).toBe('CAN IT WAIT?\n\nNo jobs yet.')
  })
})

describe('the slug', () => {
  const frames = Array.from({ length: 14 }, (_, i) => drawSlug({ phase: i / 14 }))

  it('keeps its size in every frame, so it never jitters', () => {
    for (const frame of frames) {
      expect(frame).toHaveLength(SLUG_ROWS)
      for (const line of frame) expect(line).toHaveLength(SLUG_COLS)
    }
  })

  it('actually crawls', () => {
    expect(new Set(frames.map((f) => f.join('\n'))).size).toBeGreaterThan(8)
  })

  it('has two eyes and can shut them', () => {
    expect(drawSlug({ phase: 0 })[0]!.match(/o/g)).toHaveLength(2)
    expect(drawSlug({ phase: 0, blink: true })[0]).not.toContain('o')
  })

  it('is a line drawing, with none of the shading characters in Slug’s own art', () => {
    for (const frame of frames) expect(frame.join('')).not.toMatch(/[%#@*+=]/)
  })
})
