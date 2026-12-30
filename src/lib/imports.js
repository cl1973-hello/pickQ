import {tablePattern,cells} from './tables.js'
import { cleanPaper, chapterExercises, sectionedPaper, matrixRows } from './paper.js'
import { parseText, normalizeItem } from './questions.js'
const stemKey = /^(题干|题目|问题|题目内容|题干内容|问题描述|试题|试题内容|Question)$/i
const typeName = (s) => (/^(单选|多选|判断|填空|简答|计算)题?$/.test(s) ? s.replace(/题?$/, '题') : '')
const chapterHeading = /^(第[一二三四五六七八九十百\d]+[章节][^\n]{0,55}|章节[:：].+)$/
const typeHeading = /^(?:[一二三四五六七八九十]+[.、]\s*)?(单选|多选|判断|简答|填空|计算)题\s*$/
const no = /^(?:第\s*|[（(])?(\d+)\s*(?:题[：:.、]?|[.．、)）:：](?!\d))\s*/
export function table(rows, answersOnly = false) {
  const data = rows
    .filter((r) => r.some((v) => v != null && String(v).trim()))
    .map((r) => r.map((v) => String(v ?? '').trim()))
  const header = data.findIndex((row) =>
    row.some((v) => (answersOnly ? /^(题号|编号|序号)$/.test(v) : stemKey.test(v.replace(/\s/g, '')))),
  )
  if (header > 0) data.splice(0, header)
  const keys = data.shift()?.map((v) => v.replace(/\s/g, '')) || []
  const find = (r, regex) => r[keys.findIndex((k) => regex.test(k))] || ''
  if (!answersOnly && !keys.some((k) => stemKey.test(k)))
    throw Error('首行需要题干列，可附题号、章节、题型、A 至 H、答案、解析')
  return data.map((r, i) => {
    const options = keys.flatMap((k, j) => {
      const key = k.match(/^(?:选项|选|答案选项)?([A-H])(?:选项)?$/i)?.[1]
      return key && r[j] ? [{ key: key.toUpperCase(), text: r[j] }] : []
    })
    const row = {
      originalNo: find(r, /^(题号|编号|序号|题目编号|No\.?)$/) || String(i + 1),
      chapter: find(r, /^(章节|章|单元)$/),
      typeLabel: typeName(find(r, /^(题型|类型|试题类型)$/)),
      text: find(r, stemKey),
      answer: find(r, /^(标准|参考|正确)?答案$|^(?:正解|答案内容|Answer|正确选项)$/i),
      explanation: find(r, /^(答案|考点)?解析$|^(?:详解|说明|解答)$/),
      options,
    }
    const context = find(r, /^(背景材料|共用题干|材料|group_context)$/)
    if (context) {
      row.group_context = context
      row.text = context + '\n' + row.text
    } else if (/^【.*材料.*】.*\n/.test(row.text)) row.group_context = row.text.split('\n')[0]
    row.reviewNote = find(r, /^原卷备注$/)
    if (find(r, /待校对|需要复核/) === '是') row.reviewNote = find(r, /校对说明|原因/) || '原表标注待校对'
    if (row.options.length && row.options.length <= 2 && /选/.test(row.typeLabel))
      row.reviewNote ||= '请核对选项是否缺失'
    return answersOnly ? row : normalizeItem(row, i)
  })
}
export async function spreadsheet(file, answersOnly) {
  if (/\.csv$/i.test(file.name)) {
    const { default: csv } = await import('papaparse')
    const parsed = csv.parse(await file.text(), { skipEmptyLines: 'greedy' })
    if (parsed.errors.some((e) => e.type === 'Quotes')) throw Error('CSV 引号未闭合')
    return table(parsed.data, answersOnly)
  }
  const { default: readWorkbook } = await import('read-excel-file/universal-single-thread')
  const sheets = await readWorkbook(await file.arrayBuffer())
  const companion = sheets.find((s) => /答案/.test(s.sheet))
  if (answersOnly) return table((companion || sheets[0]).data, true)
  const items = table(sheets[0].data)
  if (!companion || companion === sheets[0]) return items
  const answers = table(companion.data, true)
  const notes = new Map(answers.map((a) => [a.originalNo, a.reviewNote]))
  return pairAnswers(items, answers).map((q) =>
    notes.get(q.originalNo) ? issue(q, notes.get(q.originalNo)) : q,
  )
}
export function answerRows(text) {
  const matrix = matrixRows(text)
  if (matrix.length && text.includes('|')) return matrix
  let chapter = '',
    typeLabel = ''
  const result = []
  let columns = null
  for (let line of text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())) {
    if (chapterHeading.test(line)) {
      chapter = line
      columns = null
      continue
    }
    const heading = line.match(typeHeading)
    if (heading) {
      typeLabel = heading[1] + '题'
      columns = null
      continue
    }
    const cells = line
      .replace(/^(题号|序号|答案|参考答案)[:：]?/, '')
      .trim()
      .split(/[\s|,，;；、]+/)
      .filter(Boolean)
    if (cells.length > 1 && cells.every((v) => /^\d+$/.test(v))) {
      columns = cells
      continue
    }
    if (columns && cells.length === columns.length && cells.every((v) => /^[A-H√×]+$/.test(v))) {
      cells.forEach((answer, i) => result.push({ chapter, typeLabel, originalNo: columns[i], answer }))
      columns = null
      continue
    }
    columns = null
    line = line.replace(/(\d+)\s*[-~—至]\s*(\d+)\s*[:：]?\s*([A-H√×]+)/g, (_, a, b, keys) => {
      if (+b - a + 1 !== keys.length) return ''
      return [...keys].map((key, i) => +a + i + '.' + key).join(' ')
    })
    line = line.replace(/^(?:参考|标准|正确)?答案[：:]?\s*/, '')
    for (const part of line.split(/[\s;；,，]+(?=第?\d+\s*(?:[.、:：)）题]|[A-H]))/)) {
      const m = part.match(/^第?(\d+)\s*(?:题|[.、:：)）．])?\s*(?:答案[:：]?)?\s*(.+)$/)
      if (m)
        result.push({
          chapter,
          typeLabel,
          originalNo: m[1],
          answer: m[2].trim().replace(/^([A-H]+)\/([A-H]+)$/, '$1$2'),
        })
    }
  }
  return result
}
function issue(q, msg) {
  return { ...q, needReview: true, reviewNote: [q.reviewNote, msg].filter(Boolean).join('；') }
}
export function pairAnswers(items, answers) {
  const byNumber = new Map(),
    matched = new Map()
  for (const a of answers) {
    const k = String(a.originalNo)
    if (!byNumber.has(k)) byNumber.set(k, [])
    byNumber.get(k).push(a)
  }
  const matches = items.map((q) => {
    const candidates = (byNumber.get(String(q.originalNo)) || []).filter(
      (a) =>
        (!a.chapter || !q.chapter || a.chapter === q.chapter) &&
        (!a.typeLabel || !q.typeLabel || a.typeLabel === q.typeLabel),
    )
    for (const a of candidates) matched.set(a, (matched.get(a) || 0) + 1)
    return candidates
  })
  return items.map((q, i) => {
    const [a, ...rest] = matches[i]
    if (!a) return q.answer || q.typeLabel === '简答题' ? q : issue(q, '未匹配到答案')
    if (rest.length || matched.get(a) > 1) return issue(q, '题号重复，答案匹配有冲突')
    const next = normalizeItem(
      {
        ...q,
        answer: a.answer,
        explanation: q.explanation || a.explanation,
        reviewNote: (q.reviewNote || '')
          .split('；')
          .filter((v) => v !== '请补充标准答案')
          .join('；'),
        needReview: false,
      },
      i,
    )
    if (
      q.answer &&
      (q.options.length
        ? [...next.answer].sort().join('') !== [...q.answer].sort().join('')
        : next.answer !== q.answer)
    )
      return issue({ ...q, suggestedAnswer: next.answer, answerConflict: true }, '原答案与答案文件冲突')
    return q.answer ? q : next
  })
}
// Preserve real numbers. Some exports have only a repeated stem/options/key layout.
function exportFields(text) {
  // Numbered course exports put scoring metadata between a stem and its
  // options. It looks like a fresh section heading to sectionedPaper.
  if (/^\d+[.．、]/m.test(text)) {
    text = text.replace(/^第[一二三四五六七八九十]+大题[ \t]+((?:单选|多选|判断|填空|简答|计算)题)$/gm, '$1')
    if (/^答案解释[:：]/m.test(text)) {
      text = text.replace(/^([一二三四五六七八九十]+、)\s*(单选|多选|判断)题（[^）\n]+）$/gm, '$1$2题')
        .replace(/^([一二三四五六七八九十]+、)不定项选择题（[^）\n]+）$/gm, '$1多项选择题')
    }
    text = text.replace(/^(?:单选|多选|判断)题[（(]\d+(?:\.\d+)?分[)）][（(]难易度[:：][^）)\n]+[)）]$/gm, '')
      .replace(/^答案解释[:：](.*)$/gm, (_, value) => value.trim() === '暂无' ? '' : '解析：' + value)
      .replace(/^(\d+[.．、]\s*)【题目】[ \t]*\n/gm, '$1')
    let judge = false
    text = text.split('\n').map((line, i, lines) => {
      const header = line.match(typeHeading)
      if (header) judge = header[1] === '判断'
      if (!judge) return line
      if (/^(A[.．]正确|B[.．]错误)$/.test(line) && no.test(lines[i-1]) && no.test(lines[i+1]))
        return '答案：' + line[0]
      if (!no.test(line) || (lines[i+1] && !no.test(lines[i+1]) && !typeHeading.test(lines[i+1]))) return line
      return line.replace(/([。！？])\s*(?:A[.．]?\s*正确|B[.．]?\s*错误|正确|错误)[，。]?[ \t]*$/, (suffix, end) =>
        end + '\n答案：' + (suffix.includes('正确') ? 'A' : 'B'))
    }).join('\n')
  }
  text = text.replace(/【([A-H])[.．、]】/g, '$1. ')
    .replace(/【((?:参考|正确|标准)?答案|解析)】\s*[:：]?/g, '\n$1：')
    .replace(/^【知识点】(.+)$/gm, '解析：知识点 $1')
    .replace(/^【题目】[ \t]*\n?/gm, '')
    .replace(/^([A-H])\s*[.．、]\s*(√|×)\s*$/gm, '$1. $2')
  text = text.replace(/^T[、.．]\s*√\s*\nF[、.．]\s*×\s*\n正确答案：\s*([TF])。?$/gm, (_, key) =>
    'A. 正确\nB. 错误\n答案：'+(key==='T'?'A':'B'))
  text=text.replace(/^([一二三四五六七八九十]+、\s*[单多]项选择)$/gm,'$1题')
  if (/^A[.．、]/m.test(text)&&/^D[.．、]/m.test(text))
    text=text.replace(/^([a-h])([.．、])(?=[\u4e00-\u9fff])/gm,(_,k,d)=>k.toUpperCase()+d)
  const lines = text.split('\n')
  if (!/^\d+[.．、]/m.test(text) && (text.match(/^答案：[A-H]+[ \t]*$/gm)||[]).length >= 2) {
    let start = 0, number = 0
    for (let i=0;i<lines.length;i++) lines[i]=lines[i].replace(/^([单多])项选择题$/, '$1选题')
    for (let i=0; i<lines.length; i++) {
      if (/^(?:.{1,70}复习题|(?:单项?选择?|多项?选择?|判断)题)$/.test(lines[i])) start=i+1
      if (!/^答案：[A-H]+\s*$/.test(lines[i])) continue
      while (start<i && !lines[start]) start++
      const block = lines.slice(start,i)
      if (block.some(l=>/^A[.．、\s]/.test(l)) && block.some(l=>/^B[.．、\s]/.test(l))) {
        lines[start] = (++number)+'. '+lines[start]
      }
      start=i+1
    }
  }
  text = lines.join('\n')
  if ((text.match(/^[.·]\s*[\u4e00-\u9fff].*[（(]/gm)||[]).length >= 4) {
    let number=0
    text=text.replace(/^[.·]\s*(?=[\u4e00-\u9fff])/gm,()=> (++number)+'. ')
  }
  return text
}

// Multi-paper collections reuse numbering. Match the answer heading to its own volume.
function mockPapers(text) {
  const title=/^(?:《[^》\n]+》课程)?模拟试题[（(]?([一二三四五六七八九十\d]+)[）)]?[ \t]*$/gm
  const starts=[...text.matchAll(title)]
  if (!starts.length || !/模拟试题.*参考答案/.test(text)) return
  if (/^\d+[.．、]/m.test(text.slice(0,starts[0].index))) return
  const items=[]
  for (const [i,m] of starts.entries()) {
    const chunk=text.slice(m.index+m[0].length,starts[i+1]?.index)
    const parts=chunk.split(new RegExp('^模拟试题[（(]?'+m[1]+'[）)]?参考答案[ \\t]*$','m'))
    if(parts.length!==2)return
    const parsed=sectionedPaper(parts[0].replace(/^([一二三四五六七八九十]+、)\s+/gm,'$1'),true)
    if(!parsed)return
    const keys=[]
    let typeLabel
    for(const line of parts[1].split('\n')){
      const h=line.match(/^[（(]?[一二三四五六七八九十]+[、）)]\s*([^（(]+)/)
      if(h){
        typeLabel=h[1].trim().replace('项选择','选')
        continue
      }
      if(!['判断题','单选题','多选题'].includes(typeLabel))continue
      for(const key of line.matchAll(/(?:^|\s)(\d+)[.．、]\s*([A-H√×]+)[.。；;]?(?=\s+\d+[.．、]|\s*$)/g))
        keys.push({typeLabel,originalNo:key[1],answer:key[2]})
    }
    for(const q of pairAnswers(parsed.items,keys))
      items.push({...q,chapter:m[0].trim(),id:'parse-'+items.length})
  }
  return {items}
}

// A matching exercise has one numbered answer vector for several blanks.
// Keep its labels in the stem so a letter assignment cannot grade as a single choice.
function protectMatching(text,groups) {
  const exam=text.match(/^[一二三四五六七八九十]+、\s*模拟题\s*$/m)
  if(exam && /考核说明/.test(text.slice(0,exam.index)) &&
      !/【答案】|^答案[：:]/m.test(text.slice(0,exam.index))) text=text.slice(exam.index)
  return text.replace(/^(\d+[.、．])[ \t]*((?:(?!^\d+[.、．]|^【答案】)[\s\S]){1,1600}?)^【答案】([（(]1[)）][A-H](?:[（(]\d+[)）][A-H]){1,9})[ \t]*$/gm,
    (all,no,body,answer)=>{
      if(!/匹配|对应|配对|填入|_{2,}/.test(body) || !/[（(]2[)）]/.test(body))return all
      return no+' 简答题 ⟪PQMATCH'+groups.push(body.trim())+'⟫\n答案：'+answer
    })
}

// Accept a trailing case section only if every prompt has one explicit matching key.
function caseSection(text) {
  const header=/^[一二三四五六七八九十]+[、,，]\s*案例分析题[ \t]*\r?$/m.exec(text)
  if(!header || !header.index)return
  const blocks=text.slice(header.index+header[0].length).trim().split(/(?=^\d+[.、．]\s*背景材料[：:])/m)
  const cases=[]
  for(const block of blocks){
    const parts=block.trim().match(/^(\d+)[.、．]\s*背景材料[：:]([^\n]+)\n问题[：:]\s*([\s\S]+?)\n(?:参考)?答(?:案)?[：:]\s*([\s\S]+)$/)
    if(!parts || /^\d+[.、．]|^[一二三四五六七八九十]+[、,，].*题/m.test(parts[4]))return
    const split=s=>s.trim().split(/(?=^[（(]\d+[)）])/m).map(line=>line.match(/^[（(](\d+)[)）]\s*([\s\S]+)$/))
    const prompts=split(parts[3].replace(/(分[）)])(?=[(（]\d+[)）])/g,'$1\n'))
    const answers=split(parts[4])
    if(prompts.length<2 || prompts.length!==answers.length ||
       prompts.some((m,i)=>!m || +m[1]!==i+1 || answers[i]?.[1]!==m[1]))return
    for(const [i,m] of prompts.entries()){
      const context=parts[2].trim()
      cases.push({typeLabel:'简答题',chapter:'案例 '+parts[1],originalNo:m[1],
        group_context:context,text:context+'\n'+m[2].trim(),answer:answers[i][2].trim(),
        needReview:true,reviewNote:'按案例内小问编号配对，请核对'})
    }
  }
  const base=localPaper(text.slice(0,header.index))
  if(!base.items?.length)return
  return {items:[...base.items,...cases.map((q,i)=>normalizeItem(q,base.items.length+i))]}
}

export function localPaper(text) {
  if(text.includes('背景材料')){
    const parsed=caseSection(text.replace(/\r/g,''))
    if(parsed)return parsed
  }
  const groups=[]
  if(/【答案】[（(]1[)）][A-H]/.test(text))text=protectMatching(text,groups)
  const tables=[]
  const parsed=parseProtected(text.replace(/\r/g,'').replace(tablePattern,block=>{
    if(/^(题号|序号|答案|题干|题型)$/.test(cells(block.split('\n')[0])[0]))return block
    return '⟪PQTABLE'+tables.push(block)+'⟫'
  }))
  for(const q of parsed.items||[])if(q.text.includes('⟪PQMATCH')){
    q.text=q.text.replace(/⟪PQMATCH(\d+)⟫/g,(m,i)=>groups[i-1]||m)
    q.needReview=true
    q.reviewNote='配伍题已合并，请核对各小项'
  }
  if(!tables.length)return parsed
  const restore=v=>typeof v==='string'?v.replace(/⟪PQTABLE(\d+)⟫/g,(m,i)=>tables[i-1]?'\n'+tables[i-1]+'\n':m).trim():v
  for(const row of parsed.items||[]){
    for(const k of ['text','group_context','explanation','answer'])if(row[k])row[k]=restore(row[k])
    for(const o of row.options||[])o.text=restore(o.text)
  }
  if(parsed.paragraphs)parsed.paragraphs=parsed.paragraphs.map(restore)
  return parsed
}
function parseProtected(text) {
  text = text
    .replace(/^Answer\s+key\s*$/gim, '参考答案')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
  text = cleanPaper(text)
  const exercises=chapterExercises(text)
  if(exercises)return exercises
  if (/^【\s*题\s*干\s*】/m.test(text) && /^【选项\s*A】/m.test(text)) {
    const blocks = text.split(/^【\s*题\s*干\s*】/m)
    const preamble=blocks.shift()
    if (!/^\d+[.．、].+/m.test(preamble) && blocks.filter(b=>/^【选项\s*A】/m.test(b)).length>=blocks.length*.8) {
      return {items:blocks.map((block,i)=>{
        const fields=block.split(/^【(?:题型|难度|知识点[ \d]*|判断题[ \d]*)】/m)
        const parts=fields.shift().split(/^【(选项\s*[A-H]|答案|解析)】/m)
        const stem=parts.shift().trim()
        const id=stem.match(/^(\d+(?:-\d+)?)(?:[.．、](?!\d)|[ \t]+(?=已知|设|若|求))/)
        const row={originalNo:id?.[1],text:stem.slice(id?.[0].length||0),options:[]}
        for(let j=0;j<parts.length;j+=2){
          const value=parts[j+1].trim()
          if(parts[j]==='答案')row.answer=value
          else if(parts[j]==='解析')row.explanation=value
          else row.options.push({key:parts[j].at(-1),text:value})
        }
        if (!row.options.length || /[\ue000-\uf8ff]/.test(block) || fields.some(v=>v.includes('\n')&&v.trim().includes('\n')))
          row.reviewNote='公式位置或字体可能失真，请对照原文'
        return normalizeItem(row,i)
      })}
    }
  }
  text=exportFields(text).replace(/^\|\s*(?=[一二三四五六七八九十]+、)/gm,'')
    .replace(/^([一二三四五六七八九十]+、[^{}\n]{1,8}题)\{/gm,'$1（').replace(/^([一二三四五六七八九十]+、\s*)判断正误题/gm,'$1判断题')
  const guide=text.match(/^(?:练习题参考答案|(?:试卷代号.*\n[^\n]*\n)?[^\n]{0,50}试题答案及评分标准)$/m)
  if(guide && guide.index>0 && !/^模拟试题/m.test(text)){
    const body=sectionedPaper(text.slice(0,guide.index),true)
    if(body){
      const keys=[]
      let label='',entry
      for(const line of text.slice(guide.index+guide[0].length).split('\n')){
        const header=line.match(/^[一二三四五六七八九十]+、\s*([^（({]+)/)
        if(header){
          label=header[1].trim().replace('项选择','选')
          entry=null
        }else if(['单选题','多选题','判断题'].includes(label)){
          for(const m of line.matchAll(/(?:^|\s)(\d+)[.．、]\s*([A-H√×]+)(?=\s|$)/g))
            keys.push({typeLabel:label,originalNo:m[1],answer:m[2]})
        }else if(label==='简答题'){
          const m=line.match(/^(\d+)[.．、]\s*(.*)$/)
          if(m){
            entry={typeLabel:label,originalNo:m[1],answer:m[2]}
            keys.push(entry)
          } else if(entry)entry.answer+='\n'+line
        }
      }
      for(const key of keys.filter(k=>k.typeLabel==='简答题')){
        const stem=body.items.find(q=>q.typeLabel===key.typeLabel&&q.originalNo===key.originalNo)?.text
        if(stem&&key.answer.startsWith(stem))key.answer=key.answer.slice(stem.length).trim()
      }
      if(keys.length)return {items:pairAnswers(body.items,keys.filter(k=>k.answer.trim()))}
    }
  }
  const collection=mockPapers(text)
  if(collection)return collection
  // Scope compact answer runs to the preceding chapter and type, never across chapters.
  if (/^习题答案$/m.test(text) && /^第[一二三四五六七八九十百\d]+章/m.test(text)) {
    const items=[]
    for (const chunk of text.split(/(?=^第[一二三四五六七八九十百\d]+章.*$)/m)) {
      const chapter=chunk.match(/^第.{1,6}章.*$/m)?.[0]
      const parts=chunk.split(/^习题答案$/m)
      const normalizeHeadings=s=>s.replace(/^（([一二三四五])）(?=[单多]项选择题)/gm,'$1、')
      const body=normalizeHeadings(parts.shift())
      if (!body.trim()) continue
      const parsed=localPaper(body)
      if (!parsed.items) return parseText(text)
      let rows=parsed.items
      if (parts.length===1 && /^(?:\s|[一二三四五、（）单多项选择题\dA-H.．；;])+$/u.test(parts[0])) {
        const keys=answerRows(normalizeHeadings(parts[0]).replace(/[；;]+/g,'\n')
          .replace(/项选择题/g,'选题'))
        rows=pairAnswers(rows,keys)
      } else if(parts.length) return parseText(text)
      for(const q of rows)items.push({...q,chapter:chapter||q.chapter,id:'parse-'+items.length})
    }
    return {items}
  }
  // Keep reading passages out of the preceding answer, with context on every subquestion.
  if (/^阅读材料\n/m.test(text) && /^——阅读材料结束.*——$/m.test(text)) {
    const chunks = text.split(/^阅读材料\n/m)
    const first = chunks.shift()
    const rows = no.test(first.trim()) || /^\d+[.．、]/m.test(first) ? localPaper(first).items || [] : []
    for (const chunk of chunks) {
      const [passage, body] = chunk.split(/^——阅读材料结束.*——$/m)
      if (!body) return parseText(text)
      const qs = localPaper(body).items
      if (!qs?.length) return parseText(text)
      for (const q of qs) rows.push({...q,group_context:passage.trim(),id:'parse-'+rows.length})
    }
    return {items:rows}
  }
  const parts = text
    .replace(/\r/g, '')
    .split(
      /^\s*(?:参考|标准|正确)?答案(?:汇总|区)?\s*[:：]?\s*(?=\n\s*(?:第?\d+|第.+章|题号|序号|(?:单选|多选|判断|填空|简答|计算)题|[一二三四五]+、)|\d+\s*(?:[-~—至]\s*\d+|[.、:：]?\s*[A-H]+(?:\s|$)))/m,
    )
  const appendix = parts.length === 2 && answerRows(parts[1])
  const source = appendix?.length ? parts[0] : text
  const sectioned = sectionedPaper(source)
  if (sectioned) return appendix?.length ? { items: pairAnswers(sectioned.items, appendix) } : sectioned
  let parsed = parseText(source)
  if (!parsed.items) return parsed
  const lines = source.split(/\r?\n/).map((s) => s.trim())
  if (
    !parsed.structured &&
    lines.some(
      (l) => chapterHeading.test(l) || typeHeading.test(l) || /^(?:公共题干|共用题干|材料)[:：]/.test(l),
    )
  ) {
    let chapter = '',
      typeLabel = '',
      shared = '',
      block = []
    const items = []
    function flush() {
      if (block.length) {
        const batch = parseText(block.join('\n')).items
        if (batch)
          for (const q of batch)
            items.push(
              normalizeItem(
                {
                  ...q,
                  typeLabel: typeLabel || q.typeLabel,
                  chapter,
                  text: shared ? shared + '\n' + q.text : q.text,
                },
                items.length,
              ),
            )
      }
      block = []
    }
    for (const line of lines) {
      const heading = line.match(typeHeading)
      if (chapterHeading.test(line)) {
        flush()
        chapter = line
        typeLabel = ''
        shared = ''
      } else if (heading) {
        flush()
        typeLabel = heading[1] + '题'
        shared = ''
      } else if (/^(?:公共题干|共用题干|材料)[:：]/.test(line)) {
        flush()
        shared = line
      } else if (block.length || no.test(line)) block.push(line)
    }
    flush()
    if (items.length === parsed.items.length) parsed = { items }
  }
  return appendix?.length ? { items: pairAnswers(parsed.items, appendix) } : parsed
}

export function confidence(rows) {
  let prev
  return rows.map((row) => {
    let q = row
    if (
      +prev?.originalNo > 0 &&
      +q.originalNo > 0 &&
      q.chapter === prev.chapter &&
      prev.typeLabel === q.typeLabel &&
      +q.originalNo !== +prev.originalNo + 1
    )
      q = issue(q, '题号不连续，请对照原文')
    if (/�|□{2,}/.test(q.text) && !q.reviewNote?.includes('乱码')) q = issue(q, '可能存在乱码')
    if (q.options.some((o, i) => o.key !== String.fromCharCode(65 + i))) q = issue(q, '选项编号不连续')
    const ref = q.explanation
      ?.match(/(?:正确答案|故选|应选)(?:是|为|[:：])?\s*([A-H](?:[、，, ]*[A-H])*)(?![A-Za-z])/)?.[1]
      ?.replace(/[、，, ]/g, '')
    if (
      !q.answerConflict &&
      q.answer &&
      ref &&
      q.options.length &&
      [...ref].sort().join('') !== [...q.answer].sort().join('')
    )
      q = issue({ ...q, answerConflict: true }, '答案与解析冲突')
    prev = q
    return {
      ...q,
      needs_review: !!q.needReview,
      review_reason: q.reviewNote || '',
      confidence: q.needReview ? '待核对' : '规则通过',
    }
  })
}
