import { useI18n } from '../lib/i18n.js'
import { useSyncExternalStore, useState } from 'react'
import { FileText,ChevronRight } from 'lucide-react'
import { Sheet } from './ui.jsx'
import { logs, subscribe, redact, clearLogs } from '../lib/logger.js'
import { appInfo } from '../data.js'
import { saveFile } from '../lib/saveFile.js'
export default function Logs({ count, toast }) {
  const tr = useI18n()
  const rows = useSyncExternalStore(subscribe, logs)
  const [open, show] = useState(false)
  async function download(ext) {
    const date = new Date()
    const stamp = new Date(+date - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16)
      .replace(/[-:]/g, '')
      .replace('T', '-')
    const theme = document.documentElement
    const env = {
      version: appInfo.version,
      viewport: innerWidth + '×' + innerHeight,
      theme: theme.dataset.accent,
      dark: theme.classList.contains('dark'),
      decks: count,
      ua: redact(navigator.userAgent),
    }
    const text =
      ext === 'json'
        ? JSON.stringify({ env, logs: rows }, null, 2)
        : [
            JSON.stringify(env),
            ...rows.map((r) =>
              [
                new Date(r.timestamp).toISOString(),
                r.level,
                r.module,
                r.message,
                JSON.stringify(r.meta),
              ].join(' '),
            ),
          ].join('\n')
    try {
      await saveFile(
        new Blob([text], { type: ext === 'json' ? 'application/json' : 'text/plain' }),
        'pickQ-logs-' + stamp + '.' + ext,
      )
      show(false)
    } catch {
      toast('日志导出未完成')
    }
  }
  return (
    <>
      <button className="pq-card flex w-full gap-3 items-center mb-3 t-sub" onClick={() => show(true)}>
        <span className="c-accent-bg c-accent rounded-xl p-2">
          <FileText size={17} />
        </span>
        <span>{tr("日志导出")}</span>
        <ChevronRight size={16} className="ml-auto c-text-3"/>
      </button>
      <Sheet
        open={open}
        title={tr("日志导出")}
        subtitle={tr("仅保留最近 500 条运行事件，包含设备环境，不含题库正文或密钥。")}
        onClose={() => show(false)}
      >
        <div className="grid gap-3">
          <button className="pq-primary" onClick={() => download('txt')}>
            {tr("导出文本日志")}
          </button>
          <button className="pq-card" onClick={() => download('json')}>
            {tr("导出 JSON")}
          </button>
          <button
            className="c-bad p-2"
            onClick={() => {
              clearLogs()
              show(false)
              toast('已清空日志')
            }}
          >
            {tr("清空日志")}
          </button>
        </div>
      </Sheet>
    </>
  )
}
