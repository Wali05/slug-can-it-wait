import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/App.tsx'

const lane = (name: string) => screen.getByRole('region', { name })
const jobsIn = (name: string) =>
  within(lane(name))
    .queryAllByRole('heading', { level: 3 })
    .map((h) => h.lastElementChild?.textContent)
const handle = (name: string) => screen.getByRole<HTMLInputElement>('slider', { name: `How long ${name} can wait` })
const total = () => document.querySelector('.amount')?.textContent
const slide = (el: HTMLElement, value: number) => fireEvent.change(el, { target: { value: String(value) } })

beforeEach(() => {
  render(<App />)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('sorting', () => {
  it('starts with four jobs in each lane at $1,209.60', () => {
    expect(jobsIn('Can wait')).toEqual([
      'Article audio',
      'Overnight ticket tagging',
      'Release evals',
      'Product photo clean-up',
    ])
    expect(jobsIn('Needs it now')).toEqual(['PR review comments', 'Launch clips', 'Support chat replies', 'Search answers'])
    expect(total()).toBe('$1,209.60')
  })

  it('moves a job over once it has enough time, keeps focus on it, and moves it back', () => {
    handle('PR review comments').focus()
    slide(handle('PR review comments'), 9)
    expect(jobsIn('Needs it now')).toContain('PR review comments')
    slide(handle('PR review comments'), 10)
    expect(jobsIn('Can wait')).toContain('PR review comments')
    expect(document.activeElement).toBe(handle('PR review comments'))
    expect(total()).toBe('$1,153.80')
    slide(handle('PR review comments'), 3)
    expect(jobsIn('Needs it now')).toContain('PR review comments')
    expect(total()).toBe('$1,209.60')
  })

  it('holds the row still while its handle is held, but keeps the total live', () => {
    fireEvent.pointerDown(handle('PR review comments'))
    slide(handle('PR review comments'), 14)
    expect(jobsIn('Needs it now')).toContain('PR review comments')
    expect(total()).toBe('$1,153.80')
    fireEvent.pointerUp(window)
    expect(jobsIn('Can wait')).toContain('PR review comments')
  })

  it('offers a job exactly the time it is missing', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Give it 20 min and pay $150.00' }))
    expect(handle('Launch clips').value).toBe('20')
    expect(jobsIn('Can wait')).toContain('Launch clips')
    expect(total()).toBe('$1,059.60')
  })

  it('moves five minutes with Page Up and Page Down', () => {
    fireEvent.keyDown(handle('Launch clips'), { key: 'PageUp' })
    expect(handle('Launch clips').value).toBe('20')
    fireEvent.keyDown(handle('Launch clips'), { key: 'PageDown' })
    expect(handle('Launch clips').value).toBe('15')
  })
})

describe('live jobs', () => {
  it.each(['Support chat replies', 'Search answers'])('%s pushes back and stays put', (name) => {
    slide(handle(name), 20)
    const row = handle(name).closest('li')!
    expect(within(row).getByText('Someone is waiting on this one.')).toBeTruthy()
    expect(handle(name).value).toBe('0')
    expect(jobsIn('Needs it now')).toContain(name)
    expect(total()).toBe('$1,209.60')
    expect(screen.getAllByRole('status').some((s) => s.textContent === `${name}: Someone is waiting on this one.`)).toBe(true)
  })
})

describe('the slug', () => {
  it('ticks off waiting jobs as it passes, and only those', () => {
    const slug = screen.getByRole('slider', { name: 'Minutes since the jobs were sent' })
    slide(slug, 10)
    expect(slug.getAttribute('aria-valuetext')).toBe('Minute 10. 3 of 4 back.')
    expect(document.querySelectorAll('.row[data-back="true"]')).toHaveLength(3)
    slide(slug, 20)
    expect(slug.getAttribute('aria-valuetext')).toBe('Minute 20. All 4 are back.')
    expect(lane('Needs it now').querySelectorAll('[data-back="true"]')).toHaveLength(0)
  })
})

describe('your own jobs', () => {
  const add = () => screen.getByRole('button', { name: 'Add this job' })

  it('adds one to the right lane, the total and the plan, then removes it', async () => {
    await userEvent.type(screen.getByLabelText('What’s the job?'), 'Podcast voiceover')
    await userEvent.selectOptions(screen.getByLabelText('Which model does it use?'), 'qwen3-tts-1.7b')
    await userEvent.type(screen.getByLabelText('What does it cost a month?'), '80')
    expect(screen.getByText('This one can wait. $80.00 becomes $40.00.')).toBeTruthy()
    await userEvent.click(add())
    expect(jobsIn('Can wait')).toContain('Podcast voiceover')
    expect(total()).toBe('$1,249.60')
    expect(screen.getByLabelText('Plan as plain text').textContent).toContain('- Podcast voiceover\n  Qwen3-TTS 1.7B, ~5 min')

    await userEvent.click(screen.getByRole('button', { name: 'Remove Podcast voiceover' }))
    expect(jobsIn('Can wait')).not.toContain('Podcast voiceover')
    expect(total()).toBe('$1,209.60')
  })

  it('keeps a live one in the now lane, with the same pushback', async () => {
    await userEvent.type(screen.getByLabelText('What’s the job?'), 'Voice agent')
    await userEvent.type(screen.getByLabelText('What does it cost a month?'), '50')
    await userEvent.click(screen.getByLabelText('Someone is watching for the answer'))
    await userEvent.click(add())
    slide(handle('Voice agent'), 30)
    expect(jobsIn('Needs it now')).toContain('Voice agent')
    expect(handle('Voice agent').value).toBe('0')
  })

  it('points at the first thing to fix', async () => {
    await userEvent.click(add())
    expect(screen.getByText('Give the job a name.')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByLabelText('What’s the job?'))
    expect(jobsIn('Can wait')).toHaveLength(4)
  })

  it('can clear the sample team and bring it back', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Clear the sample jobs' }))
    expect(total()).toBe('$0.00')
    expect(screen.getByText('No jobs yet. Add one below.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Bring back the sample team' }))
    expect(total()).toBe('$1,209.60')
  })
})

describe('copying the plan', () => {
  const copy = () => fireEvent.click(screen.getByRole('button', { name: 'Copy the plan' }))

  it('copies exactly what is shown', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    copy()
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy()
    expect(writeText).toHaveBeenCalledExactlyOnceWith(screen.getByLabelText('Plan as plain text').textContent)
  })

  it('selects the text when the clipboard is out of reach', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined })
    copy()
    expect(await screen.findByText(/press Ctrl\+C/)).toBeTruthy()
    expect(getSelection()?.toString()).toContain('CAN IT WAIT?')
  })
})
