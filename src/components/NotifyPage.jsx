import { useI18n } from '../lib/i18n.js'
import {permit,isAndroid} from '../lib/reminders.js'
import { useMemo, useState } from 'react'
import { ArrowLeft, Bell, BellOff, BellRing } from 'lucide-react'
import { TimeWheel, Toggle } from './ui.jsx'

/* ---------- 密码锁式时间滚轮的取值 ---------- */
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

export default function NotifyPage({ prefs, setPrefs, onBack, onToast }) {
  const tr = useI18n()
  const [push, setPush] = useState(prefs.notifyEnabled ?? true)
  const [sound, setSound] = useState(prefs.notifySound ?? false)
  const [remind, setRemind] = useState(prefs.remindEnabled ?? true)

  const [hh, mm] = useMemo(() => {
    const raw = prefs.remindTime ?? '20:00'
    const [h, m] = String(raw).split(':')
    return [h?.padStart(2, '0') ?? '00', m?.padStart(2, '0') ?? '00']
  }, [prefs.remindTime])

  const setHour = (v) => setPrefs((p) => ({ ...p, remindTime: `${v}:${mm}` }))
  const setMin = (v) => setPrefs((p) => ({ ...p, remindTime: `${hh}:${v}` }))

  const Row = ({ icon: Icon, label, sub, right }) => (
    <div className="flex items-center gap-3 border-b c-line px-3.5 py-3 last:border-b-0">
      {Icon ? (
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg c-surface-2">
          <Icon size={14} className="c-text-2" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="t-sub block truncate">{tr(label)}</span>
        {sub ? (
          <span className="t-label c-text-3 mt-0.5 block truncate">{tr(sub)}</span>
        ) : null}
      </span>
      {right}
    </div>
  )

  return (
    <div className="relative flex h-full flex-col c-bg">
      <header className="z-20 flex h-12 shrink-0 items-center gap-1.5 border-b c-line bg-[var(--surface)] px-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={tr("返回")}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
        >
          <ArrowLeft size={18} strokeWidth={2.2} />
        </button>
        <span className="t-sub min-w-0 flex-1 truncate font-medium">{tr("通知")}</span>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-10">
        {/* ---------- 每日复习提醒（由「个性化」迁入） ---------- */}
        <h2 className="t-label c-text-3 mb-2 px-1 tracking-wide">{tr("每日复习提醒")}</h2>
        <section className="overflow-hidden rounded-2xl border c-line c-surface">
          <Row
            icon={BellRing}
            label="开启提醒"
            sub="到点提醒当天的待复习题目"
            right={
              <Toggle
                checked={remind}
                onChange={(v) => {
                  setRemind(v)
                  setPrefs((p) => ({ ...p, remindEnabled: v }))
                  onToast?.(v ? '已开启每日复习提醒' : '已关闭提醒')
                }}
                label="每日复习提醒"
              />
            }
          />
          <div
            className={`px-3.5 py-4 transition-opacity ${
              remind ? 'opacity-100' : 'pointer-events-none opacity-40'
            }`}
          >
            <div className="flex items-baseline justify-between t-sub mb-3">{tr("提醒频率")}<span className="c-accent">{tr("每天")}</span></div>
            <div className="flex items-baseline justify-between">
              <span className="t-sub">{tr("提醒时间")}</span>
              <span className="text-[22px] font-semibold leading-none tabular-nums c-accent">
                {hh}
                <span className="mx-0.5 c-text-3">：</span>
                {mm}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-center gap-3">
              <div className="w-[74px]">
                <TimeWheel
                  items={HOURS}
                  value={hh}
                  onChange={setHour}
                  ariaLabel="提醒小时"
                />
              </div>
              <span className="text-[20px] font-semibold c-text-3">：</span>
              <div className="w-[74px]">
                <TimeWheel
                  items={MINS}
                  value={mm}
                  onChange={setMin}
                  ariaLabel="提醒分钟"
                />
              </div>
            </div>

            <p className="t-label c-text-3 mt-2.5 leading-relaxed">
              {tr("上下滑动选择时间，格式 00：00（24 小时制，每天在该时间提醒一次）。")}
            </p>
          </div>
        </section>

        {isAndroid()&&<button className="pq-card mt-2 t-sub c-accent w-full" onClick={async()=>{
          try{
            const granted=await permit()
            if(granted)setPrefs(p=>({...p,notifyGrant:Date.now()}))
            onToast(granted?'已允许系统提醒':'请在系统设置中允许通知')
          }catch{onToast('请检查系统通知权限')}
        }}>{tr("授权安卓系统通知")}</button>}
        {/* ---------- 提醒方式 ---------- */}
        <h2 className="t-label c-text-3 mb-2 mt-6 px-1 tracking-wide">{tr("提醒方式")}</h2>
        <section className="overflow-hidden rounded-2xl border c-line c-surface">
          <Row
            icon={Bell}
            label="允许通知"
            sub="关闭后 App 不会推送任何提醒"
            right={
              <Toggle
                checked={push}
                onChange={(v) => {
                  if (v && !isAndroid() && window.Notification?.permission === 'default') {
                    Notification.requestPermission().then(result => {
                      if (result !== 'granted') onToast('未授权系统通知，仅在应用内提醒')
                    })
                  }
                  setPush(v)
                  setPrefs((p) => ({ ...p, notifyEnabled: v }))
                  onToast?.(v ? '已开启通知' : '已关闭全部通知')
                }}
                label="允许通知"
              />
            }
          />
          <Row
            icon={BellOff}
            label="提示音"
            sub="提醒到达时播放短促提示音"
            right={
              <Toggle
                checked={sound}
                onChange={(v) => {
                  setSound(v)
                  setPrefs((p) => ({ ...p, notifySound: v }))
                }}
                label="提示音"
              />
            }
          />
        </section>

        <p className="t-label c-text-3 mt-5 leading-relaxed">
           {isAndroid()?tr("安卓系统可能因省电策略延后提醒。"):tr("网页运行时每天提醒一次，关闭页面后无法提醒。")}
        </p>
      </div>
    </div>
  )
}
