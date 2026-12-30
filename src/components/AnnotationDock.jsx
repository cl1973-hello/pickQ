import { useI18n } from '../lib/i18n.js'
import { useEffect, useRef, useState } from 'react'
import {
  MousePointer2,
  Highlighter,
  Pencil,
  Eraser,
  Bold,
  Undo2,
  Trash2,
  PenLine,
  RemoveFormatting,
} from 'lucide-react'

const modes = [
  [MousePointer2, '浏览', 'browse'],
  [Highlighter, '高亮', 'highlight'],
  [Bold, '加粗', 'bold'],
  [RemoveFormatting, '清除文字标记', 'erase'],
  [Pencil, '画笔', 'pen'],
  [Eraser, '橡皮', 'eraser'],
]
export const highlightColors = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8']
export const penColors = ['#c54d45', '#286e9e', '#38785f', '#8153ad', '#c07f22']
export function AnnotationDock({
  tool,
  choose,
  color,
  setColor,
  width,
  setWidth,
  undo,
  canUndo,
  clear,
  hasMarks,
}) {
  const tr = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (!ref.current.contains(e.target)) setOpen(false)
    }
    const escape = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', close, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', close, true)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  const colors = tool === 'pen' ? penColors : highlightColors
  const Icon = tool === 'browse' ? PenLine : modes.find((m) => m[2] === tool)[0]
  return (
    <aside ref={ref} className="reading-dock">
      {open && (
        <div className="dock-panel pq-glass" role="group" aria-label={tr("批注工具")}>
          <div className="flex gap-1">
            {modes.map(([Glyph, label, id]) => (
              <button
                key={id}
                className="pq-action-btn"
                title={tr(label)}
                aria-label={tr(label)}
                aria-pressed={tool === id}
                onClick={() => choose(id)}
              >
                <Glyph size={18} />
              </button>
            ))}
          </div>
          {(tool === 'pen' || tool === 'highlight') && (
            <div className="dock-line">
              {colors.map((c, i) => (
                <button
                  key={c}
                  title={tr("颜色")+' '+(i + 1)}
                  aria-label={tr("颜色")+' '+(i + 1)}
                  aria-pressed={color === c}
                  className="ink-swatch"
                  style={{ '--ink': c }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          )}
          {tool === 'pen' && (
            <div className="dock-line">
              {[2, 4, 7, 11].map((n) => (
                <button
                  className="pq-action-btn"
                  key={n}
                  title={n + 'px'}
                  aria-label={tr("笔宽")+' '+n}
                  aria-pressed={width === n}
                  onClick={() => setWidth(n)}
                >
                  <i className="rounded-full bg-current" style={{ width: n, height: n }} />
                </button>
              ))}
            </div>
          )}
          <div className="dock-line">
            <button
              className="pq-action-btn"
              disabled={!canUndo}
              aria-label={tr("撤销")}
              title={tr("撤销")}
              onClick={undo}
            >
              <Undo2 size={17} />
            </button>
            <button
              className="pq-action-btn c-bad"
              disabled={!hasMarks}
              aria-label={tr("清空本题")}
              title={tr("清空本题")}
              onClick={clear}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </div>
      )}
      <button
        className="dock-toggle"
        title={tr("批注工具")}
        aria-label={tr("批注工具")}
        aria-expanded={open}
        aria-pressed={tool !== 'browse'}
        onClick={() => setOpen(!open)}
      >
        <Icon size={21} />
      </button>
    </aside>
  )
}
