import { useI18n } from '../lib/i18n.js'
import { useMemo } from 'react'
import {
  NotebookText, Star, CircleHelp, BookX, CalendarDays, BookOpen,
  PencilLine,
  ChevronRight,
  FileUp,
  Search,Mail,
  Target
} from 'lucide-react'

import PullToRefresh from './PullToRefresh.jsx'
import { BrandMark } from './Brand.jsx'


export default function HomePage({
  inbox,unread,refresh,counts, onOpenFolder,sprint,summary,
  files,
  folders,
  lastDeckId, recentDue,
  onOpenDeck,
  onOpenMode,
  onGoImport,
  onOpenSearch,
  wide = false
}) {
  const tr = useI18n()
  const decks = useMemo(() => files.filter((f) => f.qCount > 0), [files])
  const recent = useMemo(() => {
    const hit = decks.find((d) => d.id === lastDeckId)
    return hit ?? null
  }, [decks, lastDeckId])

  return (
    <div className="relative mx-auto flex h-full w-full max-w-5xl flex-col">
      <PullToRefresh refresh={refresh}>
        {/* ---------- 顶部栏：品牌 + 题库搜索 ---------- */}
        <header className="px-5 pt-2 pb-3">
          <div className="flex items-center justify-between">
            <BrandMark />
            <button aria-label={tr("学习邮箱")} onClick={inbox} className="relative ml-auto grid h-9 w-9 place-items-center c-text-2">
              <Mail size={18}/>{unread>0&&<span className="absolute top-0 right-0 c-accent-solid text-[10px] px-1 rounded-full">{unread>99?'99+':unread}</span>}
            </button>
            <button
              type="button"
              aria-label={tr("题库搜索")}
              onClick={() => onOpenSearch?.('')}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
            >
              <Search size={17} strokeWidth={2.2} />
            </button>
          </div>
        </header>

        <main
          className={
            wide
              ? 'grid grid-cols-2 items-start gap-x-6 gap-y-4 px-5'
              : 'px-5'
          }
        >
          <div className={wide ? 'col-start-1 row-start-1' : ''}>
            {/* ---------- ① 导入文件 ---------- */}
            <button
              type="button"
              onClick={onGoImport}
              className="flex w-full items-center gap-3 rounded-2xl border c-line c-surface p-3 text-left transition-colors hover:c-surface-2"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl c-accent-bg">
                <FileUp size={17} strokeWidth={2.1} className="c-accent" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-body block font-semibold">{tr("导入题库")}</span>
                <span className="t-label c-text-3 mt-0.5 block leading-snug">
                  {tr("文件 · 拍照 · 粘贴")}
                </span>
              </span>
              <ChevronRight size={16} className="c-text-3 shrink-0" />
            </button>

            {/* ---------- ② 待复习 ---------- */}
            <section className="mt-3">
              <h2 className="t-sub font-semibold c-text-2 tracking-wide">{tr("待复习")}</h2>
              <div className="mt-2 flex items-center gap-3 rounded-2xl border c-line c-surface p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl c-accent-bg">
                  <Target size={16} strokeWidth={2.2} className="c-accent" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="t-sub truncate font-medium">
                    {recent ? recent.name.replace(/\.[a-zA-Z0-9]+$/, '') : tr("暂无普通练习记录")}
                  </p>
                  <p className="t-label c-text-3 mt-0.5">
                    {tr("本轮未答")}{' '}
                    <span className="c-accent font-semibold tabular-nums">
                      {recentDue}
                    </span>{' '}
                    {tr("题")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => recent && onOpenDeck(recent.id)}
                  disabled={!recent}
                  className="shrink-0 rounded-xl c-accent-solid px-3 py-2 t-sub font-medium disabled:opacity-40"
                >
                  {tr("继续")}
                </button>
              </div>
              {summary}
            </section>
          </div>

          {/* ---------- ③ 测试模式 / 背题模式 ---------- */}
          <section className={wide ? 'col-start-2 row-start-1 self-start' : 'mt-3'}>
            <h2 className="t-sub font-semibold c-text-2 tracking-wide">{tr("题库")}</h2>
            <div className="grid grid-cols-2 gap-3 mt-2">
              {[
                ['normal','普通模式','逐题练',PencilLine,'c-ok-bg c-ok-line','c-ok'],
                ['test','测试模式','计时考',Target,'c-bad-bg c-bad-line','c-bad'],
                ['recite','背题模式','看解析',BookOpen,'c-accent-bg c-accent-line','c-accent'],
                ['reading','阅读模式','阅读批注',NotebookText,'pq-mode-reading','']
              ].map(([id,label,hint,Icon,tone,icon])=>
                <button key={id} data-mode={id} type="button" className={'pq-tile pressable '+tone} onClick={()=>onOpenMode(id)}>
                  <Icon className={icon} size={24}/>
                  <span className="t-body font-semibold">{tr(label)}</span>
                  <span className={'t-label '+(id==='reading'?'':'c-text-2')}>{tr(hint)}</span>
                </button>)}
            </div>
          </section>

          <section className={wide?'col-span-2 self-start':'mt-3'}>
            <div className="flex justify-between mb-2 t-sub font-semibold c-text-2">{tr("快速复习")}
              <button onClick={sprint} className="c-accent t-label flex items-center gap-1"><CalendarDays size={15}/>{tr("冲刺")}</button></div>
            <div className="grid grid-cols-3 gap-2">
              {[[BookX,'错题本','fd-wrong','var(--quick-wrong)'],[CircleHelp,'模糊题','fd-vague','var(--quick-vague)'],[Star,'收藏','fd-star','var(--quick-star)']].map(([Icon,name,id,color],i)=>
                <button key={id} onClick={()=>onOpenFolder(id)} className="pq-quick flex items-center justify-center gap-1.5 c-surface rounded-2xl border c-line py-3 t-label"><Icon size={15} color={color}/><span>{tr(name)} {counts[i]}</span></button>)}
            </div>
          </section>
        </main>
      </PullToRefresh>
    </div>
  )
}
