import {android,native} from '../lib/native.js'
import { useI18n } from '../lib/i18n.js'
import Logs from './Logs.jsx'
import { useState } from 'react'
import {
  ArrowLeft,
  Bell,
  Check,ChevronRight,
  FileText,
  Info,
  Languages,
  Link2,
  Package,
  Share2
} from 'lucide-react'
import { appInfo } from '../data.js'
import { Sheet } from './ui.jsx'

const LANGUAGES = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' }
]

const SHARE_URL = import.meta.env.VITE_SHARE_URL || (import.meta.env.VITE_GITHUB_REPO
  ? 'https://github.com/' + import.meta.env.VITE_GITHUB_REPO
  : location.origin + location.pathname)


export default function SettingsPage({ files,
  prefs,
  setPrefs,
  onBack,
  onToast,
  onOpenAbout,
  onOpenNotify
}) {
  const tr = useI18n()
  const [langOpen, setLangOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)

  const [loading, setLoading] = useState(false)
  const langLabel =
    LANGUAGES.find((l) => l.value === prefs.language)?.label ?? '简体中文'

  const [copied,setCopied]=useState(false)
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL)
      setCopied(true);setTimeout(()=>setCopied(false),800)
      onToast?.('链接已复制')
    } catch {
      onToast?.('复制失败，请手动复制链接')
    }
  }

  const shareApk = async () => {
    if(loading)return
    if(!android)return onToast('请在 Android 客户端中使用')
    setLoading(true)
    try{await native.shareApk()}
    catch{onToast('无法分享安装包，请检查缓存空间或分享应用')}
    finally { setLoading(false) }
  }

  const Row = ({ icon: Icon, label, value, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b c-line px-3.5 py-3 text-left last:border-b-0 transition-colors hover:c-surface-2"
    >
      {Icon ? (
        <span className="setting-icon" data-group="system">
          <Icon size={15} />
        </span>
      ) : null}
      <span className="t-sub min-w-0 flex-1 truncate">{tr(label)}</span>
      {value ? (
        <span className="status-chip max-w-[130px] shrink-0 truncate">
          {tr(value)}
        </span>
      ) : null}
      <ChevronRight size={15} className="c-text-3 shrink-0" />
    </button>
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
        <span className="t-sub min-w-0 flex-1 truncate font-medium">{tr("设置")}</span>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-10">
        <Logs count={files.length} toast={onToast}/>
        <section className="overflow-hidden rounded-2xl border c-line c-surface">
          <Row
            icon={Info}
            label="关于"
            value={`v${appInfo.version}`}
            onClick={onOpenAbout}
          />
          <Row
            icon={Bell}
            label="通知"
            value={prefs.notifyEnabled ? '已开启' : '已关闭'}
            onClick={onOpenNotify}
          />
          <Row
            icon={Languages}
            label="语言"
            value={langLabel}
            onClick={() => setLangOpen(true)}
          />
          <Row icon={Package} label="分享安装包" value={loading ? tr("准备中…") : ""} onClick={shareApk}/>
          <Row
            icon={Share2}
            label="分享"
            onClick={() => setShareOpen(true)}
          />
        </section>

        <p className="t-label c-text-3 mt-5 leading-relaxed">
          {tr("pick Q · 版本")} {appInfo.version}（{appInfo.build} · {tr(appInfo.channel)}）
          <br />
          {tr("所有题库与设置仅保存在本机浏览器，不会上传服务器。")}
        </p>
      </div>

      <Sheet
        open={langOpen}
        onClose={() => setLangOpen(false)}
        title={tr("语言")}
        subtitle={tr("切换界面显示语言")}
      >
        <ul className="flex flex-col gap-2">
          {LANGUAGES.map((l) => (
            <li key={l.value}>
              <button
                type="button"
                onClick={() => {
                  setPrefs((p) => ({ ...p, language: l.value }))
                  setLangOpen(false)
                  onToast?.(l.value==="en"?"Switched to English":`已切换为${l.label}`)
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 t-sub ${
                  prefs.language === l.value
                    ? 'border-[color:var(--accent)] c-accent c-accent-bg'
                    : 'c-line c-surface'
                }`}
              >
                {tr(l.label)}
                {prefs.language === l.value ? (
                  <FileText size={15} className="c-accent" />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={tr("分享 pick Q")}
      >

        <div className="overflow-hidden rounded-2xl border c-line c-surface">
          <Row icon={copied?Check:Link2} label="复制链接" onClick={copyLink} />
        </div>
      </Sheet>
    </div>
  )
}
