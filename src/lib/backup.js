import {fonts} from './display.js'
import {zoomPrefs} from './readingZoom.js'
import {safeRatio} from './aiConvert.js'
import { orderedFolders,migrateLibrary } from './library.js'
import {themes} from './themes.js'
import {types} from './study.js'
const options=['dark','accent','visitSort','scale','instantJudge','swipeGesture','animations','threshold','autoNext','mix','dense','order']
const safe=p=>({
  ...(['light','dark','system'].includes(p?.themeMode)?{themeMode:p.themeMode}:p?.oled===true||typeof p?.dark==='boolean'?{themeMode:p.oled||p.dark?'dark':'light'}:{}),
  ...(p?.font!==undefined?{font:Object.hasOwn(fonts,p.font)?p.font:'system'}:{}),
  ...(['horizontal','vertical'].includes(p?.readingFlow)?{readingFlow:p.readingFlow}:{}),
  ...(typeof p?.aiImportSelected==='boolean'?{aiImportSelected:p.aiImportSelected}:{}),
  ...(['zh-CN','zh-TW','en'].includes(p?.language)?{language:p.language}:{}),
  ...Object.fromEntries(['keySound','vibration','visionEnabled'].filter(k=>typeof p?.[k]==='boolean').map(k=>[k,p[k]])),
  ...(Number.isFinite(p?.readingZoom)?zoomPrefs(p):{}),
  ...(p?.aiRatio?{aiRatio:safeRatio(p.aiRatio)}:{}),...Object.fromEntries(options.filter(k=>typeof p?.[k]==='boolean'||[...Object.keys(themes),'teal','blue','amber','asc','desc','seq','random','md','lg',1,2,3].includes(p?.[k])).map(k=>[k,p[k]]))})
const limit=256*1024*1024
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
const strings=v=>Array.isArray(v)&&v.every(x=>typeof x==='string')
const idOk=id=>typeof id==='string'&&id.length>0&&!Object.hasOwn(Object.prototype,id)&&id!=='prototype'
const check=ok=>{if(!ok)throw Error('备份格式、题目编号或关联数据异常，已保留本机数据')}
const size=v=>new Blob([JSON.stringify(v)]).size
export function usage(state){
  let images=0
  const seen=new Set()
  const decks=JSON.stringify(state.decks,(key,v)=>{
    if(key!=='src'||typeof v!=='string')return v
    if(!seen.has(v))images+=v.length
    seen.add(v)
    return ''
  })
  return [['题库',new Blob([decks]).size+size(state.patches)],['配图',images],['学习记录',size(state.records)+size(state.starred)+size(state.meta)]]
}
export async function encodeBackup(state,prefs){
  const src=new Map()
  const json=JSON.stringify({format:'pickq-1',created:Date.now(),state,prefs:safe(prefs)},(key,v)=>{
    if(key==='apiKey')return undefined
    if(key==='src'&&typeof v==='string'){
      if(src.has(v))return src.get(v)
      src.set(v,src.size)
    }
    return v
  })
  const blob=new Blob([json])
  if(blob.size>limit)throw Error('备份超过 256 MB，请先分批导出题库')
  return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob()
}
function question(q){
  check(object(q)&&idOk(q.id)&&Object.hasOwn(types,q.type)&&typeof q.stem==='string'&&strings(q.answer))
  check(!q.options||Array.isArray(q.options)&&q.options.every(o=>typeof o?.key==='string'&&typeof o.text==='string'))
  check(!q.images||Array.isArray(q.images)&&q.images.every(im=>/^data:image\/[a-z0-9.+-]+;base64,/i.test(im?.src)))
  check(!q.accept||Array.isArray(q.accept)&&q.accept.every(strings))
  for(const key of ['note','explanation','chapter','originalNo','model'])check(q[key]==null||typeof q[key]==='string')
}
export async function decodeBackup(blob,local){
  check(blob.size<=limit)
  const reader=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks=[]
  let bytes=0
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    bytes+=value.length
    if(bytes>limit){await reader.cancel();throw Error('备份解压后超过 256 MB')}
    chunks.push(value)
  }
  const images=[]
  const data=JSON.parse(await new Blob(chunks).text(),(key,v)=>{
    if(key)check(idOk(key))
    if(key==='src'){
      if(typeof v==='number'){check(typeof images[v]==='string');return images[v]}
      images.push(v)
    }
    return v
  })
  check(data.format==='pickq-1'&&object(data.state))
  const {decks,folders,records,starred,patches,meta}=data.state
  check([decks,folders,records,starred,patches,meta].every(object)&&meta.initialized)
  const ids=new Set()
  for(const [id,f] of Object.entries(folders))check(f.id===id&&typeof f.name==='string'&&(!f.parentId||folders[f.parentId]))
  const migrated=migrateLibrary({folders,decks})
  orderedFolders(Object.values(migrated.folders))
  for(const [id,d] of Object.entries(decks)){
    check(id===d.id&&folders[d.folderId]&&typeof d.name==='string'&&Array.isArray(d.importedQuestions)&&d.importedQuestions.length===d.qCount)
    check(strings(d.keywords)&&typeof d.snippet==='string')
    for(const q of d.importedQuestions){
      question(q)
      check(!ids.has(q.id))
      ids.add(q.id)
      if(patches[q.id])question({...q,...patches[q.id]})
    }
  }
  check(Array.isArray(meta.inbox||[])&&object(meta.plans||{}))
  for(const m of meta.inbox||[])check(object(m)&&idOk(m.id)&&idOk(m.deckId)&&strings([m.day,m.name,m.title,m.body])&&Number.isInteger(m.done)&&Number.isInteger(m.quota))
  check(Array.isArray(meta.visits||[])&&object(meta.practiceDrafts||{}))
  for(const v of meta.visits||[])check(object(v)&&idOk(v.id)&&typeof v.title==='string'&&typeof v.summary==='string'&&Number.isFinite(v.at))
  for(const d of Object.values(meta.practiceDrafts||{})){
    check(object(d)&&strings(d.ids)&&object(d.orders)&&object(d.attempts)&&object(d.fillText)&&Number.isInteger(d.index)&&d.index>=0&&d.index<d.ids.length)
  }
  check(!meta.lastTest||strings(meta.lastTest.unanswered))
  check(Array.isArray(meta.history||[])&&object(meta.savedExams||{})&&object(meta.positions||{}))
  for(const r of meta.history||[]){
    check(Array.isArray(r.rows)&&r.rows.length&&Array.isArray(r.groups)&&object(r.answers)&&typeof r.title==='string'&&Number.isFinite(r.score)&&r.totalPoints>0)
    r.rows.forEach(question)
  }
  for(const exam of Object.values(meta.savedExams||{}))check(strings(exam.ids)&&exam.ids.every(id=>ids.has(id))&&object(exam.draft?.attempts)&&object(exam.draft.fillText))
  for(const r of Object.values(records))check(object(r)&&(!r.selected||strings(r.selected)))
  const duplicates=Object.values(decks).filter(d=>local.decks[d.id]||Object.values(local.decks).some(other=>other.name===d.name))
  return {state:{...migrated,records,starred,patches,meta},count:ids.size,duplicates:duplicates.length,prefs:safe(data.prefs),created:data.created}
}
