import { useI18n } from '../lib/i18n.js'
import {playDialTick} from '../lib/feedback.js'
import { Formula } from './Formula.jsx'
import { createPortal } from 'react-dom'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Check,
  CircleCheck,
  CircleX,
  Info,
  TriangleAlert,
  Star,
  Signal,
  Wifi,
  BatteryFull,
} from 'lucide-react'

/* ---------- 假状态栏（仅用于原型观感） ---------- */
export function StatusBar() {
  return (
    <div className="relative z-20 flex h-11 shrink-0 items-end justify-between px-6 pb-1.5">
      <span className="t-label font-semibold tracking-tight c-text">9:41</span>
      <div className="absolute left-1/2 top-2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black/85 dark:bg-black" />
      <div className="flex items-center gap-1.5 c-text">
        <Signal size={13} strokeWidth={2.4} />
        <Wifi size={13} strokeWidth={2.4} />
        <BatteryFull size={15} strokeWidth={2.2} />
      </div>
    </div>
  )
}

/* ---------- 开关 ---------- */
export function Toggle({ checked, onChange, label }) {
  const tr = useI18n()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={tr(label)}
      onClick={() => onChange(!checked)}
      className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200 ${
        checked ? 'c-accent-solid' : 'c-surface-3'
      }`}
    >
      <span
        className={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

/* ---------- 轻量胶囊 ---------- */
export function Pill({ children, tone = 'neutral', className = '' }) {
  const tones = {
    neutral: 'c-surface-2 c-text-2',
    accent: 'c-accent-bg c-accent c-accent-line border',
    ok: 'c-ok-bg c-ok c-ok-line border',
    bad: 'c-bad-bg c-bad c-bad-line border',
    warn: 'c-warn-bg c-warn c-warn-line border',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-[3px] t-label font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

/* ---------- 细进度条 ---------- */
export function ThinProgress({ value, className = '' }) {
  return (
    <div className={`h-[5px] w-full overflow-hidden rounded-full c-surface-2 ${className}`}>
      <div
        className="h-full rounded-full c-accent-solid transition-[width] duration-500 ease-out"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  )
}

/* ---------- Toast ---------- */
export function Toast({ message, tone: explicit, visible, className = 'absolute inset-x-0 top-[66px]' }) {
  if (!visible) return null
  const tone =
    { success: 'ok', error: 'bad', warn: 'warn', info: 'accent' }[explicit] ||
    (/错误|失败|不一致|异常|不可用/.test(message)
      ? 'bad'
      : /请|不能|没有|未设置/.test(message)
        ? 'warn'
        : /已|成功|正确/.test(message)
          ? 'ok'
          : 'accent')
  const Icon =
    tone === 'bad'
      ? CircleX
      : tone === 'warn'
        ? TriangleAlert
        : /保存|收藏/.test(message)
          ? Star
          : tone === 'ok'
            ? CircleCheck
            : Info
  return (
    <div
      className={'pointer-events-none z-[100] flex justify-center px-6 ' + className}
      role="status"
      aria-live="polite"
    >
      <div
        key={message}
        className="pq-toast t-sub"
        style={{ '--tone': 'var(--' + (Icon === Star ? 'accent' : tone) + ')' }}
      >
        <Icon size={18} className="shrink-0" />
        {message}
      </div>
    </div>
  )
}

export function HoldConfirm({ children, onConfirm }) {
  const tr = useI18n()
  const timer = useRef(null)
  const [active, set] = useState(false)
  function cancel() {
    clearTimeout(timer.current)
    timer.current = null
    set(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  function start() {
    if (timer.current) return
    set(true)
    timer.current = setTimeout(() => {
      cancel()
      onConfirm()
    }, 900)
  }
  return (
    <button
      type="button"
      className="pq-hold flex-1 rounded-xl c-bad-bg c-bad p-3 t-sub"
      data-active={active}
      onPointerDown={(e) => {
        if (e.button === 0 && e.isPrimary) start()
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onBlur={cancel}
      onKeyDown={(e) => {
        if ([' ', 'Enter'].includes(e.key) && !e.repeat) start()
      }}
      onKeyUp={cancel}
    >
      {active ? tr("松开取消") : tr("长按") + children}
    </button>
  )
}

/* ---------- 圆角图标按钮 ---------- */
export function IconButton({ children, onClick, active, label, className = '' }) {
  const tr = useI18n()
  return (
    <button
      type="button"
      aria-label={tr(label)}
      aria-pressed={active}
      title={tr(label)}
      onClick={onClick}
      className={`pq-action-btn grid h-9 w-9 place-items-center rounded-full transition-colors duration-150 ${
        active ? 'c-accent-bg c-accent' : 'c-text-2 hover:c-text'
      } ${className}`}
    >
      {children}
    </button>
  )
}

// Resolve the owning app after mount, including the separate full-screen reader.
function Overlay({onClose, className, children}) {
  const anchor=useRef(null)
  const layer=useRef(null)
  const [host,setHost]=useState(null)
  useLayoutEffect(()=>{
    setHost(anchor.current.closest('.pq-app') || document.body)
  },[])
  useLayoutEffect(()=>{
    if(!host)return
    const el=layer.current
    const viewport=window.visualViewport
    const resize=()=>{
      const frame=host===document.body?null:host.getBoundingClientRect()
      const x=viewport?.offsetLeft||0, y=viewport?.offsetTop||0
      const right=x+(viewport?.width||innerWidth), bottom=y+(viewport?.height||innerHeight)
      const left=Math.max(x,frame?.left??x), top=Math.max(y,frame?.top??y)
      Object.assign(el.style,{
        left:left+'px',top:top+'px',
        width:Math.max(0,Math.min(right,frame?.right??right)-left)+'px',
        height:Math.max(0,Math.min(bottom,frame?.bottom??bottom)-top)+'px'
      })
      const active=document.activeElement
      if(el.contains(active) && active.matches('input,textarea,select')){
        const box=active.getBoundingClientRect()
        if(box.top<top || box.bottom>top+el.clientHeight)active.scrollIntoView({block:'nearest'})
      }
    }
    resize()
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
    observer?.observe(host)
    window.addEventListener('resize',resize)
    viewport?.addEventListener('resize',resize)
    viewport?.addEventListener('scroll',resize)
    return ()=>{
      observer?.disconnect()
      window.removeEventListener('resize',resize)
      viewport?.removeEventListener('resize',resize)
      viewport?.removeEventListener('scroll',resize)
    }
  },[host])
  useEffect(()=>{
    if(!host)return
    const escape=e=>{
      if(e.key!=='Escape'||e.defaultPrevented||history.state?.viewer)return
      const layers=host.querySelectorAll('.pq-overlay')
      if(layers[layers.length-1]!==layer.current)return
      e.preventDefault()
      onClose?.()
    }
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[host,onClose])
  const tr=useI18n()
  return <>
    <span hidden ref={anchor}/>
    {host&&createPortal(
      <div ref={layer} className={'pq-overlay fixed inset-0 z-[60] flex c-text '+className}
        onClick={e=>e.stopPropagation()}>
        <button type="button" aria-label={tr("关闭")} onClick={onClose}
          className="absolute inset-0 w-full h-full bg-black/45 backdrop-blur-[2px]"/>
        {children}
      </div>,host)}
  </>
}

/* ---------- 底部抽屉（答题卡 / 错题本） ---------- */
export function Sheet({ left, open, onClose, title, subtitle, children, className = '' }) {
  const tr = useI18n()
  if (!open) return null
  return (
    <Overlay onClose={onClose} className="items-end">
      <div
        role="dialog" aria-modal="true" aria-label={tr(title)}
        className={
          left
            ? 'pq-drawer relative h-full w-[82%] max-w-[400px] c-surface px-4 py-6 overflow-y-auto rounded-r-3xl'
            : `sheet-up relative max-h-[82%] w-full overflow-y-auto c-surface rounded-t-3xl border-t c-line px-5 pt-4 pb-8 no-scrollbar ${className}`
        }
      >
        <div className="mx-auto mb-4 h-1 w-9 rounded-full c-surface-3" />
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="t-title font-semibold tracking-tight">{tr(title)}</h3>
            {subtitle ? <p className="t-label c-text-3 mt-1">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="t-label c-text-2 rounded-lg px-2 py-1 c-surface-2"
          >
            {tr("关闭")}
          </button>
        </div>
        {children}
      </div>
    </Overlay>
  )
}

/* ---------- 居中小窗（首次引导等） ---------- */
export function Modal({ open, onClose, title, subtitle, children, footer, className = '' }) {
  const tr = useI18n()
  if (!open) return null
  return (
    <Overlay onClose={onClose} className="items-center justify-center px-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr(title)}
        className={`app-pop relative w-full max-w-[330px] rounded-3xl border c-line c-surface p-5 shadow-xl ${className}`}
      >
        {title ? (
          <div className="text-center">
            <h3 className="t-title font-semibold tracking-tight">{tr(title)}</h3>
            {subtitle ? <p className="t-label c-text-3 mt-1.5 leading-relaxed">{subtitle}</p> : null}
          </div>
        ) : null}
        {children}
        {footer}
      </div>
    </Overlay>
  )
}

/* ---------- 段落文本（支持换行） ---------- */
export function Paragraphs({ text, className = '' }) {
  return (
    <div className={className}>
      <span className="whitespace-pre-wrap">
        <Formula text={text} />
      </span>
    </div>
  )
}

/* ---------- 分段控件（iOS 风格） ---------- */
export function Segmented({ options, value, onChange, className = '' }) {
  const tr = useI18n()
  return (
    <div
      className={`pq-segments flex rounded-xl c-surface-2 p-[3px] ${className}`}
      style={{
        '--count': options.length,
        '--index': Math.max(
          0,
          options.findIndex((o) => o.value === value),
        ),
      }}
      role="tablist"
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`t-label flex-1 whitespace-nowrap rounded-[9px] px-1.5 py-[7px] font-medium transition-all duration-200 ${
              on ? 'c-accent' : 'c-text-3'
            }`}
          >
            {tr(o.label)}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- 表单字段 ---------- */
export function Field({ label, hint, children }) {
  const tr = useI18n()
  return (
    <label className="block">
      <span className="t-label c-text-3">{tr(label)}</span>
      {children}
      {hint ? <span className="t-label c-text-3 mt-1.5 block">{tr(hint)}</span> : null}
    </label>
  )
}

/* ---------- 关键词高亮 ---------- */
export function Highlight({ text, query }) {
  const q = (query || '').trim()
  if (!q) return <>{text}</>
  const parts = String(text).split(new RegExp(`(${escapeRe(q)})`, 'gi'))
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="mark">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/* ---------- 密码锁式时间滚轮（小时 / 分钟） ---------- */
const WHEEL_ROW_H = 36
const WHEEL_VISIBLE = 5
const WHEEL_PAD = ((WHEEL_VISIBLE - 1) / 2) * WHEEL_ROW_H
const WHEEL_BOX_H = WHEEL_ROW_H * WHEEL_VISIBLE

export function TimeWheel({ items, value, onChange, ariaLabel }) {
  const tr = useI18n()
  const lastIdx = useRef(Math.max(0, items.indexOf(value)))
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const idx = Math.max(0, items.indexOf(value))
    el.scrollTop = idx * WHEEL_ROW_H
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleScroll = (e) => {
    const el = e.currentTarget
    const idx = Math.round(el.scrollTop / WHEEL_ROW_H)
    const clamped = Math.max(0, Math.min(items.length - 1, idx))
    if (clamped === lastIdx.current) return
    lastIdx.current = clamped
    playDialTick()
    onChange(items[clamped])
  }

  const pick = (i) => {
    const el = ref.current
    if (el) el.scrollTo({ top: i * WHEEL_ROW_H, behavior: 'smooth' })
  }

  return (
    <div
      className="relative overflow-hidden"
      style={{ height: WHEEL_BOX_H }}
      role="listbox"
      aria-label={tr(ariaLabel)}
    >
      {/* 选中高亮带 */}
      <span
        className="pointer-events-none absolute inset-x-0 z-0 rounded-xl border c-accent-line"
        style={{ top: WHEEL_PAD, height: WHEEL_ROW_H, backgroundColor: 'var(--accent-soft)' }}
      />
      <div
        ref={ref}
        onScroll={handleScroll}
        className="no-scrollbar relative z-10 h-full snap-y snap-mandatory overflow-y-auto"
        style={{ paddingTop: WHEEL_PAD, paddingBottom: WHEEL_PAD }}
      >
        {items.map((v, i) => {
          const active = v === value
          return (
            <button
              key={v}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => pick(i)}
              className="flex w-full snap-center items-center justify-center"
              style={{ height: WHEEL_ROW_H }}
            >
              <span
                className={`tabular-nums transition-all duration-150 ${
                  active ? 'text-[21px] font-semibold c-text' : 'text-[18px] font-normal c-text-3'
                }`}
              >
                {v}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
