import { useEffect, useRef } from 'react'
import { canPlay, buzz, watchSystemMotion, subscribeFunPrefs, setFunPref, getFunPrefs } from '../lib/funPrefs'
import { makeConfetti, stepConfetti, flakeCount, makeFlakes, stepFlakes } from '../lib/particles'
import { snowSeasonActive } from '../lib/seasons'
import { onFun, emitFun, fun } from '../lib/funBus'
import { createSequenceMatcher, isTypingTarget } from '../lib/eggs'
import { EGG_LINES } from '../lib/funCopy'

// * One fixed, click-through canvas draws every particle effect (confetti, snow), so
// * there is a single animation loop, no layout cost and nothing to jump. The loop only
// * runs while something is on screen, and snow pauses while the tab is hidden.
export default function FunLayer() {
  const canvasRef = useRef(null)
  const state = useRef({ confetti: [], flakes: [], raf: 0, last: 0, size: { w: 0, h: 0 }, dpr: 1 })

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext?.('2d')
    if (!canvas || !ctx) return undefined
    const s = state.current
    const stopWatching = watchSystemMotion()

    const resize = () => {
      s.dpr = Math.min(window.devicePixelRatio || 1, 2)
      s.size = { w: window.innerWidth, h: window.innerHeight }
      canvas.width = Math.round(s.size.w * s.dpr)
      canvas.height = Math.round(s.size.h * s.dpr)
    }
    resize()

    const snowWanted = () => canPlay('seasonal') && snowSeasonActive() && !document.hidden
    const clear = () => ctx.clearRect(0, 0, canvas.width, canvas.height)

    const frame = now => {
      s.raf = 0
      if (!canPlay('animations')) { s.confetti = []; s.flakes = []; clear(); return }
      const dt = Math.min(3, (now - (s.last || now)) / 16.7)
      // Roughly 30 fps is plenty for snow and saves battery.
      if (now - s.last < 30 && s.last) { s.raf = requestAnimationFrame(frame); return }
      s.last = now
      const { w, h } = s.size
      const snow = snowWanted()
      if (snow && s.flakes.length === 0) s.flakes = makeFlakes(flakeCount(w, h), w, h)
      if (!snow) s.flakes = []
      s.confetti = stepConfetti(s.confetti, dt, h)
      stepFlakes(s.flakes, dt, w, h)
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.strokeStyle = 'rgba(130,120,200,0.45)'; ctx.lineWidth = 0.6 // keeps flakes visible on light backgrounds
      for (const f of s.flakes) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); ctx.stroke() }
      for (const p of s.confetti) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
        ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6)
        ctx.restore()
      }
      if (s.confetti.length || s.flakes.length) s.raf = requestAnimationFrame(frame)
      else { s.last = 0; clear() }
    }
    const ensureLoop = () => { if (!s.raf) s.raf = requestAnimationFrame(frame) }
    const refresh = () => {
      if (snowWanted() || s.confetti.length) ensureLoop()
      else { s.flakes = []; if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0 } clear() }
    }

    let lastBurst = 0
    const offConfetti = onFun('confetti', ({ count = 70 } = {}) => {
      if (!canPlay('celebrations')) return
      if (performance.now() - lastBurst < 1200) return // a milestone and a badge together share one burst
      lastBurst = performance.now()
      s.confetti = s.confetti.concat(makeConfetti(Math.min(count, 120), s.size.w, s.size.h)).slice(-160)
      ensureLoop()
    })
    const offPrefs = subscribeFunPrefs(refresh)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('resize', resize)
    refresh()

    // Konami code: harmless surprise, never blocks typing or navigation.
    const feed = createSequenceMatcher()
    const onKey = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      if (feed(e.key)) {
        emitFun('toast', { message: EGG_LINES.konami })
        emitFun('confetti', { count: 110 })
        buzz('celebrate')
      }
    }
    window.addEventListener('keydown', onKey)

    // The app title reacts to taps: a small wiggle and a tick.
    let taps = 0
    const onClick = e => {
      const logo = e.target?.closest?.('[data-fun-logo]')
      if (!logo) return
      buzz('tick')
      if (canPlay('animations')) {
        logo.classList.remove('fun-wiggle'); void logo.offsetWidth; logo.classList.add('fun-wiggle')
      }
      taps += 1
      if (taps === 5) emitFun('toast', { message: EGG_LINES.logo })
    }
    document.addEventListener('click', onClick)

    return () => {
      offConfetti(); offPrefs(); stopWatching()
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
      if (s.raf) cancelAnimationFrame(s.raf)
      s.raf = 0; s.last = 0; s.confetti = []; s.flakes = []
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" data-fun-canvas="" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 450 }} />
}

export { fun, setFunPref, getFunPrefs }
