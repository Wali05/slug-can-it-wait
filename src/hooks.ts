import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { LONGEST_WAIT } from './models.ts'
import { drawSlug } from './slug.ts'

const STILL = '(prefers-reduced-motion: reduce)'
const mediaQuery = () => (typeof matchMedia === 'function' ? matchMedia(STILL) : null)

export function usePrefersStill(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = mediaQuery()
      query?.addEventListener('change', notify)
      return () => query?.removeEventListener('change', notify)
    },
    () => mediaQuery()?.matches ?? false,
  )
}

/** False once the element has scrolled out of view. */
export function useInView(ref: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true)
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? true))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return inView
}

const MS_PER_MINUTE = 750
const MINUTES_PER_RIPPLE = 1.4
const FRAMES_PER_RIPPLE = 14
const FIRST_MOVE_AFTER = 1200

/**
 * Moves the slug along the timeline. The exact position goes straight to a CSS variable and the slug's <pre>,
 * so React only re-renders when a whole minute passes.
 */
export function useCrawl(stage: RefObject<HTMLElement | null>, art: RefObject<HTMLPreElement | null>, still: boolean) {
  // With reduced motion the slug starts where the walk ends, with every result already back.
  const position = useRef(still ? LONGEST_WAIT : 0)
  const blinking = useRef(false)
  const frame = useRef('')
  const [minute, setMinute] = useState(position.current)
  const [playing, setPlaying] = useState(false)
  const touched = useRef(false)

  const draw = useCallback(() => {
    const step = Math.floor((position.current / MINUTES_PER_RIPPLE) * FRAMES_PER_RIPPLE) % FRAMES_PER_RIPPLE
    const next = drawSlug({ phase: step / FRAMES_PER_RIPPLE, blink: blinking.current }).join('\n')
    if (next === frame.current || !art.current) return
    frame.current = next
    art.current.textContent = next
  }, [art])

  const place = useCallback(
    (to: number) => {
      position.current = Math.min(LONGEST_WAIT, Math.max(0, to))
      stage.current?.style.setProperty('--min', position.current.toFixed(3))
      setMinute(Math.floor(position.current))
      draw()
    },
    [draw, stage],
  )

  useEffect(() => place(position.current), [place])

  useEffect(() => {
    if (still) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => {
      if (!touched.current) setPlaying(true)
    }, FIRST_MOVE_AFTER)
    return () => clearTimeout(timer)
  }, [still])

  useEffect(() => {
    if (!playing) return
    let last: number | null = null
    let id = requestAnimationFrame(function step(now) {
      // A long gap means the tab was hidden. Carry on from here instead of leaping ahead.
      const elapsed = last === null ? 0 : Math.min(now - last, 100)
      last = now
      place(position.current + elapsed / MS_PER_MINUTE)
      if (position.current >= LONGEST_WAIT) setPlaying(false)
      else id = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(id)
  }, [place, playing])

  useEffect(() => {
    if (still) return
    let reopen: ReturnType<typeof setTimeout>
    const blink = setInterval(() => {
      blinking.current = true
      draw()
      reopen = setTimeout(() => {
        blinking.current = false
        draw()
      }, 170)
    }, 4300)
    return () => {
      clearInterval(blink)
      clearTimeout(reopen)
      blinking.current = false
    }
  }, [draw, still])

  const moveTo = useCallback(
    (to: number) => {
      touched.current = true
      setPlaying(false)
      place(to)
    },
    [place],
  )

  const toggle = useCallback(() => {
    touched.current = true
    if (!playing && position.current >= LONGEST_WAIT) place(0)
    setPlaying(!playing)
  }, [place, playing])

  return { minute, playing, moveTo, toggle, position }
}
