import {Picture} from './ImageViewer.jsx'
import {capturePointer} from '../lib/motion.js'
import {readingBounds} from '../lib/readingZoom.js'
import { useI18n } from '../lib/i18n.js'
import { useEffect, useRef, useState } from 'react'
import { Expand } from 'lucide-react'
import { Formula } from './Formula.jsx'
import { readingFields, runs } from '../lib/export.js'

const pageWidth = 380
function hit(stroke, x, y, w, h) {
  const tolerance = 9 + (stroke.widthRatio * w) / 2
  return stroke.points.some(([px, py], i) => {
    const [ax, ay] = stroke.points[Math.max(0, i - 1)]
    const dx = (px - ax) * w,
      dy = (py - ay) * h
    const u = x - ax * w,
      v = y - ay * h
    const t = Math.max(0, Math.min(1, (dx * u + dy * v) / (dx * dx + dy * dy || 1)))
    return Math.hypot(u - t * dx, v - t * dy) <= tolerance
  })
}

function InkLayer({ strokes, tool, color, width, save, activate, pan }) {
  const gesture = useRef(null)
  const [preview, setPreview] = useState(null)
  const active = tool === 'pen' || tool === 'eraser'
  useEffect(
    () => () => {
      if (gesture.current && pan) pan.cancelDrawing.current = null
    },
    [pan?.cancelDrawing],
  )
  function sample(e) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const rect = readingBounds(e.currentTarget)
    const x = (e.clientX - rect.left) / rect.width,
      y = (e.clientY - rect.top) / rect.height
    if (x < 0 || x > 1 || y < 0 || y > 1) {
      finish(true)
      return
    }
    if (g.stroke) {
      const last = g.stroke.points.at(-1)
      if (last && x === last[0] && y === last[1]) return
      g.stroke.points.push([x, y])
      setPreview([...strokes, g.stroke])
    } else {
      g.remaining = g.remaining.filter(
        (s) => !hit(s, x * rect.width, y * rect.height, rect.width, rect.height),
      )
      setPreview(g.remaining)
    }
  }
  function finish(commit) {
    const g = gesture.current
    if (!g) return
    gesture.current = null
    pan.cancelDrawing.current = null
    setPreview(null)
    if (!commit) return
    if (g.stroke?.points.length) save([...strokes, g.stroke])
    else if (g.remaining && g.remaining.length !== strokes.length) save(g.remaining)
  }
  function down(e) {
    if (e.button !== 0 || pan.contacts.current.size > 1 || !e.isPrimary) return
    capturePointer(e)
    activate()
    pan.cancelDrawing.current = () => finish(false)
    const stroke = { id: crypto.randomUUID(), tool, color, widthRatio: width / pageWidth, points: [] }
    gesture.current = tool === 'pen' ? { id: e.pointerId, stroke } : { id: e.pointerId, remaining: strokes }
    sample(e)
  }
  function up(e) {
    if (gesture.current?.id !== e.pointerId) return
    sample(e)
    finish(true)
  }
  // The SVG and stored points share the same unit square even at fractional CSS zoom.
  return (
    <svg
      className="ink-layer"
      aria-hidden="true"
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      style={{ pointerEvents: active ? 'auto' : 'none', touchAction: 'none' }}
      onPointerDown={down}
      onPointerMove={sample}
      onPointerUp={up}
      onPointerCancel={() => finish(false)}
      onLostPointerCapture={() => finish(false)}
    >
      {(preview || strokes).map((s) => {
        const points = s.points.length === 1 ? [s.points[0], s.points[0]] : s.points
        return (
          <polyline
            key={s.id}
            points={points.join(' ')}
            vectorEffect="non-scaling-stroke"
            stroke={s.color}
            fill="none"
            strokeWidth={s.widthRatio * pageWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )
      })}
    </svg>
  )
}

export function ReadingCard({
  q,
  i,
  marks = {},
  tool = 'browse',
  color,
  width,
  save,
  activate,
  open,
  annotate,
  pan,
  scale = 1,
  pageWidth = 380,
  flash = false,
}) {
  const tr = useI18n()
  const ink = tool === 'pen' || tool === 'eraser'
  return (
    <article
      data-question={i}
      className={'reading-card pq-card' + (flash ? ' reading-flash' : '')}
      style={{ width: pageWidth, zoom: scale }}
      onClick={(e) => {
        if (!window.getSelection()?.toString() && tool === 'browse' && !e.target.closest('button,details,img,a,[role=dialog],[data-hscroll]')) open?.()
      }}
    >
      <header className="reading-card-head">
        <span>{tr("第 {n} 题").replace("{n}",i+1)}</span>
        <span>{tr(q.typeLabel)}</span>
        {open && (
          <button
            aria-label={tr('展开第 {n} 题').replace('{n}',i+1)}
            title={tr("单题阅读")}
            className="reading-expand"
            onClick={open}
          >
            <Expand size={14} />
          </button>
        )}
      </header>
      {q.group_context&&!q.stem.startsWith(q.group_context)&&<details className="my-2 whitespace-pre-wrap"><summary>{tr("阅读材料")}</summary><Formula text={q.group_context}/></details>}
        {Object.entries(readingFields(q)).map(([key, text]) => (
        <section key={key} className={'reading-field reading-' + key}>
          {key !== 'stem' && <h3>{key === 'answer' ? tr("标准答案") : key === 'options' ? tr("选项") : tr("解析")}</h3>}
          <div
            data-field={key}
            className={key === 'stem' ? 't-q' : 't-body'}
            onClick={(e) => {
              if (['highlight', 'bold', 'erase'].includes(tool)) annotate?.(e.currentTarget, key, text)
            }}
          >
            {runs(text, marks[key]).map((r, j) => (
              <span
                key={j}
                style={{
                  fontWeight: r.bold ? 700 : undefined,
                  background: r.highlight ? (r.highlight === true ? '#fef08a' : r.highlight) : undefined,
                  color: r.highlight ? '#29231c' : undefined,
                }}
              >
                <Formula text={r.text} />
              </span>
            ))}
          </div>
          {key === 'stem' &&
            q.images?.map((im, n) => (
              <Picture images={q.images} index={n}
                key={n}
                src={im.src}
                alt={im.name || '题目配图'}
                className="mt-2 max-h-64 max-w-full object-contain"
              />
            ))}
        </section>
      ))}
      {(ink || marks.strokes?.length > 0) && (
        <InkLayer
          pan={pan}
          strokes={marks.strokes || []}
          tool={tool}
          color={color}
          width={width}
          save={save}
          activate={activate}
        />
      )}
    </article>
  )
}
