import { useLayoutEffect, useRef, useState } from 'react'

interface Props {
  /** Authored rows for wide screens: each row is a complete thought on one line. */
  rows: string[]
  /** Authored rows for phones, where the wide rows would shrink past readable. */
  narrow?: string[]
  /** Font size ceiling and floor, in px. */
  max: number
  min?: number
  as?: 'h1' | 'h2' | 'p' | 'div'
  className?: string
  breakpoint?: number
  /** Rows from this index on share one size: the largest that fits all of them. */
  uniformFrom?: number
}

/**
 * Sizes each row to the width it has: the rendered line is measured after the
 * real fonts load, and the font size (not a transform) is set to fill it.
 * Refits on resize and when the text changes.
 */
export function FitText({ rows, narrow, max, min = 12, as: Tag = 'div', className, breakpoint = 640, uniformFrom }: Props) {
  const box = useRef<HTMLElement>(null)
  const [isNarrow, setNarrow] = useState(false)
  const shown = isNarrow && narrow ? narrow : rows

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    let frame = 0
    const fit = () => {
      const width = el.clientWidth
      const wantNarrow = width < breakpoint
      if (wantNarrow !== isNarrow) { setNarrow(wantNarrow); return }
      const rowsEls = Array.from(el.querySelectorAll<HTMLElement>('[data-fit-row]'))
      const sizes = rowsEls.map((row) => {
        const inner = row.firstElementChild as HTMLElement
        row.style.fontSize = '100px'
        const natural = inner.getBoundingClientRect().width
        // Floor a little under the exact fit so subpixel rounding never spills.
        return natural ? Math.max(min, Math.min(max, (99.5 * width) / natural)) : max
      })
      if (uniformFrom !== undefined && sizes.length > uniformFrom) {
        const shared = Math.min(...sizes.slice(uniformFrom))
        for (let i = uniformFrom; i < sizes.length; i++) sizes[i] = shared
      }
      rowsEls.forEach((row, i) => { row.style.fontSize = `${Math.floor(sizes[i] * 10) / 10}px` })
    }
    const run = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit) }
    fit()
    // Web fonts arrive after first paint; refit each time a face finishes loading.
    document.fonts?.ready.then(run)
    document.fonts?.addEventListener('loadingdone', run)
    const ro = new ResizeObserver(run)
    ro.observe(el)
    return () => { ro.disconnect(); document.fonts?.removeEventListener('loadingdone', run); cancelAnimationFrame(frame) }
  }, [shown, max, min, isNarrow, breakpoint, uniformFrom])

  return (
    <Tag ref={box as never} className={`fit ${className ?? ''}`}>
      {shown.map((r, i) => (
        <span key={`${i}-${r}`} data-fit-row className="fit-row">
          <span className="fit-inner">{r}</span>
        </span>
      ))}
    </Tag>
  )
}
