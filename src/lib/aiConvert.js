export const DEFAULT_RATIO = { single: 5, multi: 3, judge: 1, fill: 0, short: 1, calc: 0 }
export const RATIO_TYPES = { single: '单选题', multi: '多选题', judge: '判断题', fill: '填空题', short: '简答题', calc: '计算题' }
export const TYPE_ORDER = { 单选题: 1, 多选题: 2, 判断题: 3, 填空题: 4, 简答题: 5, 计算题: 6 }
export function safeRatio(value) {
  // Four-key preferences predate the independent fill and calculation weights.
  const upgraded = { fill: 0, calc: 0, ...value }
  const entries = Object.keys(DEFAULT_RATIO).map((k) => [k, upgraded[k]])
  return entries.every(([, v]) => Number.isInteger(v) && v >= 0 && v <= 20) && entries.some(([, v]) => v > 0)
    ? Object.fromEntries(entries)
    : { ...DEFAULT_RATIO }
}
export function sequenceFor(value) {
  const ratio = safeRatio(value)
  // Preserve the established distribution for short default runs.
  if (Object.keys(ratio).every((k) => ratio[k] === DEFAULT_RATIO[k]))
    return [
      '单选题',
      '多选题',
      '判断题',
      '单选题',
      '多选题',
      '单选题',
      '简答题',
      '单选题',
      '多选题',
      '单选题',
    ]
  const weights = Object.keys(ratio).flatMap((k) =>
    Array.from({ length: ratio[k] }, (_, i) => ({ label: RATIO_TYPES[k], index: (i + 0.5) / ratio[k] })),
  )
  return weights.sort((a, b) => a.index - b.index).map((x) => x.label)
}
export const sortGenerated = (items) =>
  [...items].sort((a, b) => (TYPE_ORDER[a.typeLabel] ?? 99) - (TYPE_ORDER[b.typeLabel] ?? 99))
const chapter = /^(?:第\s*[零〇一二三四五六七八九十百千万两\d]+\s*(?:章|单元)|Chapter\s+\d+\b).{0,80}$/i
export function splitByChapters(input) {
  const lines = (Array.isArray(input) ? input : [input])
    .flatMap((s) => s.split(/\r?\n/))
    .map((x) => x.trim())
    .filter(Boolean)
  const chapters = [],
    preamble = []
  for (const line of lines) {
    const title = line.replace(/^#{1,6}\s+/, '')
    if (chapter.test(title)) chapters.push({ title, paragraphs: [] })
    else (chapters.at(-1)?.paragraphs || preamble).push(line)
  }
  const filled = chapters.filter((c) => c.paragraphs.length)
  if (
    filled.length < 2 ||
    !filled.some((c) => Array.from(c.paragraphs.join('').replace(/\s/g, '')).length > 3000)
  )
    return null
  if (preamble.length) filled.unshift({ title: '前言', paragraphs: preamble })
  return filled
}
// Keep generated questions within the editor's stem limit even for unbroken chapter text.
export function chapterParagraphs(lines) {
  const blocks = []
  for (const line of lines.map(s=>s.trim()).filter(Boolean)) {
    const last=blocks.at(-1)
    const newPoint=/^(?:[•➢●]|[一二三四五六七八九十]+[、．]|\d+[.．、]|[（(]\d+[）)])/.test(line)
    const wrapped=last && !/[。！？?!；;.]$/.test(last)
    if (last && !chapter.test(line) && (last.length<36 || (wrapped && !newPoint) || (line.length<25 && last.length<180))) {
      const joiner = newPoint || chapter.test(last) ? '\n' : /[a-zA-Z]$/.test(last) && /^[a-zA-Z]/.test(line) ? ' ' : ''
      blocks[blocks.length-1]+=joiner+line
    } else blocks.push(line)
  }
  return blocks.flatMap((line) => {
    let rest = line
    const out = []
    while (rest.length > 360) {
      const prefix = rest.slice(0, Math.min(360,rest.length-30))
      let cut = Math.max(...['。', '！', '？', '；', '. '].map((mark) => prefix.lastIndexOf(mark))) + 1
      if (cut < 120) cut = Math.max(prefix.lastIndexOf('，'),prefix.lastIndexOf('\n'),prefix.lastIndexOf(' '))+1
      if (cut < 120) cut = prefix.length - Number(/[\uD800-\uDBFF]$/.test(prefix))
      out.push(rest.slice(0, cut))
      rest = rest.slice(cut)
    }
    if (rest) out.push(rest)
    return out
  })
}

// Numbered outlines and exam questions both start with numbers. Look for assessment evidence first.
export function studyNotes(text) {
  const lecture = (text.match(/^第\s*[一二三四五六七八九十百\d]+\s*章/gm)||[]).length>=2 &&
    (text.match(/考察知识点|重点掌握|学习目标|复习要求/g)||[]).length>=3
  if (/(?:正确|标准|参考)?答案[：:】]|^[【(（]?[A-H][.、．】）)]|(?:^|\s)A[.、．\s].+?\sB[.、．\s]|_{3,}|[（(]\s*[A-H√×]?\s*[）)]/m.test(text)) return false
  if (!lecture && /^(?:答[：:]|(?:[一二三四五六七八九十]+、)?(?:单项选择|多项选择|计算|简答|填空|判断|名词解释)题\s*$)/m.test(text))return false
  const outline=/知识点|考核要点|重点掌握|考核内容|复习重点|复习要求|重点知识|课程笔记|课堂笔记|讲义|学习目标/.test(text)
  const requests=(text.match(/^\s*(?:\d+[.、．])?\s*(?:请计算|试求|求解|试述|简述|论述|试分析)/gm)||[]).length
  const examples = lecture && requests*5 < (text.match(/重点掌握|考察知识点/g)||[]).length
  if ((requests>=2 && !examples) || /模拟试题|试题汇编|模拟卷|试卷真题/.test(text)) return false
  return outline || (!!splitByChapters(text) && !/^\d+[.、．].*[?？]$/m.test(text))
}
