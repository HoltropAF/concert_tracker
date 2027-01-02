import { useEffect, useLayoutEffect, useRef } from 'react'

// * A note box as tall as its text, so nothing you typed is hidden behind a scroll or cut off.
export default function GrowingTextarea({ onInput, style, ...props }) {
  const ref = useRef(null)
  const fit = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    // Not laid out yet (a closed section or dialog): leave it to its rows until it is.
    if (el.scrollHeight) el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`
  }
  useLayoutEffect(fit)
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return
    let width = null
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width !== width) { width = entry.contentRect.width; fit() }
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return <textarea {...props} ref={ref} onInput={event => { fit(); onInput?.(event) }} style={{ ...style, resize: 'none', overflow: 'hidden' }} />
}
