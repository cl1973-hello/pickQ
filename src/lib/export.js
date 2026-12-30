import { zipSync, strToU8 } from 'fflate'

const escapeXml = s => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

function docx(text) {
  const body = text.split('\n').map(line =>
    '<w:p><w:r><w:t xml:space="preserve">' + escapeXml(line) + '</w:t></w:r></w:p>').join('')
  return wordDocument(body)
}

function wordDocument(body,images=[]){
  const media={}
  const relationships=images.map(({bytes},i)=>{
    media['word/media/card'+i+'.png']=bytes
    return '<Relationship Id="ink'+i+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/card'+i+'.png"/>'
  })
  if(images.length)media['word/_rels/document.xml.rels']=strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relationships.join('')+'</Relationships>')
  const bytes = zipSync({
    ...media,
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': strToU8('<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '</w:body></w:document>')
  })
  return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}

// Render with local Chinese fonts and embed the text for lossless re-import.
async function pdf(text) {
  const { PDFDocument } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  await doc.attach(strToU8(text), 'pickq.txt', { mimeType: 'text/plain' })
  const canvas = document.createElement('canvas')
  canvas.width = 1190
  canvas.height = 1684
  const ctx = canvas.getContext('2d')
  let y
  function clear() {
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'black'
    ctx.font = '25px system-ui'
    y = 100
  }
  async function flush() {
    const img = await doc.embedPng(canvas.toDataURL('image/png'))
    doc.addPage([595,842]).drawImage(img, { x: 0, y: 0, width: 595, height: 842 })
    clear()
  }
  async function draw(line) {
    if (y > 1590) await flush()
    ctx.fillText(line, 84, y)
    y += line ? 43 : 24
  }
  clear()
  for (const line of text.split('\n')) {
    let run = ''
    for (const char of line) {
      if (ctx.measureText(run + char).width > 1020) {
        await draw(run)
        run = ''
      }
      run += char
    }
    await draw(run)
  }
  await flush()
  return new Blob([await doc.save()], { type: 'application/pdf' })
}

export async function exportBlob(targets, kind) {
  if (!['txt', 'docx', 'pdf'].includes(kind)) throw new Error('不支持该导出格式')
  const lines = []
  let n = 0
  for (const f of targets) {
    for (const q of f.importedQuestions) {
      lines.push((++n) + '. [' + q.typeLabel + '] ' + q.stem)
      for (const o of q.options || []) lines.push(o.key + '. ' + o.text)
      lines.push('标准答案：' + q.answer.join('、'))
      if (q.explanation) lines.push('考点解析：' + q.explanation)
      lines.push('')
    }
  }
  const text = lines.join('\n')
  if (kind === 'docx') return docx(text)
  if (kind === 'pdf') return pdf(text)
  return new Blob([text], { type: 'text/plain;charset=utf-8' })
}
export function readingFields(q){
  const answer=q.answer.map(key=>{
    const o=q.options?.find(o=>o.key===key)
    return o?key+'．'+o.text:key
  }).join('、')
  const options=q.options?.map(o=>o.key+'．'+o.text).join('\n')
  return {stem:q.stem,...(options?{options}:{}),answer:answer||'待校对',explanation:q.explanation||'暂无解析'}
}
// Ranges use DOM string offsets. Ignore annotations if the source text was edited.
function segments(text,mark,selection){
  const ranges=mark?.text===text?(Array.isArray(mark.ranges)?mark.ranges:[mark]):[]
  const points=new Set([0,text.length])
  for(const r of [...ranges,selection]){
    if(r?.start>=0&&r.end<=text.length&&r.end>r.start){points.add(r.start);points.add(r.end)}
  }
  const cuts=[...points].sort((a,b)=>a-b)
  return cuts.slice(1).map((end,i)=>{
    const start=cuts[i]
    const r=ranges.find(r=>r.start<=start&&r.end>=end)
    return {start,end,highlight:r?.highlight||false,bold:!!r?.bold}
  })
}
export function runs(text,mark){
  return segments(text,mark).map(r=>({...r,text:text.slice(r.start,r.end)}))
}
export function hasStyle(selection,mark,style){
  if(!selection)return false
  const {text,start,end}=selection
  return segments(text,mark).filter(r=>r.start<end&&r.end>start).every(r=>r[style])
}
export function editMark(selection,mark,style,color){
  const {text,start,end}=selection
  const add=!hasStyle(selection,mark,style)
  const ranges=[]
  for(const r of segments(text,mark,selection)){
    if(r.start>=start&&r.end<=end){
      if(style==='erase')continue
      r[style]=style==='highlight'&&color?color:add
    }
    if(!r.highlight&&!r.bold)continue
    const last=ranges.at(-1)
    if(last?.end===r.start&&last.bold===r.bold&&last.highlight===r.highlight)last.end=r.end
    else ranges.push(r)
  }
  return ranges.length?{text,ranges}:null
}
export function readingDoc(title,rows,marks={},images={}){
  const media=[]
  const run=({text,bold,highlight})=>'<w:r><w:rPr>'+(bold?'<w:b/>':'')+(typeof highlight==='string'&&/^#[0-9a-f]{6}$/i.test(highlight)?'<w:shd w:val="clear" w:fill="'+highlight.slice(1)+'"/>':highlight?'<w:highlight w:val="yellow"/>':'')+'</w:rPr>'+
    text.split('\n').map(line=>'<w:t xml:space="preserve">'+escapeXml(line)+'</w:t>').join('<w:br/>')+'</w:r>'
  const line=text=>'<w:p>'+run({text,bold:true})+'</w:p>'
  let xml=line(title),last
  for(const [i,q] of rows.entries()){
    if(last!==q.type)xml+=line(q.typeLabel)
    last=q.type
    for(const [key,text] of Object.entries(readingFields(q))){
      const label={stem:(i+1)+'. ',options:'选项　',answer:'标准答案　',explanation:'解析　'}[key]
      xml+='<w:p>'+run({text:label,bold:true})+runs(text,marks[q.id]?.[key]).map(run).join('')+'</w:p>'
    }
    for(const image of images[q.id]||[]){
      const id=media.push(image)-1,cx=4800000,cy=Math.round(cx*image.height/image.width)
      const extent='cx="'+cx+'" cy="'+cy+'"'
      xml+='<w:p><w:r><w:drawing><wp:inline><wp:extent '+extent+'/>'+
        '<wp:docPr id="'+(id+1)+'" name="第 '+(i+1)+' 题批注"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'+
        '<pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="card'+id+'.png"/><pic:cNvPicPr/></pic:nvPicPr>'+
        '<pic:blipFill><a:blip r:embed="ink'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
        '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext '+extent+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'+
        '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    }
  }
  return wordDocument(xml,media)
}
