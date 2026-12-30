import { toQuestion, validationError } from './questions.js'

export const shortName = (name) => Array.from(name).slice(0, 10).join('')
export const MAX_DECK_QUESTIONS = 300
export const isAbnormal = (flags) => !!flags && [...flags].some((flag) => flag !== '待校对')
export const abnormalCount = (issues) => [...issues.values()].filter(isAbnormal).length
export function planDecks(parts) {
  return parts.flatMap((part) => {
    const groups = new Map()
    for (const q of part.items) {
      const k = q.volumeTitle || ''
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k).push(q)
    }
    return [...groups].flatMap(([title, rows]) => {
      const count = Math.ceil(rows.length / MAX_DECK_QUESTIONS)
      return Array.from({ length: count }, (_, i) => ({
        name: (title || part.name) + (count > 1 ? ' (' + (i + 1) + ')' : ''),
        items: rows.slice(i * MAX_DECK_QUESTIONS, (i + 1) * MAX_DECK_QUESTIONS),
        split: count > 1,
      }))
    })
  })
}
export const batchSize = 500

export async function convertBatches(items, id, progress) {
  const questions = []
  let bytes = 2
  for (let i = 0; i < items.length; i += batchSize) {
    const part = items.slice(i, i + batchSize).map((q, j) => toQuestion(q, id, i + j))
    bytes += new Blob([JSON.stringify(part)]).size - 2 + Number(i > 0)
    questions.push(...part)
    progress(questions.length)
    if (questions.length < items.length) await new Promise((resolve) => setTimeout(resolve, 0))
  }
  return { importedQuestions: questions, size: (bytes / 1024).toFixed(1) + ' KB' }
}

export const cleanStem = (text) =>
  String(text ?? '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[ \t\u3000\u00a0]+/g, ' ')
    .trim()
const clean = cleanStem
function key(q, images, compareType = true) {
  const stem = clean(q.text ?? q.stem)
  if (!stem) return null
  const refs = (q.images || []).map((img) => {
    if (!images.has(img.src)) images.set(img.src, images.size)
    return images.get(img.src)
  })
  return JSON.stringify([
    compareType ? q.typeLabel : null,
    stem,
    clean(q.group_context),
    refs,
    ...(q.options || []).map((o) => clean(o.text)),
  ])
}
function answer(q) {
  const value = Array.isArray(q.answer) ? q.answer.join(q.typeLabel === '填空题' ? '、' : '') : q.answer
  return q.typeLabel === '多选题' ? Array.from(value).sort().join('') : clean(value)
}
export function uniqueQuestions(rows) {
  const seen = new Set(),
    images = new Map()
  return rows.filter((q) => {
    const signature = key(q, images) ?? q.id
    if (seen.has(signature)) return false
    seen.add(signature)
    return true
  })
}

export function inspectItems(list, files) {
  const seen = new Map(),
    images = new Map(),
    issues = new Map()
  const add = (it, flag) => {
    if (!issues.has(it)) issues.set(it, new Set())
    issues.get(it).add(flag)
  }
  // Index only incoming stems. Older decks already reside in the library.
  const stems = new Set(list.map((q) => clean(q.text)))
  for (const f of files)
    for (const q of f.importedQuestions || []) {
      if (!stems.has(clean(q.stem))) continue
      const k = key(q, images, false)
      if (k) seen.set(k, { answer: answer(q) })
    }
  for (const it of list) {
    const error = validationError(it, false)
    // A successful repair note describes past issues, e.g. “已清洗乱码”.
    const note = /^(?:AI 已修复|OCR \+ AI 已纠偏)：/.test(it.reviewNote) ? '' : it.reviewNote || ''
    if (it.text.length > 200) add(it, '题干字数大于 200 字')
    if (!it.text.trim()) add(it, '题干缺失')
    if (/选项和编号/.test(error)) add(it, '选项异常')
    if (it.typeLabel !== '简答题' && (!it.answer || /补充标准答案|补全填空答案/.test(error)))
      add(it, '缺答案')
    if (
      it.unreadable ||
      /乱码|题干可能有错漏|文字异常|无法提取|�|[\u0000-\u0008\u000e-\u001f]/.test(
        [it.text, it.answer, note, it.explanation, ...it.options.map((o) => o.text)].join(' '),
      )
    )
      add(it, '乱码')
    if (it.answerConflict || /冲突|不匹配|不一致/.test(error + note)) add(it, '答案冲突')
    const k = key(it, images, false)
    if (k && seen.has(k)) {
      add(it, '重复')
      const other = seen.get(k)
      if (other.answer && it.answer && other.answer !== answer(it)) {
        add(it, '答案冲突')
        if (other.item) add(other.item, '答案冲突')
      }
    } else if (k) seen.set(k, { item: it, answer: answer(it) })
    if ((it.needReview || error) && !issues.has(it)) add(it, '待校对')
  }
  return issues
}

export function reviewSummary(items, issues) {
  const counts = new Map()
  for (const item of items) {
    for (const label of issues.get(item) || []) counts.set(label, (counts.get(label) || 0) + 1)
  }
  return [...counts]
}

// The three smart folders display one row per distinct question. Clear the
// same marker on all copies represented by that row, preserving their data.
export function removeFromCollection(state, source, selected, rows) {
  const marker = { 'fd-wrong': 'wrong', 'fd-vague': 'vague', 'fd-star': 'star' }[source]
  if (!marker) throw Error('无效的集合')
  const records = { ...state.records },
    starred = { ...state.starred }
  const images = new Map()
  const signatures = new Set(rows.filter((q) => selected.has(q.id)).map((q) => key(q, images) ?? q.id))
  for (const q of rows) {
    const r = records[q.id]
    if (marker === 'star' ? !starred[q.id] : r?.book !== marker) continue
    if (!signatures.has(key(q, images) ?? q.id)) continue
    if (marker === 'star') delete starred[q.id]
    else records[q.id] = { ...records[q.id], book: null }
  }
  return { ...state, records, starred, count: signatures.size }
}

const sequence=['single','multi','judge','fill','short','calc']
const labels=['单选题','多选题','判断题','填空题','简答题','计算题']
export function changeType(rows,id,patch){
  const rank=q=>q.typeLabel?labels.indexOf(q.typeLabel):sequence.indexOf(q.type)
  const old=rows.find(q=>q.id===id)
  if(!old)return rows
  const next={...old,...patch}
  if(rank(old)===rank(next))return rows.map(q=>q===old?next:q)
  const same=q=>q.deckId===old.deckId&&q.volumeTitle===old.volumeTitle
  const group=rows.filter(q=>same(q)&&q!==old).concat(next).sort((a,b)=>rank(a)-rank(b))
  let i=0
  return rows.map(q=>same(q)?{...group[i],deckIndex:i,number:++i}:q)
}
