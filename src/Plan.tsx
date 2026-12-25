import { useEffect, useRef, useState } from 'react'

type Copied = 'idle' | 'copied' | 'selected'

export function Plan({ text }: { text: string }) {
  const box = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState<Copied>('idle')

  useEffect(() => setCopied('idle'), [text])
  useEffect(() => {
    if (copied !== 'copied') return
    const timer = setTimeout(() => setCopied('idle'), 2500)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('copied')
    } catch {
      // No clipboard access, for example over plain http. Select the text so one keystroke finishes the job.
      if (box.current) getSelection()?.selectAllChildren(box.current)
      setCopied('selected')
    }
  }

  return (
    <div className="plan">
      <div className="plan-bar">
        <button type="button" className="btn btn-violet" onClick={copy}>
          {copied === 'copied' ? 'Copied' : 'Copy the plan'}
        </button>
        <p role="status">{copied === 'selected' ? 'Couldn’t reach the clipboard. The text is selected, so press Ctrl+C or ⌘C.' : ''}</p>
      </div>
      <pre ref={box} tabIndex={0} aria-label="Plan as plain text">
        {text}
      </pre>
    </div>
  )
}
