const offlineReader=async()=> (await import('./native.js')).offlineReader()
import {scanPages,usablePages,joinPages} from './scan.js'
import {supportsVision,visionHint} from './model.js'
import {dataTable} from './tables.js'
import {numbering} from './docxXml.js'
import {paragraphRuns} from './omml.js'
import {studyNotes,chapterParagraphs,sequenceFor,sortGenerated,splitByChapters} from './aiConvert.js'
import { spreadsheet,localPaper,answerRows,pairAnswers,confidence } from './imports.js'
async function parseLocal(data,signal){
  if(typeof Worker==='undefined'||(!data.file&&data.text.length<12000))return data.file?spreadsheet(data.file,data.answersOnly):localPaper(data.text)
  const {default:ImportWorker}=await import('./import.worker.js?worker')
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
    const worker=new ImportWorker()
    const finish=()=>{worker.terminate();signal.removeEventListener('abort',abort)}
    const abort=()=>{finish();reject(signal.reason)}
    signal.addEventListener('abort',abort)
    worker.onmessage=({data})=>{finish();if(data.error)reject(Error(data.error));else resolve(data.result)}
    worker.onerror=()=>{finish();reject(Error('无法解析，请检查文件格式'))}
    worker.postMessage(data)
  })
}
import { unzipSync, strFromU8 } from 'fflate'
import { parseText, normalizeItem } from './questions.js'
import { completeMissing, applyCompletion, configured, extract, inspectMaterial, holdSuggestion, checkStructured } from './model.js'

function imageData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(blob)
  })
}

// In a facsimile collection the ZIP member order is unrelated to the page order.
// Follow document relationships, stopping before each answer/marking section.
function facsimilePages(xml,entries) {
  const refs=[]
  let title='',active=false,section=0
  for(const p of xml.getElementsByTagNameNS('*','p')){
    const line=p.textContent.trim()
    if(/^本卷题型[：:]/.test(line)){active=true;section++;continue}
    if(/^(?:本卷答案|试题答案及评分标准)/.test(line)){active=false;continue}
    if(line){
      if(active)return
      title=line
    }
    if(active)for(const node of p.getElementsByTagNameNS('*','blip'))
      refs.push({id:node.getAttribute('r:embed'),chapter:title||'第'+section+'卷'})
  }
  if(!refs.length||!section)return
  const rels=entries['word/_rels/document.xml.rels']
  const paths=new Map()
  if(rels){
    const doc=new DOMParser().parseFromString(strFromU8(rels),'application/xml')
    for(const rel of doc.getElementsByTagNameNS('*','Relationship')){
      const target=rel.getAttribute('Target')
      if(/^media\/[^/]+$/.test(target))paths.set(rel.getAttribute('Id'),'word/'+target)
    }
  }
  return refs.map(({id,chapter})=>{
    const name=paths.get(id)
    if(!entries[name])throw Error('影印题面图片定位失败，请先 OCR 或拆分文档')
    return {name,chapter}
  })
}

async function docx(file,allowImages,reader,signal) {
  let size = 0
  const mediaNames=[]
  const archive=new Uint8Array(await file.arrayBuffer())
  const entries = unzipSync(archive, { filter: entry => {
    if (!/^word\/(document\.xml|numbering\.xml|_rels\/document\.xml\.rels|media\/[^/]+\.(png|jpe?g|webp|bmp))$/i.test(entry.name)) return false
    size += entry.originalSize
    if (size > 50000000) throw new Error('文档解压后过大，请拆分导入')
    if(reader && entry.name.startsWith('word/media/')){
      mediaNames.push(entry.name)
      return false
    }
    return true
  }})
  for(const name of mediaNames)entries[name]=true
  if (!entries['word/document.xml']) throw new Error('DOCX 文档内容缺失')
  const xml = new DOMParser().parseFromString(strFromU8(entries['word/document.xml']), 'application/xml')
  if (xml.querySelector('parsererror')) throw Error('DOCX 正文损坏，请另存为新文档')
  const rules=entries['word/numbering.xml']
  const prefix=numbering(rules && new DOMParser().parseFromString(strFromU8(rules),'application/xml'))
  const cellText=(cell,separator='')=>Array.from(cell.getElementsByTagNameNS('*','p'),p=>
    Array.from(paragraphRuns(p),r=>typeof r==='string'?r:r.textContent).join('').trim()
  ).join(separator).trim()
  const paragraphs=[]
  const tables=new WeakSet(), handledRows=new WeakSet()
  for(const p of xml.getElementsByTagNameNS('*','p')){
    const row=p.parentElement?.parentElement
    if(row?.localName==='tr'){
      const cells=Array.from(row.children).filter(x=>x.localName==='tc')
      if(handledRows.has(row))continue
      const values=cells.map(c=>cellText(c,'\n'))
      const table=row.parentElement
      if(row.previousElementSibling?.localName!=='tr'){
        const rows=Array.from(table.children).filter(r=>r.localName==='tr')
        if(rows[0]===row){
          const block=dataTable(rows.map(r=>Array.from(r.children).filter(x=>x.localName==='tc').map(x=>cellText(x))))
          if(block){rows.forEach(r=>handledRows.add(r));paragraphs.push(block);continue}
        }
      }
      if (/^(题号|序号)$/.test(values[0])&&values.slice(1).every(v=>/^\d+$/.test(v)))tables.add(table)
      if(tables.has(table)&&/^(答案|参考答案|题号|序号)$/.test(values[0])){
        handledRows.add(row)
        if (/^(题号|序号)$/.test(values[0]) && !/^(?:参考)?答案[:：]?$/.test(paragraphs.at(-1)||'')) paragraphs.push('参考答案')
        paragraphs.push(values.join(' '))
        continue
      }
      if(cells.length>=2&&/^(题号|序号|\d+)$/.test(values[0])){
        handledRows.add(row)
        if (/^\d+$/.test(values[0]) && values[1].length>6 && values.slice(2).some(v=>/^A[.．、]/.test(v))) {
          paragraphs.push(values[0]+'. '+values.slice(1).join('\n'))
        } else paragraphs.push('| '+values.join(' | ')+' |')
        continue
      }
      // Other tables must keep run formatting and all cell paragraphs.
    }
    let bold=false,value='',marked=false
    const context={}
    let label=prefix(p,context)
    if(label && /^[(（]?\d/.test(label) && !/[?？]|^(?:写出|列出|请|试述|简述|说明|分析|计算|求解)/.test(p.textContent.trim()) &&
       (context.depth>0 || /^1[.、．]/.test(label) && /^\s*(?:参考答案|答案|解析|要点|答)[：:]/.test(paragraphs.at(-1)||'') ||
        /^·\s/.test(paragraphs.at(-1)||'') && p.textContent.length<65) &&
       !/[（(]\s*[）)]|_{2,}/.test(p.textContent))label='· '+label
    const isOption=/^[A-H][.．、:：)）]|^[（(【\[][A-H][)）】\]]/.test(label||p.textContent.trim())
    for(const run of paragraphRuns(p)){
      if(typeof run==='string'){value+=run;continue}
      const attr=tag=>run.getElementsByTagNameNS('*',tag)[0]?.getAttribute('w:val')
      const strong=run.getElementsByTagNameNS('*','b').length&&!/^(false|0)$/.test(attr('b'))
      let segment=Array.from(run.children,node=>['br','cr'].includes(node.localName)?'\n':node.localName==='tab'?' ':node.textContent).join('')
      if(!segment.trim()){value+=segment;continue}
      if(bold&&!strong&&!isOption&&(/[？?。]\s*$/.test(value)||/^(?:参考|标准)?答(?:案)?[：:]/.test(segment.trim())))value+=/^(?:参考|标准)?答(?:案)?[：:]/.test(segment.trim())?'\n':'\n答：'
      bold=strong
      if(isOption&&attr('highlight')&&attr('highlight')!=='none'&&/^[A-H][.、．]/.test(segment.trim()))segment=segment.trimEnd()+'⟦高亮⟧ '
      else if(isOption&&(/^(ff0000|c00000|e60000)$/i.test(attr('color'))||strong))marked=true
      value+=segment
    }
    paragraphs.push((value.trim()?label:'')+value.trim()+(marked&&!value.includes('⟦高亮⟧')?'⟦高亮⟧':''))
  }
  const text=paragraphs.join('\n')
  const scans=/^本卷题型[：:]/m.test(text)&&/^试题答案及评分标准/m.test(text)
    ?facsimilePages(xml,entries):null
  if(scans&&!allowImages)throw Error('检测到 '+scans.length+' 张影印题面。'+visionHint)
  const images = []
  const media=scans||Object.keys(entries).filter(name=>name.startsWith('word/media/')).map(name=>({name}))
  for (const {name,chapter} of media) {
    signal.throwIfAborted()
    const ext = name.split('.').pop().toLowerCase().replace(/^jpg$/, 'jpeg')
    const load=()=>{
      signal.throwIfAborted()
      const bytes=entries[name]===true?unzipSync(archive,{filter:entry=>entry.name===name})[name]:entries[name]
      return imageData(new Blob([bytes],{type:'image/'+ext}))
    }
    if(reader && (scans || !text.trim())) images.push({name,chapter,load})
    else images.push({name,chapter,src:await load()})
  }
  return { text:scans?'':text, images }
}

export function pdfText(items,width){
  // A populated second column needs a persistent central gutter, not just a wide indent.
  const lines=[]
  for(const it of items){
    if(!it.transform||!it.str?.trim())continue
    const x=it.transform[4],y=it.transform[5],last=lines.at(-1)
    if(last&&Math.abs(last.y-y)<1.5&&x>=last.x&&x-last.end<14){
      last.text+=(x-last.end>1?' ':'')+it.str; last.end=x+it.width
    }else lines.push({x,y,end:x+it.width,text:it.str})
  }
  const mid=width/2
  const right=lines.filter(l=>l.x>=mid&&l.x<mid+width*.13)
  const left=lines.filter(l=>l.x<mid*.5&&l.end<=mid)
  const crossing=lines.filter(l=>l.x<mid-8&&l.end>mid+8)
  if(left.length>=5&&right.length>=5&&crossing.length<=2){
    const ordered=rows=>rows.sort((a,b)=>b.y-a.y||a.x-b.x)
    const body=lines.filter(l=>!crossing.includes(l))
    const sorted=[]
    // Full-width headings split the page into independent pairs of columns.
    let top=Infinity
    for(const barrier of [...ordered(crossing),{y:-Infinity}]){
      const band=body.filter(l=>l.y<top&&l.y>=barrier.y)
      sorted.push(...ordered(band.filter(l=>l.x<mid)),...ordered(band.filter(l=>l.x>=mid)))
      if(barrier.text)sorted.push(barrier)
      top=barrier.y
    }
    return sorted.map(l=>l.text.trim()).join('\n')
  }
  return items.map(it=>(it.str||'')+(it.hasEOL?'\n':'')).join('').trim()
}

export function cleanPdfPages(pages) {
  // Only remove repeated marginal strings, never repeated option lines in the body.
  const counts=new Map()
  const rows=pages.map(p=>p.text?.trim().split('\n')||[])
  for(const lines of rows)for(const s of new Set([lines[0],lines.at(-1)])){
    if(s && s.length<=140 && /(?:绝密★|版权所有|禁止转载|扫码关注|期末复习资料|试卷编号|www\.)/i.test(s))
      counts.set(s,(counts.get(s)||0)+1)
  }
  const pageNumbers=[0,-1].map(pos=>rows.filter((ls,k)=>ls.at(pos)?.trim()===String(k+1)).length>=pages.length*.7)
  return pages.map((page,i)=>{
    if(!page.text)return page
    const lines=rows[i]
    const text=lines.filter((line,j)=>{
      if(j!==0&&j!==lines.length-1)return true
      if(counts.get(line)>=2 && counts.get(line)>=pages.length*.6)return false
      if(/^(?:第\s*\d+\s*页(?:\s*共\s*\d+\s*页)?|[-—]\s*\d+\s*[-—])$/.test(line.trim()))return false
      return !(pages.length>=3 && line.trim()===String(i+1) &&
        pageNumbers[j===0?0:1])
    }).join('\n')
    return {...page,text}
  })
}

async function readPdf(file, signal, progress, allowImages, reader) {
  // Let Vite transpile the worker. PDF.js would otherwise request a module worker
  // and fall back to importing an untranspiled script on older Android devices.
  const [pdf,{default:PdfWorker},data] = await Promise.all([
    import('pdfjs-dist'), import('./pdf.worker.js?worker'), file.arrayBuffer()
  ])
  signal.throwIfAborted()
  const port = new PdfWorker()
  const worker = new pdf.PDFWorker({port})
  const cMapUrl = import.meta.env.DEV ? '/node_modules/pdfjs-dist/cmaps/' : import.meta.env.BASE_URL+'cmaps/'
  const task = pdf.getDocument({ data, worker, cMapUrl, cMapPacked:true, isEvalSupported: false })
  const failed = new Promise((_,reject)=>{
    port.onerror=()=>reject(Error('PDF 解析器启动失败，请重试'))
  })
  const stop = () => task.destroy()
  signal.addEventListener('abort', stop)
  const pages = []
  try {
    const doc = await Promise.race([task.promise,failed])
    const attachments = await doc.getAttachments()
    const attached=attachments?.get?.('pickq.txt')||attachments?.['pickq.txt']
    if(attached){
      const bytes=attached.content||await doc.getAttachmentContent('pickq.txt')
      if(bytes?.length)return [{text:strFromU8(bytes)}]
    }
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted()
      const page = await doc.getPage(i)
      const { items } = await page.getTextContent()
      const text = pdfText(items,page.view[2]-page.view[0])
      if (text) pages.push({ text, pageNumber:i })
      else {
        if (!allowImages && !reader) {
          pages.push({skipped:true,pageNumber:i,text:''})
          page.cleanup()
          progress(5+35*i/doc.numPages)
          continue
        }
        const canvas = document.createElement('canvas')
        try {
          const bounds=page.getViewport({scale:1})
          const viewport=page.getViewport({scale:Math.min(2,2000/Math.max(bounds.width,bounds.height))})
          canvas.width=viewport.width
          canvas.height=viewport.height
          await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
          const scan={pageNumber:i,image:{name:'第 '+i+' 页',src:canvas.toDataURL('image/jpeg',0.9)}}
          canvas.width=canvas.height=0
          page.cleanup()
          pages.push(reader?(await scanPages([scan],reader,signal,()=>{}))[0]:scan)
        } catch(e) {
          signal.throwIfAborted()
          if(doc.numPages===1)throw e
          pages.push({skipped:true,pageNumber:i,text:''})
        } finally { canvas.width=canvas.height=0 }
      }
      page.cleanup()
      progress(5 + 35 * i / doc.numPages)
    }
    return cleanPdfPages(pages)
  } catch(err) {
    if(err.name==='PasswordException')throw Error('PDF 已加密，请提供可直接打开的文档')
    throw err
  } finally {
    signal.removeEventListener('abort', stop)
    try { await task.destroy() } finally { worker.destroy(); port.terminate() }
  }
}

export const isPhoto = file => /^image\//.test(file.type) || /\.(png|jpe?g|bmp|webp)$/i.test(file.name)

export async function readSource(file, signal, progress,answersOnly=false,allowImages=true) {
  if (/\.(json)$/i.test(file.name)||(/\.(md|markdown)$/i.test(file.name)&&/^image\//.test(file.type))) throw new Error('不支持该文件格式，请使用 TXT、DOCX、PDF 或图片')
  if (file.size > 30000000) throw new Error('文件超过 30 MB，请拆分材料后重试')
  if (/\.(csv|xlsx)$/i.test(file.name)) return {pages:[],table:await parseLocal({file,answersOnly},signal)}
  const reader=!allowImages && (isPhoto(file)||/\.(pdf|docx)$/i.test(file.name)) ? await offlineReader() : null
  const scans=async pages=>allowImages?{pages}:usablePages(cleanPdfPages(await scanPages(pages,reader,signal,progress)),reader)
  if (isPhoto(file)) {
    if (!allowImages && !reader) throw Error(visionHint)
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
    canvas.width = bitmap.width * scale
    canvas.height = bitmap.height * scale
    try {
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      return scans([{image:{name:file.name,src:canvas.toDataURL('image/jpeg',0.94)}}])
    } finally {bitmap.close();canvas.width=canvas.height=0}
  }
  if (/\.pdf$/i.test(file.name)) return usablePages(await readPdf(file,signal,progress,allowImages,reader),reader)
  if (/\.docx$/i.test(file.name)) {
    const { text, images } = await docx(file,allowImages||reader,reader,signal)
    return text.trim() ? { pages: [{ text }], images } : scans(images.map(image=>({image})))
  }
  if (!/\.(txt|md|markdown)$/i.test(file.name)) throw new Error('不支持该文件格式')
  return { pages: [{ text: await file.text() }] }
}

function batches(lines, maxCount = 10, measure = line => line.length) {
  const result = []
  let size = 0
  for (const line of lines) {
    const length = measure(line)
    if (length > 18000) throw new Error('单段内容过长，请拆分材料后重试')
    if (!result.length || result.at(-1).length >= maxCount || size + length > 10000) {
      result.push([])
      size = 0
    }
    result.at(-1).push(line)
    size += length
  }
  return result
}


function localCreate(text, typeLabel, i) {
  const terms = [...new Set(text.match(/[\u4e00-\u9fa5]{2,6}|[a-zA-Z0-9]{2,}/g) || [])]
  if (typeLabel === '填空题') {
    const term = terms.find(t=>!/^\d+$/.test(t)) || terms[0]
    if(!term)throw Error('段落缺少可提取的填空内容，请补充材料或调整题型比例')
    return normalizeItem({typeLabel, text:text.replace(term,'____'), answer:term, needReview:true})
  }
  if (typeLabel === '计算题') {
    // Offline generation only uses arithmetic explicitly provided in the material.
    const expression=text.match(/(?<![\d.\-])(\d{1,6})\s*([+＋×*])\s*(\d{1,6})(?![\d.])/)
    if (!expression) throw Error('本地计算题需要材料含明确的整数加法或乘法算式，请调整比例或配置 AI 出题')
    const [,a,op,b]=expression
    const value=/[+＋]/.test(op)?Number(a)+Number(b):Number(a)*Number(b)
    return normalizeItem({typeLabel,text:'已知算式 '+expression[0]+'，求其值。',
      answer:'步骤：'+expression[0]+' = '+value+'\n最终结果：'+value,needReview:true})
  }
  if (typeLabel === '判断题') {
    const correct = Math.random() >= 0.5
    return normalizeItem({ text: '判断以下说法是否符合原文：' + text + '\n原文' + (correct ? '提到了' : '未提到') + '“' + (terms[0] || text.slice(0,4)) + '”。',
      typeLabel, answer: correct ? 'A' : 'B', needReview: true })
  }
  if (typeLabel === '简答题' || terms.length < 2) {
    return normalizeItem({ text: '请概括以下材料的要点：\n' + text, typeLabel: '简答题', answer: text, needReview: true })
  }
  const count = typeLabel === '多选题' ? 2 : 1
  const correct = terms.slice(0, count)
  const choices = [...correct, ...['流体力学','文化遗产','时间管理','社会心理','空间坐标','交互设计'].filter(x => !text.includes(x))].slice(0,4)
  if (choices.length < 3) throw new Error('无法生成干扰项，请配置 AI 模型')
  choices.unshift(...choices.splice(i % choices.length))
  const options = choices.map((text,j) => ({ key: 'ABCD'[j], text }))
  return normalizeItem({ typeLabel, text: '以下哪些词出现在材料中？\n' + text, options,
    answer: options.filter(o => correct.includes(o.text)).map(o => o.key), needReview: true })
}

export function uniqueParagraphs(lines) {
  const seen = new Set()
  return lines.map(line => line.trim()).filter(line => {
    const key = line.replace(/\s+/g, ' ').replace(/[\u200b\ufeff]/g,'')
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Text PDFs often wrap paragraphs without blank lines after the last solution.
function separateAppendix(text) {
  const matches = [...text.matchAll(/^(?:考点解析|解析|标准答案|答案)[:：].+$/gm)]
  const last = matches.at(-1)
  if (!last) return { text, paragraphs: [] }
  const end = last.index + last[0].length
  const rest = text.slice(end).trim()
  if (!rest || !/[。！？]$/.test(last[0]) || /^(?:第?\d+[.、题）)]|[A-Z][.、]|【?解析|考点解析)/m.test(rest)) return { text, paragraphs: [] }
  const blocks = rest.split(/(?<=[。！？])\s*\n+/).map(p => p.replace(/\n/g,'').trim())
  if (blocks.length < 2 || blocks.some(p => p.length < 30 || !/[。！？]$/.test(p))) return { text, paragraphs: [] }
  return { text: text.slice(0,end), paragraphs: blocks }
}

function protectOriginals(material, items) {
  const local = parseText(material).items
  if (!local) return items
  const explicit = /(?:标准|参考|正确)?答案[:：】]/.test(material)
  return items.map((item, i) => {
    const original = local.length === items.length ? local[i] : local.find(q => q.text === item.text)
    if (!original) return item
    if (original.text && item.text && original.text.endsWith(item.text) && original.text.length > item.text.length) {
      item = { ...item, text: original.text, needReview: item.needReview || !!original.reviewNote,
        reviewNote: original.reviewNote || item.reviewNote }
    }
    if ((!original.answer || original.answer === '待校对') && item.answer &&
      (explicit || original.options.length || original.typeLabel === '填空题' || item.needReview || /[?？]/.test(original.text))) {
      return holdSuggestion(item, item.answer)
    }
    if (original.answer && !original.reviewNote && original.answer !== item.answer &&
      !(original.typeLabel === '多选题' && [...original.answer].sort().join('') === [...item.answer].sort().join(''))) {
      return { ...item, answer: '', needReview: true, suggestedAnswer: original.answer,
        reviewNote: '原文答案与模型识别不一致，请对照原文确认', originalAnswer: original.answer }
    }
    return item
  })
}

export async function processSource(source, prefs, signal, progress, paragraphs,checkpoint) {
  signal.throwIfAborted()
  if(!paragraphs && source.pages?.some(p=>p.image) && !supportsVision(prefs)){
    const reader=await offlineReader()
    source={...source,...usablePages(cleanPdfPages(await scanPages(source.pages,reader,signal,progress)),reader)}
  }
  const { pages, images = [], originals = [] } = source
  const skippedScanPages=[...(source.skippedScanPages||[])]
  const ai = configured(prefs)
  const result = []
  const pending = []
  const tasks = []
  // Keep completed requests in memory for the lifetime of this import only.
  const completed=checkpoint?.completed||new Map()
  let part=0
  const cached=async request=>{
    const key=part++
    if(completed.has(key))return completed.get(key)
    const result=await request()
    signal.throwIfAborted()
    if(checkpoint)completed.set(key,result)
    return result
  }
  if (paragraphs) {
    const chapters=splitByChapters(paragraphs)
    if(chapters){
      const generated=[]
      for(const [i,c] of chapters.entries()){
        const sub=checkpoint?((checkpoint.chapters??=[])[i]??={completed:new Map()}):undefined
        const group=await processSource({},prefs,signal,n=>progress((i*100+n)/chapters.length),chapterParagraphs(uniqueParagraphs(c.paragraphs)),sub)
        generated.push(...group.items.map(q=>({...q,chapter:c.title,volumeTitle:c.title})))
      }
      return {items:[...originals,...generated].map((q,i)=>({...q,id:'p-'+i}))}
    }
    paragraphs=paragraphs.flatMap(line=>line.length>360?chapterParagraphs([line]):[line])
    const sequence=sequenceFor(checkpoint?(checkpoint.aiRatio??=prefs.aiRatio):prefs.aiRatio)
    // Allocate truth values across the entire import, including batch boundaries.
    const judgments = paragraphs.filter((_,i) => sequence[i % sequence.length] === '判断题').length
    const truth = Array.from({length: judgments}, (_,i) => i % 2 ? 'B' : 'A')
    if (judgments % 2 && Math.random() < 0.5) truth[0] = 'B'
    for (let i = truth.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[truth[i], truth[j]] = [truth[j], truth[i]]
    }
    if(checkpoint){
      if(checkpoint.truth)truth.splice(0,truth.length,...checkpoint.truth)
      else checkpoint.truth=truth.slice()
    }
    for (const batch of batches(paragraphs)) {
      tasks.push(async () => {
        const start = result.length
        const labels = batch.map((_, i) => sequence[(start + i) % sequence.length])
        const targets = labels.map(label => label === '判断题' ? truth.pop() : null)
        const generated = ai ? await cached(()=>extract(prefs, JSON.stringify(batch), signal, null, labels, targets))
          : batch.map((p,i) => localCreate(p, labels[i], start + i))
        result.push(...generated)
      })
    }
  } else {
    async function scan(text, image) {
      const data = await cached(()=>inspectMaterial(prefs, text, signal, image?.src))
      pending.push(...data.paragraphs)
      result.push(...(image ? data.items.map(q => ({ ...q, chapter:image.chapter||q.chapter, images: q.hasDiagram||/(?:如图|见下图|下图|图示|附图|图中|根据图|图\s*\d|see (?:the )?figure)/i.test(q.text)?[image]:[] })) : protectOriginals(text, data.items)))
    }
    async function addText(text,sourcePages,uncertain=[]) {
      if(images.length&&/^本卷题型[：:]/m.test(text)&&/^试题答案及评分标准/m.test(text)&&/影印/.test(text))
        throw Error('影印题面缺少图片定位信息，请先 OCR 或重新选择原始 DOCX')
      if(!source.table&&!source.companion&&studyNotes(text)){
         tasks.push(()=>pending.push(...text.split(/\r?\n/)))
         return
      }
      const split=separateAppendix(text)
      const parsed=source.table?{items:source.table}:await parseLocal({text:split.text},signal)
      if(parsed.paragraphs){
        tasks.push(()=>pending.push(...parsed.paragraphs))
        return
      }
      const companion=source.companion
      const answers=companion&&(companion.table||answerRows(companion.pages.map(p=>p.text).join('\n')))
      if(companion&&!answers.length)throw Error('答案文件未找到题号，请按“1. A”排列')
      const items=confidence(answers?pairAnswers(parsed.items,answers):parsed.items)
      if(sourcePages?.some(p=>p.pageNumber)&&/【\s*题\s*干\s*】/.test(text)){
        // Match by occurrence, not by question number (numbers repeat in later parts).
        const starts=sourcePages.flatMap(page=>Array.from(page.text.matchAll(/^[ \t]*【\s*题\s*干\s*】/gm),()=>page.pageNumber))
        if(starts.length===items.length)items.forEach((q,i)=>{q.sourcePage=starts[i]})
      }
      const compact=s=>s.normalize('NFKC').replace(/[\s()。？?]/g,'')
      const scanned=sourcePages?.filter(p=>p.ocr)||[]
      const mixed=scanned.length && scanned.length!==sourcePages.length
      const ocrText=mixed?scanned.map(p=>compact(p.text)):[]
      const digital=mixed?sourcePages.filter(p=>!p.ocr).map(p=>compact(p.text)):[]
      for(const q of items){
        // On mixed PDFs grant OCR edits only to uniquely located stems.
        const stem=compact(q.text).slice(0,20)
        if(scanned.length && (!mixed || stem && ocrText.some(t=>t.includes(stem)) && !digital.some(t=>t.includes(stem))))q.fromOcr=true
        if(q.fromOcr||uncertain.some(s=>[q.text,q.group_context,...q.options.map(o=>o.text)].some(t=>t?.includes(s)))){
          q.needReview=q.needs_review=true
          q.confidence='待核对'
          q.review_reason=q.reviewNote=[q.reviewNote,'请核对 OCR 或跨页内容'].filter(Boolean).join('；')
        }
        if(sourcePages?.[0]?.chapter)q.chapter=sourcePages[0].chapter
      }
      const audit=items.filter(q=>ai&&(prefs.fullAudit||q.needReview))
      // Only flag suggestions. Source text and supplied answers stay intact.
      const checked=new Map()
      for(const type of new Set(audit.map(q=>q.typeLabel))){
        for(const rows of batches(audit.filter(q=>q.typeLabel===type),20,q=>JSON.stringify(q).length)){
          tasks.push(async()=>{
            const updated=await cached(()=>checkStructured(prefs,rows,signal))
            rows.forEach((q,i)=>checked.set(q,updated[i]))
          })
        }
      }
      tasks.push(()=>{
        for(const row of items)result.push(checked.get(row)||row)
        pending.push(...split.paragraphs)
      })
    }
    if (pages.some(p => p.image)) {
      if (!ai) throw new Error('图片或扫描件需要配置支持图片的 AI 模型')
      for (const page of pages) {
        if (page.image) tasks.push(async()=>{
          try { await scan('',page.image) }
          catch(e) {
            signal.throwIfAborted()
            if(!pages.some(p=>p.text?.trim())||!page.pageNumber) throw e
            skippedScanPages.push(page.pageNumber)
          }
        })
        else if (page.text?.trim()) await addText(page.text,[page])
      }
    } else if(source.table) await addText('',pages)
    else {
      let chunk=[]
      const flush=async()=>{
        if(!chunk.length)return
        const {text,uncertain}=joinPages(chunk)
        if(text)await addText(text,chunk,uncertain)
        chunk=[]
      }
      for(const page of pages){
        if(page.skipped||chunk.length&&chunk[0].chapter!==page.chapter)await flush()
        if(!page.skipped)chunk.push(page)
      }
      await flush()
    }
  }
  for (let i = 0; i < tasks.length; i++) {
    signal.throwIfAborted()
    await tasks[i]()
    progress(40 + (ai&&!paragraphs?40:60) * (i + 1) / tasks.length)
  }
  signal.throwIfAborted()
  const unique = splitByChapters(pending)?pending.filter(p=>p.trim()):chapterParagraphs(uniqueParagraphs(pending))
  if (!result.length && !unique.length && !originals.length) throw new Error('没有识别到题目或段落')
  if (result.length) images.forEach((image,i) => result[Math.min(i, result.length - 1)].images.push(image))
  if(ai&&!paragraphs){
    const missing=result.filter(q=>!q.answer||q.answer==='待校对'||!q.explanation)
    let count=0
    for(const rows of batches(missing,12,q=>q.text.length+JSON.stringify(q.options).length)){
      signal.throwIfAborted()
      try{
        const values=await cached(()=>completeMissing(prefs,rows,signal))
        rows.forEach((q,index)=>{const row=applyCompletion(q,values?.find(v=>v.index===index));result[result.indexOf(q)]=row})
      }catch{signal.throwIfAborted()}
      count+=rows.length
      progress(80+20*count/missing.length)
    }
    progress(100)
  }
  const ordered=paragraphs||(!source.table&&ai&&pages?.some(p=>p.image))?sortGenerated(result):result
  const items = [...originals, ...ordered].map((it,i) => ({ ...it, id: 'p-' + i }))
  return { items, ...(unique.length?{paragraphs:unique}:{}), ...(skippedScanPages.length?{skippedScanPages}:{}) }
}
