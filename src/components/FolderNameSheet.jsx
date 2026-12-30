import { useI18n } from '../lib/i18n.js'
import { shortName } from '../lib/review.js'
import { useEffect, useState } from 'react'
import { FolderPlus } from 'lucide-react'
import { Sheet } from './ui.jsx'

import { destinations } from '../lib/library.js'
export default function FolderNameSheet({
  open,
  batch,
  folders,
  onClose,
  onConfirm,
  title = '选择入库位置',
  subtitle = '可直接存入已有目录，或新建同名子文件夹',
  defaultName = '',
  count = 0,
  source = 'file',
}) {
  const tr = useI18n()
  const [separate, split] = useState(true)
  const [name, setName] = useState(defaultName)

  const [parentId, select] = useState('fd-default')
  const [saveHere, setDirect] = useState(false)
  const options = open ? destinations(folders) : []
  const max = options.find((f) => f.id === parentId)?.depth >= 2
  const direct = batch || saveHere || max
  useEffect(() => {
    if (open) {
      setName(shortName(defaultName))
      select('fd-default')
      setDirect(false)
      split(true)
    }
  }, [open, defaultName])

  const submit = (start) => {
    const v = name.trim()
    if (!v && !(batch && separate)) return
    onConfirm?.({ separate: !!batch && separate, parentId, direct, folderName: v, start })
  }

  return (
    <Sheet open={open} onClose={onClose} title={title} subtitle={tr(subtitle)}>
      <div className="flex items-start gap-3 rounded-2xl border c-line c-surface-2 px-3.5 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg c-accent-bg">
          <FolderPlus size={15} className="c-accent" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-sub leading-[1.55]">
            {tr(source === 'photo'
              ? '已通过 AI 识别出 {n} 道题，它们会归入同一个文件夹。'
              : '已解析出 {n} 道题，它们会归入同一个文件夹。').replace('{n}',count)}
          </p>
        </div>
      </div>

      <label className="mt-4 block t-sub">
        {tr("目标目录")}
        <select className="pq-input w-full mt-2" value={parentId} onChange={(e) => select(e.target.value)}>
          {options.map((f) => (
            <option key={f.id} value={f.id}>
              {f.kind==='system'?tr(f.path):f.path}
            </option>
          ))}
        </select>
      </label>
      {batch ? (
        <div className="mt-3 grid gap-2 t-sub">
          <label>
            <input type="radio" checked={separate} onChange={() => split(true)} /> {tr("按原文件名分别创建题库")}
          </label>
          <label>
            <input type="radio" checked={!separate} onChange={() => split(false)} /> {tr("合并为一个题库")}
          </label>
        </div>
      ) : (
        <label className="mt-3 flex gap-2 t-sub">
          <input
            type="checkbox"
            checked={!direct}
            disabled={max}
            onChange={(e) => setDirect(!e.target.checked)}
          />
          {max ? tr("已到第二级，直接存入") : tr("创建或使用同名子文件夹")}
        </label>
      )}
      {(!batch || !separate) && (
        <label className="mt-4 block">
          <span className="t-label c-text-3">{tr("题库名称 · 最多 10 个字符")}</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(shortName(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit(false)
            }}
            placeholder={tr("例如：计算机网络八股")}
            className="mt-1.5 w-full rounded-xl border c-line c-surface px-3.5 py-3 t-body outline-none focus:border-[color:var(--accent)]"
          />
        </label>
      )}

      <div className="mt-4 flex gap-2.5">
        <button
          type="button"
          onClick={() => submit(false)}
          className="flex-1 rounded-xl border c-line c-surface py-3 t-body font-medium c-text-2"
        >
          {tr("保存入库")}
        </button>
        {!batch && (
          <button
            type="button"
            onClick={() => submit(true)}
            className="flex-1 rounded-xl c-accent-solid py-3 t-body font-medium"
          >
            {tr("保存并立即刷题")}
          </button>
        )}
      </div>
    </Sheet>
  )
}
