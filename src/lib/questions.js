import { subjectOf } from './library.js'
const types = {
  单选题: 'single',
  判断题: 'judge',
  多选题: 'multi',
  填空题: 'fill',
  简答题: 'short',
  计算题: 'calc',
}
const choice = (label) => ['单选题', '多选题', '判断题'].includes(label)
const numbered = /^(?:第\s*|[(（])?\d+\s*(?:题[：:.、]?|[.．、)）:：](?!\d))\s*/u
const labelPattern = /^[【[(（]?(单选|多选|简答|判断|填空|计算(?=题))(?:题)?[】\])）:：]?\s*/
const optionPattern = /^([A-Z])\s*[.．、:：)）](?![a-z]\.)\s*(.+)$/i

export function normalizeItem(raw, i = 0) {
  let text = String(raw.text ?? raw.stem ?? '').trim()
  let options = (Array.isArray(raw.options) ? raw.options : []).map((o, j) => ({
    key: String(o?.key || String.fromCharCode(65 + j))
      .trim()
      .toUpperCase(),
    text: String(typeof o === 'string' ? o.replace(optionPattern, '$2') : (o?.text ?? '')).trim(),
  }))
  let answer = (Array.isArray(raw.answer) ? raw.answer.join('、') : String(raw.answer ?? '')).trim()
  // Exported keys often repeat the selected option. Never trust a mismatched prefix.
  const keyed = answer.match(/^([A-H])[.．、]\s*(.+)$/)
  const same = s => s.normalize('NFKC').replace(/\s/g, '')
  if (keyed && options.some(o => o.key === keyed[1] && same(o.text) === same(keyed[2]))) answer = keyed[1]
  if (options.length) answer = answer.replace(/^([A-H、，, ]+)[。.]$/, '$1')
  const flags = []
  let conflict = !!raw.answerConflict
  const sorted = options.some((o, i) => i && o.key < options[i - 1].key)
  if (sorted) {
    options.sort((a, b) => a.key.localeCompare(b.key))
    flags.push('选项已按编号重排')
  }
  const canonical = (s) => {
    const v = s
      .normalize('NFKC')
      .toUpperCase()
      .replace(/[,，、\s]+/g, '')
    if (/^(正确|对|√|是|TRUE)$/.test(v)) return 'A'
    if (/^(错误|错|×|否|FALSE)$/.test(v)) return 'B'
    if (/^[A-H]+$/.test(v)) return [...v].sort().join('')
    return options.find((o) => o.text === s)?.key || v
  }
  function consider(value, source) {
    if (!value) return
    if (!answer) {
      answer = value
      if (source) flags.push(source)
    } else if (canonical(answer) !== canonical(value)) {
      conflict = true
      flags.push('答案冲突，另有候选 ' + value)
    }
  }
  const embedded = [
    ...text.matchAll(
      /[（(【\[]\s*([A-HＡ-Ｈ](?:[\s,，、]*[A-HＡ-Ｈ]){0,7}|正确|错误|对|错|√|×)\s*[)）】\]]|_{2,}\s*([A-H]+)\s*_{2,}|——\s*([A-H]+)\s*$/g,
    ),
  ]
  if (embedded.length === 1) {
    const [token, ...values] = embedded[0]
    const functionCall = /^[（(]/.test(token) && (/(?:[a-zA-Z]|秩|方差|概率|期望)\s*$/.test(text.slice(0, embedded[0].index)) ||
      /^\s*[=＝<>≤≥+\-*/×÷]/.test(text.slice(embedded[0].index+token.length)))
    const key = values
      .find(Boolean)
      .normalize('NFKC')
      .replace(/[,，、\s]/g, '')
    const valid = options.length >= 2 && [...key].every((k) => options.some((o) => o.key === k))
    const judge = /^(正确|错误|对|错|√|×)$/.test(key) && !options.length
    if (!functionCall && (valid || judge) && (!raw.typeLabel || choice(raw.typeLabel))) {
      consider(key)
      text = text.replace(token, '（　）')
    }
  }
  for (const extra of raw.otherAnswers || []) consider(extra)
  const markers = options.filter(
    (o) => /(?:[（(]正确答案[）)]|[√✓]|⟦高亮⟧)$/.test(o.text) && o.text.length > 1,
  )
  const highlighted = markers.filter((o) => o.text.endsWith('⟦高亮⟧'))
  for (const o of markers) o.text = o.text.replace(/\s*(?:[（(]正确答案[）)]|[√✓]|⟦高亮⟧)+$/, '').trim()
  if (markers.length && highlighted.length !== options.length)
    consider(markers.map((o) => o.key).join(''), highlighted.length ? '由选项格式推断' : '')
  const ref = String(raw.explanation || '').match(
    /(?:正确答案|答案应为|故选|应选)(?:是|为|[:：])?\s*([A-H](?:[、，, ]*[A-H])*)(?![A-Za-z])/,
  )
  if (options.length && ref) consider(ref[1].replace(/[、，, ]/g, ''), '由解析回填')
  if (options.length) answer = answer.normalize('NFKC')
  const keys = answer.toUpperCase().replace(/[,，、;；\s]+/g, '')
  const tf = /^(正确|错误|对|错|√|×|是|否|true|false)$/i.test(answer)
  const calculate = !options.length && /(?:^计算(?!机)|试计算|求解|试求|分别求|计算下列|计算出|求.{0,20}(?:值|率|多少|方程|积分|区间))/.test(text) &&
    /[\d=×÷%∫]/.test(text) && !/^(简述|说明|分析)/.test(text)
  const typeLabel =
    calculate && (!raw.typeLabel || raw.typeLabel === '填空题') ? '计算题' :
    !raw.typeLabel && options.length === 2 && /^(√×|正确错误|对错|TF)$/.test(options.map(o=>o.text).join('')) ? '判断题' :
    typeof raw.typeLabel === 'string' && Object.hasOwn(types, raw.typeLabel)
      ? raw.typeLabel
      : options.length
        ? keys.length > 1 && /^[A-Z]+$/.test(keys)
          ? '多选题'
          : '单选题'
        : tf
          ? '判断题'
          : /试计算|分别求|求解|计算(?!机)|求.*(?:值|率|多少)/.test(text) &&
              /[\d=×÷%]/.test(text) &&
              !/^(?:简述|说明|分析)/.test(text)
            ? '计算题'
            : /_{2,}/.test(text)
              ? '填空题'
              : '简答题'
  if (!options.length && !answer && /[（(]\s*[A-H]、[^）)]+[）)]/.test(text)) flags.push('括号内疑似答案，缺少备选项，请核对原文')
  if (typeLabel === '判断题') {
    if (!options.length)
      options = [
        { key: 'A', text: '正确' },
        { key: 'B', text: '错误' },
      ]
    if (/^[TF]$/.test(answer) && /^(√×|正确错误|对错)$/.test(options.map(o=>o.text).join(''))) {
      answer=answer==='T'?'A':'B'
      flags.push('判断题按 T/F 映射，请核对')
    }
    if (tf)
      answer =
        options.find((o) => o.text === answer)?.key || (/^(正确|对|√|是|true)$/i.test(answer) ? 'A' : 'B')
  }
  if (choice(typeLabel)) {
    if (![...keys].every((k) => options.some((o) => o.key === k)))
      answer = options.find((o) => o.text === answer)?.key || answer
    answer = answer.toUpperCase().replace(/[,，、;；\s]+/g, '')
  } else options = []
  const item = {
    originalNo: raw.originalNo,
    ...(raw.fromOcr===true?{fromOcr:true}:{}),
    ...(raw.sourcePage ? {sourcePage:raw.sourcePage} : {}),
    ...(raw.volumeTitle ? { volumeTitle: raw.volumeTitle } : {}),
    ...(raw.group_context ? { group_context: raw.group_context } : {}),
    chapter: raw.chapter,
    ...(Array.isArray(raw.tags) ? { tags: raw.tags } : {}),
    id: raw.id ?? 'parse-' + i,
    typeLabel,
    text,
    answer,
    options,
    explanation: String(raw.explanation ?? '').trim(),
    images: raw.images || [],
    unreadable: Boolean(raw.unreadable || !text),
  }
  item.reviewNote = [
    ...new Set([validationError(item), ...flags, String(raw.reviewNote || '')].filter(Boolean)),
  ].join('；')
  if (conflict) item.answerConflict = true
  item.needReview = !!(item.reviewNote || raw.needReview)
  return item
}

export function validationError(it, checkLength = true) {
  if (it.unreadable || !it.text.trim()) return '请补充题干'
  if (checkLength && it.text.length >= 500) return '题干需少于 500 字'
  if (it.typeLabel !== '简答题' && (!it.answer.trim() || it.answer === '待校对')) return '请补充标准答案'
  if (it.typeLabel === '填空题' && it.answer.split(/[;；、]/).some((x) => !x.trim())) return '请补全填空答案'
  if (!choice(it.typeLabel)) return ''
  const keys = new Set(it.options.map((o) => o.key))
  if (
    keys.size < 2 ||
    keys.size !== it.options.length ||
    it.options.some((o) => !o.text || !/^[A-Z]$/.test(o.key))
  )
    return '请检查选项和编号'
  if (
    [...it.answer].some((k) => !keys.has(k)) ||
    new Set(it.answer).size !== it.answer.length ||
    (it.typeLabel === '多选题' ? it.answer.length < 2 : it.answer.length !== 1)
  )
    return '答案与选项或题型不匹配'
  return ''
}

export function toQuestion(item, deckId, i) {
  const { typeLabel, text, options, answer, explanation, images } = item
  const type = types[typeLabel]
  const answers = choice(typeLabel)
    ? [...answer]
    : type === 'fill'
      ? answer.split(/[;；、]/).map((s) => s.trim())
      : [answer]
  return {
    id: deckId + '-' + i,
    deckId,
    type,
    typeLabel,
    stem: text,
    options,
    answer: answers,
    originalNo: item.originalNo || String(i + 1),
    ...(item.sourcePage ? {sourcePage:item.sourcePage} : {}),
    ...(item.chapter ? { chapter: item.chapter } : {}),
    subject: subjectOf([text, item.chapter, explanation].join(' ')),
    tags: item.tags || [],
    explanation,
    images,
    needReview: !!item.needReview,
    needs_review: !!item.needReview,
    ...(item.group_context ? { group_context: item.group_context } : {}),
    ...(item.reviewNote ? { review_reason: item.reviewNote } : {}),
    ...(item.answerConflict ? { answerConflict: true } : {}),
    ...(validationError(item, false) || item.answerConflict || /接下页缺失/.test(item.answer)
      ? { ungradable: true }
      : {}),
    ...(item.note ? { note: item.note } : {}),
    ...(type === 'fill' ? { accept: answers.map((s) => [s]) } : {}),
    ...(type === 'short' ? { model: answer } : {}),
  }
}

// Only use the lossless path for a single heading followed by structured rows.
// The first question may be unnumbered. Never discard text before question 1.
export function structuredItems(input) {
  const match = input.trim().match(/^(单选题|多选题|判断题|简答题|填空题|计算题)[ \t]*\r?\n+([\s\S]+)$/)
  if (!match) return null
  const [, typeLabel, body] = match
  const lines = body.split(/\r?\n/).map((line) => line.trim())
  const rows = []
  let row,
    field,
    gap = false
  for (const line of lines) {
    if (!line) {
      gap = true
      continue
    }
    const numberedLine = numbered.test(line)
    const answer = line.match(/^(标准答案|参考答案|答案|考点解析|解析)[:：]\s*(.*)$/)
    const option = line.match(optionPattern)
    if (!row || numberedLine) {
      row = {
        originalNo: line.match(numbered)?.[0].match(/\d+/)?.[0],
        typeLabel,
        text: line.replace(numbered, ''),
        options: [],
      }
      rows.push(row)
      field = 'text'
    } else if (answer) {
      field = answer[1].endsWith('解析') ? 'explanation' : 'answer'
      if (row[field] !== undefined) return null
      row[field] = answer[2]
    } else if (option && field !== 'explanation') {
      row.options.push({ key: option[1], text: option[2] })
      field = 'option'
    } else {
      if (gap || option || labelPattern.test(line)) return null
      if (field === 'option') row.options.at(-1).text += '\n' + line
      else row[field] += '\n' + line
    }
    gap = false
  }
  if (
    !rows.length ||
    rows.some(
      (r) =>
        (r.answer == null && r.explanation == null && !r.options.length) ||
        (['单选题', '多选题'].includes(typeLabel) && !r.options.length),
    )
  )
    return null
  return rows.map((r, i) => {
    const q = normalizeItem(r, i)
    const flags = [q.reviewNote]
    if (/[□〓◆※�]{2,}/.test(q.text)) flags.push('题干可能含乱码，请核对原文')
    if (!q.explanation) flags.push('原文缺少解析')
    q.reviewNote = flags.filter(Boolean).join('；')
    q.needReview = !!q.reviewNote
    return q
  })
}

// 单个括号可能是题干内答案。只有行首或后续存在成组选项时才切分。
export function extractOptions(line) {
  if (/^A[一-龥][^A-H]*[　 ]*B[一-龥][^A-H]*[　 ]*C[一-龥][^A-H]*[　 ]*D[一-龥]/.test(line))
    line=line.replace(/([A-D])(?=[一-龥])/g,' $1.').trim()
  if (/^\|\s*[A-H][.．、]/.test(line))
    line = line
      .replace(/^\||(?:\s*\|)+$/g, '')
      .replace(/\s*\|\s*(?=[A-H][.、．])/g, '   ')
      .trim()
  line = line.replace(/\s*│\s*(?=[A-H][.、．])/g, '   ')
  const bareLabels = /^[A-H]\s+/.test(line)
  if (/^[A-H]\s+(?!\s|[=+\-*/])/.test(line)) line = line[0] + '.' + line.slice(1)
  // Two unlabeled columns on one row, e.g. A int B float. Require consecutive keys.
  if (bareLabels && /^[A-G]\.\s/.test(line)) {
    let next = line.charCodeAt(0) + 1
    line = line.replace(/\s+([B-H])\s+(?=[^\s=+\-*/])/g, (m, key) => {
      if (key.charCodeAt(0) !== next) return m
      next++
      return ' ' + key + '. '
    })
  }
  if (/^A[.．、][\u4e00-\u9fa5].+B[\u4e00-\u9fa5].+C[\u4e00-\u9fa5].+D[\u4e00-\u9fa5]/.test(line)) {
    line = line.replace(/([B-H])(?=[\u4e00-\u9fa5])/g, ' $1. ')
  }
  if (/^A[.．、].+B.+C[.．、]/.test(line) && !/\sB[.．、]/.test(line)) {
    // Require the alternating delimiter pattern before splitting unmarked keys.
    line = line
      .replace(
        /^A[.．、](.+?)B(?![.．、])(.+?)C[.．、](.+?)D(?![.．、]|[A-Z](?!\())(.+)$/,
        'A.$1 B.$2 C.$3 D.$4',
      )
      .replace(/(\sD\..+?)E[.．、]/, '$1 E.')
  }
  const math = []
  for (const m of line.matchAll(/\b[A-Za-z]+\s*[（(][^()（）\n]*[）)]|\$\$.*?\$\$|\$[^$]*\$|\\\(.+?\\\)|\\\[.+?\\\]/g))
    math.push([m.index, m.index + m[0].length])
  let span = 0
  const tokens = [
    ...line.matchAll(
      /(?<![a-zA-Z.])(?:([A-H])[.．、:：)）](?![A-Za-z]\.)|[（(【\[]([A-H])[）)】\]])\s*(?=\S)/g,
    ),
  ]
    .filter((m) => {
      if (m.index && /^[A-H]\.[a-z]{2,}/.test(line.slice(m.index)) &&
          !/(?:^|\s)A\.[a-z]{2,}.*\sB\.[a-z]{2,}/.test(line)) return false
      while (math[span] && m.index >= math[span][1]) span++
      return !math[span] || m.index < math[span][0]
    })
    .filter(
      (m) => !/[=+\-*/$^]/.test(line[m.index + m[0].length]) || m.index === 0 || line[m.index - 1] === ' ',
    )
  if (!tokens.length) return line
  const first = tokens[0]
  if (first.index > 0) {
    const start = tokens.findIndex(
      (m, i) =>
        (m[1] || m[2]) === 'A' &&
        tokens[i + 1] &&
        !/^[？?。，,]/.test(line.slice(m.index + m[0].length)) &&
        (tokens[i + 1][1] || tokens[i + 1][2]) !== 'A',
    )
    if (start >= 0 && tokens[start + 1]) tokens.splice(0, start)
    else return line
    if (
      tokens.length < 2 ||
      tokens.some((m, i) => i && m.index === tokens[i - 1].index + tokens[i - 1][0].length)
    )
      return line
  }
  if (tokens.length === 1 && first[2] && /^[？?。，,]/.test(line.slice(first[0].length))) return line
  const prefix = line.slice(0, tokens[0].index).trim()
  return [
    prefix,
    ...tokens.map(
      (m, i) => (m[1] || m[2]) + '. ' + line.slice(m.index + m[0].length, tokens[i + 1]?.index).trim(),
    ),
  ]
    .filter(Boolean)
    .join('\n')
}
function cleanLine(line) {
  line = line
    .trim()
    .replace(
      /^#{1,6}\s+(?=(?:\d+|[一二三四五六七八九十]+[.、]|单选题|多选题|判断题|填空题|简答题|计算题))/,
      '',
    )
    .replace(/^\s*[-*]\s+(?=[A-H][.、(])/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
  if (/^#/.test(line)) return ''
  const fields = line
    .replace(/[（(](?:标准|参考)?答案[：:]([^()（）]+)[）)]\s*$/, '\n答案：$1')
    .replace(/【((?:标准|参考|正确)?答案|解析)】\s*[:：]?/g, '$1：')
    .replace(/(?:\bAns|(?<![回解作])答)\s*[:：]/gi, '答案：')
    .replace(/((?:标准|参考|正确)?答案|(?:考点)?解析)[:：]/g, '\n$1：')
    .split('\n')
  return fields
    .map((v) => v.trim())
    .filter(Boolean)
    .map((part) => {
      if (/^(?:考点)?解析：/.test(part)) return part
      if (/^(?:标准|参考|正确)?答案：/.test(part)) {
        const inline = part.match(
          /^((?:标准|参考|正确)?答案：\s*[A-H]+)\s+((?:A[.．、:：)）]|[（(【\[]A[）)】\]]).+)$/,
        )
        return inline ? inline[1] + '\n' + extractOptions(inline[2]) : part
      }
      return extractOptions(part)
    })
    .join('\n')
}

export function parseText(input) {
  const text = input
    .replace(/\r/g, '')
    .replace(/[\u200b\ufeff\u00ad]/g, '')
    .replace(/^\s*(?:第\s*\d+\s*页(?:\s*共\s*\d+\s*页)?|[-—]{2,}\s*\d+\s*[-—]{2,})\s*$/gm, '')
    .replace(/^(?:答桉|答安|标准答桉)(?=[:：])/gm, '答案')
    .replace(/^(?:解折|解柝|考点解折)(?=[:：])/gm, '解析')
    .trim()
  if (!text) throw new Error('没有可读取的文本')
  const cleaned = text.split('\n').map(cleanLine).join('\n').trim()
  const structured = structuredItems(cleaned)
  if (structured) return { items: structured, structured: true }
  const lines = cleaned
    .replace(/^#\s+.*$/gm, '')
    .split('\n')
    .map((s) =>
      s
        .trim()
        .replace(/^#{1,6}\s+|^[-*]\s+(?=[A-Z][.、])/g, '')
        .replace(/\*\*(标准答案|考点解析|答案|解析)\*\*/g, '$1'),
    )
  const hasNumbers = lines.some((s) => numbered.test(s))
  const hasFields = lines.some((s) =>
    /(?:【?(?:标准|参考|正确)?答案[:：】]|[A-Z][.、)）]|【?(?:单选|多选|简答|判断|填空|计算(?=题))题)/.test(
      s,
    ),
  )
  if (!hasNumbers && !hasFields && !lines.some((s) => /[?？]$/.test(s))) {
    return {
      paragraphs: text
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean),
    }
  }
  const items = []
  let row, field
  const begin = () => {
    row = { text: '', options: [], answer: '', explanation: '' }
    items.push(row)
    field = 'text'
  }
  for (let line of lines) {
    if (!line) continue
    const short = row?.typeLabel === '简答题' || /^(?:简述|试述|阐述|说明|解释|论述)/.test(row?.text || '')
    const subpoint = short && /^1[.．]\s*/.test(line) && row?.originalNo === '1' && /[。？?]$/.test(row.text)
    if (subpoint) row.inAnswerList = true
    const point =
      short &&
      row?.inAnswerList &&
      /^\d+[.．]\s*/.test(line) &&
      !/(?:简述|试述|阐述|说明|解释|论述)|[?？]$/.test(line)
    const start = numbered.test(line) && !point
    if (short && !start && (point || /^(?:①|概念[：:]|要点[：:]|特征[：:])/.test(line))) field = 'answer'
    if (
      !start &&
      row?.answer &&
      !hasNumbers &&
      !labelPattern.test(line) &&
      !/^【?(?:(?:考点|答案)?解析|(?:标准|参考|正确)?答案)/.test(line) &&
      /[？?]$/.test(line)
    )
      begin()
    if (!row && hasNumbers && !start) continue
    if (!start && row?.answer && /^(?:单选|多选|判断|填空|简答|计算)题(?:（.*）)?$/.test(line) && hasNumbers) continue
    if (start || !row || (row.answer && labelPattern.test(line))) begin()
    if (start) row.originalNo = line.match(numbered)[0].match(/\d+/)[0]
    if (start) line = line.replace(numbered, '')
    const label = line.match(labelPattern)
    if (label) {
      row.typeLabel = label[1] + '题'
      line = line.slice(label[0].length)
    }
    for (const part of [line]) {
      const match = part.match(
        /^【?((?:标准|参考|正确)?答案|(?:考点|答案)?解析)(?:】\s*[:：]?|[:：])\s*(.*)$/,
      )
      const opt = part.match(optionPattern)
      if (match) {
        field = match[1].endsWith('答案') ? 'answer' : 'explanation'
        if (field === 'answer' && row.answer) (row.otherAnswers ??= []).push(match[2])
        else row[field] = match[2]
      } else if (!start && opt && field !== 'explanation') {
        row.options.push({ key: opt[1], text: opt[2] })
        field = 'option'
      } else if (field === 'option') row.options.at(-1).text += '\n' + part
      else {
        if (!hasNumbers && !row.answer && /[？?]$/.test(row.text) && /[？?]$/.test(part)) begin()
        row[field] += (row[field] ? '\n' : '') + part
      }
    }
  }
  return { items: items.map(normalizeItem) }
}
