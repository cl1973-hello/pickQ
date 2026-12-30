import { useI18n } from '../lib/i18n.js'
import { useState, useRef } from 'react'
import { ArrowLeft, Mail, Trash2 } from 'lucide-react'
import { Segmented, ThinProgress } from './ui.jsx'

export function InboxPage({ items, update, back, start }) {
  const tr = useI18n()
  const [mode, set] = useState('all')
  const touch = useRef()
  const visible = items.filter((m) => !m.deleted && (mode === 'all' || !m.read))
  function change(test, key = 'read') {
    update((prev) => prev.map((m) => (test(m) ? { ...m, [key]: true } : m)))
  }
  return (
    <div className="c-bg h-full flex flex-col t-sub">
      <header className="flex items-center p-4 gap-3 c-surface">
        <button aria-label={tr("返回")} onClick={back}>
          <ArrowLeft size={18} />
        </button>
        <b className="flex-1">{tr("学习邮箱")}</b>
        <Segmented
          options={[
            { value: 'all', label: '全部' },
            { value: 'new', label: '未读' },
          ]}
          value={mode}
          onChange={set}
        />
      </header>
      <div className="flex justify-between px-5 py-3 c-accent">
        <button onClick={() => change(() => true)}>{tr("全部已读")}</button>
        <button onClick={() => change((m) => m.read, 'deleted')}>{tr("清空已读")}</button>
      </div>
      <main className="overflow-auto p-4 pt-0 w-full mx-auto max-w-2xl">
        {!visible.length && (
          <div className="text-center mt-16 c-text-3">
            <Mail className="mx-auto mb-3" />
            {mode === 'all' ? tr("暂无消息，设置冲刺计划后会收到提醒") : tr("没有未读消息")}
          </div>
        )}
        {visible.map((m) => {
          const remove = () => change((v) => v.id === m.id, 'deleted'),
            read = () => change((v) => v.id === m.id)
          return (
            <article
              key={m.id}
              className="pq-card mb-3 grid gap-2 inbox-letter"
              onTouchStart={(e) => (touch.current = e.touches[0])}
              onTouchEnd={(e) => {
                const t = e.changedTouches[0]
                if (
                  touch.current &&
                  touch.current.clientX - t.clientX > 84 &&
                  Math.abs(touch.current.clientY - t.clientY) < 32
                )
                  remove()
              }}
            >
              <div className="flex items-center gap-2">
                <Mail size={17} className={m.read ? 'c-text-3' : 'c-accent'} />
                <b className="flex-1 truncate">{m.title}</b>
                {!m.read && <span className="rounded-full c-accent-bg c-accent px-2 t-label">{tr("未读")}</span>}
                <button aria-label={tr("删除消息")} className="p-2 c-text-3" onClick={remove}>
                  <Trash2 size={16} />
                </button>
              </div>
              <button className="text-left break-anywhere" onClick={read}>
                {m.name} · {m.body}
              </button>
              {m.quota > 0 && <ThinProgress value={(100 * m.done) / m.quota} />}
              <footer className="flex items-center justify-between t-label c-text-2">
                {m.day} · 已完成 {m.done}/{m.quota} {tr("题")}
                <button
                  className="pq-chip-btn c-accent"
                  onClick={() => {
                    read()
                    start(m.deckId)
                  }}
                >
                  去冲刺
                </button>
              </footer>
            </article>
          )
        })}
      </main>
    </div>
  )
}
