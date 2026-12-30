import { useI18n } from '../lib/i18n.js'
import {themes,themeId} from '../lib/themes.js'
import {appInfo} from '../data.js'
import AccountCard from './AccountCard.jsx'
import { configured } from '../lib/model.js'
import {
  ChevronRight,
  Cpu,History,
  Database,
  FileCheck2,
  FileText,
  KeyRound,
  Sparkles,
  TrendingUp,
} from 'lucide-react'

export default function ProfilePage({guide,
  studyStats,history,setPrefs,visitCount,deckCount,
  prefs,
  onOpenDashboard,
  onOpenPersonalize,
  onOpenModel,
  onOpenData,
  onOpenSettings,
  onToast,
  wide = false
}) {
  const tr = useI18n()
  const Row = ({ icon: Icon, label, value, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[48px] w-full items-center gap-1.5 border-b c-line px-3.5 py-3 text-left last:border-b-0 transition-colors hover:c-surface-2"
    >
      <span className="setting-icon" data-group={label==='个性化'?'look':['数据','设置'].includes(label)?'system':'study'}>
        <Icon size={15} />
      </span>
      <span className="t-sub min-w-0 flex-1 truncate">{tr(label)}</span>
      {value ? (
        <span className="status-chip max-w-[43%] shrink-0 truncate">
          {tr(value)}
        </span>
      ) : null}
      <ChevronRight size={15} className="c-text-3 shrink-0" />
    </button>
  )

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar pb-[72px]">
        <header className="px-5 pt-2 pb-4">
          <h1 className="t-title font-semibold tracking-tight">{tr("我的")}</h1>
        </header>

        <main className={wide ? 'grid grid-cols-2 gap-x-6 px-5' : 'px-5'}>
          <div className="min-w-0">
          <AccountCard prefs={prefs} change={setPrefs} configure={onOpenModel} toast={onToast}/>
          <button type="button" onClick={onOpenDashboard}
            className={'w-full rounded-2xl border c-line c-surface p-4 text-left transition-colors hover:c-surface-2 mt-2.5 ' + (wide ? 'col-start-1 row-start-1 self-start' : '')}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="t-body font-semibold">{tr("学习仪表盘")}</h2>
              <span className="t-label c-accent flex items-center gap-1 font-medium">{tr("详情")}<ChevronRight size={13} /></span>
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div>
                <p className="t-label c-text-3">{tr("累计完成")}</p>
                <p className="mt-1 flex items-baseline gap-1">
                  <span className="text-[26px] font-semibold leading-none tabular-nums">
                    {studyStats.done.toLocaleString()}
                  </span>
                  <span className="t-label c-text-3">{tr("题")}</span>
                </p>
              </div>
              <div className="flex items-end gap-4">
                <div>
                  <p className="t-label c-text-3">{tr("完成率")}</p>
                  <p className="mt-1 text-[18px] font-semibold leading-none tabular-nums">
                    {studyStats.completion}%
                  </p>
                </div>
                <div>
                  <p className="t-label c-text-3 flex items-center gap-1">
                    <TrendingUp size={11} className="c-ok" />
                    {tr("正确率")}
                  </p>
                  <p className="mt-1 text-[18px] font-semibold leading-none tabular-nums">
                    {studyStats.accuracy}%
                  </p>
                </div>
              </div>
            </div>

            <p className="t-label c-text-3 mt-3 flex items-center gap-1.5">
              <FileText size={12} />
              {tr("近 7 天完成")}{' '}
              <span className="c-text font-medium tabular-nums">
                {studyStats.week.reduce((a, b) => a + b, 0)}
              </span>{' '}
              {tr("题 · 连续")} {studyStats.streak} {tr("天")}
            </p>
          </button>

          </div>
          {/* ---------- 卡片三：功能与设置 ---------- */}
          <div
            className={
              wide ? 'col-start-2 row-start-1 self-start' : ''
            }
          >
          <h2 className={`t-label c-text-3 mb-2 px-1 tracking-wide ${wide ? 'mt-0' : 'mt-6'}`}>
            {tr("常用功能")}
          </h2>
          <section className="overflow-hidden rounded-2xl border c-line c-surface">
            <Row icon={History} label="记录" value={visitCount+' '+tr('条')} onClick={history}/>
            <Row
              icon={Sparkles}
              label="个性化"
              value={tr(themes[themeId(prefs.accent)])+' · '+tr(prefs.dark?(prefs.oled?'纯黑':'深色'):'浅色')}
              onClick={onOpenPersonalize}
            />
            <Row
              icon={Cpu}
              label="模型"
              value={configured(prefs) ? prefs.model : '未配置'}
              onClick={onOpenModel}
            />
            <Row
              icon={KeyRound}
              label="数据"
              value={deckCount+' '+tr('个题库')}
              onClick={onOpenData}
            />
            <Row
              icon={Database}
              label="设置"
              value={'v'+appInfo.version}
              onClick={onOpenSettings}
            />
          </section>

          <section className="mt-2.5 rounded-2xl c-surface border c-line"><Row icon={FileCheck2} label="导入标准" onClick={guide}/></section>
          </div>

        </main>
        <p className="t-label c-text-3 mt-auto px-5 pb-4 pt-8 text-center">{tr("源于苦命大学生期末")}</p>
      </div>
    </div>
  )
}
