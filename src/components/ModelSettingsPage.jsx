import { textOnly } from '../lib/model.js'
import { useI18n } from '../lib/i18n.js'
import { chat } from '../lib/model.js'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  Plug,
  Sparkles,
  Zap
} from 'lucide-react'
import { Field, Sheet, Toggle } from './ui.jsx'
import { ModelGuideTip } from './ModelGuide.jsx'

import { PROVIDERS } from '../lib/providers.js'

export default function ModelSettingsPage({
  prefs,
  setPrefs,
  onBack,
  onToast
}) {
  const tr = useI18n()
  const [provider, setProvider] = useState(() => {
    const saved = prefs.apiProvider
    if (saved && PROVIDERS.some((p) => p.key === saved)) return saved
    const hit = PROVIDERS.find((p) => p.base && p.base === prefs.apiBase)
    return hit ? hit.key : 'custom'
  })
  const current = PROVIDERS.find(p=>p.key===provider)
  const [base, setBase] = useState(provider==='custom' ? prefs.apiBase || '' : current.base)
  const [key, setKey] = useState(provider==='custom' || current.base===prefs.apiBase ? prefs.apiKey || '' : '')
  const [model, setModel] = useState(() => provider==='custom' || current.models.includes(prefs.model)
    ? prefs.model || '' : current.models[0])
  const [vision,setVision] = useState(prefs.visionEnabled === true)
  const blocked = textOnly({apiProvider:provider, apiBase:base, model})
  const [showKey, setShowKey] = useState(false)
  const [modelSheet, setModelSheet] = useState(false)
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState(null)

  const enabled = !!prefs.aiEnabled

  const keyFilled = !!key.trim()
  const source = keyFilled
    ? {
        tag: 'API Key',
        detail: `${current.name} · ${model}`,
        tone: 'c-accent-bg c-accent',
      }
    : { tag: '未配置', detail: '请填写 API Key', tone: 'c-surface-2 c-text-3' }

  const pickProvider = (p) => {
    if (provider === p.key) return
    setKey('')
    setProvider(p.key)
    setResult(null)
    setVision(false)
    setBase(p.base)
    setModel(p.models[0] || '')
  }

  const probe = useRef(null)
  useEffect(() => {
    setResult(null)
    return () => probe.current?.abort()
  }, [base, key, model, provider, enabled])
  const testConnection = async () => {
    const controller = new AbortController()
    probe.current = controller
    setTesting(true)
    setResult(null)
    const started = performance.now()
    try {
      await chat({ aiEnabled: enabled, apiProvider: provider, apiBase: base, apiKey: key, model },
        'Reply with OK.', controller.signal, null, true)
      if (!controller.signal.aborted) setResult({ ok: true, ms: Math.round(performance.now() - started) })
    } catch (err) {
      if (!controller.signal.aborted) setResult({ ok: false, text: err.message })
    } finally {
      setTesting(false)
    }
  }

  const save = () => {
    if ((key.trim() || provider === 'custom') && (!base.trim() || !model.trim())) {
      return onToast('请填写接口地址和模型名称')
    }
    setPrefs((p) => ({
      ...p,
      visionEnabled:vision && !blocked,
      apiProvider: provider,
      apiBase: base.trim(),
      apiKey: key.trim(),
      model:model.trim()
    }))
    onToast?.('配置已保存')
    onBack()
  }

  return (
    <div className="relative flex h-full flex-col c-bg">
      <header className="z-20 flex h-12 shrink-0 items-center gap-2 border-b c-line bg-[var(--surface)] px-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={tr("返回")}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
        >
          <ArrowLeft size={18} strokeWidth={2.2} />
        </button>
        <h1 className="t-title min-w-0 flex-1 truncate font-semibold tracking-tight">
          {tr("模型")}
        </h1>
        {/* 右上角感叹号：配置说明提示 */}
        <ModelGuideTip />
      </header>
      <p className="text-center c-text-3 t-label pt-2">{tr("本机累计用量 ·")} {Number(localStorage.getItem('pickq-usage')||0).toLocaleString()} {tr("Tokens（按接口返回统计）")}</p>

      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-6">
        <label className="flex items-center gap-2 t-sub mb-3">
          <input type="checkbox" disabled={blocked} checked={vision && !blocked} onChange={e=>setVision(e.target.checked)}/>
          {tr("支持图片 / 视觉识题（VLM）")}
        </label>
        {blocked && <p className="t-label c-text-3 mb-3">{tr("纯文本模型仅接收文字，Android 可离线识图。")}</p>}
        {/* 开关：默认关闭 */}
        <section className="mt-3 rounded-2xl border c-line c-surface p-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl c-accent-bg">
              <Zap size={16} className="c-accent" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="t-sub font-semibold">{tr("启用 AI 模型")}</p>
              <p className="t-label c-text-3 mt-0.5 leading-relaxed">
                {tr("按需开启。关闭时导入与解析全部走本地逻辑。")}
              </p>
            </div>
            <Toggle
              checked={enabled}
              onChange={(v) => {
                setPrefs((p) => ({ ...p, aiEnabled: v }))
                onToast?.(v ? '已启用 AI 模型' : '已关闭，不会发起任何模型请求')
              }}
              label="启用 AI 模型"
            />
          </div>
        </section>

        <div
          className={`mt-4 flex flex-col gap-4 transition-opacity ${
            enabled ? '' : 'pointer-events-none opacity-45'
          }`}
        >
          {/* ---------- 模型服务商卡片 ---------- */}
          <div>
            <p className="t-body font-semibold">{tr("模型服务商")}</p>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {PROVIDERS.map((p) => {
                const active = provider === p.key
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => pickProvider(p)}
                    className={`relative flex flex-col items-center gap-2 rounded-2xl border px-1.5 py-4 transition-colors ${
                      active
                        ? 'border-[color:var(--accent)] c-accent-bg'
                        : 'c-line c-surface hover:c-surface-2'
                    }`}
                  >
                    {active ? (
                      <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full c-accent-solid">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    ) : null}
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-xl text-[13px] font-semibold ${
                        active ? 'c-accent-solid' : 'c-surface-2 c-text-2'
                      }`}
                    >
                      {p.mark}
                    </span>
                    <span className="flex flex-wrap items-center justify-center gap-1">
                      <span
                        className={`t-label font-medium ${
                          active ? 'c-accent' : 'c-text-2'
                        }`}
                      >
                        {p.name}
                      </span>
                      {p.vision ? (
                        <span className="rounded px-1 py-[1px] text-[10px] leading-none c-accent-bg c-accent">
                          {tr("视觉")}
                        </span>
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="t-label c-text-3 mt-2.5 truncate">
              {tr("已选")} {current.name} ·{' '}
              {provider === 'custom' ? tr("手动填写接口地址") : current.base}
            </p>

            <div className="mt-2.5 rounded-xl border c-line c-surface-2 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="c-accent shrink-0" />
                <span className="t-label c-text-3">{tr("当前模型来源")}</span>
                <span
                  className={`t-label ml-auto shrink-0 rounded-md px-1.5 py-[2px] font-medium ${source.tone}`}
                >
                  {source.tag}
                </span>
              </div>
              <p className="t-sub mt-1.5 truncate pl-[22px]">{source.detail}</p>
            </div>
          </div>

          {/* 自定义（OpenAI 兼容）时才需要手填地址 */}
          {provider === 'custom' ? (
            <Field
              label="Base URL"
              hint={tr("兼容 OpenAI 协议的接口地址，末尾无需加 /chat/completions")}
            >
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 c-text-3">
                  <Cpu size={15} />
                </span>
                <input
                  value={base}
                  onChange={(e) => {
                    setKey('')
                    setVision(false); setBase(e.target.value)
                    setResult(null)
                  }}
                  placeholder="https://api.deepseek.com/v1"
                  className="w-full rounded-xl border c-line c-surface py-3 pl-9 pr-3.5 t-sub outline-none focus:border-[color:var(--accent)]"
                />
              </div>
            </Field>
          ) : null}

          <Field
            label="API Key"
            hint={tr("密钥保存在本机，仅随请求发送至所选接口。在线 AI 会接收待处理材料，调用可能产生费用。")}
          >
            <div className="relative mt-1.5">
              <input
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="none"
                type={showKey ? 'text' : 'password'}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="sk-..."
                className="w-full rounded-xl border c-line c-surface px-3.5 py-3 t-sub pr-11 outline-none focus:border-[color:var(--accent)]"
              />
              <button
                type="button"
                aria-label={tr("显示或隐藏密钥")}
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 c-text-3"
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </Field>

          <Field label="默认清洗 / 拆题模型">
            <button
              type="button"
              onClick={() => setModelSheet(true)}
              className="mt-1.5 flex w-full items-center gap-2.5 rounded-xl border c-line c-surface px-3.5 py-3 text-left transition-colors hover:c-surface-2"
            >
              <Sparkles size={15} className="c-accent shrink-0" />
              <span className="t-sub min-w-0 flex-1 truncate">{model || tr("填写模型名称")}</span>
              <ChevronRight size={15} className="c-text-3 shrink-0" />
            </button>
          </Field>
        </div>

        {/* 测试连接 */}
        <div className="mt-6 rounded-2xl border c-line c-surface p-3.5">
          <div className="flex items-center gap-2">
            <Plug size={14} className="c-text-2" />
            <span className="t-sub font-medium">{tr("连接测试")}</span>
            {result ? (
              <span
                className={`t-label ml-auto font-medium ${result.ok ? 'c-ok' : 'c-bad'}`}
              >
                {result.ok ? `连通正常 · ${result.ms} ms` : result.text}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={testConnection}
            disabled={testing || !enabled}
            className="t-sub mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border c-line c-surface-2 py-2.5 font-medium transition-colors hover:c-surface-3 disabled:opacity-50"
          >
            {testing ? (
              <>
                <Loader2 size={14} className="spin-slow" />
                {tr("测试中…")}
              </>
            ) : (
              tr("测试连接")
            )}
          </button>
        </div>
      </div>

      <div className="z-20 shrink-0 border-t c-line c-surface px-5 pt-2.5 pb-7">
        <button
          type="button"
          onClick={save}
          disabled={!enabled}
          className="w-full rounded-xl c-accent-solid py-3.5 t-body font-medium transition-all active:scale-[0.985] disabled:opacity-45"
        >
          {tr("保存配置")}
        </button>
      </div>

      <Sheet
        open={modelSheet}
        onClose={() => setModelSheet(false)}
        title={tr("模型名称")}
        subtitle={tr("用于拆分题目、统一格式与补全解析")}
      >
        <ul className="overflow-hidden rounded-2xl border c-line">
          {provider==='custom' && <li className="p-3"><input value={model} aria-label={tr("自定义模型名称")} onChange={e => {setVision(false);setModel(e.target.value)}}
            className="w-full rounded-xl border c-line c-surface p-2 t-sub" placeholder={tr("填写模型名称")} /><button className="mt-2 w-full py-2 rounded-xl c-accent-solid t-sub" onClick={()=>setModelSheet(false)}>{tr("确定")}</button></li>}
          {current.models.map((m) => (
            <li key={m} className="border-b c-line last:border-b-0">
              <button
                type="button"
                onClick={() => {
                  setVision(false)
                  setModel(m)
                  setModelSheet(false)
                }}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
              >
                <Sparkles size={14} className="c-text-3" />
                <span className="t-sub flex-1">{m}</span>
                {model === m ? (
                  <span className="t-label c-accent font-medium">{tr("当前")}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  )
}
