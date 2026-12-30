import { useI18n } from '../lib/i18n.js'
import {FilterBar,filtersOn} from './LibraryPanel.jsx'
import {filterRows,initialFilters} from '../lib/library.js'
import WindowList from './WindowList.jsx'
import {useRef,useEffect} from 'react'
import { useMemo, useState } from 'react'
import { ArrowLeft, FileText, Search, X } from 'lucide-react'
import { Highlight } from './ui.jsx'

export default function SearchPage({
  decks,
  questions,folders,folderItems,records,starred,
  initialQuery = '',
  onBack,
  onOpenDeck,
  onOpenQuestion
}) {
  const tr = useI18n()
  const [query, setQuery] = useState(initialQuery)
  const q = query.trim().toLowerCase()

  const [filter,setFilter]=useState(initialFilters)
  const reset=()=>{setQuery('');setFilter(initialFilters)}
  const active=q||filtersOn(filter)
  const questionHits=useMemo(()=>active?filterRows(questions,filter,q,records,starred,folders,folderItems):[],
    [active,questions,filter,q,records,starred,folders,folderItems])
  const deckHits=useMemo(()=>!q||filtersOn(filter)?[]:decks.filter(d=>[d.name,d.snippet,...d.keywords].join(' ').toLowerCase().includes(q)),[q,decks,filter])

  const scroll=useRef(null)
  useEffect(()=>{scroll.current?.scrollTo(0,0)},[q,filter])
  const empty = active && !deckHits.length && !questionHits.length

  return (
    <div className="relative flex h-full flex-col c-bg">
      {/* 顶部搜索框 */}
      <header className="z-20 shrink-0 border-b c-line bg-[var(--surface)] px-4 pt-2 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label={tr("返回")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
          >
            <ArrowLeft size={18} strokeWidth={2.2} />
          </button>
          <div className="pq-search flex min-w-0 flex-1 items-center gap-2 rounded-xl border c-line c-surface-2 px-3 py-2">
            <Search size={15} className="c-text-3 shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("搜索题库、题目、解析或笔记…")}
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
        </div>
        <FilterBar filter={filter} set={setFilter} reset={reset} folders={folders}/>
        {active ? (
          <p className="t-label c-text-3 mt-2">
            {deckHits.length} 个题库 · {questionHits.length} {tr("道题目")}
          </p>
        ) : null}
      </header>

      {/* 结果分组 */}
      <div data-window-scroll ref={scroll} className="flex-1 overflow-y-auto no-scrollbar px-4 pt-3 pb-6">
        {!active ? (
          <div className="flex flex-col items-center py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-2xl c-surface-2">
              <Search size={18} className="c-text-3" />
            </span>
            <p className="t-sub mt-3">{tr("搜索题库名称、题目或解析")}</p>
            <p className="t-label c-text-3 mt-1">支持关键词，如 TCP、闭包、缓存</p>
          </div>
        ) : empty ? (
          <div className="flex flex-col items-center py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-2xl c-surface-2">
              <X size={18} className="c-text-3" />
            </span>
            <p className="t-sub mt-3">{tr("没有匹配的题目")}</p>
            <button className="c-accent p-3 t-sub" onClick={reset}>{tr("重置筛选")}</button>
          </div>
        ) : (
          <>
            {deckHits.length ? (
              <section className="mb-5">
                <h2 className="t-label c-text-3 mb-2 px-1 tracking-wide">{tr("题库")}</h2>
                <ul className="overflow-hidden rounded-2xl border c-line c-surface">
                  {deckHits.map((d) => (
                    <li key={d.id} className="border-b c-line last:border-b-0">
                      <button
                        type="button"
                        onClick={() => onOpenDeck?.(d.id)}
                        className="flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:c-surface-2"
                      >
                        <span className="mt-[2px] grid h-8 w-8 shrink-0 place-items-center rounded-lg c-surface-2">
                          <FileText size={14} className="c-text-2" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="t-sub block truncate font-medium">
                            <Highlight text={d.name} query={query} />
                          </span>
                          <span className="t-label c-text-3 mt-1 block">
                            {d.qCount} 题 · 已刷 {d.done}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {questionHits.length ? (
              <section>
                <h2 className="t-label c-text-3 mb-2 px-1 tracking-wide">{tr("题目")}</h2>
                <WindowList scroll={scroll} rows={questionHits}>{item=>(
                      <button
                        type="button"
                        onClick={() => onOpenQuestion?.(item.deckId, item.deckIndex)}
                        className="w-full rounded-2xl border c-line c-surface px-3.5 py-3 text-left transition-colors hover:c-surface-2"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="t-label rounded c-surface-2 c-text-2 px-1.5 py-[2px]">
                            {tr(item.typeLabel)}
                          </span>
                          <span className="t-label c-text-3 truncate">{item.deckName}</span>
                        </span>
                        <span className="t-sub mt-1.5 line-clamp-2 block leading-[1.55]">
                          <Highlight text={item.stem} query={query} />
                        </span>
                        {item.note?.toLowerCase().includes(q)&&<span className="block c-text-3 t-label truncate">笔记 · <Highlight text={item.note} query={query}/></span>}
                      </button>
                )}</WindowList>
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
