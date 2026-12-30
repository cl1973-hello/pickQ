import { useI18n } from '../lib/i18n.js'
import { sortGenerated } from '../lib/aiConvert.js'
import { useEffect, useRef, useState } from 'react'
import { FileText, FileSpreadsheet, Image, Trash2 } from 'lucide-react'
import {supportsVision} from '../lib/model.js'
import { readSource, processSource, isPhoto } from '../lib/documents.js'
import { logEvent } from '../lib/logger.js'
import { MAX_DECK_QUESTIONS, abnormalCount, inspectItems } from '../lib/review.js'
import FolderNameSheet from './FolderNameSheet.jsx'

export default function BatchImport({ batch, close, save, review, folders, prefs, decks }) {
  const tr = useI18n()
  const [rows, set] = useState(() =>
    batch.files.map((file) => ({ file, id: crypto.randomUUID(), state: 'queued', progress: 0 })),
  )
  const [paused, pause] = useState(false),
    [sheet, show] = useState(false),
    [saving, lock] = useState(false)
  const job = useRef()
  const checkpoints = useRef(new Map())
  const pending = rows.find((r) => r.state === 'queued' || r.state === 'running')
  const ready = rows.filter((r) => r.state === 'done' && r.items.length)
  const total = ready.reduce((n, r) => n + r.items.length, 0)
  const update = (id, fields) => set((old) => old.map((r) => (r.id === id ? { ...r, ...fields } : r)))
  const complete = (id, items) => {
    const issues = inspectItems(items, decks),
      warnings = abnormalCount(issues)
    update(id, { items, material: null, state: 'done', warnings, soft: issues.size - warnings })
  }
  const enabled =
    batch.useAi &&
    prefs.aiEnabled &&
    prefs.model === batch.model &&
    prefs.apiProvider === batch.provider &&
    batch.base === prefs.apiBase
  useEffect(() => {
    if (!pending || paused) return
    const { file, id } = pending
    const controller = new AbortController(),
      signal = controller.signal
    job.current = controller
    const progress = (n) => {
      if (!signal.aborted) update(id, { progress: Math.round(n) })
    }
    const began = performance.now()
    async function parse() {
      update(id, { state: 'running', progress: 0 })
      try {
        if (batch.useAi && !enabled) throw Error('模型设置已更改，请重新选择文件')
        const source = pending.material ? null : await readSource(file, signal, progress, false, enabled && supportsVision(prefs))
        if(source?.skippedScanPages) update(id,{skipped:source.skippedScanPages})
        const checkpoint = checkpoints.current.get(id) || { completed: new Map() }
        checkpoints.current.set(id, checkpoint)
        let result =
          pending.material ||
          (await processSource(
            source,
            { ...prefs, aiEnabled: enabled, fullAudit: batch.fullAudit },
            signal,
            progress,
            undefined,
            checkpoint,
          ))
        signal.throwIfAborted()
        if (result.paragraphs?.length) {
          if (!pending.convert) {
            checkpoints.current.delete(id)
            update(id, { state: 'material', material: result })
            return
          }
          result = await processSource(
            { originals: result.items },
            { ...prefs, aiEnabled: enabled },
            signal,
            progress,
            result.paragraphs,
            checkpoint,
          )
        }
        checkpoints.current.delete(id)
        if (!result.items?.length) throw Error('未识别到题目')
        complete(id, result.items)
        logEvent('import', '解析完成', {
          ms: Math.round(performance.now() - began),
          count: result.items.length,
        })
      } catch (err) {
        if (signal.aborted) return
        logEvent('import', '解析失败', { ms: Math.round(performance.now() - began) }, 'error')
        update(id, { state: 'failed', error: err.message || '解析失败' })
      }
    }
    parse()
    return () => controller.abort()
  }, [pending?.id, paused, enabled])
  function remove(id) {
    checkpoints.current.delete(id)
    if (pending?.id === id) job.current?.abort()
    if (rows.length === 1) close()
    else set((old) => old.filter((r) => r.id !== id))
  }
  async function commit(options) {
    if (saving) return
    lock(true)
    try {
      const parts = ready.map((r) => ({ name: r.file.name.replace(/\.[^.]+$/, ''), items: r.items }))
      const all = parts.flatMap((p) => p.items)
      const payload = options.separate ? { groups: parts } : { items: enabled ? sortGenerated(all) : all }
      const result = await save({ ...options, ...payload, source: 'file' })
      if (result) close()
    } finally {
      lock(false)
      show(false)
    }
  }
  return (
    <div className="mt-3 t-sub">
      <div className="flex items-center gap-2 mb-2">
        <b className="flex-1">
          批量解析队列 · {ready.length}/{rows.length}
        </b>
        {pending && (
          <button
            className="c-accent"
            onClick={() => {
              if (!paused) job.current?.abort()
              pause(!paused)
            }}
          >
            {paused ? tr("继续解析") : tr("暂停")}
          </button>
        )}
        <button
          className="c-text-2"
          disabled={saving}
          onClick={() => {
            job.current?.abort()
            close()
          }}
        >
          {tr("取消批量")}
        </button>
      </div>
      <div className="max-h-80 overflow-auto divide-y divide-[var(--line)]">
        {rows.map((r) => {
          const Icon = isPhoto(r.file)
            ? Image
            : /\.(csv|xlsx)$/i.test(r.file.name)
              ? FileSpreadsheet
              : FileText
          return (
            <div key={r.id} className="flex gap-2 py-3 items-center">
              <Icon size={16} className="shrink-0 c-accent" />
              <div className="flex-1 min-w-0">
                <div className="truncate" title={r.file.name}>
                  {r.file.name}
                </div>
                <small className={r.state === 'failed' ? 'c-bad' : 'c-text-2'}>
                  {r.state === 'material'
                    ? tr("是否将这些段落转化为题库？")
                    : r.state === 'failed'
                      ? r.error
                      : r.state === 'done'
                        ? tr("已识别") +
                          r.items.length +
                          ' ' + tr("题 · 异常") +
                          r.warnings +
                          ' ' + tr("题") +
                          (r.soft ? ' ' + tr("· 待校对") + r.soft + ' ' + tr("题") : '')
                        : r.state === 'running'
                          ? (paused ? tr("已暂停") : tr("解析中")) + ' ' + r.progress + '%'
                          : tr("排队中")}
                </small>
                {!!r.skipped?.length&&<p className="t-label c-text-2">已跳过第 {r.skipped.join('、')} 页扫描/图片页</p>}
              </div>
              {r.state === 'material' && (
                <button className="c-accent" onClick={() => update(r.id, { state: 'queued', convert: true })}>
                  {tr("转化")}
                </button>
              )}
              {r.state === 'done' && r.items.length > 0 ? (
                <button
                  className="c-accent"
                  disabled={saving}
                  onClick={() =>
                    review({
                      batch: true,
                      items: r.items,
                      name: r.file.name,
                      onChange: (items) => complete(r.id, items),
                    })
                  }
                >
                  {tr("校对")}
                </button>
              ) : (
                (r.state === 'failed' || r.state === 'done') && (
                  <button className="c-accent" onClick={() => update(r.id, { state: 'queued' })}>
                    {tr("重试")}
                  </button>
                )
              )}
              <button
                className="p-1 c-text-3"
                aria-label={tr("移除")+' '+r.file.name}
                disabled={saving}
                onClick={() => remove(r.id)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          )
        })}
      </div>
      <p className="t-label c-text-2 my-2">
        {total > MAX_DECK_QUESTIONS && <span className="c-accent block">{tr("单库超过")} {MAX_DECK_QUESTIONS} {tr("题将自动分卷入库")}</span>}
        {tr("共")} {total} {tr("题 · 异常")} {ready.reduce((n, r) => n + r.warnings, 0)} {tr("题")}
        {!pending && rows.length !== ready.length
          ? rows.some((r) => r.state === 'material')
            ? ' ' + tr("· 请确认转化教材段落")
            : ' ' + tr("· 请重试或移除失败、空白文件")
          : ''}
      </p>
      <button
        className="pq-primary w-full disabled:opacity-40"
        disabled={saving || !total || ready.length !== rows.length}
        onClick={() => show(true)}
      >
        {saving ? tr("入库中…") : tr("批量入库")}
      </button>
      <FolderNameSheet
        open={sheet}
        batch
        folders={folders}
        defaultName="合并题库"
        count={total}
        subtitle={tr("选择入库方式和目标目录")}
        onClose={() => show(false)}
        onConfirm={commit}
      />
    </div>
  )
}
