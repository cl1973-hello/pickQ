import {android,native} from '../lib/native.js'
import { useI18n } from '../lib/i18n.js'
import { useLayoutEffect, useState, useRef, useMemo } from 'react'
import { ArrowLeft, Download, ChartBar, Radar } from 'lucide-react'
import { ChevronDown, Check } from 'lucide-react'
import { Sheet } from './ui.jsx'
import { dashboard, percent } from '../lib/dashboard.js'
import { types } from '../lib/study.js'
import { clockText } from '../lib/exam.js'
import { saveFile } from '../lib/saveFile.js'
import { useChartMotion } from './useChartMotion.js'
import '../report.css'

const ink = 'var(--chart-line)',
  bar = 'var(--chart-bar)'
const dims = ['single', 'multi', 'judge', 'fill', 'short', 'calc']
const levels = ['已掌握', '学习中', '待巩固', '未做']
const colors = ['var(--ok)', ink, 'var(--warn)', 'var(--surface-3)']
const modes = [
  ['all', '全部', '包含测试、普通'],
  ['test', '测试', '按试卷分值统计'],
  ['normal', '普通', '逐题练习统计'],
]
function ModeMenu({ mode, change }) {
  const tr = useI18n()
  const ref = useRef()
  const [open, set] = useState(false)
  useLayoutEffect(() => {
    if (!open) return
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current?.contains(e.target))) set(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className="relative" ref={ref}>
      <button
        aria-label={tr("报表模式")}
        aria-expanded={open}
        className="flex items-center gap-1 rounded-full c-accent-bg c-accent py-2 px-3"
        onClick={() => set(!open)}
      >
        {tr(modes.find((v) => v[0] === mode)[1])}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="rep-modes pq-glass" role="group" aria-label={tr("选择报表模式")}>
          {modes.map(([key, label, desc]) => (
            <button
              key={key}
              aria-pressed={mode === key}
              aria-label={tr(label)}
              onClick={() => {
                change(key)
                set(false)
              }}
            >
              <span className="flex-1">
                <b>{tr(label)}</b>
                <small className="block c-text-2">{tr(desc)}</small>
              </span>
              {key === mode && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
function Dot({ color }) {
  return <i style={{ background: color }} />
}

function Gauge({ s, test, m }) {
  const tr = useI18n()
  const delta = s.delta
  return (
    <section className="rep-five">
      <h2>
        {tr("成绩总览")}
        <small>
          {s.total.correct} / {s.total.total} {tr("题答对")}
        </small>
      </h2>
      <div className="rep-gauge">
        <svg viewBox="0 0 240 134">
          {[false, true].map((fill) => (
            <path
              key={String(fill)}
              d="M20 116 A100 100 0 0 1 220 116"
              fill="none"
              stroke={fill ? ink : 'var(--surface-3)'}
              strokeWidth="15"
              strokeLinecap="round"
              strokeDasharray={fill ? Math.PI * s.rate * m.progress() + ' 400' : undefined}
              opacity={!fill || s.rate ? 1 : 0}
            />
          ))}
          {[60, 90].map((n) => (
            <g key={n} transform={'rotate(' + n * 1.8 + ' 120 116)'}>
              <path d="M10 116h20" stroke="var(--text)" strokeWidth="2" />
              <text x="40" y="116" transform={'rotate(' + -n * 1.8 + ' 40 116)'}>
                {n}
              </text>
            </g>
          ))}
          <text x="120" y="95" className="rep-value">
            {m.count(s.rate)}%
          </text>
          <text x="120" y="117" fontSize="14">
            {test ? tr("得分率") : tr("综合正确率")}
          </text>
        </svg>
        <p className={delta > 0 ? 'c-ok' : delta < 0 ? 'c-bad' : 'c-text-3'}>
          {delta === null
            ? tr("近两周数据不足，暂无对比")
            : delta === 0
              ? tr("近 7 天与前一周持平")
              : (delta > 0 ? '↑ +' : delta < 0 ? '↓ ' : '') + delta + ' 个百分点 · 近 7 天环比'}
        </p>
      </div>
      <div className="rep-kpis">
        {[
          ['累计作答', m.count(s.attempts) + ' ' + tr('题')],
          ['完成率', m.count(s.completion) + '%'],
          ['均题耗时', m.count(s.avg) + ' ' + tr('秒')],
          ['连续学习', m.count(s.streak) + ' ' + tr('天')],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{tr(k)}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

function Trend({ data, wide, test, m }) {
  const tr = useI18n()
  const [days, setDays] = useState(null),
    [focus, pick] = useState(null)
  const n = days || (wide ? 14 : 7),
    rows = data.slice(-n),
    step = 312 / n
  const max = Math.max(2, Math.ceil(Math.max(...rows.map((d) => d.done)) / 2) * 2)
  const x = (i) => 24 + step * (i + 0.5),
    y = (r) => 162 - r * 1.38 * m.progress()
  const active = rows[focus]
  const lines = []
  rows.forEach((d, i) => {
    if (!d.total) return
    if (!rows[i - 1]?.total) lines.push({ start: x(i), path: 'M' + x(i) + ' ' + y(d.rate) })
    else {
      const mid = x(i) - step / 2
      lines.at(-1).path +=
        ' C' + mid + ' ' + y(rows[i - 1].rate) + ' ' + mid + ' ' + y(d.rate) + ' ' + x(i) + ' ' + y(d.rate)
    }
    lines.at(-1).end = x(i)
  })
  return (
    <section className="rep-seven rep-trend">
      <h2>
        {tr("每日趋势")}
        <div className="flex gap-1">
          {(wide ? [7, 14, 30] : [7, 30]).map((v) => (
            <button
              key={v}
              aria-pressed={v === n}
              onClick={() => {
                setDays(v)
                pick(null)
              }}
            >
              {v} {tr("天")}
            </button>
          ))}
        </div>
      </h2>
      <div className="rep-legend">
        <Dot color={bar} />
        {tr("作答量")}
        <Dot color={ink} />
        {test ? tr("得分率") : tr("正确率")}
      </div>
      <div className="rep-plot">
        <svg viewBox="0 0 370 200">
          <defs>
            <linearGradient id="trendArea" x2="0" y2="1">
              <stop stopColor={ink} stopOpacity=".23" />
              <stop offset="1" stopColor={ink} stopOpacity=".01" />
            </linearGradient>
          </defs>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <text x="11" y={166 - v * 1.38}>
                {(v * max) / 100}
              </text>
              <path d={'M25 ' + (162 - v * 1.38) + 'h310'} stroke="var(--line)" strokeDasharray="4 4" />
              <text x="353" y={166 - v * 1.38}>
                {v}%
              </text>
            </g>
          ))}
          {rows.map((d, i) => {
            const h = (d.done / max) * 138 * m.progress(i % 6)
            return (
              <g key={i}>
                <rect
                  x={x(i) - step * 0.29}
                  y={162 - h}
                  width={step * 0.58}
                  height={h}
                  rx={Math.min(5, step / 4)}
                  fill={bar}
                  opacity={i === focus ? 1 : 0.52}
                />
                {(n === 7 || i % Math.ceil(n / 6) === 0) && (
                  <text x={x(i)} y="184">
                    {tr(d.label)}
                  </text>
                )}
              </g>
            )
          })}
          {lines.map((l) => (
            <g key={l.start}>
              <path d={l.path + ' L' + l.end + ' 162 H' + l.start + ' Z'} fill="url(#trendArea)" />
              <path d={l.path} stroke={ink} strokeWidth="2.5" fill="none" />
            </g>
          ))}
          {rows.map((d, i) => (
            <g key={i}>
              {!!d.total && (
                <circle cx={x(i)} cy={y(d.rate)} r={focus === i ? 5 : 3} stroke="var(--surface)" fill={ink} />
              )}
              <rect
                tabIndex="0"
                aria-label={d.label + ' ' + d.done + tr("题") + (d.total ? d.rate + '%' : tr("无数据"))}
                role="button"
                aria-pressed={i===focus}
                onClick={() => pick(prev=>prev===i?null:i)}
                onKeyDown={e=>{
                  if(e.key==='Enter'||e.key===' '){
                    e.preventDefault()
                    pick(prev=>prev===i?null:i)
                  }
                }}
                x={x(i) - step / 2}
                y="5"
                width={step}
                height="180"
                fill="transparent"
              />
            </g>
          ))}
          {active && <text className="trend-value" pointerEvents="none"
            x={Math.min(307,Math.max(63,x(focus)))}
            y={151-(active.done/max)*138*m.progress(focus%6)}
            style={{fontSize:15,fontWeight:700,fill:'var(--accent-solid)',stroke:'var(--surface)',strokeWidth:4,paintOrder:'stroke',textAnchor:'middle'}}>
            {active.done}{tr('题')} · {active.total?active.rate+'%':'—'}
          </text>}
        </svg>
      </div>
      <small>
        {tr("近")} {n} {tr("天共作答")} {rows.reduce((a, r) => a + r.done, 0)} {tr("题")}{!test && tr(' · 同题每天按最后一次作答统计')}
      </small>
    </section>
  )
}

function Ability({ s, wide, m, test }) {
  const tr = useI18n()
  const [list, toggle] = useState(false)
  const rate = (i) => percent(s.types[dims[i]]?.correct, s.types[dims[i]]?.total)
  const polar = (i, r) => [130 + Math.sin((i * Math.PI) / 3) * r, 116 - Math.cos((i * Math.PI) / 3) * r]
  const poly = (r) => dims.map((_, i) => polar(i, r ?? 0.8 * rate(i) * m.progress()).join(',')).join(' ')
  return (
    <section className={test && wide ? 'rep-full' : 'rep-five'}>
      <h2>
        {tr("题型能力")}{(wide || list) && <small>{tr("答对 / 总题数")}</small>}
        <button aria-label={tr("切换题型明细")} onClick={() => toggle(!list)}>
          {list ? <Radar size={17} /> : <ChartBar size={17} />}
        </button>
      </h2>
      <div className={test && wide && !list ? 'grid grid-cols-2 items-center' : ''}>
        {!list && (
          <svg viewBox="0 0 260 232" className="rep-radar">
            {[20, 40, 60, 80].map((r) => (
              <polygon key={r} points={poly(r)} stroke="var(--line-strong)" fill="none" />
            ))}
            {dims.map((k, i) => (
              <g key={k}>
                <line x1="130" y1="116" x2={polar(i, 80)[0]} y2={polar(i, 80)[1]} stroke="var(--line)" />
                <text x={polar(i, 105)[0]} y={polar(i, 105)[1] + 4}>
                  {tr(types[k])}
                </text>
              </g>
            ))}
            <polygon points={poly()} fill={ink} fillOpacity=".23" stroke={ink} strokeWidth="2" />
            {dims.map((k, i) => (
              <circle
                key={k}
                cx={polar(i, 0.8 * rate(i) * m.progress())[0]}
                cy={polar(i, 0.8 * rate(i) * m.progress())[1]}
                r="3"
                fill={ink}
              />
            ))}
          </svg>
        )}
        {(wide || list) && (
          <div>
            {dims.map((k, i) => (
              <div className="rep-type" key={k}>
                {tr(types[k])}
                <span>
                  <b style={{ width: rate(i) * m.progress() + '%' }} />
                </span>
                <small>
                  {s.types[k]?.correct || 0}/{s.types[k]?.total || 0}
                </small>
                <strong>{s.types[k] ? rate(i) + '%' : '—'}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function Activity({ s, wide, m }) {
  const tr = useI18n()
  const [day, select] = useState(null)
  const rows = s.history.slice(-30),
    peak = Math.max(1, ...rows.map((d) => d.done))
  return (
    <div className="rep-seven grid gap-3 content-start">
      <section>
        <h2>
          {tr("学习日历")}<small>{tr("近 30 天")}</small>
        </h2>
        <div className="rep-heat" style={{ gridTemplateColumns: 'repeat(' + (wide ? 10 : 6) + ',1fr)' }}>
          {rows.map((d) => (
            <button
              key={d.key}
              aria-label={d.label + ' ' + tr("作答") + d.done + ' ' + tr("题")}
              onClick={() => select(d)}
              style={{
                background: d.done ? ink : 'var(--surface-3)',
                opacity: d.done ? Math.ceil((4 * d.done) / peak) / 4 : 1,
              }}
            />
          ))}
        </div>
        <div className="flex justify-between mt-3">
          <small>
            {day ? day.label + ' · ' + day.done + ' ' + tr("题") : rows[0].label + ' ' + tr("至") + " " + rows.at(-1).label}
          </small>
          <div className="rep-legend">
            {tr("少")}
            {[1, 2, 3, 4].map((v) => (
              <i key={v} style={{ background: ink, opacity: v / 4 }} />
            ))}
            {tr("多")}
          </div>
        </div>
      </section>
      <section>
        <h2>{tr("掌握度分布")}</h2>
        <div className="rep-legend">
          {levels.map((v, i) => (
            <span key={v}>
              <Dot color={colors[i]} />
              {tr(v)}
            </span>
          ))}
        </div>
        {!s.groups.length && <small>{tr("导入题库后可查看掌握度")}</small>}
        {s.groups.map(({ name, counts }, j) => {
          const sum = counts.reduce((a, b) => a + b, 0)
          return (
            <div key={j} className="mt-4">
              <div className="flex justify-between gap-2">
                <span className="truncate">{name}</span>
                <small>{tr("已掌握")} {percent(counts[0], sum)}%</small>
              </div>
              <div
                className="rep-stack"
                style={{ transformOrigin: 'left', transform: 'scaleX(' + m.progress() + ')' }}
              >
                {counts.map((v, i) => (
                  <span key={i} title={levels[i] + v + tr("题")} style={{ background: colors[i], flex: v }} />
                ))}
              </div>
              <small>{counts.map((v, i) => levels[i] + ' ' + v).join(' · ')}</small>
            </div>
          )
        })}
      </section>
    </div>
  )
}

function Scores({ papers, view, goal, m }) {
  const tr = useI18n()
  if (!papers.length)
    return (
      <section className="rep-full">
        <h2>{tr("测试成绩走势")}</h2>
        <small>{tr("交卷后可查看成绩走势并逐题复盘。")}</small>
      </section>
    )
  const x = (i) => (papers.length === 1 ? 180 : 20 + (i * 320) / (papers.length - 1)),
    y = (v) => 134 - v * 1.12
  const points = (fn) => papers.map((p, i) => x(i) + ',' + y(fn(p))).join(' ')
  return (
    <section className="rep-full">
      <h2>
        {tr("测试成绩走势")}<small>最近 {papers.length} {tr("次")}</small>
      </h2>
      <div className="rep-legend">
        <Dot color={ink} />
        {tr("得分率")}
        <Dot color="var(--ok)" />
        {tr("及格线")}
        <Dot color="var(--warn)" />
        目标 {goal}%
      </div>
      <svg viewBox="0 0 360 157" className="rep-scores">
        <polyline points={points((p) => p.rate * m.progress())} stroke={ink} fill="none" strokeWidth="2" />
        <path d={'M10 ' + y(goal) + 'H350'} stroke="var(--warn)" strokeDasharray="4 3" />
        <path
          d={'M10 ' + y(papers[0].pass) + ' L' + points((p) => p.pass) + ' H350'}
          stroke="var(--ok)"
          fill="none"
          strokeDasharray="4 3"
        />
        {papers.map((p, i) => (
          <g
            key={i}
            tabIndex="0"
            role="button"
            aria-label={'复盘第' + (i + 1) + tr("次测试") + p.rate + '%'}
            onClick={() => view(p.report)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') view(p.report)
            }}
          >
            <circle cx={x(i)} cy={y(p.rate * m.progress())} r="4" fill={ink} />
            <circle cx={x(i)} cy={y(p.rate * m.progress())} r="10" fill="transparent" />
          </g>
        ))}
        {papers.map((p, i) => (
          <g key={i}>
            {i % Math.ceil(papers.length / 7) === 0 && (
              <text x={x(i)} y="152">
                #{i + 1}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="rep-row rep-head">
        <span>{tr("日期")}</span>
        <span>{tr("题库")}</span>
        <span>{tr("得分")}</span>
        <span>{tr("状态")}</span>
        <span>{tr("用时")}</span>
        <span>{tr("复盘")}</span>
      </div>
      {papers
        .map((p, i) => (
          <button className="rep-row" key={i} onClick={() => view(p.report)}>
            <small>{new Date(p.report.date).toLocaleDateString()}</small>
            <b className="truncate">{p.report.title}</b>
            <strong>
              {+p.earned.toFixed(2)}/{+p.points.toFixed(2)}
            </strong>
            <span className={p.passed ? 'c-ok' : 'c-bad'}>{p.passed ? tr("及格") : tr("未及格")}</span>
            <small>{clockText(p.time)}</small>
            <span className="c-accent">{tr("复盘 ›")}</span>
          </button>
        ))
        .reverse()}
    </section>
  )
}

export default function LearningDashboard({
  tablet,
  files,
  records,
  reports,
  plans,
  threshold,
  active,
  onBack,
  toast,
  day,
  view,
}) {
  const tr = useI18n()
  const root = useRef(),
    body = useRef()
  const [wide, resize] = useState(false),
    [mode, setMode] = useState('all'),
    [open, menu] = useState(false)
  useLayoutEffect(() => {
    const ro = new ResizeObserver((entries) => resize(tablet || entries[0].contentRect.width >= 768))
    ro.observe(root.current)
    return () => ro.disconnect()
  }, [tablet])
  const s = useMemo(
    () => dashboard({ files, records, reports, scope:"all", mode, threshold }),
    [files, records, reports, mode, threshold, day],
  )
  const motion = useChartMotion(s, active),
    [capture, freeze] = useState(false),
    test = mode === 'test'
  const m = capture ? { progress: () => 1, count: (n) => n } : motion
  async function save() {
    menu(false)
    freeze(true)
    try {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const { toBlob } = await import('html-to-image')
      const el = body.current
      const blob = await toBlob(el, { pixelRatio: Math.min(2, 15000 / el.scrollHeight), skipFonts: true })
      if (!blob) throw Error()
      await saveFile(blob, 'pickQ-学习报表-' + day + '.png')
    } catch {
      toast('图片导出失败，可使用打印保存')
    } finally {
      freeze(false)
    }
  }
  return (
    <div ref={root} className={'rep-page h-full flex flex-col c-bg ' + (wide ? 'rep-wide' : '')}>
      <header className="c-surface flex items-center gap-2 p-3">
        <button aria-label={tr("返回")} onClick={onBack}>
          <ArrowLeft size={19} />
        </button>
        <b className="flex-1">{tr("学习报表")}</b>
        <ModeMenu mode={mode} change={setMode} />
        <button aria-label={tr("导出报表")} onClick={() => menu(true)}>
          <Download size={18} />
        </button>
      </header>
      <div className="rep-scroll overflow-auto flex-1">
        <main className="rep-grid c-bg" ref={body} key={mode}>
          <small className="rep-full">
            {tr("全部题库")} ·{' '}
            {test
              ? tr("测试 · 按试卷分值统计")
              : mode === 'all'
                ? tr("全部 · 普通已练题和测试卷各题等权统计")
                : tr("普通 · 正确率含未作答题目")}{' '}
            · {day}
          </small>
          <Gauge s={s} m={m} test={test} />
          <Trend data={s.history} wide={wide} test={test} m={m} />
          <Ability s={s} m={m} wide={wide} test={test} />
          {!test && <Activity wide={wide} s={s} m={m} />}
          {(test || (mode === 'all' && s.papers.length > 0)) && (
            <Scores papers={s.papers} view={view} goal={+plans.all?.goal || 90} m={m} />
          )}
        </main>
      </div>
      <Sheet open={open} onClose={() => menu(false)} title={tr("导出学习报表")}>
        <button className="pq-primary w-full" onClick={save}>
          {tr("保存为图片")}
        </button>
        <button
          className="mt-4 w-full"
          onClick={() => {
            menu(false)
            setTimeout(async()=>{
              try{
                if(android)await native.printReport()
                else window.print()
              }catch{
                toast('打印不可用，正在导出图片')
                await save()
              }
            },100)
          }}
        >
          {tr("打印报表")}
        </button>
      </Sheet>
    </div>
  )
}
