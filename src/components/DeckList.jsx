import { useI18n } from '../lib/i18n.js'
import { useState, useRef, useEffect } from 'react'
import { FileText, Trash2, ChevronRight } from 'lucide-react'
import { HoldConfirm, Modal } from './ui.jsx'
import { deletionScope } from '../lib/library.js'

export function DeleteDialog({ folder, folders = [], files, remove, close, done }) {
  const tr = useI18n()
  const target = folder ? { folderId: folder.id } : { deckIds: files.map((d) => d.id) }
  const scope = deletionScope(folders, files, target)
  const [busy, setBusy] = useState(false)
  const base = folder
    ? '文件夹「' + folder.name + '」及 ' + (scope.folderIds.size - 1) + ' 个子文件夹，含 '
    : ''
  const confirm = async () => {
    if (busy) return
    setBusy(true)
    if (await remove(target)) {
      close()
      done?.()
    } else setBusy(false)
  }
  return (
    <Modal
      open
      title="确认永久删除？"
      onClose={() => {
        if (!busy) close()
      }}
    >
      <p className="mt-3 c-bad t-sub leading-relaxed break-anywhere">
        将永久删除{base}
        {scope.ids.size} 个题库、{scope.questions.size}{' '}
        道题目及相关作答记录、笔记和收藏。涉及这些题目的组合草稿和试卷记录也会删除。此操作无法撤销。
      </p>
      <div className="flex gap-3 mt-4">
        <button className="pq-card flex-1" disabled={busy} onClick={close}>
          {tr("取消")}
        </button>
        {busy ? (
          <span className="flex-1 p-3">正在删除…</span>
        ) : (
          <HoldConfirm onConfirm={confirm}>{tr("确认删除")}</HoldConfirm>
        )}
      </div>
    </Modal>
  )
}

export default function DeckList({ files, remove, open }) {
  const tr = useI18n()
  const [selected, set] = useState(null),
    [confirm, ask] = useState(false)
  const press = useRef({}),
    held = useRef(false)
  const cancel = () => clearTimeout(press.current.timer)
  useEffect(() => cancel, [])
  const toggle = (id) =>
    set((prev) => {
      const copy = new Set(prev)
      if (copy.has(id)) copy.delete(id)
      else copy.add(id)
      return copy
    })
  if (!files.length) return null
  return (
    <div className="rounded-2xl c-surface border c-line my-2 t-sub">
      {selected && (
        <div className="flex items-center justify-between gap-1 sticky top-0 c-surface z-10 px-3 py-2 c-accent t-label">
          <button onClick={() => set(null)}>{tr("取消")}</button>
          <b>
            {tr("已选")} {selected.size} / {files.length} {tr("个题库")}
          </b>
          <button onClick={() => set(new Set(selected.size === files.length ? [] : files.map((f) => f.id)))}>
            {selected.size === files.length ? tr("取消全选") : tr("全选")}
          </button>
        </div>
      )}
      {files.map((file) => (
        <div key={file.id} className="flex items-center px-2">
          <button
            type="button"
            className="flex items-center text-left min-w-0 flex-1 gap-2 py-3 px-1 select-none"
            style={{ WebkitTouchCallout: 'none', touchAction: 'pan-y' }}
            role={selected ? 'checkbox' : undefined}
            aria-checked={selected ? selected.has(file.id) : undefined}
            onPointerDown={(e) => {
              cancel()
              held.current = false
              if (e.button !== 0 || selected || !e.isPrimary) return
              press.current = {
                x: e.clientX,
                y: e.clientY,
                timer: setTimeout(() => {
                  held.current = true
                  set(new Set([file.id]))
                }, 480),
              }
            }}
            onPointerMove={(e) => {
              const p = press.current
              if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancel()
            }}
            onPointerLeave={cancel}
            onPointerCancel={cancel}
            onPointerUp={cancel}
            onContextMenu={(e) => {
              e.preventDefault()
              cancel()
              if (!selected) set(new Set([file.id]))
            }}
            onClick={() => {
              if (held.current) {
                held.current = false
                return
              }
              selected ? toggle(file.id) : open(file.id)
            }}
          >
            {selected ? (
              <input
                tabIndex={-1}
                readOnly
                aria-hidden
                type="checkbox"
                className="pointer-events-none"
                checked={selected.has(file.id)}
              />
            ) : (
              <FileText size={15} className="c-accent shrink-0" />
            )}
            <span className="flex-1 truncate">{file.name}</span>
            <small className="c-text-3">{file.qCount} {tr("题")}</small>
            {!selected && <ChevronRight size={14} />}
          </button>
          {!selected && (
            <button
              aria-label={tr("选择题库")+' '+file.name}
              onClick={() => set(new Set([file.id]))}
              className="p-2 c-text-3"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ))}
      {selected && (
        <div className="flex sticky bottom-0 c-surface p-2 gap-2 sheet-up">
          <button className="flex-1 rounded-xl border c-line" onClick={() => set(null)}>
            {tr("取消")}
          </button>
          <button
            className="flex-1 p-2 c-bad c-bad-bg rounded-xl disabled:opacity-50"
            disabled={!selected.size}
            onClick={() => ask(true)}
          >
            删除（{selected.size}）
          </button>
        </div>
      )}
      {confirm && (
        <DeleteDialog
          files={files.filter((d) => selected.has(d.id))}
          close={() => ask(false)}
          done={() => set(null)}
          remove={remove}
        />
      )}
    </div>
  )
}
