import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Check, AlertCircle } from 'lucide-react'
import { haptic } from '../lib/feedback.js'
import { useI18n } from '../lib/i18n.js'

const threshold = 64
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const labels = { pulling:'下拉刷新', armed:'松手刷新', refreshing:'正在刷新...', done:'已刷新', error:'刷新失败' }

export default function PullToRefresh({refresh,children}) {
  const t = useI18n()
  const host = useRef(null)
  const action = useRef(refresh)
  action.current = refresh
  const [phase, setPhase] = useState('idle')
  useEffect(() => {
    const el = host.current
    let start, active = true, locked = false, frame, armed = false
    function paint(offset, duration = 0) {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const progress = Math.min(1,offset / threshold)
        el.style.setProperty('--pull', offset + 'px')
        el.style.setProperty('--duration', duration + 'ms')
        el.style.setProperty('--progress', progress)
        el.style.setProperty('--angle', (progress * 180) + 'deg')
      })
    }
    function cancel() {
      start = null
      if (locked) return
      paint(0,300)
      setPhase('idle')
    }
    function begin(e) {
      if (locked || el.scrollTop > 0 || e.touches.length !== 1) return cancel()
      const touch = e.touches[0]
      start = {x:touch.clientX,y:touch.clientY,drag:false}
      armed = false
    }
    function move(e) {
      if (!start) return
      if (e.touches.length !== 1 || el.scrollTop > 0) return cancel()
      const dy = e.touches[0].clientY - start.y
      const dx = Math.abs(e.touches[0].clientX - start.x)
      if (!start.drag) {
        if (Math.max(dx,Math.abs(dy)) <= 12) return
        if (dy <= 12 || dy <= dx * 1.5) return cancel()
        start.drag = true
      }
      if (e.cancelable) e.preventDefault()
      const offset = 96 * (1 - Math.exp(-Math.max(0,dy-12)/140))
      paint(offset)
      const next = offset >= threshold
      if (next && !armed) haptic()
      armed = next
      setPhase(armed ? 'armed' : 'pulling')
    }
    async function release() {
      if (!start?.drag || !armed) return cancel()
      start = null
      locked = true
      setPhase('refreshing')
      paint(56,260)
      const [ok] = await Promise.all([Promise.resolve().then(() => action.current()).then(()=>true,()=>false), wait(600)])
      if (!active) return
      setPhase(ok ? 'done' : 'error')
      if (ok) haptic(5)
      await wait(320)
      if (!active) return
      paint(0,300)
      await wait(300)
      if (active) { locked = false; setPhase('idle') }
    }
    const listeners = {touchstart:begin,touchmove:move,touchend:release,touchcancel:cancel}
    for (const [key,fn] of Object.entries(listeners)) el.addEventListener(key,fn,{passive:key!=='touchmove'})
    return () => {
      active = false
      cancelAnimationFrame(frame)
      for (const [key,fn] of Object.entries(listeners)) el.removeEventListener(key,fn)
    }
  },[])
  const Icon = phase==='done' ? Check : phase==='error' ? AlertCircle : ArrowDown
  return <div ref={host} data-refresh={phase} className="pq-refresh flex-1 overflow-y-auto no-scrollbar overscroll-contain">
    <div className="pq-pull-content">
      <div role="status" className="pq-pull-status c-accent">
        <span className="relative grid place-items-center">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none"/></svg>
          {phase!=='refreshing' && <Icon size={14}/>}
        </span>
        {labels[phase] && t(labels[phase])}
      </div>
      {children}
    </div>
  </div>
}
