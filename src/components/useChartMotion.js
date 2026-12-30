import { MOTION, reduced } from '../lib/motion.js'
import { useLayoutEffect, useState } from 'react'

const duration = 620
const stagger = MOTION.duration.chartStagger

// One clock per visible chart group. Reset before paint on dataset changes
// and on return from a stacked review page.
export function useChartMotion(dataset, active = true) {
  const [elapsed, setElapsed] = useState(0)
  useLayoutEffect(() => {
    if (!active) {
      setElapsed(0)
      return
    }
    if (reduced()) {
      setElapsed(Infinity)
      return
    }
    setElapsed(0)
    let start, frame
    const tick = (now) => {
      start ??= now
      const ms = now - start
      setElapsed(ms)
      if (ms < duration + 7 * stagger) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [dataset, active])

  const skip = reduced()
  function progress(i = 0) {
    if (skip) return 1
    const t = Math.min(1, Math.max(0, (elapsed - i * stagger) / duration))
    return 1 - (1 - t) ** 3
  }
  const count = (value, i) => Math.round(value * progress(i))
  const points = (value, i) => Math.round(value * progress(i) * 100) / 100
  return { progress, count, points }
}
