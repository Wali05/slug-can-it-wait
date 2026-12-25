// An original ASCII slug, drawn from a curve instead of stored frames.
// A ripple runs from tail to head along its back, which is roughly how real slugs get about.

export const SLUG_COLS = 44
export const SLUG_ROWS = 7

const BODY_ROWS = 5
const HEAD_AT = 35 // the column where the head starts
const TAU = Math.PI * 2

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** Height of the back above the ground, in rows, at a given column. */
function backHeight(col: number, phase: number): number {
  const tail = smooth(-3, 21, col)
  const slope = 1 - 0.42 * smooth(20, 33, col)
  const head = 0.75 * smooth(32, 38, col)
  const nose = 1 - smooth(40, 45, col) * 0.55
  const ripple = 0.3 * Math.sin((col / 15 - phase) * TAU) * smooth(2, 12, col) * (1 - smooth(28, 34, col))
  return (4.1 * tail * slope + head + ripple) * nose
}

// Lowest to highest within one character cell.
const EDGE = ['_', '.', '-', "'"]

export interface SlugPose {
  /** 0 to 1, one ripple along the body. */
  phase: number
  blink?: boolean
}

/** Draws one frame: SLUG_ROWS lines, each SLUG_COLS wide. */
export function drawSlug({ phase, blink = false }: SlugPose): string[] {
  const grid = Array.from({ length: SLUG_ROWS }, () => Array<string>(SLUG_COLS).fill(' '))
  const put = (row: number, col: number, ch: string) => {
    if (grid[row]?.[col] !== undefined) grid[row][col] = ch
  }

  const last = SLUG_COLS - 2
  for (let col = 1; col <= last; col++) {
    const height = Math.min(BODY_ROWS - 0.01, Math.max(1.02, backHeight(col, phase)))
    const cell = Math.floor(height)
    const top = SLUG_ROWS - 1 - cell
    put(top, col, EDGE[Math.floor((height - cell) * EDGE.length)] ?? '-')

    // Sparse freckles that stay put on the skin while the back moves above them.
    for (let row = top + 1; row < SLUG_ROWS - 1; row++) {
      if ((col * 5 + row * 3) % 13 < 2 && col < HEAD_AT) put(row, col, row % 2 ? '.' : ':')
    }
  }

  // The foot: a hem that ruffles along with the ripple.
  const shift = Math.floor(phase * 6)
  for (let col = 1; col <= last; col++) put(SLUG_ROWS - 1, col, (((col - shift) % 6) + 6) % 6 < 2 ? '-' : '_')
  put(SLUG_ROWS - 1, 0, '<')

  // Face, front edge and a small, patient smile.
  put(SLUG_ROWS - 3, last, '\\')
  put(SLUG_ROWS - 2, last + 1, ')')
  put(SLUG_ROWS - 1, last + 1, "'")
  put(SLUG_ROWS - 2, last - 2, '~')
  put(SLUG_ROWS - 2, last - 1, "'")

  // Eye stalks sway a little, each on its own time.
  const left = Math.sin(phase * TAU) > 0 ? 1 : 0
  const right = Math.cos(phase * TAU) > 0 ? 1 : 0
  const eye = blink ? '-' : 'o'
  put(2, 36, left ? '|' : '\\')
  put(1, 36, left ? '|' : '\\')
  put(0, 35 + left, eye)
  put(2, 39, '/')
  put(1, 40, right ? '/' : '|')
  put(0, 40 + right, eye)

  return grid.map((row) => row.join(''))
}
