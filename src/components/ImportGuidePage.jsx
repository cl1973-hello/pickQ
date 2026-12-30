import {useContext} from "react"
import { LanguageContext, useI18n } from '../lib/i18n.js'
import { MAX_DECK_QUESTIONS } from '../lib/review.js'
import { useState } from 'react'
import { ArrowLeft, Copy, Files, Check } from 'lucide-react'
import { safeRatio } from '../lib/aiConvert.js'
const formats = ['TXT / Markdown 通用版', 'DOCX 试卷版', 'XLSX / CSV 表格版', '教材段落转题库版']
const types =
  '按单选题、多选题、判断题、填空题、简答题、计算题的顺序分组。单选用 A，多选用 AC 这样的连续字母，判断用正确或错误。填空题用 ____ 标出空位，多个答案按顺序用顿号隔开。简答题答案列出要点，计算题答案写最终结果和单位，过程写入解析。'
const layout =
  '每组用题型名称单独作标题。全卷连续编号，每题第一行写“1. 题干”。每个选项独占一行，形如“A. 选项内容”。选项后依次另起一行写“答案：…”和“解析：…”。'
function instruction(index, ratio) {
  const mode = [
    '请将我提供的试题整理成 UTF-8 纯文本或 Markdown，不使用表格或代码围栏。',
    '请按单栏 Word 试卷整理材料。题型标题使用标题样式，题干、选项、答案和解析分别使用独立段落。不要用高亮代替答案，不插入页眉、页码或浮动文本框。',
    '请输出 XLSX 或 UTF-8 CSV，第一行固定为“题号,题型,背景材料,题干,选项A,选项B,选项C,选项D,选项E,选项F,选项G,选项H,答案,解析”。每题一行，题型列填写完整题型名，按列填写选项正文，不适用的列留空。不要合并单元格或另加标题行。CSV 中含逗号、双引号或换行的单元格按 CSV 规范转义。',
    '请根据所给教材提取独立知识点，每个知识点出一道可独立作答的题目。按单选、多选、判断、填空、简答、计算约 ' +
      Object.values(safeRatio(ratio)).join(' : ') +
      ' 的比例分配。保留章节名，按章分别输出。避免重复设问，干扰项应合理，结论必须有原文依据。',
  ][index]
  return [
    mode,
    types,
    index === 2 ? '' : layout,
    index === 3
      ? '只使用材料中的事实。'
      : '保留原题文字、公式、数量、选项和答案。每道材料题均保留完整背景。去掉水印和口语批注。遇到缺失或矛盾的答案请留空，并在解析中说明需要核对的地方。',
    '每题解析只写一至两句核心考点，控制在 80 字以内。每个文件最多 ' + MAX_DECK_QUESTIONS + ' 题，超出时自动分卷。文件名按章节和卷次加 01_、02_ 等顺序前缀。仅输出整理后的文件或正文。',
  ]
    .filter(Boolean)
    .join('\n\n')
}
function englishInstruction(index, ratio) {
  const format = [
    'Format the paper as UTF-8 text or Markdown, without tables or code fences.',
    'Use a single-column Word document with headings for question types. Use separate paragraphs for each question, option, answer and explanation. Avoid headers, footers and floating text boxes.',
    'Use XLSX or UTF-8 CSV. Keep this exact header row for import: 题号,题型,背景材料,题干,选项A,选项B,选项C,选项D,选项E,选项F,选项G,选项H,答案,解析. Use one row per question, no merged cells. Leave unused fields blank and escape CSV fields.',
    'Generate independent questions from the supplied text. Use only facts supported by the text, keep chapter titles and use this target mix in the type order below: '+Object.values(safeRatio(ratio)).join(' : ')+'.'
  ][index]
  return [
    format,
    'Group by single choice, multiple choice, true/false, fill-in, short answer and calculation. Keep these exact labels for import: 单选题, 多选题, 判断题, 填空题, 简答题, 计算题. Use A or AC for choices, 正确 or 错误 for true/false and ____ for blanks. Separate multiple blanks with 、. Put calculation steps in the explanation and the final result with units in the answer.',
    index===2 ? '' : 'Number questions continuously with “1. ” and put options on separate lines starting with “A. ”. Put answers and explanations on separate lines beginning with 答案： and 解析：.',
    index===3 ? '' : 'Keep the original wording, formulas, options, answers and full passages. Leave missing or conflicting answers blank and note them for review.',
    'Limit each explanation to 80 characters. Split files at '+MAX_DECK_QUESTIONS+' questions. Prefix filenames with 01_, 02_ in chapter order. Return only the prepared files or text.'
  ].filter(Boolean).join('\n\n')
}
export default function ImportGuidePage({ onBack, onToast, ratio }) {
  const tr = useI18n()
  const [tab, select] = useState(0),
    [copied, set] = useState(false)
  const lang = useContext(LanguageContext)
  const text = lang === 'en' ? englishInstruction(tab, ratio) : instruction(tab, ratio)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      set(true)
      onToast('已复制')
    } catch {
      onToast('无法访问剪贴板，请长按下方提示词复制')
    }
  }
  return (
    <div className="flex flex-col h-full c-bg">
      <header className="reading-toolbar">
        <button aria-label={tr("返回")} onClick={onBack} className="p-2">
          <ArrowLeft size={18} />
        </button>
        <h1 className="t-body font-semibold">{tr("导入标准")}</h1>
      </header>
      <main className="flex-1 overflow-auto px-5 py-4 pb-16">
        <div className="max-w-2xl mx-auto">
          <h2 className="t-title font-semibold">{tr("先整理，再导入")}</h2>
          <p className="mt-2 t-sub c-text-2 leading-relaxed">
            {tr('选择文件格式，把提示词和已去除个人信息的材料交给你使用的 AI。核对整理结果后，回到「管理」导入文件，减少错题和漏题。')}
          </p>
          <div className="c-accent-bg rounded-2xl p-4 mt-4 t-sub">
            <div className="c-accent font-medium flex items-center gap-2">
              <Files size={16} />
              {tr("多文件按顺序命名")}
            </div>
            <p className="mt-2 leading-relaxed">
              {tr('建议在文件名前加两位序号，例如 01_第一章_总论.txt、02_第二章_需求分析.txt，方便按章入库。')}
            </p>
          </div>
          <div role="tablist" aria-label={tr("文件格式")} className="grid grid-cols-2 gap-2 mt-5">
            {formats.map((name, i) => (
              <button
                role="tab"
                aria-selected={tab === i}
                className={
                  'rounded-xl py-3 px-1 t-label ' + (tab === i ? 'c-accent-solid' : 'c-surface border c-line')
                }
                key={name}
                onClick={() => {
                  select(i)
                  set(false)
                }}
              >
                {tr(name)}
              </button>
            ))}
          </div>
          <section role="tabpanel" className="mt-3 c-surface rounded-2xl border c-line p-4">
            <div className="flex justify-between items-center">
              <b className="t-sub">{tr("AI 整理提示词")}</b>
              <button className="flex items-center gap-1 c-accent t-sub p-2" onClick={copy}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? tr("已复制") : tr("复制")}
              </button>
            </div>
            <p className="select-text t-sub whitespace-pre-wrap leading-relaxed c-text-2 break-anywhere pt-3">
              {text}
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
