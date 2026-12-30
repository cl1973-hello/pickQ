import { useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '../lib/i18n.js'
import { readingBounds, zoomLabel, zoomPercent, zoomPrefs, zoomScale } from '../lib/readingZoom.js'
import { capturePointer } from '../lib/motion.js'

export default function ReadingZoom({ prefs, setPrefs, preview }) {
  const tr = useI18n()
  const { readingZoom } = zoomPrefs(prefs)
  const reset = () => setPrefs(p => ({ ...p, readingZoom: 0, readingZoomVersion: 2 }))
  return (
    <div className="mx-4 mt-3 p-3 rounded-2xl c-surface flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <div className="c-text-2 mb-1 t-label">{tr('双指缩放')} · {zoomLabel(readingZoom)}</div>
        <div className="truncate" style={{fontSize:15 * zoomScale(readingZoom)}}>{preview}</div>
      </div>
      {readingZoom !== 0 && <button className="c-accent t-label p-2" onClick={reset}>{tr('重置缩放')}</button>}
    </div>
  )
}

function geometry(a,b) {
  return {
    x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2,
    distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
  }
}

function alignPinch({host,card,fx,fy,x,y}) {
  const rect = readingBounds(card)
  host.scrollLeft += rect.left + rect.width * fx - x
  host.scrollTop += rect.top + rect.height * fy - y
}

// Keep single-finger scrolling native. Touch events take over if the WebView
// cancels pointer streams as soon as it recognizes a two-finger gesture.
export function useReadingZoom(stage, scope, prefs, setPrefs) {
  const contacts = useRef(new Map())
  const cancelDrawing = useRef(null)
  const anchor = useRef(null)
  const value = zoomPrefs(prefs).readingZoom
  const latest = useRef(value)
  const [live, setLive] = useState(null)
  const [visible, show] = useState(false)
  const percent = live ?? value

  useLayoutEffect(() => {
    latest.current = percent
    const point = anchor.current
    if (!point) return
    anchor.current = null
    alignPinch(point)
  }, [percent])

  useLayoutEffect(() => {
    const el = stage.current
    const points = contacts.current
    let start, pinch, blocked = false, touch = false, frame, timer
    const block = () => { blocked = true }
    function begin(target, fingers) {
      const card = target.closest('.reading-card') || target.closest('[data-window-scroll]')?.querySelector('.reading-card')
      const host = card?.closest('[data-window-scroll]')
      if (!host || !el.contains(host)) return
      block()
      cancelDrawing.current?.()
      const center = geometry(fingers[0], fingers[1])
      const rect = readingBounds(card)
      pinch = {
        card, host, center, scale:zoomScale(latest.current), value:latest.current,
        fx:(center.x-rect.left)/rect.width, fy:(center.y-rect.top)/rect.height
      }
      clearTimeout(timer)
      show(true)
    }
    function move(fingers) {
      if (!pinch || fingers.length < 2) return
      const center = geometry(fingers[0], fingers[1])
      pinch.value = zoomPercent(pinch.scale * center.distance / pinch.center.distance)
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!pinch) return
        const point = { ...pinch, ...center }
        if (latest.current === pinch.value) {
          alignPinch(point)
        } else {
          anchor.current = point
          setLive(pinch.value)
        }
      })
    }
    function finish() {
      if (!pinch) return
      cancelAnimationFrame(frame)
      const readingZoom = pinch.value
      pinch = null
      latest.current = readingZoom
      setLive(null)
      setPrefs(p => ({ ...p, readingZoom, readingZoomVersion:2 }))
      timer = setTimeout(() => show(false), 600)
    }
    function down(e) {
      if (e.target.closest('[role=dialog]')) return
      if (!points.size) {
        start = e
        blocked = false
      }
      if (e.pointerType !== 'touch') return
      points.set(e.pointerId, e)
      if (points.size === 2) {
        if (!touch) begin(e.target, [...points.values()])
        for (const pointerId of points.keys()) capturePointer({currentTarget:el,pointerId})
      }
    }
    function drag(e) {
      if (start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>8) block()
      if (!points.has(e.pointerId)) return
      points.set(e.pointerId,e)
      if (!touch) move([...points.values()])
    }
    function up(e) {
      if (e.type==='pointercancel') block()
      points.delete(e.pointerId)
      if (!touch && points.size<2) finish()
      if (!points.size) start = null
    }
    function touches(e) {
      // Do not count a second finger pressing a toolbar control or a page key.
      const fingers = Array.from(e.touches).filter(t => !t.target || el.contains(t.target))
      touch = fingers.length > 0
      if (fingers.length >= 2) {
        if (e.cancelable) e.preventDefault()
        if (!pinch) begin(e.target,fingers)
        if (e.type==='touchmove') move(fingers)
      } else {
        finish()
        if (!touch) points.clear()
        if (e.type==='touchstart' && !points.size) blocked = false
      }
    }
    function click(e) {
      if (blocked && !e.target.closest('button')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    const handlers = {pointerdown:down,pointermove:drag,pointerup:up,pointercancel:up,
      touchstart:touches,touchmove:touches,touchend:touches,touchcancel:touches,click}
    for (const [name,fn] of Object.entries(handlers)) el.addEventListener(name,fn,{capture:true,passive:false})
    return () => {
      for (const [name,fn] of Object.entries(handlers)) el.removeEventListener(name,fn,true)
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      points.clear()
      anchor.current = null
      setLive(null)
      show(false)
    }
  }, [stage, scope, setPrefs])
  return { percent, visible, pan:{ contacts, cancelDrawing } }
}
