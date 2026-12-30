import {visionHint} from './model.js'

export function cleanScan(text) {
  let last = ''
  return text.replace(/[Ａ-Ｈ０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
    .replace(/([A-H0O\d])\s*[．]/g,'$1.')
    .split(/\r?\n/).map(s=>{
      let line=s.trim()
      if(/^(?:得分\s*\d*\s*评卷人|座位号[工口]?|试卷代号[：:]\s*\d+)$/.test(line))return ''
      if(/^[一二三四五六七八九十]+、计算题[（(]/.test(line))return '计算题'
      if(last==='C' && /^[O0][.、](?!\d)/.test(line)) line='D.'+line.slice(2)
      if (/^\d+[.、]/.test(line)) last=''
      if(last && /^[B-H][一-龥]/.test(line) && line.charCodeAt(0)===last.charCodeAt(0)+1)
        line=line[0]+'.'+line.slice(1)
      for(const m of line.matchAll(/(?:^|\s)([A-H])[.、]/g)) last=m[1]
      return line
    }).filter(line=>line && !/^[（(]\d+号[）)].*第\d+页[（(]共\d+页[）)]$/.test(line)).join('\n')
}

async function recognizePage(image,reader,signal) {
  const src=image.load?await image.load():image.src
  signal.throwIfAborted()
  let cancel
  const stopped=new Promise((_,reject)=>{
    cancel=()=>reject(signal.reason||Error('已取消'))
    signal.addEventListener('abort',cancel,{once:true})
  })
  try { return cleanScan(await Promise.race([reader(src,signal),stopped])) }
  finally { signal.removeEventListener('abort',cancel) }
}

export async function scanPages(pages, reader, signal, progress) {
  const result=[]
  for (const [i,page] of pages.entries()) {
    signal.throwIfAborted()
    if (!page.image) { result.push(page); continue }
    const {chapter}=page.image
    let text=''
    try {
      if(reader) text=await recognizePage(page.image,reader,signal)
    } catch (e) {
      signal.throwIfAborted()
      if(pages.length===1) throw e
    }
    signal.throwIfAborted()
    result.push({pageNumber:page.pageNumber||i+1,chapter,text,ocr:true,skipped:!text})
    progress(5+35*(i+1)/pages.length)
  }
  return result
}

export function usablePages(pages,reader) {
  const skippedScanPages=pages.filter(p=>p.skipped).map(p=>p.pageNumber)
  if(skippedScanPages.length && !pages.some(p=>p.text?.trim()||p.image))
    throw Error(reader?'离线 OCR 未识别到文字，请提供清晰图片':visionHint)
  return {pages,skippedScanPages}
}

// Only inspect adjacent boundaries. A skipped page or a new paper breaks continuity.
export function joinPages(pages) {
  const uncertain=[]
  let text='', previous
  for(const page of pages) {
    const body=page.text?.trim()||''
    let separator='\n'
    if(previous?.text && body && previous.chapter===page.chapter) {
      const last=previous.text.trim().split('\n').at(-1)
      const first=body.split('\n')[0]
      const header=/^(?:绝密|注意事项|关注公众号|本试卷|答案|解析|答[：:]|参考答案)/.test(first)
      const continued=/^[B-H][.、．]/.test(first) && /[A-G][.、．]/.test(last)
      if(!header && !continued && !/[。！？?!；;.]$/.test(last) &&
        /^(?:\d+[.、．]|材料|[A-H][.、．])/.test(last) &&
        /^(?:[a-z]|[\u4e00-\u9fff])/.test(first) &&
        !/^(?:第|材料|答案|参考答案|解析|答[：:]|[一二三四五六七八九十]+[、.]|(?:单选|多选|判断|简答|计算|填空)题)/.test(first)) {
        separator=/[a-z]$/i.test(last)&&/^[a-z]/.test(first)?' ':''
        uncertain.push(first.slice(0,12))
      }
    }
    text+=separator+body
    previous=page
  }
  return {text:text.trim(),uncertain}
}
