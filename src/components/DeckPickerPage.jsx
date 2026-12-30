import { useI18n } from '../lib/i18n.js'
import ReadingZoom from './ReadingZoom.jsx'
import {Scope} from './Scope.jsx'
import { useMemo, useState } from 'react'
import { ArrowLeft, BookOpen, FileText, PencilLine, Search, Target, X } from 'lucide-react'
import { ThinProgress } from './ui.jsx'

/**
 * 题库选择页（二级页）
 * mode = 'test'   测试模式：红色，答题卡判分、计入刷题记录
 * mode = 'recite' 背题模式：紫色，直接显示题目与答案，不判分
 * 顶栏右上角可展开搜索，按题库名 / 关键词筛选。
 */
export default function DeckPickerPage({
  decks = [], records,prefs,setPrefs,start,
  mode = 'test',
  onBack,
  onPick, saved, onRestore,
  onToast
}) {
  const tr = useI18n()
  const reading=mode==='reading'
  const isTest = mode === 'test'
  const isRecite = mode === 'recite'
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()

  const list = useMemo(() => {
    if (!q) return decks
    return decks.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.keywords ?? []).some((k) => k.toLowerCase().includes(q)) ||
        (d.snippet ?? '').toLowerCase().includes(q)
    )
  }, [decks, q])

  const accent = reading?'var(--warn)':isRecite ? 'var(--mode-recite)' : isTest ? 'var(--mode-test)' : 'var(--mode-normal)'
  const ModeIcon = reading||isRecite ? BookOpen : isTest ? Target : PencilLine

  const closeSearch = () => {
    setSearchOpen(false)
    setQuery('')
  }

  return (
    <div className="relative flex h-full flex-col c-bg">
      {/* ---------- 顶栏：返回 + 标题 + 搜索 ---------- */}
      <header className="z-20 flex h-12 shrink-0 items-center gap-1.5 border-b c-line bg-[var(--surface)] px-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={tr("返回")}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
        >
          <ArrowLeft size={18} strokeWidth={2.2} />
        </button>
        <span className="t-sub min-w-0 flex-1 truncate font-medium">
          {tr("选择题库")}
          <span
            className="t-label ml-1.5 font-medium"
            style={{ color: accent }}
          >
            {reading?tr("阅读模式"):isRecite ? tr("背题模式") : isTest ? tr("测试模式") : tr("普通模式")}
          </span>
        </span>
        {!reading&&<Scope decks={decks} records={records} prefs={prefs} start={start}/>}
        {searchOpen ? (
          <button
            type="button"
            onClick={closeSearch}
            aria-label={tr("关闭搜索")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
          >
            <X size={17} strokeWidth={2.2} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={tr("搜索题库")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
          >
            <Search size={17} strokeWidth={2.2} />
          </button>
        )}
      </header>
      {reading&&<ReadingZoom prefs={prefs} setPrefs={setPrefs} preview={list[0]?.importedQuestions?.[0]?.stem||tr('阅读模式')}/>}

      {/* ---------- 搜索框 ---------- */}
      {searchOpen ? (
        <div className="shrink-0 border-b c-line bg-[var(--surface)] px-4 py-2.5">
          <div className="pq-search flex items-center gap-2 rounded-xl border c-line c-surface-2 px-3 py-2">
            <Search size={15} className="c-text-3 shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("搜索题库名称或关键词…")}
              className="t-sub w-full bg-transparent outline-none placeholder:text-[color:var(--text-3)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={tr("清空")}
                className="c-text-3 shrink-0"
              >
                <X size={15} />
              </button>
            ) : null}
          </div>
          {q ? (
            <p className="t-label c-text-3 mt-1.5">
              {list.length} 个题库匹配「{query}」
            </p>
          ) : null}
        </div>
      ) : null}

      {/* ---------- 题库列表（依次显示） ---------- */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-3 pb-8">
        <ul className="flex flex-col gap-2">
          {list.map((deck) => {
            const done = isTest ? saved?.[deck.id]?.done||0 : deck.normalDone
            const total=isTest&&saved?.[deck.id]?saved[deck.id].ids.length:deck.qCount
            const pct = total ? (done / total) * 100 : 0
            return (
              <li key={deck.id} className="flex items-center rounded-2xl border c-line c-surface">
                <button
                  type="button"
                  onClick={() => onPick?.(deck.id)}
                  className="flex flex-1 min-w-0 items-center gap-3 rounded-2xl c-surface px-3.5 py-3 text-left transition-colors hover:c-surface-2"
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                    style={{
                      backgroundColor: isRecite
                        ? 'var(--mode-recite-bg)'
                        : reading ? 'var(--reading-bg)' : isTest ? 'var(--mode-test-bg)' : 'var(--mode-normal-bg)',
                      color: accent
                    }}
                  >
                    <ModeIcon size={16} strokeWidth={2.1}/>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="t-sub block truncate font-medium">
                      {saved?.[deck.id] && isTest && <span className="c-accent">继续 · </span>}{deck.name.replace(/\.[a-zA-Z0-9]+$/, '')}
                    </span>
                    <span className="mt-1.5 flex items-center gap-2">
                      {!reading&&!isRecite && <ThinProgress value={pct} className="max-w-[120px]" />}
                      <span className="t-label c-text-3 shrink-0 tabular-nums">
                        {reading?deck.qCount+' 题 · 阅读与批注':isRecite
                          ? `${deck.qCount} 题 · 可逐题查看答案`
                          : `${done} / ${total} 题`}
                      </span>
                    </span>
                  </span>
                </button>
                {mode==='normal' && <button className="mr-3 rounded-xl c-ok-bg c-ok px-3 py-2 t-label" onClick={()=>onRestore(deck)}>{tr("恢复")}</button>}
                {isTest && <button className="mr-3 rounded-xl c-bad-bg c-bad p-2 t-label" onClick={() => onPick(deck.id,true)}>{tr("重新测试")}</button>}
              </li>
            )
          })}
        </ul>

        {!list.length ? (
          <div className="flex flex-col items-center py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-2xl c-surface-2">
              {q ? <X size={18} className="c-text-3" /> : <FileText size={18} className="c-text-3" />}
            </span>
            <p className="t-sub mt-3">{q ? `没有找到「${query}」` : tr("还没有题库")}</p>
            <p className="t-label c-text-3 mt-1">
              {q ? tr("换个关键词试试") : tr("先在首页导入一份题库文件")}
            </p>
          </div>
        ) : null}

        <p className="t-label c-text-3 mt-4 px-1 leading-relaxed">
          <ModeIcon size={12} className="mr-1 inline align-[-1px]" />
          {reading?tr("按题型阅读，支持批注和导出 Word。"):isRecite
            ? tr("背题模式逐题直接显示题目与答案，不判分、不计入刷题统计。")
            : isTest ? tr("测试模式可计时或不设时，交卷后统一判分。") : tr("普通模式不限时，逐题保存进度，可从答题卡查看本轮成绩。")}
        </p>
      </div>
    </div>
  )
}
