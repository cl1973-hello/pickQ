import { useI18n } from '../lib/i18n.js'
import {HoldConfirm} from './ui.jsx'
import {saveFile} from '../lib/saveFile.js'
import { archiveBlob } from '../lib/archive.js'
import { Modal } from './ui.jsx'
import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  FileText,
  Search,
  Share2,
  Trash2
} from 'lucide-react'
import { exportBlob } from '../lib/export.js'

const FORMATS = [
  { key: 'docx', label: 'DOCX' },
  { key: 'pdf', label: 'PDF' },
  { key: 'txt', label: 'TXT' },
]

export default function DataSettingsPage({
  backup,files, folders, folderItems,
  recordCount,
  onResetRecords,
  onClearCache,
  onBack,
  onToast
}) {
  const tr = useI18n()
  const [query, setQuery] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const [picked, setPicked] = useState([])
  /* 默认导出格式：DOCX */
  const [format, setFormat] = useState('docx')

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return files
    return files.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.keywords ?? []).some((k) => k.toLowerCase().includes(q))
    )
  }, [files, query])

  const toggle = (id) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const [exporting, setExporting] = useState(false)
  const doExport = async (targets, kind, archive = false) => {
    if (exporting) return
    if (!archive && !targets.length) return onToast('请先选择要导出的题库')
    let blob
    setExporting(true)
    try { blob = archive ? await archiveBlob(folders, files, folderItems, kind) : await exportBlob(targets, kind) }
    catch { return onToast('导出失败，请尝试分批导出') }
    finally { setExporting(false) }
    try{await saveFile(blob,'pickQ-备份-'+new Date().toISOString().slice(0,10)+'.'+(archive?'zip':kind))}
    catch{return onToast('导出未完成，请检查文件权限')}
    onToast?.(archive ? "已导出题库 ZIP" : `已导出 ${targets.length} 个题库为 .${kind.toUpperCase()}`)
  }

  const selectedFiles = files.filter((f) => picked.includes(f.id))

  return (
    <div className="relative flex h-full flex-col c-bg">
      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title={tr("清空刷题记录")}
        subtitle={tr("所有作答进度和学习统计将清空，题库、笔记和收藏会保留。")}>
        <div className="mt-4 flex gap-2">
          <button type="button" className="flex-1 rounded-xl border c-line p-3 t-sub" onClick={() => setResetOpen(false)}>{tr("取消")}</button>
          <HoldConfirm onConfirm={() => { setResetOpen(false); onResetRecords() }}>{tr("确认清空")}</HoldConfirm>
        </div>
      </Modal>
      <header className="z-20 flex h-12 shrink-0 items-center gap-1.5 border-b c-line bg-[var(--surface)] px-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={tr("返回")}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
        >
          <ArrowLeft size={18} strokeWidth={2.2} />
        </button>
        <span className="t-sub min-w-0 flex-1 truncate font-medium">{tr("数据")}</span>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-6">
        {backup}
        {/* ---------- 导出备份 ---------- */}
        <section className="rounded-2xl border c-line c-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="t-body font-semibold">{tr("导出备份")}</h2>
            <span className="t-label c-text-3">
              {tr("已选")} {picked.length} / {files.length}
            </span>
          </div>

          {/* 搜索筛选 */}
          <div className="mt-3 flex items-center gap-2 rounded-xl border c-line c-surface-2 px-3 py-2">
            <Search size={14} className="c-text-3 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("搜索题库名称或关键字")}
              className="t-sub min-w-0 flex-1 bg-transparent outline-none placeholder:text-[color:var(--text-3)]"
            />
          </div>

          {/* 题库列表 */}
          <ul className="mt-3 max-h-[208px] overflow-y-auto no-scrollbar thin-scroll">
            {list.map((f) => {
              const on = picked.includes(f.id)
              return (
                <li key={f.id} className="border-b c-line last:border-b-0">
                  <button
                    type="button"
                    onClick={() => toggle(f.id)}
                    className="flex w-full items-center gap-3 py-2.5 text-left"
                  >
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors ${
                        on
                          ? 'border-[color:var(--accent)] c-accent-solid'
                          : 'c-line'
                      }`}
                    >
                      {on ? <Check size={13} className="text-white" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-sub block truncate">
                        {f.name.replace(/\.[a-zA-Z0-9]+$/, '')}
                      </span>
                      <span className="t-label c-text-3 block">{f.qCount} {tr("题")}</span>
                    </span>
                  </button>
                </li>
              )
            })}
            {!list.length ? (
              <li className="py-5 text-center t-label c-text-3">
                没有匹配「{query.trim()}」的题库
              </li>
            ) : null}
          </ul>

          {/* 格式选择 */}
          <div className="mt-3 flex items-center gap-2">
            <span className="t-label c-text-3">{tr("格式")}</span>
            {FORMATS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFormat(f.key)}
                className={`t-label rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                  format === f.key
                    ? 'border-[color:var(--accent)] c-accent c-accent-bg'
                    : 'c-line c-surface c-text-2'
                }`}
              >
                {tr(f.label)}
              </button>
            ))}
          </div>

          <div className="mt-3 flex gap-2.5">
            <button
              type="button"
              onClick={() => doExport(files, format, true)}
              className="flex-1 rounded-xl border c-line c-surface py-3 t-sub font-medium transition-colors hover:c-surface-2"
            >
              {exporting ? tr("正在导出…") : tr("导出文件夹")}
            </button>
            <button
              type="button"
              onClick={() => doExport(selectedFiles, format)}
              className="flex-1 rounded-xl c-accent-solid py-3 t-sub font-medium"
            >
              {tr("导出所选（")}{picked.length}）
            </button>
          </div>

          <p className="t-label c-text-3 mt-2.5 flex items-center gap-1.5">
            <Share2 size={12} />
            {tr("导出文件夹将按归档目录生成 ZIP。导出包含题目文字、选项、答案与解析，不含配图、笔记和作答记录。")}
          </p>
        </section>

        {/* ---------- 占用管理 ---------- */}
        <section className="mt-3 rounded-2xl border c-line c-surface p-4">
          <h2 className="t-body font-semibold">{tr("占用管理")}</h2>


          <div className="mt-3 overflow-hidden rounded-xl border c-line">
            <button
              type="button"
              onClick={onClearCache}
              className="flex w-full items-center gap-3 border-b c-line px-3.5 py-3 text-left transition-colors hover:c-surface-2"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg c-surface-2">
                <Trash2 size={14} className="c-text-2" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-sub block">{tr("清理解析缓存")}</span>
                <span className="t-label c-text-3 mt-0.5 block">{tr("清除尚未入库的临时解析数据")}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:c-surface-2"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg c-surface-2">
                <FileText size={14} className="c-text-2" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-sub block">{tr("清空刷题记录")}</span>
                <span className="t-label c-text-3 mt-0.5 block">
                  保留原题，重置进度（当前 {recordCount} 条）
                </span>
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
