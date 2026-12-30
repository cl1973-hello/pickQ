import { BookOpen, FileUp, KeyRound } from 'lucide-react'
import { Modal } from './ui.jsx'

/* 三步引导：配置密钥 → 导入题库 → 开始刷题 */
const STEPS = [
  {
    Icon: KeyRound,
    title: '配置 API Key（可选）',
    desc: '我的 → 模型，选择服务商，填写密钥并保存'
  },
  {
    Icon: FileUp,
    title: '导入题库',
    desc: '管理 → 选择文件导入，或拍照识题'
  },
  {
    Icon: BookOpen,
    title: '开始刷题',
    desc: '首页可练习、测试、背题或阅读批注'
  }
]

export default function FirstRunGuide({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="第一次使用 pick Q"
      subtitle="三步就能把资料变成能刷的题"
    >
      {/* 步骤列表 */}
      <ol className="mt-3 flex flex-col gap-2">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className="flex items-center gap-2.5 rounded-xl border c-line c-surface px-3 py-2.5"
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg c-surface-2">
              <s.Icon size={14} className="c-text-2" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="t-sub block truncate font-medium">
                {i + 1}. {s.title}
              </span>
              <span className="t-label c-text-3 mt-0.5 block leading-snug">
                {s.desc}
              </span>
            </span>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full rounded-xl c-accent-solid py-3 t-body font-medium"
      >
        我知道了
      </button>
      <p className="t-label c-text-3 mt-2.5 flex items-center justify-center gap-1.5">
        <BookOpen size={12} />
        该提示只在首次使用时出现
      </p>
    </Modal>
  )
}
