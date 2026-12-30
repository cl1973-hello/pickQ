import { useI18n } from '../lib/i18n.js'
import BatchImport from './BatchImport.jsx'
import {logEvent} from '../lib/logger.js'
import {SlowLoad} from './SlowLoad.jsx'
import {LibraryPanel} from './LibraryPanel.jsx'
import {MAX_DECK_QUESTIONS,abnormalCount,inspectItems} from '../lib/review.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  Image as ImageIcon,
  UploadCloud
} from 'lucide-react'
import { Modal } from './ui.jsx'
import FolderNameSheet from './FolderNameSheet.jsx'
import {supportsVision} from '../lib/model.js'
import { isPhoto, readSource, processSource } from '../lib/documents.js'
import { configured } from '../lib/model.js'
import {splitByChapters} from '../lib/aiConvert.js'

/* 导入字数规则 */
const CHARS_WARN = 200
const CHARS_LIMIT = 500

const ACCEPT = window.Capacitor?.isNativePlatform?.() ? '*/*' :
  '.xlsx,.csv,.md,.markdown,.txt,.docx,.pdf,.jpg,.jpeg,.png,.webp,.bmp'
const supported = file => /\.(xlsx|csv|md|markdown|txt|docx|pdf|jpe?g|png|webp|bmp)$/i.test(file.name)

export default function ManagePage({setPrefs,
  files,library,
  folders,
  setFolders,
  importFocus = 0,
  prefs,
  cacheVersion,
  onOpenFolder,
  onOpenParse: showReview,
  onImportItems,
  onToast,
  wide = false
}) {
  const tr = useI18n()
  const [batch,setBatch]=useState(null)
  const [paused,pause]=useState(null)
  const active=useRef()
  const [paste,editPaste]=useState('')
  const [companion,attach]=useState(null)
  const [fullAudit,setFull]=useState(false)
  const [status, setStatus] = useState('idle')
  const [progress, setProgress] = useState(0)
  const [source, setSource] = useState('file') // 'file' 电子文件 | 'photo' 拍照
  const [importName, setImportName] = useState('')
  const [nameSheet, setNameSheet] = useState(false)
  const job = useRef(null)
  const camera = useRef(null)
  const gallery = useRef(null)
  const [error, setError] = useState('')
  const uploadRef = useRef(null)
  const fileInputRef = useRef(null)
  /* AI 扫描出的图片（拍照 / 图片文件 / DOCX 内嵌图） */
  const [scanImages, setScanImages] = useState([])
  /* AI 判定为段落文本 → 询问是否转化为题库 */
  const [photoAsk, setPhotoAsk] = useState(null)
  const [skipWarning, setSkipWarning] = useState(false)
  const [convertAsk, setConvertAsk] = useState(null)
  /* 本次解析产出的题目（转换后 / 拍照 / 文件），传给校对页 */
  const [skipped,setSkipped]=useState([])
  const [parsedItems, setParsedItems] = useState(null)

  const onOpenParse=opts=>showReview({...opts,onChange:rows=>{
    setParsedItems(rows)
    if (!rows.length) setStatus('idle')
  }})

  const [uploadOpen,toggleUpload]=useState(false)
  const optIn=prefs.aiImportSelected
  const useAi = optIn && configured(prefs)
  const cancel = () => {
    job.current?.abort()
    setStatus('idle')
    setParsedItems(null)
    setProgress(0)
    setScanImages([])
    setPhotoAsk(null)
    setConvertAsk(null)
    setNameSheet(false)
    setError('')
  }
  useEffect(() => {
    cancel()
    setBatch(null)
    pause(null)

    active.current=null
    editPaste('')
    attach(null)
    return () => job.current?.abort()
  }, [cacheVersion])

  useEffect(() => { if (!prefs.aiEnabled && ['parsing', 'photo'].includes(status)) cancel() }, [prefs.aiEnabled])

  /* 首页「导入题库」→ 聚焦到上传区 */
  useEffect(() => {
    if (importFocus <= 0) return
    toggleUpload(true)
    const t = window.setTimeout(() => {
      uploadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      uploadRef.current?.classList.add('ring-2')
      uploadRef.current?.classList.add('ring-[color:var(--accent)]')
      window.setTimeout(() => {
        uploadRef.current?.classList.remove('ring-2')
        uploadRef.current?.classList.remove('ring-[color:var(--accent)]')
      }, 1800)
    }, 260)
    return () => window.clearTimeout(t)
  }, [importFocus])

  function chooseFiles(input){
    const list=Array.from(input||[])
    if(!list.length)return
    if(!list.every(supported))return onToast("不支持的文件格式，请选择文档或图片")
    if(batch)return onToast('请先完成或取消当前批量解析')
    if(list.length===1)return chooseFile(list[0])
    if(companion)return setError('另附答案仅适用于单份试卷，请先移除答案文件')
    cancel()
    pause(null)
    toggleUpload(true)
    setBatch({files:list,useAi,fullAudit,model:prefs.model,provider:prefs.apiProvider,base:prefs.apiBase})

    setFull(false)
  }
  const chooseFile = (file, camera = false) => {
    if(batch)return onToast("请先完成或取消当前批量解析")
    if (!file) return
    toggleUpload(true)
    if (camera || isPhoto(file)) {
      const key = 'pickq-hide-photo-warning'
      let hidden = false
      try { hidden = localStorage.getItem(key) === '1' } catch {}
      if (!hidden) {
        setSkipWarning(false)
        setPhotoAsk(file)
        return
      }
    }
    handleFile(file)
  }
  const closeWarning = proceed => {
    if (skipWarning) {
      try { localStorage.setItem('pickq-hide-photo-warning', '1') }
      catch { onToast('无法保存提醒偏好，请检查浏览器存储权限') }
    }
    setPhotoAsk(null)
    if (proceed) handleFile(photoAsk)
  }

  const pauseImport=()=>{
    if(active.current)pause(active.current)
    active.current=null
    cancel()
  }
  const handleFile = async (file, convert, resume) => {
    if (!file && !convert) return
    cancel()
    pause(null)
    const checkpoint=resume||{file,convert,companion,completed:new Map(),useAi:convert?.useAi??useAi,fullAudit:convert?.fullAudit??fullAudit,model:prefs.model,provider:prefs.apiProvider}
    const began=performance.now()
    active.current=checkpoint
    // Explicit consent covers this source and its continuation only.

    setFull(false)
    const controller = new AbortController()
    job.current = controller
    const { signal } = controller
    const progress = v => { if (!signal.aborted) setProgress(v) }
    const kind = convert ? 'converted' : isPhoto(file) ? 'photo' : 'file'
    const fileName = convert?.fileName || file?.name || '导入题库'
    setImportName(fileName)
    setSource(kind)
    setStatus(kind === 'photo' ? 'photo' : 'parsing')
    progress(3)
    try {
      const data = checkpoint.data || convert?.data || await readSource(file, signal, progress, false, checkpoint.useAi && supportsVision(prefs))
      signal.throwIfAborted()
      progress(40)
      if(checkpoint.companion&&!checkpoint.data&&!convert&&kind==='file'){
        data.companion=await readSource(checkpoint.companion,signal,progress,true,false)
        if(data.pages.some(p=>p.image)||data.companion.pages.some(p=>p.image))throw Error('双文件匹配需要文字版材料，请先转为文本')
      }
      checkpoint.data=data
      const result = await processSource(data,{...prefs,aiEnabled:checkpoint.useAi&&prefs.aiEnabled,fullAudit:checkpoint.fullAudit},signal,progress,convert?.paragraphs,checkpoint)
      logEvent("import","解析完成",{count:result.items?.length||0,ms:Math.round(performance.now()-began)})
      if(!signal.aborted)active.current=null
      signal.throwIfAborted()
      setSkipped(result.skippedScanPages||convert?.skipped||[])
      if (result.paragraphs) {
        setStatus('idle')
        setConvertAsk({ skipped:result.skippedScanPages, useAi:checkpoint.useAi, fullAudit:checkpoint.fullAudit, data: { originals: result.items || [] }, fileName, paragraphs: result.paragraphs })
        return
      }
      if(!convert){attach(null);editPaste("")}
      const { items } = result
      setScanImages([...new Set(items.flatMap(it => it.images))])
      setParsedItems(items)
      setStatus('done')
      if (kind !== 'file') onOpenParse({ source: kind, items, name: kind === 'photo' ? undefined : fileName.replace(/\.[^.]+$/, '') })
    } catch (err) {
      logEvent("import",signal.aborted?"解析取消":"解析失败",{ms:Math.round(performance.now()-began)},signal.aborted?"warn":"error")
      if (signal.aborted) return
      setStatus('idle')
      if(checkpoint.completed.size)pause(checkpoint)
      else if(convert)setConvertAsk(convert)
      active.current=null
      setError(err.message || '无法解析该文件')
      if (convert) onToast?.(err.message || '创题失败，请重试')
    }
  }
  const originalCount = convertAsk?.data.originals.length || 0
  const doConvert = () => handleFile(null, convertAsk)
  const keepOriginals = () => {
    const { data, fileName } = convertAsk
    setConvertAsk(null)
    setScanImages([...new Set(data.originals.flatMap(it => it.images))])
    setParsedItems(data.originals)
    setStatus('done')
    onOpenParse({ source, items: data.originals, name: fileName.replace(/\.[^.]+$/, '') })
  }
  const cancelConvert = () => { cancel(); onToast?.('已取消导入') }

  /* ---------- 导入字数规则 ---------- */
  const previewItems = parsedItems || []
  const previewTotal = previewItems.length
  /* 预览只给统计：待校对 / 字数偏长 / 超上限 / 无法提取 */
  const checks = useMemo(() => parsedItems?.length ? inspectItems(parsedItems,files) : new Map(),[parsedItems,files])
  const previewBad = abnormalCount(checks)
  const repeats = [...checks.values()].filter(v => v.has('重复')).length
  const previewLong = previewItems.filter(
    (it) => it.text.length > CHARS_WARN && it.text.length < CHARS_LIMIT
  ).length
  const previewOver = previewItems.filter((it) => it.text.length >= CHARS_LIMIT)
    .length
  const previewUnreadable = previewItems.filter((it) => it.unreadable).length

  /* 建议的文件夹名：电子文件取文件名，拍照取「拍照导入 + 日期」 */
  const suggestedName = useMemo(() => {
    if (source === 'photo') {
      const d = new Date()
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      return `拍照导入 ${mm}${dd}`
    }
    const base = importName.replace(/\.[a-zA-Z0-9]+$/, '').trim()
    return base || '导入题库'
  }, [source, importName])

  const confirmNamedImport = async ({folderName,start,...target}) => {
    setNameSheet(false)
    await onImportItems({items:previewItems,folderName,source,start,...target})
  }

  return (
    <div className="relative flex h-full flex-col">
      <header className="shrink-0 px-5 pt-2 pb-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="t-title font-semibold tracking-tight">{tr("管理")}</h1>
          </div>
          <button className="hidden md:block lg:hidden c-accent t-sub py-2" aria-expanded={uploadOpen}
            onClick={()=>toggleUpload(v=>!v)}>{uploadOpen?tr("收起导入"):tr("导入题库")}</button>
        </div>
      </header>

      <div
        className={`flex-1 overflow-y-auto no-scrollbar px-5 pb-[72px] ${
          wide ? 'lg:grid lg:grid-cols-[minmax(240px,30%)_minmax(0,1fr)] items-start gap-x-4 px-3' : ''
        }`}
      >
        {/* ================= 第一大块：导入 ================= */}
        <section className={'rounded-2xl border c-line c-surface p-4 '+(uploadOpen?'md:mb-4':'md:hidden lg:block')}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="t-body font-semibold">{tr("导入")}</h2>
            <span className="flex items-center gap-1.5 t-label c-text-3">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status === 'parsing' || status === 'photo'
                    ? 'bg-[var(--card-vague)] pulse-dot'
                    : 'bg-[var(--card-right)]'
                }`}
              />
              {status === 'parsing'
                ? tr("正在解析…")
                : status === 'photo'
                  ? tr("AI 批量识题中…")
                  : (batch?batch.useAi&&prefs.aiEnabled:useAi) ? tr("AI 已启用") : tr("本地解析")}
            </span>
          </div>

          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden"
            onChange={e => { chooseFile(e.target.files?.[0], true); e.target.value = '' }} />
          <input ref={gallery} type="file" accept="image/*" className="hidden"
            onChange={e=>{chooseFiles(e.target.files);e.target.value=''}} />
          {/* 上传区 */}
          <div ref={uploadRef} className="flex items-stretch gap-2 rounded-xl">
            <label
              tabIndex={0} role="button" aria-label={tr("选择文件导入")}
              onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileInputRef.current?.click()}}}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                chooseFiles(e.dataTransfer.files)
              }}
              className="flex flex-wrap min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed c-line px-3 py-3 transition-colors hover:c-surface-2"
            >
              <input
                ref={fileInputRef} multiple
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  chooseFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg c-accent-bg">
                <UploadCloud size={16} strokeWidth={2.1} className="c-accent" />
              </span>
              <span className="min-w-0">
                <span className="t-sub block truncate font-medium">
                  {tr("选择文件导入 · 可多选")}
                </span>

              </span>
            </label>
            <button
              type="button"
              aria-label={tr("拍照导入")}
              onClick={() => camera.current?.click()}
              className="grid w-14 shrink-0 place-items-center rounded-xl border c-line c-surface-2 c-text-2 transition-colors hover:c-surface-3"
            >
              <Camera size={16} strokeWidth={2.1} />
            </button>
          </div>

          <button type="button" className="c-accent t-sub min-h-[40px]" onClick={()=>gallery.current?.click()}>{tr("从图库选图识题")}</button>
          <p className="t-label c-text-3 mt-2 leading-relaxed">
            TXT · MD · DOCX · PDF · XLSX · CSV
          </p>

          <label className="mt-3 flex items-center gap-2 t-label c-text-2">
            <input type="checkbox" disabled={!!batch||!configured(prefs)||status==='parsing'||status==='photo'} checked={optIn} onChange={e=>{const aiImportSelected=e.target.checked;setPrefs(p=>({...p,aiImportSelected}))}}/>
            {tr("AI 识别")}
          </label>
          {!configured(prefs)&&<p className="mt-1 t-label c-text-3">{tr("在线识别需先配置模型")}</p>}
          <details className="mt-2 t-label">
            <summary className="c-accent py-1 cursor-pointer">{tr("粘贴 · 另附答案 · 解析设置")}</summary>
            <div className="grid gap-2 mt-2">
              <p className="c-text-3">{tr("表格首行可用题号、章节、题型、题干、A 至 H、答案、解析。试题与答案分开时先选答案，再导入一份试题。")}</p>
              <label className="c-surface-2 p-2 rounded-xl">{tr("＋ 答案文件")}　{companion?.name||tr("可选")}
                <input hidden type="file" accept=".md,.markdown,text/plain,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>{attach(e.target.files[0]);e.target.value=''}}/></label>
              {companion&&<button className="c-accent" onClick={()=>attach(null)}>{tr("移除答案文件")}</button>}
              {useAi&&<label><input type="checkbox" checked={fullAudit} onChange={e=>setFull(e.target.checked)}/> 全量 AI 核对（勾选 AI 后默认只核对异常题）</label>}
              <textarea className="pq-input" value={paste} rows="4" placeholder={tr("粘贴题目或教材段落")} onChange={e=>editPaste(e.target.value)}/>
              <button className="pq-primary" disabled={!!batch||!paste.trim()||status==='parsing'} onClick={()=>handleFile(new File([paste],'粘贴题库.txt',{type:'text/plain'}))}>{tr("解析文本")}</button>
            </div>
          </details>
          {batch&&<BatchImport batch={batch} close={()=>setBatch(null)} prefs={prefs} decks={files} folders={folders} save={onImportItems} review={showReview}/>}
          {scanImages.length ? (
            <p className="t-label c-accent mt-1.5 leading-relaxed">
              {tr("已识别")} {scanImages.length} 张图片，将随对应题目一起入库
            </p>
          ) : null}

          {(useAi||active.current?.useAi) && <p className="mt-1 t-label c-text-3">{supportsVision(prefs)?"解析会将文本或扫描图发送至所选模型服务。":"仅向模型发送文字，Android 使用离线 OCR 识图。"}关闭 AI 可使用本地解析。</p>}
          {error && <p role="alert" className="mt-2 t-sub c-bad">{error}</p>}
          {paused&&<div className="mt-2 p-3 rounded-xl c-surface-2 t-label">
            {paused.file?.name||paused.convert?.fileName} · 已保留 {paused.completed.size} 批结果
            <div className="flex justify-between mt-2"><button onClick={()=>{pause(null);active.current=null}}>丢弃</button>
              <button className="c-accent" onClick={()=>{
                if(paused.model!==prefs.model||paused.provider!==prefs.apiProvider)paused.completed.clear()
                handleFile(paused.file,paused.convert,paused)
              }}>{tr("继续解析")}</button></div>
          </div>}
          {/* 解析进度 */}
          {status === 'parsing' || status === 'photo' ? (
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between t-label c-text-3">
                <span className={active.current?.useAi?'ai-flow':''}>
                  {status === 'photo'
                    ? (active.current?.useAi&&supportsVision(prefs)?'AI 正在扫描图片并识题…':'正在离线识别图片…')
                    : active.current?.useAi ? 'AI 正在拆题并规整…' : tr("正在本地解析…")}
                </span>
                <button type="button" className="c-accent" onClick={pauseImport}>{tr("取消解析")}</button>
                <span className="tabular-nums">{Math.round(progress)}%</span>
              </div>
              <div className="h-[4px] w-full overflow-hidden rounded-full c-surface-2">
                <div
                  className="h-full rounded-full c-accent-solid transition-[width] duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : null}

          {status==='done'&&<>
            {!!skipped.length&&<p role="status" className="t-sub c-text-2">已跳过第 {skipped.join('、')} 页扫描/图片页，其余文本页已正常导入。</p>}
          {previewItems.some(q=>!q.answer||!q.explanation)&&<p className="t-label mt-2 c-text-3">{tr('部分答案或解析缺失，可配置 AI 识别或手动补充')}</p>}
          {previewItems.some(q=>q.aiCompleted)&&<p className="t-label mt-2 c-accent">{tr('AI 补全，请核对')}</p>}
          <div className="mt-3 rounded-xl border c-line c-surface-2 px-3.5 py-2">
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="t-label rounded-md c-surface-2 c-text-2 px-1.5 py-[2px]">
                {previewBad} {tr("题异常 ·")} {checks.size-previewBad} {tr("题待校对")}{repeats ? " · "+repeats+" 题重复" : ""}
              </span>
              {previewLong ? (
                <span className="t-label rounded-md c-warn-bg c-warn px-1.5 py-[2px]">
                  {previewLong} {tr("题字数偏长")}
                </span>
              ) : null}
              {previewOver ? (
                <span className="t-label rounded-md c-bad-bg c-bad px-1.5 py-[2px]">
                  {previewOver} {tr("题超上限")}
                </span>
              ) : null}
              {previewUnreadable ? (
                <span className="t-label rounded-md c-bad-bg c-bad px-1.5 py-[2px]">
                  {previewUnreadable} {tr("题文本无法提取")}
                </span>
              ) : null}
            </div>

          </div>
           {previewTotal>MAX_DECK_QUESTIONS&&<p className="mb-2 c-accent t-label">{tr("超过")} {MAX_DECK_QUESTIONS} {tr("题将自动分卷入库")}</p>}
          <button type="button" onClick={()=>onOpenParse({source,items:parsedItems,name:suggestedName})}
            className="mt-3.5 w-full rounded-xl c-accent-solid py-3 t-body font-medium">
            {tr("查看全部")} {previewTotal} {tr("题并校对")}
          </button>
          </>}

          {status === 'done' ? (
            <button
              type="button"
              onClick={() => setNameSheet(true)}
              className="mt-2 w-full rounded-xl py-2 t-label c-text-3 transition-colors hover:c-text-2"
            >
              {tr("跳过校对，直接入库")}
            </button>
          ) : null}
        </section>

        <LibraryPanel {...library} folders={folders} files={files} setFolders={setFolders} open={onOpenFolder} wide={wide} toast={onToast}/>
      </div>

      <SlowLoad busy={status==='parsing'||status==='photo'} label={'正在解析 · '+Math.round(progress)+'%'} cancel={pauseImport}/>
      <Modal open={!!photoAsk} onClose={() => closeWarning(false)} title={tr("图片识别提醒")}>
        <p className="t-sub c-text-2 mt-3 leading-relaxed">{tr("请保持图片清晰、正向，识别后核对公式和选项。")}</p>
        <label className="mt-4 flex items-center gap-2 t-sub c-text-2">
          <input type="checkbox" checked={skipWarning} onChange={e => setSkipWarning(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]" />{tr("不再提示")}
        </label>
        <div className="mt-4 flex gap-2.5">
          <button type="button" onClick={() => closeWarning(false)} className="flex-1 rounded-xl border c-line c-surface py-3 t-body c-text-2">{tr("取消")}</button>
          <button type="button" onClick={() => closeWarning(true)} className="flex-1 rounded-xl c-accent-solid py-3 t-body font-medium">{tr("继续导入")}</button>
        </div>
      </Modal>

      <Modal
        open={!!convertAsk}
        onClose={cancelConvert}
        title={originalCount ? tr("同时检测到题目和段落") : tr("当前数据为文本段落")}
        subtitle={`${convertAsk?.fileName ?? ''} · 检测到 ${
          convertAsk?.paragraphs.length ?? 0
        } 段文字`}
      >
        <p className="t-sub c-text-2 mt-3 leading-[1.7]">
          {tr("是否将这些段落转化为题库？")}
        </p>

        {splitByChapters(convertAsk?.paragraphs||[])&&<p className="t-label c-accent">已检测到长章节，将按章节分别入库</p>}
        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={originalCount ? keepOriginals : cancelConvert}
            className="flex-1 rounded-xl border c-line c-surface py-3 t-body font-medium c-text-2"
          >
            {originalCount ? tr("仅保留原题") : tr("否，取消导入")}
          </button>
          <button
            type="button"
            onClick={doConvert}
            className="flex-1 rounded-xl c-accent-solid py-3 t-body font-medium"
          >
            {tr("是，转化为题库")}
          </button>
        </div>
      </Modal>

      {/* ---------- 命名文件夹后入库 ---------- */}
      <FolderNameSheet folders={folders}
        open={nameSheet}
        onClose={() => setNameSheet(false)}
        onConfirm={confirmNamedImport}
        defaultName={suggestedName}
        count={previewTotal}
        source={source}
      />

    </div>
  )
}
