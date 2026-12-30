import { normalizeItem, extractOptions } from './questions.js'

const noise =
  /^(?:绝密★|本试卷共|【扫码看解析|【完整答案见文末|来源[：:].*资料|关注公众号|——\s*某度文库|口语笔记[：:]|（划重点|人一般不会主动去踩这个坑|老师上课反复强调|→\s*速记口诀|注意：这个数字很容易|[-—]?\s*第\s*\d+\s*页\s*[-—]?$|\[\s*考生禁填|┆\s*装|[…密封线内不要答题]{4,}$|={4,})/
export function cleanPaper(text) {
  return text
    .replace(/^([一二三四五六七八九十]+)[,，]\s*(?=(?:单项?选择?|多项?选择?|判断|简答|填空|计算|案例分析)题)/gm,'$1、')
    .replace(/^([一二三四五六七八九十]+、论述题)(?=\d+[.、])/gm,'$1\n')
    .replace(/^(\d+[.、][ \t]*[一-龥]{2,20})\n(?=(?:是指|指|是)[^\n]{8})/gm,'$1\n答：')
    .replace(/[\u200b\ufeff\u00ad\r]/g, '')
    .replace(/\0/g, '�')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => !noise.test(line))
    .join('\n')
    .replace(/^[一二三四五六七八九十]+、名词解释\s*$/gm, '名词解释题')
    .replace(/^[一二三四五六七八九十]+、论述题\s*$/gm, '简答题')
    .replace(/答桉/g, '答案')
    .replace(/解折/g, '解析')
    .replace(/下到(?=各|哪|选|说)/g, '下列')
    .replace(/总效期/g, '总效用')
    .replace(/不将包括/g, '不包括')
    .replace(/奖该人群/g, '该人群')
    .replace(/行正(?=法|机|行|处|许|复|诉)/g, '行政')
    .replace(/经齐/g, '经济')
    .replace(/(项目名|单位|成本|收益|方案[一二三\d])（\s*）(?=[\d万元甲乙])/g, '$1：')
}
const heading =
  /^(?:[一二三四五六七八九十]+[、.．]\s*)?(单项?选择?|多项?选择?|判断|名词解释|计算(?:分析)?|简答(?:与案例分析)?|填空)(?:题|(?<=名词解释))(?:[（(].*)?$/
const label = (s) => s.replace(/项?选择?/, '选').replace(/与案例分析|分析/, '') + '题'
const appendix =
  /^(?:(?:[一二三四五六七八九十]+、)?(?:单项?选择?|多项?选择?|判断|填空|简答|计算)题(?:参考)?答案|【(?:更正|勘误)】|参考答案与评分(?:要点|标准)|(?:[一二三四五六]+、)?简答题参考答案|【(?:客观题参考答案矩阵|单选速查|多选\/判断\/填空|勘误与争议提示|计算题与简答题参考答案)|\|\s*题号\s*\|\s*答案\s*\|)/m
const keyText = (s) => s.replace(/(?<=[A-H])\s*\/\s*(?=[A-H])/g, '')
export function matrixRows(text) {
  const result = []
  for (const line of text.split('\n')) {
    const cells = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((x) => x.trim())
    if (!/^\d+$/.test(cells[0])) continue
    for (let i = 0; i + 1 < cells.length; i += 2)
      if (/^\d+$/.test(cells[i]) && cells[i + 1])
        result.push({ originalNo: cells[i], answer: keyText(cells[i + 1]) })
  }
  return result
}
function parseKeys(text, blocks) {
  const keys = new Map(),
    notes = new Map()
  function add(n, answer, explanation = '', scope = '') {
    const id = scope ? scope + Number(n) : Number(n)
    const entry = { answer: answer.trim(), explanation }
    if (keys.has(id)) {
      const conflict = keys.get(id).answer !== entry.answer
      notes.set(id, '答案表重复，请核对' + (conflict || notes.get(id)?.includes('冲突') ? '；答案冲突' : ''))
    } else keys.set(id, entry)
    return entry
  }
  scopedKeys(text, add)
  for (const [, a, b, letters] of text.matchAll(/(\d+)\s*[-~—至]\s*(\d+)\s*[:：]\s*([A-H]+)/g)) {
    const singles = blocks.filter((q) => q.n >= +a && q.n <= +b && q.typeLabel === '单选题')
    if (b - a + 1 === letters.length) Array.from(letters, (x, i) => add(+a + i, x))
    else if (singles.length === letters.length) singles.forEach((q, i) => add(q.n, letters[i]))
  }
  const compact = text.match(/【多选\/判断\/填空】([^【]*)/)?.[1] || ''
  for (const cell of compact.split(/\s*;\s*/)) {
    const m = cell.trim().match(/^(\d+)[.、．]\s*([\s\S]+)/)
    if (m) add(m[1], keyText(m[2].replace(/\n/g, '')))
  }
  for (const m of text.matchAll(
    /(?:^|\n)(?:【(?:更正|勘误)】)?-?\s*第\s*(\d+)\s*题[：:]\s*([\s\S]+?)(?=\n\s*(?:-?\s*第\d+题|【|\d+[.、．])|$)/g,
  ))
    notes.set(+m[1], '勘误或争议：' + m[2].replace(/\n/g, '').trim())
  for (const m of text.matchAll(
    /(?:^|\n)(\d+)[.、．]\s*答(?:案)?[：:]\s*([\s\S]+?)(?=\n\d+[.、．]\s*答(?:案)?[：:]|$)/g,
  )) {
    const [answer, explanation] = m[2]
      .replace(/\n/g, '')
      .replace(/【跨页续答】/g, '')
      .split(/\s*解析[：:]/)
    add(m[1], answer, explanation)
    if (m[2].includes('【跨页续答】')) keys.get(+m[1]).continued = true
  }
  return { keys, notes }
}
// A matrix belongs to exactly one scope. Unheaded matrices retain global numbering.
function scopedKeys(tail, add) {
  let scope = '', entry
  for (const line of tail.split('\n')) {
    const title = line.match(/^(?:[一二三四五六七八九十]+、)?(单项?选择?|多项?选择?|判断|填空|简答|计算)题(?:参考)?答案/)
    if (title) {
      scope = label(title[1])
      entry = null
      continue
    }
    if (scope === '简答题') {
      const m = line.match(/^(\d+)[.．、]\s*(.*)$/)
      if (m) entry = add(m[1], m[2], '', scope)
      else if (entry && line) entry.answer += '\n' + line
    } else {
      for (const row of matrixRows(line)) add(row.originalNo, row.answer, '', scope)
    }
  }
}

function parseBlock(block, index, keys, notes) {
  const { n, typeLabel, lines, context } = block
  const correctionNote = [notes.get(typeLabel + n), notes.get(n)].filter(Boolean).join('；')
  const flags = [block.warning, correctionNote]
  if (keys.get(n)?.continued) flags.push('跨页答案已拼接，请核对边界')
  const stem = [],
    options = []
  let answer = '',
    explanation = ''
  if (typeLabel === '简答题' || typeLabel === '计算题') {
    let raw = lines.join('\n')
    if (
      typeLabel === '计算题' &&
      /\n[(（]1[)）].*[=≈÷]/.test(raw) &&
      !/(?:标准|参考)?答(?:案)?[：:]/.test(raw)
    ) {
      raw = raw.replace(/\n(?=[(（]1[)）])/, '\n答：')
      flags.push('根据分项计算式识别答案，请核对')
    }
    if (block.term && !/答(?:案)?[：:]/.test(raw)) {
      raw = raw.replace(
        /^(.{2,65}?)(?:[：:]|（\s*）|(?<=）)(?=（[^）]*[\u4e00-\u9fa5]))(?=[\s\S]{12,})/,
        '$1\n答：',
      )
    }
    const split = raw.match(
      /(?:[（(]?(?:参考|标准|正确)?答(?:案)?[：:]|\n(?=[①②③]|(?:概念|要点|特征|定义|基本特征)[：:]|1[.．、]))/,
    )
    if (split) {
      const rest = raw
        .slice(split.index + split[0].length)
        .trim()
        .replace(/^[\s]+/, '')
      lines.splice(0, lines.length, raw.slice(0, split.index).trim())
      const [a, e] = rest.split(/\s*(?:考点)?解析[：:]/)
      answer = /^[（(]/.test(split[0]) ? a.replace(/[）)]$/, '') : a
      explanation = e || ''
    }
  }
  if (/选/.test(typeLabel) && lines.length > 1) {
    // 连写的中文选项可能跨行。整组选项从 A 连续排到至少 D 才拆，避免误切正文中的字母。
    const compact = lines.slice(1).filter(line => /^[A-H][\u4e00-\u9fff]/.test(line))
    const letters = compact.join('\n').match(/[A-H](?=[\u4e00-\u9fff])/g) || []
    const consecutive = letters.length >= 4 && 'ABCDEFGH'.startsWith(letters.join(''))
    // Word auto-numbering may omit A or B in the extracted text.
    for (let i = 1; i < lines.length; i++) {
      lines[i] = lines[i].replace(/(^|\s)([A-H])\s+([.．、])/g, '$1$2$3')
      if (/^[A-H][\u4e00-\u9fff]/.test(lines[i])) {
        if (consecutive) lines[i] = lines[i].replace(/([\u4e00-\u9fff])(?=[B-H][\u4e00-\u9fff])/g, '$1 ')
        lines[i] = lines[i].replace(/(^|\s+)([A-H])\s*(?=[\u4e00-\u9fff])/g, '$1$2. ')
      }
    }
    if (!/^A[.．、\s]/.test(lines[1]) && /\s+B[.．、].+\s+C[.．、]/.test(lines[1])) {
      lines[1] = 'A. ' + lines[1]
      flags.push('首项缺编号，按后续编号排列')
    } else if (
      lines.length >= 5 &&
      /^[（(]?[A-H]/.test(lines[1]) === false &&
      !/^[A-H]/.test(lines[2]) &&
      /^C[.．、]/.test(lines[3]) &&
      /^D[.．、]/.test(lines[4])
    ) {
      lines[1] = 'A. ' + lines[1]
      lines[2] = 'B. ' + lines[2]
      flags.push('前两项缺编号，请对照原文')
    }
  }
  if (/选/.test(typeLabel) && lines.length >= 4 && /^[A-H]{1,8}$/.test(lines.at(-1)) &&
      lines.some(l=>/^A\s+\S/.test(l)) && lines.some(l=>/^B\s+\S/.test(l)) &&
      [...lines.at(-1)].every(k=>lines.some(l=>l.startsWith(k+' ')))) {
    lines[lines.length-1] = '答案：'+lines.at(-1)
    flags.push('选项后独立字母，请核对答案')
  }
  const joined = []
  for (const line of lines.flatMap((l) =>
    l.split(/\s*(?=(?:参考答案|标准答案|正确答案|(?<!参考|标准|正确)答案|解析)[：:])/).filter(Boolean),
  )) {
    if (
      joined.length &&
      /^[|]?\s*[A-H][.．、\s]/.test(joined.at(-1)) &&
      !/^(?:[|]|[A-H][.．、\s]|(?:参考|标准|正确)?答|解析|……)/.test(line)
    )
      joined[joined.length - 1] += line
    else joined.push(line)
  }
  for (const line of joined) {
    if (/截断|选项缺失/.test(line)) flags.push('疑似截断或选项缺失')
    if (/^……\[/.test(line)) continue
    if (/^[|].*[-]{3}/.test(line)) continue
    if (/^\|/.test(line) && !/^\|\s*[A-H][.．、]/.test(line)) flags.push('请对照原文检查表格与表头')
    if (/^(?:标准|参考|正确)?答案?[：:]/.test(line)) {
      answer = line.slice(line.search(/[：:]/) + 1)
      continue
    }
    if (/^解析[：:]/.test(line)) {
      explanation = line.slice(3)
      continue
    }
    if (typeLabel && !/选|判断/.test(typeLabel)) {
      stem.push(line)
      continue
    }
    if (!stem.length && !options.length && /^[（(][A-H]+[）)][\u4e00-\u9fff]/.test(line)) {
      stem.push(line)
      continue
    }
    const parts = extractOptions(line).split('\n')
    for (const part of parts) {
      const option = part.match(/^([A-H])[.．、:：)）]\s*(.+)$/)
      if (option) options.push({ key: option[1], text: option[2].replace(/\s*│$/, '') })
      else if (options.length) options.at(-1).text += part
      else stem.push(part)
    }
  }
  let text = stem
    .join('')
    .replace(/\s*│\s*\[右栏续接\]\s*/g, '')
    .replace(/┆$/, '')
    .trim()
  let key = keys.get(typeLabel + n) || keys.get(n)
  if (key && typeLabel === '简答题') {
    const first = key.answer.split('\n')[0]
    const prefix = first.replace(/[。？?\s]+$/, '')
    const repeated = prefix && text.replace(/[。？?\s]+$/, '') === prefix
    const full = (repeated ? key.answer.slice(first.length) : key.answer)
      .trim()
      .replace(/^(?:参考)?答(?:案)?[：:]\s*/, '')
    key = { ...key, answer: full }
    if (full && answer && !full.startsWith(answer)) flags.push('正文与评分区答案不同，已采用评分区答案')
    if (full) answer = ''
  }
  if (/方差|正态分布/.test(text) && /o2/.test(text)) {
    const sigma = (s) => s.replace(/(?<![a-mo-zA-Z])o2(?![A-Za-z\d])/g, 'σ²')
    text = sigma(text)
    for (const o of options) o.text = sigma(o.text)
  }
  if (
    /接下页缺失|未说明|需确认|缺少条件|[A-Z]\s{2,}[A-Z]\)/.test(
      [text, key?.answer, key?.explanation].join(' '),
    )
  )
    flags.push('条件、符号或答案可能缺失')
  if (
    typeLabel === '计算题' &&
    /(?:[a-zA-Z]_[\d.]|[A-Z]-\s*=|上限|不得超过|[a-z]{2}\s*\+\s*[a-z]{2}|(?:=\s*[\d.]+\s*\/\s*[\d.]+\s*){1}=\s*[\d.]+.*[；;])/i.test(
      text + ' ' + (key?.explanation || ''),
    )
  )
    flags.push('核对公式、计算步骤或条件限制')
  if (
    block.crossed &&
    ((typeLabel === '简答题' && /[（(]|条件|结合/.test(text)) ||
      /\d\s*│\s*\[右栏续接\]\s*\d/.test(lines.join('')))
  )
    flags.push('跨栏衔接，请核对原文')
  if (
    context &&
    ((typeLabel === '简答题' && !/^【.*材料[一二三四五]/.test(context)) ||
      (typeLabel === '计算题' && (!/^【综合材料/.test(context) || block.crossed)) ||
      block.nested)
  )
    flags.push('请核对共享材料和小题范围')
  if (/选/.test(typeLabel) && options.length <= 2) flags.push('选项可能不完整')
  const judgeOptions =
    options.length === 2 &&
    /^(正确错误|对错|√×)$/.test(options.map((o) => o.text.replace('⟦高亮⟧', '')).join(''))
  const inferred =
    !typeLabel && (judgeOptions || (!options.length && /^[AB]$/.test(key?.answer)))
      ? '判断题'
      : !typeLabel && !options.length && /^(?:计算(?!机)|求解)/.test(text)
        ? '计算题'
        : typeLabel
  // A complete interleaved column pair is unambiguous. Leave other disorder for review.
  if (options.map((o) => o.key).join('') === 'ACBD') options.sort((a, b) => a.key.localeCompare(b.key))
  const correction = correctionNote
    ?.match(
      /(?:已更正|更正答案|正确答案|解析结论|仅含|内嵌(?:答案)?)(?:标为|为)?\s*[(（]?\s*([A-H]{1,8})(?![A-Za-z])/i,
    )?.[1]
  const explicit = correctionNote.match(
    /(?:已?更正(?:答案)?|应改|正确答案|改正)(?:为|是|[：:])\s*[(（]?\s*([A-H]{1,8}|[-+]?\d+(?:\.\d+)?%?)(?![A-Za-z\d])/i,
  )?.[1]
  const clear =
    explicit &&
    (/选/.test(typeLabel)
      ? [...explicit].every((c) => options.some((o) => o.key === c))
      : /判断/.test(typeLabel)
        ? /^[AB]$/.test(explicit)
        : true)
      ? explicit
      : ''
  // Only remove an explicitly negated condition when it names exactly one selected option.
  const negative = correctionNote
    ?.match(/未(?:采用|使用|包括)\s*([A-Z]{2,})|不要求([\u4e00-\u9fa5]{2,12}?)(?:的结论|，|。)/)
  const rejected = negative
    ? options.filter((o) => {
        if (negative[1]) return o.text.includes(negative[1]) && !/未|不/.test(o.text)
        const terms = negative[2]
        return (
          o.text.includes('要求') &&
          !o.text.includes('不要求') &&
          o.text.includes(terms.slice(0, 2)) &&
          o.text.includes(terms.slice(-2))
        )
      })
    : []
  const excluded =
    correctionNote.match(/排除\s*([A-H])\s*项/)?.[1] || (rejected.length === 1 ? rejected[0].key : '')
  const revised =
    clear ||
    (/多选/.test(typeLabel) && excluded && key?.answer.includes(excluded)
      ? key.answer.replace(excluded, '')
      : '')
  const reported =
    correction && [...correction].every((k) => options.some((o) => o.key === k)) ? correction : ''
  const base = {
    originalNo: n == null ? '' : String(n),
    typeLabel: inferred,
    text,
    options,
    answer,
    explanation: explanation || key?.explanation,
    group_context: context,
  }
  const inline = normalizeItem(base, index)
  const row = normalizeItem(
    {
      ...base,
      answer: revised || inline.answer || reported || key?.answer,
      otherAnswers: [inline.answer, reported, key?.answer].filter(Boolean),
      answerConflict: /冲突|误印|错印|矛盾|有争议/.test(correctionNote),
      reviewNote: [...new Set(flags.filter(Boolean))].join('；'),
    },
    index,
  )
  if (context) row.text = context + '\n' + row.text
  if (row.answerConflict && key) row.suggestedAnswer = key.answer
  return row
}

// Repeated chapter exercises can restart at 1 for each type, followed by
// identically titled blocks of compact keys. Never pool keys across chapters.
export function chapterExercises(text) {
  const chapter=/^第[一二三四五六七八九十百\d]+章[^\n]{0,45}$/gm
  if(!/^\d+[.．、]\s*[A-H][A-H ]*[；;]\s*\d+[.．、]/m.test(text))return
  const starts=[...text.matchAll(chapter)]
  if(starts.length<2||/^\d+[.．、].*[？?]/m.test(text.slice(0,starts[0].index)))return
  const items=[]
  let matched=0
  const title=/^(?:[（(<][一二三四五][）)>]、?\s*)?([单多])项?选择题?$/
  const numbered=/^(\d{1,3})\s*[.．、](?!\d)\s*(.*)$/
  for(const [i,start] of starts.entries()){
    const lines=text.slice(start.index+start[0].length,starts[i+1]?.index).trim().split('\n')
      .filter(s=>s&&!/^第.{1,5}部分|^习题答案[：:]?$/.test(s))
    const sections=[]
    for(const line of lines){
      const h=line.match(title)
      if(h)sections.push({type:h[1]+'选题',body:[]})
      else if(/^参考答案[：:]?$/.test(line))sections.push({type:'判断题',body:[],judgeKey:true})
      else if(sections.length)sections.at(-1).body.push(line)
      else if(numbered.test(line))sections.push({type:'判断题',body:[line]})
      else if(!/^练习题$/.test(line))return
    }
    const keys=new Map(),notes=new Map(),groups=[]
    const add=(type,n,answer,explanation='')=>{
      const id=type+n
      if(keys.has(id))notes.set(id,keys.get(id).answer===answer?'答案表重复，请核对':'答案冲突，请核对')
      else keys.set(id,{answer,explanation})
    }
    for(const {type,body,judgeKey} of sections){
      const flat=body.join(' ')
      const key=/(\d+)[.．、]\s*([A-H](?:\s*[A-H])*)/g
      if(judgeKey){
        for(const part of body.join('\n').split(/\n(?=\d+[.．、]\s*[√×])/)){
          const m=part.match(/^(\d+)[.．、]\s*([√×])[。．.]?\s*([\s\S]*)$/)
          if(!m)return
          add(type,+m[1],m[2],m[3])
        }
      }else if(flat && !flat.replace(key,'').replace(/[\s；;。]/g,'')){
        for(const m of flat.matchAll(key))add(type,+m[1],m[2].replace(/\s/g,''))
      }else groups.push({type,body})
    }
    if(!groups.length){
      // Do not assign an orphan answer table to the preceding chapter.
      if(keys.size&&items.length){
        const last=items.at(-1)
        last.reviewNote=[last.reviewNote,start[0]+'只有答案表，未跨章匹配'].filter(Boolean).join('；')
        last.needReview=true
      }
      continue
    }
    if(groups.some(g=>g.type==='判断题')&&!sections.some(s=>s.judgeKey))return
    if(keys.size)matched++
    for(const {type,body} of groups){
      const blocks=[]
      // Some PDF lists lose the first nine number glyphs. Only infer positions
      // when all blank-bearing stems and all keys give the same sequence.
      const blanks=body.filter(s=>/[（(]\s*[）)]/.test(s))
      const inferred=type!=='判断题'&&!numbered.test(body[0])&&blanks.length>0&&
        blanks.every((s,j)=>keys.has(type+(j+1))&&(!numbered.test(s)||+s.match(numbered)[1]===j+1))&&
        [...keys.keys()].filter(k=>k.startsWith(type)).length===blanks.length
      const count=type==='单选题'?4:5
      for(let line of body){
        line=line.replace(/(^|\s)([Ａ-Ｈ])(?=[、.．])/g,(_,space,c)=>space+c.normalize('NFKC'))
        if(/^A[、.．].+ B .+ C .+ D /.test(line))line=line.replace(/ ([BCD]) /g,' $1. ')
        const m=line.match(numbered)
        const prev=blocks.at(-1)?.lines
        const blank=s=>/[（(]\s*[）)]/.test(s)
        if(m||inferred&&blank(line)&&(!prev||prev.some(blank))){
          if(!m&&prev?.length>count+1&&!prev.some(s=>/^A[、.．\s]/.test(s)))
            line=prev.splice(count+1).join('')+line
          blocks.push({n:m?+m[1]:blocks.length+1,typeLabel:type,lines:[m?m[2]:line],warning:m?'':'原题号缺失，按顺序匹配，请核对'})
        }else if(blocks.length)blocks.at(-1).lines.push(line)
        else return
      }
      for(const block of blocks){
        const {lines}=block
        if(type!=='判断题'&&!lines.some(s=>/^A[、.．\s]/.test(s))){
          const end=lines.findIndex(s=>/[（(]\s*[）)]/.test(s))
          if(end>0&&lines.length-end===count+1)lines.splice(0,end+1,lines.slice(0,end+1).join(''))
          if(lines.length===count+1&&/[（(]\s*[）)]/.test(lines[0])){
            for(let j=1;j<lines.length;j++)lines[j]=String.fromCharCode(64+j)+'. '+lines[j]
            block.warning+=' 选项无编号，按行排列，请核对'
          }
        }
        const row=parseBlock(block,items.length,keys,notes)
        row.chapter=start[0]
        items.push(row)
      }
    }
  }
  if(matched>=2&&items.length)return {items}
}

// Sectioned papers use a global sequence, with a separate answer matrix or marking guide.
export function sectionedPaper(text, explicitSections=false) {
  let cut = text.search(appendix)
  if (cut >= 0) {
    const err = text.search(/^-\s*第\d+题[：:]/m)
    if (err >= 0 && err < cut) cut = err
  }
  if (
    !explicitSections && cut < 0 &&
    !/【案例小问|>>>.*材料|【案例材料|^材料[一二三四五]+[：:]|^(?:[一二三四五六]+、)?简答题\s*$|^\s*[一二三四五六七八九]+、(?:单项选择|多项选择|计算分析)题/m.test(
      text,
    )
  )
    return
  const body = cut < 0 ? text : text.slice(0, cut)
  const lines = body
    .replace(/^(\d+)\n(?!(?:[一二三四五六七八九十]+、|第.{1,6}章|(?:参考|标准|正确)?答(?:案)?[：:]|解析[：:]))(?=[\u4e00-\u9fa5])/gm, '$1. ')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  const start = lines.findIndex((l) => heading.test(l))
  const blocks = []
  let current,
    typeLabel = '',
    context = '',
    reading = false,
    group = false,
    detached = false,
    term = false
  for (const line of lines.slice(
    start > 0 && /注意事项|答题卡/.test(body.slice(0, body.indexOf(lines[start]))) ? start : 0,
  )) {
    const h = line.match(heading)
    if (!h && /^[一二三四五六七八九十]+、\s*(?:应用分析|配伍|论述|综合|读图分析|设计|案例分析)题/.test(line)) {
      current=null
      typeLabel=''
      term=reading=group=false
      context=''
      continue
    }
    if (h) {
      term = h[1] === '名词解释'
      typeLabel = term ? '简答题' : label(h[1])
      current = null
      if (!group || typeLabel === '单选题') context = ''
      reading = false
      continue
    }
    if (/^>>>.*材料|^【[^】]{0,10}材料[^】]*】|^材料[一二三四五]+[：:]/.test(line)) {
      context = line.startsWith('>>>') ? '' : line
      reading = true
      current = null
      group = /^【.*材料[一二三四五]|^材料[一二三四五]/.test(line)
      continue
    }
    if (/主观题.*答案汇总/.test(line)) {
      current = null
      typeLabel = ''
      context = ''
      continue
    }
    if (/^\d+$/.test(line) && current?.lines.some((l) => /^[A-H][.．、]/.test(l))) continue
    const m = line.match(
      /^(?:【案例小问\s*[(（](\d+)[)）]】|(?:材料[一二三四五]\s*)?[(（](\d+)[)）]|(\d{1,4})(?:[、．.]|\s+))\s*(.*)$/,
    )
    if (current && typeLabel==='简答题' && m?.[2] &&
        current.lines.some(l=>/^(?:参考)?答(?:案)?[：:]\s*[(（]1[)）]/.test(l)) &&
        !/^(?:简述|试述|说明)|[？?]$/.test(m[4])) {
      current.lines.push(line)
      continue
    }
    if (
      current &&
      typeLabel === '简答题' &&
      m?.[3] &&
      /^\d+[.．]/.test(line) &&
      !/[?？]$/.test(line) &&
      !/^(?:简述|说明|试述|阐述|论述)/.test(m[4])
    ) {
      if (+m[3] === 1 && /[。？?]$/.test(current.lines[0])) current.answerList = true
      if (current.answerList) {
        current.lines.push(line)
        continue
      }
    }
    if (
      m &&
      !(current && typeLabel === '计算题' && m[2] && !context) &&
      !(
        current &&
        typeLabel === '简答题' &&
        +m[3] <= current.n &&
        /^\d+\./.test(line) &&
        /[\n。？]|答：/.test(current.lines.join('\n'))
      ) &&
      !(
        current &&
        (/[=+*/×÷-]$/.test(current.lines.at(-1)) ||
          /^\d+\s+(?:比特|万元|元|人|字节|个|天|年|%|Mbps|km|ms)/i.test(line))
      )
    ) {
      if (current && !group && !m[1] && !m[2]) context = ''
      current = {
        n: +(m[1] || m[2] || m[3]),
        lines: [m[4]],
        context,
        typeLabel,
        term,
        nested: !!m[1] || !!m[2],
        crossed: line.includes('│'),
        warning: detached ? '前有无编号问答，请核对题号' : '',
      }
      detached = false
      reading = false
      blocks.push(current)
    } else if (reading) context += line
    else if (current) {
      // An isolated gloss between numbered prompts is not the preceding question's answer.
      if (
        !term &&
        typeLabel === '简答题' &&
        /^答(?:案)?[：:]/.test(line) &&
        current.lines.length > 1 &&
        /[。？?]$/.test(current.lines[0]) &&
        /^[\u4e00-\u9fff]{2,24}[（(](?:[A-Za-z ]+|无编号)[）)]$/.test(current.lines.at(-1))
      ) {
        detached = true
        current.lines.pop()
        continue
      }
      // A new unnumbered term can follow a complete definition in Word.
      // Keep wrapped question lines intact up to the first answer marker.
      if (
        term &&
        /^答(?:案)?[：:]/.test(line) &&
        current.lines.length > 2 &&
        current.lines.slice(1, -1).some((l) => /^答(?:案)?[：:]/.test(l)) &&
        /^[^。！？?，,；;：:]{2,65}$/.test(current.lines.at(-1))
      ) {
        current = {
          n: null,
          typeLabel,
          context,
          term,
          lines: [current.lines.pop()],
          warning: '无编号名词解释，请核对题号',
        }
        blocks.push(current)
      }
      current.lines.push(line)
      current.crossed ||= line.includes('│') && line.includes('续接')
    }
  }
  if (!blocks.length) return
  for (let i = 1; i < blocks.length - 1; i++) {
    const b = blocks[i],
      expected = blocks[i - 1].n + 1
    if (b.n != null && blocks[i - 1].n != null && b.n !== expected && blocks[i + 1].n === expected + 1) {
      b.warning = '原题号 ' + b.n + ' 跳号，请核对'
      b.n = expected
    }
  }
  const { keys, notes } = parseKeys(cut < 0 ? '' : text.slice(cut), blocks)
  const vectors=new Map()
  for (const [i,b] of blocks.entries()) {
    if (!/^(单选|多选)题$/.test(b.typeLabel) || b.n<4 || i+1<b.n) continue
    const tail=b.lines.findIndex(l=>/^[A-H]{1,8}(?:[ \t]+[A-H]{1,8}){2,}$/.test(l))
    if(tail<1 || b.lines.slice(tail).some(l=>!/^[A-H \t]+$/.test(l)))continue
    const group=blocks.slice(i+1-b.n,i+1)
    if(!group.every((q,j)=>q.n===j+1 && q.typeLabel===b.typeLabel))continue
    const tokens=b.lines.slice(tail).join(' ').split(/\s+/)
    const vector=b.typeLabel==='单选题'?[...tokens.join('')]:tokens
    if(vector.length!==group.length)continue
    b.lines.splice(tail)
    group.forEach((q,j)=>vectors.set(q,vector[j]))
  }
  return {items:blocks.map((q,i)=>{
    const row=parseBlock(q,i,keys,notes)
    const key=vectors.get(q)
    if(!key)return row
    const conflict=row.answer && [...row.answer].sort().join('')!==[...key].sort().join('')
    if(conflict || ![...key].every(k=>row.options.some(o=>o.key===k))){
      row.answerConflict=row.needReview=true
      row.reviewNote=[row.reviewNote,'分节答案表冲突，候选 '+key].filter(Boolean).join('；')
    }else if(!row.answer){
      row.answer=key
      row.needReview=true
      row.reviewNote='按分节答案表配对，请核对'
    }
    return row
  })}
}
