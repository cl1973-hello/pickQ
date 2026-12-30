import { useI18n } from '../lib/i18n.js'
import { useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Info,
  MessageSquarePlus,
  RefreshCw,
  UserRound
} from 'lucide-react'
import { appInfo } from '../data.js'

import { repo as GITHUB_REPO, repoUrl, apiUrl } from '../lib/releases.js'

const DOC_URL = import.meta.env.VITE_DOC_URL?.trim() || repoUrl + '#readme'
const LICENSE_URL = repoUrl + '/blob/main/LICENSE'
const AUTHOR = 'cl1973-hello'
const AUTHOR_URL = `https://github.com/${AUTHOR}`

export default function AboutPage({ onBack, onToast, release }) {
  const tr = useI18n()
  const { checking, latest, error, checkUpdate } = release
  const version = error || (latest === null ? tr('暂无正式发布版本') : latest && '最新发布 ' + latest + ' · 当前 v' + appInfo.version)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [token,authorize]=useState('')
  const [body, setBody] = useState('')
  const [contact, setContact] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)

  /* Issue 标题由描述首行自动生成，用户只需写描述 */
  const autoTitle = (text) => {
    const first = String(text)
      .trim()
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean)
    if (!first) return 'App 意见反馈'
    return first.length > 40 ? `${first.slice(0, 40)}…` : first
  }

  /* 内嵌提交 GitHub Issue，不跳转离开 App */
  const submitIssue = async () => {
    if (!body.trim()) {
      setResult({ ok: false, text: '请填写问题描述' })
      return
    }
    const endpoint=import.meta.env.VITE_FEEDBACK_ENDPOINT
    if(!endpoint&&!/^[\w.-]+\/[\w.-]+$/.test(GITHUB_REPO))return setResult({ok:false,text:'项目尚未配置反馈仓库，可先复制反馈。'})
    if(!endpoint&&!token.trim())return setResult({ok:false,text:'请填写本次 GitHub 授权令牌'})
    setSending(true)
    setResult(null)
    const issueBody = [
      body.trim(),
      '',
      '---',
      '来自 pick Q App 内置反馈表单',
      contact.trim() ? `联系方式：${contact.trim()}` : '联系方式：未填写'
    ].join('\n')

    try {
      const res = await fetch(
        endpoint||apiUrl+'/issues',
        {
          method: 'POST',redirect:'error',
          headers: {
            ...(!endpoint?{Authorization:'Bearer '+token.trim()}:{}),
            'Content-Type': 'application/json',
            Accept: 'application/vnd.github+json'
          },
          body: JSON.stringify({
            title: autoTitle(body),
            body: issueBody
          })
        }
      )
      if (res.ok) {
        const data = await res.json()
        setResult({ ok: true, text: `已提交 Issue #${data.number}` })
        setBody('')
        setContact('')
        onToast?.('反馈已提交，感谢你的建议')
      } else {
        setResult({
          ok: false,
          text: `提交失败：服务器返回 ${res.status}，请核对仓库与授权，或复制反馈`
        })
      }
    } catch {
      setResult({
        ok: false,
        text: '提交失败：网络不可达，可复制内容后到 GitHub 提交'
      })
    } finally {
      authorize('')
      setSending(false)
    }
  }

  const copyIssue = async () => {
    const text = `${autoTitle(body)}\n\n${body}\n\n仓库：${GITHUB_REPO}`
    try {
      await navigator.clipboard.writeText(text)
      onToast?.('反馈内容已复制到剪贴板')
    } catch {
      onToast?.('复制失败，请手动选择文本')
    }
  }

  const Row = ({ icon: Icon, label, value, onClick, right }) => (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b c-line px-3.5 py-3 text-left last:border-b-0 transition-colors hover:c-surface-2"
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg c-surface-2">
        <Icon size={14} className="c-text-2" />
      </span>
      <span className="t-sub min-w-0 flex-1 truncate">{tr(label)}</span>
      {value ? (
        <span className="t-label c-text-3 max-w-[130px] shrink-0 truncate">
          {tr(value)}
        </span>
      ) : null}
      {right}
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
        <span className="t-sub min-w-0 flex-1 truncate font-medium">{tr("关于产品")}</span>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-10">
        {/* 品牌块 */}
        <section className="flex flex-col items-center rounded-2xl border c-line c-surface px-4 py-7 text-center">
          <span className="flex items-baseline">
            <span className="text-[26px] font-medium leading-none tracking-tight">
              pick
            </span>
            <span className="ml-[5px] text-[38px] font-bold leading-none c-accent">
              Q
            </span>
          </span>
          <p className="t-label c-text-3 mt-3.5 leading-relaxed">
            将知识转化成题库，将题库转化成知识
          </p>
          <span className="t-label c-text-3 mt-2 tabular-nums">
            版本 {appInfo.version} · {appInfo.build} · {appInfo.channel}
          </span>
        </section>

        {/* ---------- 作者 ---------- */}
        <h2 className="t-label c-text-3 mb-2 mt-6 px-1 tracking-wide">{tr("作者")}</h2>
        <section className="overflow-hidden rounded-2xl border c-line c-surface">
          <button
            type="button"
            onClick={() => {
              window.open(AUTHOR_URL, '_blank', 'noopener')
              onToast?.('已在浏览器打开作者 GitHub 主页')
            }}
            className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:c-surface-2"
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg c-surface-2">
              <UserRound size={14} className="c-text-2" />
            </span>
            <span className="t-sub min-w-0 flex-1 truncate">作者：{AUTHOR}</span>
            <ExternalLink size={13} className="c-text-3 shrink-0" />
          </button>
        </section>

        {/* ---------- 通用：更新 / 反馈 / 说明 ---------- */}
        <h2 className="t-label c-text-3 mb-2 mt-6 px-1 tracking-wide">{tr("通用")}</h2>
        <section className="overflow-hidden rounded-2xl border c-line c-surface">
          <Row
            icon={RefreshCw}
            label="检查更新"
            value={latest || undefined}
            onClick={checkUpdate}
            right={
              checking ? (
                <RefreshCw size={14} className="c-text-3 spin-slow" />
              ) : null
            }
          />
          <Row
            icon={MessageSquarePlus}
            label="意见反馈"
            value="提交至 GitHub Issue"
            onClick={() => {
              setResult(null)
              authorize('')
              setFeedbackOpen((v) => !v)
            }}
          />
          <Row
            icon={BookOpen}
            label="使用指南"
            value="GitHub 文档"
            onClick={() => {
              if(!/^https?:\/\//i.test(DOC_URL))return onToast('尚未配置使用指南，请设置 VITE_DOC_URL 或 GitHub 仓库')
              window.open(DOC_URL, '_blank', 'noopener')
              onToast?.('已在浏览器打开项目文档')
            }}
            right={<ExternalLink size={13} className="c-text-3 shrink-0" />}
          />
        </section>

        {version ? (
          <p className="t-label c-ok mt-3 flex items-center gap-1.5">
            <Check size={13} />
            {version}
          </p>
        ) : null}

        {/* ---------- 内嵌反馈表单 ---------- */}
        {feedbackOpen ? (
          <section className="mt-3 rounded-2xl border c-line c-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="t-body font-semibold">{tr("意见反馈")}</h2>
              <span className="t-label c-text-3 truncate">{GITHUB_REPO}</span>
            </div>


            <label className="mt-3 block">
              <span className="t-label c-text-3">{tr("问题描述")}</span>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={6}
                placeholder={tr("发生了什么？期望是什么？在哪个页面触发的？")}
                className="mt-1.5 w-full resize-none rounded-xl border c-line c-surface-2 px-3.5 py-2.5 t-sub leading-relaxed outline-none focus:border-[color:var(--accent)]"
              />
            </label>



            <label className="mt-3 block">
              <span className="t-label c-text-3">{tr("联系方式（选填）")}</span>
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder={tr("邮箱或微信，方便回访")}
                className="mt-1.5 w-full rounded-xl border c-line c-surface-2 px-3.5 py-2.5 t-sub outline-none focus:border-[color:var(--accent)]"
              />
            </label>

            {!import.meta.env.VITE_FEEDBACK_ENDPOINT && GITHUB_REPO && <label className="block t-label mt-3">GitHub 授权令牌（仅本次，需要 Issues 写权限）
              <input type="password" className="pq-input w-full mt-2" autoComplete="off" value={token} onChange={e=>authorize(e.target.value)}/>
            </label>}
            {result ? (
              <p
                className={`t-label mt-3 leading-relaxed ${
                  result.ok ? 'c-ok' : 'c-bad'
                }`}
              >
                {result.text}
              </p>
            ) : null}

            <div className="mt-3 flex gap-2.5">
              <button
                type="button"
                onClick={copyIssue}
                className="flex items-center gap-1.5 rounded-xl border c-line c-surface px-3.5 py-3 t-sub font-medium c-text-2"
              >
                <Copy size={14} />
                {tr("复制")}
              </button>
              <button
                type="button"
                onClick={submitIssue}
                disabled={sending}
                className="flex-1 rounded-xl c-accent-solid py-3 t-body font-medium disabled:opacity-60"
              >
                {sending ? tr("提交中…") : tr("提交 Issue")}
              </button>
            </div>
          </section>
        ) : null}

        <section className="mt-6 overflow-hidden rounded-2xl border c-line c-surface">
          <Row
            icon={Info}
            label="开源许可"
            value="MIT"
            right={<ExternalLink size={13} className="c-text-3 shrink-0" />}
            onClick={() => {
              window.open(LICENSE_URL, '_blank', 'noopener')
              onToast?.(tr('已在浏览器打开 MIT 开源许可'))
            }}
          />
        </section>

        <p className="t-label c-text-3 mt-6 text-center leading-relaxed">
          pickQ 来源期末考试题库复习
        </p>
      </div>
    </div>
  )
}
