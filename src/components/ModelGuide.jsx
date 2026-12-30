import { useI18n } from '../lib/i18n.js'
import { useState } from 'react'
import { Bot, CircleAlert, KeyRound, X } from 'lucide-react'

/* ---------------------------------------------------------------------------
 * 模型配置提示
 * ------------------------------------------------------------------------- */
export function ModelGuideTip() {
  const tr = useI18n()
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="配置说明"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
      >
        <CircleAlert size={17} strokeWidth={2.1} />
      </button>

      {open ? (
        <>
          {/* 遮罩：点击空白处关闭 */}
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div className="absolute right-0 top-11 z-50 w-[276px] rounded-2xl border c-line c-surface p-3.5 shadow-xl">
            <div className="flex items-start gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg c-accent-bg">
                <Bot size={14} className="c-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-sub font-semibold">怎么用</p>
                <p className="t-label c-text-3 mt-0.5 leading-relaxed">
                  配置后可识图、拆题和创题。
                </p>
              </div>
              <button
                type="button"
                aria-label={tr("关闭")}
                onClick={() => setOpen(false)}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-lg c-text-3 hover:c-surface-2"
              >
                <X size={13} />
              </button>
            </div>

            <div className="mt-2.5 flex flex-col gap-2">
              {/* DeepSeek 模型 */}
              <div className="rounded-xl border c-accent-line c-accent-bg px-3 py-2.5">
                <p className="t-sub flex items-center gap-1.5 font-medium">
                  <KeyRound size={12} className="c-accent" />
                  选择服务商
                </p>
                <p className="t-label c-text-2 mt-1">在服务商的开放平台创建 API Key。</p>
              </div>
              <div className="rounded-xl border c-line c-surface px-3 py-2.5">
                <p className="t-sub font-medium">填写密钥并保存</p>
                <p className="t-label c-text-2 mt-1">选择模型，测试连接后保存配置。调用可能产生费用。</p>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
