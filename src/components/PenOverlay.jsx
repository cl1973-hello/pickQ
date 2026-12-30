import { useI18n } from '../lib/i18n.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Eraser, Trash2, Undo2, X } from 'lucide-react'

const COLORS = [
  { key: 'red', value: '#EF4444' },
  { key: 'violet', value: '#7C3AED' },
  { key: 'green', value: '#10B981' },
  { key: 'ink', value: '#18181B' }
]

const SIZES = [2, 4, 7]

/**
 * 画笔层：全屏覆盖在刷题页之上
 * - 批注模式：画布透明，直接在题目上书写
 * - 白板模式：画布不透明白底，作为草稿区
 * 所有笔迹仅存在于组件内部，关闭即丢弃（不保留批注与草稿）
 */
export default function PenOverlay({ onClose, onToast }) {
  const tr = useI18n()
  const canvasRef = useRef(null)
  const wrapRef = useRef(null)
  const drawing = useRef(false)
  const [mode, setMode] = useState('annotate')
  const [color, setColor] = useState(COLORS[0].value)
  const [size, setSize] = useState(3)
  const [strokes, setStrokes] = useState([])
  const [erasing, setErasing] = useState(false)

  /* ---------- 画布尺寸对齐 ---------- */
  const resize = useCallback(() => {
    const c = canvasRef.current
    const w = wrapRef.current
    if (!c || !w) return
    const rect = w.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    c.width = Math.max(1, Math.round(rect.width * dpr))
    c.height = Math.max(1, Math.round(rect.height * dpr))
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }, [])

  useEffect(() => {
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [resize])

  /* ---------- 重绘 ---------- */
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    const rect = c.getBoundingClientRect()
    ctx.clearRect(0, 0, rect.width, rect.height)
    strokes.forEach((s) => {
      if (!s.points.length) return
      const erasingStroke = s.color === 'erase'
      ctx.globalCompositeOperation = erasingStroke
        ? 'destination-out'
        : 'source-over'
      ctx.strokeStyle = erasingStroke ? 'rgba(0,0,0,1)' : s.color
      ctx.lineWidth = s.size
      ctx.beginPath()
      ctx.moveTo(s.points[0].x, s.points[0].y)
      for (let i = 1; i < s.points.length; i += 1) {
        const p = s.points[i]
        const prev = s.points[i - 1]
        ctx.quadraticCurveTo(
          prev.x,
          prev.y,
          (prev.x + p.x) / 2,
          (prev.y + p.y) / 2
        )
      }
      ctx.stroke()
    })
  }, [strokes, mode])

  const pointOf = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    }
  }

  const onDown = (e) => {
    e.preventDefault()
    drawing.current = true
    const p = pointOf(e)
    setStrokes((s) => [
      ...s,
      { color: erasing ? 'erase' : color, size: erasing ? size * 6 : size, points: [p] }
    ])
  }

  const onMove = (e) => {
    if (!drawing.current) return
    e.preventDefault()
    const p = pointOf(e)
    setStrokes((s) => {
      if (!s.length) return s
      const last = s[s.length - 1]
      const next = { ...last, points: [...last.points, p] }
      return [...s.slice(0, -1), next]
    })
  }

  const onUp = () => {
    drawing.current = false
  }

  const undo = () => setStrokes((s) => s.slice(0, -1))
  const clear = () => setStrokes([])

  const done = () => {
    onToast?.('临时笔迹已清空')
    onClose()
  }

  return (
    <div className="absolute inset-x-0 top-12 bottom-0 z-40 flex flex-col">
      {/* 画布层：批注=透明，白板=不透明白底 */}
      <div
        ref={wrapRef}
        className={`relative flex-1 ${
          mode === 'board' ? 'bg-[var(--surface)]' : 'bg-transparent'
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={onUp}
          className="absolute inset-0 h-full w-full touch-none"
        />
      </div>

      {/* 工具栏 */}
      <div className="z-10 shrink-0 border-t c-line bg-[var(--surface)] px-4 pt-3 pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex shrink-0 rounded-xl c-surface-2 p-[3px]">
            {[
              { key: 'annotate', label: '批注' },
              { key: 'board', label: '白板' }
            ].map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMode(m.key)}
                className={`t-label whitespace-nowrap rounded-[9px] px-3.5 py-[7px] font-medium transition-all duration-200 ${
                  mode === m.key ? 'c-surface shadow-sm' : 'c-text-3'
                }`}
              >
                {tr(m.label)}
              </button>
            ))}
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setErasing((v) => !v)}
              aria-label={tr("橡皮擦")} aria-pressed={erasing}
              className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${
                erasing ? 'c-accent-bg c-accent' : 'c-text-2 hover:c-surface-2'
              }`}
            >
              <Eraser size={15} strokeWidth={2.2} />
            </button>
            {COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-label={`颜色 ${c.key}`}
                onClick={() => {
                  setColor(c.value)
                  setErasing(false)
                }}
                className={`h-6 w-6 rounded-full transition-transform ${
                  color === c.value && !erasing
                    ? 'scale-[1.15] ring-2 ring-[color:var(--accent)] ring-offset-2 ring-offset-[color:var(--surface)]'
                    : ''
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
            <span className="mx-0.5 h-5 w-px c-line" />
            {SIZES.map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`笔尖 ${s}`}
                onClick={() => setSize(s)}
                className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${
                  size === s ? 'c-surface-2' : ''
                }`}
              >
                <span
                  className="rounded-full"
                  style={{
                    width: s + 2,
                    height: s + 2,
                    backgroundColor: 'var(--text)'
                  }}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-label={tr("撤销")} onClick={undo}
            disabled={!strokes.length}
            className="t-label c-text-2 flex shrink-0 items-center gap-1.5 rounded-xl border c-line c-surface px-3 py-2 transition-opacity disabled:opacity-35"
          >
            <Undo2 size={13} />
          </button>
          <button
            type="button"
            aria-label={tr("清空")} onClick={clear}
            disabled={!strokes.length}
            className="t-label c-text-2 flex shrink-0 items-center gap-1.5 rounded-xl border c-line c-surface px-3 py-2 transition-opacity disabled:opacity-35"
          >
            <Trash2 size={13} />
          </button>
          <button
            type="button"
            onClick={done}
            className="ml-auto flex shrink-0 items-center gap-1.5 rounded-xl c-accent-solid px-4 py-2 t-sub font-medium"
          >
            <X size={14} strokeWidth={2.4} />
            {tr("完成")}
          </button>
        </div>

        <p className="t-label c-text-3 mt-2.5 text-center">
          {mode === 'board'
            ? '白板退出后清空'
            : '临时批注，退出后清空'}
        </p>
      </div>
    </div>
  )
}
