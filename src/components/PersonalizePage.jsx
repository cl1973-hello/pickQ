import { useI18n } from '../lib/i18n.js'
import {safeRatio,RATIO_TYPES,DEFAULT_RATIO} from '../lib/aiConvert.js'
import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Film, Volume2, Vibrate,
  Moon,
  Palette,
  Shuffle,
  Type,
  Zap,
  Timer,
  Layers,
  Target,
  LayoutList,
} from 'lucide-react'
import { Segmented, Toggle } from './ui.jsx'
import { themes, themeId } from '../lib/themes.js'

function Row({ icon: Icon, label, group = 'answer', children }) {
  const tr = useI18n()
  return (
    <div className="setting-row">
      <span className="setting-icon" data-group={group}>
        <Icon size={16} />
      </span>
      <span className="flex-1">{tr(label)}</span>
      {children}
    </div>
  )
}
export default function PersonalizePage({ prefs, setPrefs, onBack }) {
  const tr = useI18n()
  const [expanded, setExpanded] = useState(false)
  const set = (key, value) => setPrefs((p) => ({ ...p, [key]: value }))
  const ratio=safeRatio(prefs.aiRatio)
  const theme = themeId(prefs.accent)
  return (
    <div className="relative flex h-full flex-col c-bg">
      <header className="reading-toolbar">
        <button className="pq-action-btn" aria-label={tr("返回")} title={tr("返回")} onClick={onBack}>
          <ArrowLeft size={18} />
        </button>
        <h1 className="t-sub font-medium">{tr("个性化")}</h1>
      </header>
      <div className="overflow-y-auto px-5 py-4 max-w-2xl w-full mx-auto">
        <h2 className="t-label c-text-3 mb-2">{tr("显示")}</h2>
        <section className="setting-list">
          <Row icon={Palette} label="主题" group="look">
            <button className="status-chip" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {tr(themes[theme])} · {prefs.dark ? (prefs.oled ? tr("纯黑") : tr("深色")) : tr("浅色")}{' '}
              <ChevronDown size={13} />
            </button>
          </Row>
          {expanded && (
            <div className="theme-grid">
              {Object.entries(themes).map(([id, label]) => (
                <button
                  key={id}
                  data-accent={id}
                  className={'theme-preview ' + (prefs.dark ? 'dark' : '')}
                  aria-pressed={theme === id}
                  onClick={() => set('accent', id)}
                >
                  <span className="sample-paper">
                    <i />
                    <i />
                  </span>
                  <span>{tr(label)}</span>
                  {theme === id && <Check size={13} />}
                </button>
              ))}
            </div>
          )}
          <Row icon={Moon} label="明暗" group="look">
            <Segmented
              value={prefs.themeMode}
              options={[
                { value: 'light', label: '浅色' },
                { value: 'dark', label: '深色' },
                { value: 'system', label: '系统' },
              ]}
              onChange={v=>set('themeMode',v)}
            />
          </Row>
          <Row icon={Type} label="字体" group="look">
            <Segmented value={prefs.font} options={Object.entries({system:'系统',serif:'宋体'}).map(([value,label])=>({value,label}))} onChange={v=>set('font',v)}/>
          </Row>
          <Row icon={Type} label="字号" group="look">
            <Segmented
              value={prefs.scale}
              options={[
                { value: 'md', label: '标准' },
                { value: 'lg', label: '大字' },
              ]}
              onChange={(v) => set('scale', v)}
            />
          </Row>
          {[
            [LayoutList, 'dense', '紧凑排版'],
            [Film, 'animations', '页面动画'],
            [Volume2, 'keySound', '点击音效'],
            [Vibrate, 'vibration', '震动反馈'],
          ].map(([Icon, key, label]) => (
            <Row key={key} icon={Icon} label={tr(label)} group="look">
              <Toggle label={tr(label)} checked={!!prefs[key]} onChange={(v) => set(key, v)} />
            </Row>
          ))}
        </section>
        <h2 className="t-label c-text-3 mb-2 mt-6">{tr("答题")}</h2>
        <section className="setting-list">
          {[
            [Zap, 'instantJudge', '即点即判'],
            [Timer, 'autoNext', '自动切题'],
            [Layers, 'mix', '选项乱序'],
          ].map(([Icon, key, label]) => (
            <Row key={key} icon={Icon} label={tr(label)}>
              <Toggle label={tr(label)} checked={!!prefs[key]} onChange={(v) => set(key, v)} />
            </Row>
          ))}
          <Row icon={Target} label="掌握标准">
            <Segmented
              options={[1, 2, 3].map((n) => ({ value: n, label: n + ' ' + tr(n===1?'一次':'次') }))}
              value={prefs.threshold}
              onChange={(v) => set('threshold', v)}
            />
          </Row>
          <Row icon={Shuffle} label="出题顺序">
            <Segmented
              options={[
                { value: 'seq', label: '顺序' },
                { value: 'random', label: '随机' },
              ]}
              value={prefs.order || 'seq'}
              onChange={(v) => set('order', v)}
            />
          </Row>
        </section>
        <div className="mt-6 mb-2 flex items-center justify-between t-label"><h2 className="c-text-3">{tr("AI 出题题型比例")}</h2><button className="c-accent" onClick={()=>set('aiRatio',DEFAULT_RATIO)}>{tr("恢复默认")}</button></div>
        <section className="rounded-2xl border c-line c-surface p-4">
         <div className="flex flex-wrap justify-between items-center gap-1"><b className="c-accent tabular-nums text-sm">{Object.values(ratio).join(' : ')}</b><span className="t-label c-text-3">{tr("至少保留一种题型")}</span></div>
         {Object.entries(RATIO_TYPES).map(([k,label])=><div key={k} className="flex items-center mt-3 gap-2 t-sub">
           <span className="flex-1">{tr(label)}</span>
           {[-1,1].map(n=><div key={n} className="flex items-center gap-2">
             {n===1&&<b className="w-6 text-center tabular-nums">{ratio[k]}</b>}
             <button className="w-9 h-9 rounded-xl c-accent-bg c-accent disabled:opacity-30" aria-label={(n===1?tr("增加"):tr("减少"))+tr(label)} disabled={n>0?ratio[k]>=20:!ratio[k]||Object.values(ratio).reduce((a,b)=>a+b)===1} onClick={()=>set('aiRatio',{...ratio,[k]:ratio[k]+n})}>{n===1?'＋':'−'}</button>
           </div>)}
         </div>)}
        </section>
      </div>
    </div>
  )
}
