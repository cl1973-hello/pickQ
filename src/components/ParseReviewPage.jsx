import {changeType} from '../lib/review.js'
import {Picture} from './ImageViewer.jsx'
import { useI18n } from '../lib/i18n.js'
import { Formula } from './Formula.jsx'
import BatchNav from './BatchNav.jsx'
import {MAX_DECK_QUESTIONS,isAbnormal,abnormalCount,batchSize, inspectItems, reviewSummary } from '../lib/review.js'
import { normalizeItem, validationError } from '../lib/questions.js'
import {configured,conciseExplanations,extract, holdSuggestion,repairAbnormalItems } from '../lib/model.js'
import { useMemo, useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  Check,
  Combine,
  FolderDown,
  Pencil,
  Sparkles,
  TriangleAlert,
  Wand2
} from 'lucide-react'
import { Sheet, Modal } from './ui.jsx'
import FolderNameSheet from './FolderNameSheet.jsx'

const TYPES = ['单选题', '多选题', '判断题', '填空题', '简答题', '计算题']

export default function ParseReviewPage({ batchReview,folders,
  files, items, onChange, prefs, suggestedName,
  total,
  source = 'file',
  onBack,
  onConfirm,
  onStart,
  onToast
}) {
  const tr = useI18n()
  const [list, setList] = useState(items)
  useEffect(()=>{ if(list!==items) onChange?.(list) },[list,items,onChange])
  const [selected,setSelected]=useState(null)
  const [deleting,setDeleting]=useState(false)
  const press=useRef(null)
  const suppress=useRef(false)
  const cancelPress=()=>{
    clearTimeout(press.current?.timer)
    press.current=null
  }
  useEffect(()=>cancelPress,[])
  const beginPress=e=>{
    suppress.current=false
    if (selected || busyId || !e.isPrimary || e.button!==0 || e.target.closest('button')) return
    cancelPress()
    press.current={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
      suppress.current=true
      setSelected(new Set())
    },480)}
  }
  const toggle=id=>{
    if (!selected || suppress.current) {suppress.current=false;return}
    setSelected(prev=>{
      const next=new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }
  const deleteSelected=()=>{
    setList(prev=>prev.filter(q=>!selected.has(q.id)))
    setSelected(null)
    setDeleting(false)
    select('全部')
  }
  const [confirmIssues, setConfirmIssues] = useState(false)
  const [filter,setFilter]=useState('全部')
  const onlyBad=filter!=='全部'
  const [skip,setSkip]=useState(false)
  const [target,setTarget]=useState(null)
  const [nameOpen, setNameOpen] = useState(false)
  const [edit, setEdit] = useState(null)
  const [doneOpen, setDoneOpen] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [saved, setSaved] = useState({ folderName: '', deckId: null })

  const indices = useMemo(() => new Map(list.map((q,i) => [q.id,i])), [list])
  const issues=useMemo(()=>inspectItems(list,files),[list,files])
  const badCount=abnormalCount(issues)
  const unreadableCount=list.filter(q=>q.unreadable).length
  const shown=list.filter(q=>!onlyBad || (filter==='异常' ? isAbnormal(issues.get(q)) : issues.get(q)?.has(filter)))
  const [page,setPage] = useState(0)
  const batch=Math.min(page,Math.max(0,Math.ceil(shown.length/batchSize)-1))
  const scroll=useRef(null)
  useEffect(()=>{scroll.current?.scrollTo(0,0)},[batch])
  const select=value=>{setFilter(value);setTarget(null);setPage(0);scroll.current?.scrollTo(0,0)}
  const jump=()=>{
    const first=shown.findIndex(q=>isAbnormal(issues.get(q)))
    if(first<0) return onToast('当前没有异常题')
    const after=shown.findIndex(q=>q.id===target?.id)
    const next=shown.findIndex((q,i)=>i>after && isAbnormal(issues.get(q)))
    const i=next<0?first:next
    setPage(Math.floor(i/batchSize))
    setTarget({id:shown[i].id})
  }
  const focus=useRef(null)
  useEffect(()=>{focus.current?.scrollIntoView({block:'center'})},[target])
  const isPhoto = source === 'photo'
  const defaultFolderName = useMemo(() => {
    if (suggestedName || !isPhoto) return suggestedName || '导入题库'
    const d = new Date()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return `拍照导入 ${mm}${dd}`
  }, [isPhoto])

  /* ---------- 单题操作 ---------- */
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  const [prompt,ask]=useState(false),[progress,report]=useState(null)
  const [repairPrompt,askRepair]=useState(false)
  const startRepair=()=>{
    if(busyId || !badCount)return
    if(!configured(prefs))return onToast(tr('请先在「我的 → 模型」配置在线 AI'))
    askRepair(true)
  }
  const repair=async()=>{
    askRepair(false)
    const ctrl=new AbortController()
    request.current=ctrl
    setBusyId('repair')
    report({done:0,total:badCount})
    try {
      const result=await repairAbnormalItems(list,prefs,ctrl.signal,({items,done,total})=>{
        setList(items)
        report({done,total})
      },files)
      onToast((result.stopped?tr('已停止，'):result.failed?tr('部分请求失败，'):'')+
        tr('已修复')+' '+result.fixed+' '+tr('题，仍需人工核对')+' '+result.remaining+' '+tr('题'))
    }catch(error){onToast(error.message)}
    finally{setBusyId(null);report(null)}
  }
  const targets=list.filter(q=>!isAbnormal(issues.get(q))&&!q.explanation?.trim())
  const explain=async()=>{
    ask(false)
    const ctrl=new AbortController()
    request.current=ctrl
    setBusyId('explain')
    const total=targets.length
    let done=0,failed=0
    report({done,total})
    try{
      for(let i=0;i<total;i+=8){
        const rows=targets.slice(i,i+8)
        try{
          const values=await conciseExplanations(prefs,rows,ctrl.signal)
          ctrl.signal.throwIfAborted()
          const results=new Map(rows.map((q,j)=>[q.id,values[j]]))
          failed+=values.filter(v=>!v).length
          setList(prev=>prev.map(q=>results.get(q.id)&&!q.explanation?.trim()?{...q,explanation:results.get(q.id)}:q))
        }catch(error){
          if(ctrl.signal.aborted)break
          failed+=rows.length
          if(/密钥|权限|额度|频繁/.test(error.message)){failed+=total-i-rows.length;done=total;break}
        }
        done+=rows.length
        report({done,total})
      }
      onToast((ctrl.signal.aborted?'已停止，':'')+'已补全 '+(done-failed)+' 题'+(failed?'，失败 '+failed+' 题':''))
    }finally{setBusyId(null);report(null)}
  }
  const startExplanations=()=>{
    if(progress)return request.current?.abort()
    if(!configured(prefs))return onToast('请先在「我的 → 模型」配置在线 AI')
    if(!targets.length)return onToast('当前可补全题目均已有解析')
    ask(true)
  }
  const openEdit = item => setEdit({
    ...item, optionLines: item.options.map(o => o.key + '. ' + o.text).join('\n')
  })
  const saveEdit = () => {
    const options = edit.optionLines.split('\n').filter(s => s.trim()).map((s,i) => {
      const match = s.match(/^([a-z])[.、:：]\s*(.*)/i)
      return { key: match?.[1] || String.fromCharCode(65 + i), text: match ? match[2] : s }
    })
    const next = normalizeItem({ ...edit, answerConflict:false, options, unreadable: false, needReview: false, reviewNote: '' })
    if (edit.note) next.note = edit.note
    if (validationError(next)) return onToast(validationError(next))
    const changed=changeType(list,edit.id,next)
    const pos=changed.findIndex(q=>q.id===edit.id)
    setList(changed)
    if(list.find(q=>q.id===edit.id)?.typeLabel!==next.typeLabel){
      setFilter('全部');setPage(Math.floor(pos/batchSize));setTarget({id:edit.id})
      setEdit(null)
      return onToast(tr('已移至')+tr(next.typeLabel)+' #'+changed[pos].number)
    }
    setEdit(null)
    onToast('已保存该题修改')
  }

  const mergeWithNext = (item, i) => {
    const next = list[i + 1]
    if (next&&next.volumeTitle!==item.volumeTitle)return onToast('不同章节的题目不能合并')
    if (!next) {
      onToast?.('这是最后一题，没有可合并的下一题')
      return
    }
    const merged = {
      ...item,
      text: `${item.text} ${next.text}`,
      options: item.options.length ? item.options : next.options,
      answer: item.answer || next.answer,
      explanation: [item.explanation, next.explanation].filter(Boolean).join('\n'),
      images: [...item.images, ...next.images],
      needReview: true, reviewNote: '合并后请确认题型与答案'
    }
    setList((l) => [...l.slice(0, i), merged, ...l.slice(i + 2)])
    onToast?.('已与下一题合并')
  }

  const reparse = async item => {
    if (busyId) return
    const controller = new AbortController()
    request.current = controller
    setBusyId(item.id)
    try {
      const { images, note, ...material } = item
      const output = await extract(prefs, JSON.stringify(material), controller.signal, item.unreadable ? images[0]?.src : null)
      if (output.length !== 1) return onToast('返回题数不符，已保留原题')
      const next = !item.answer && output[0].answer ? holdSuggestion(output[0], output[0].answer) : output[0]
      if(item.answer&&item.answer!==next.answer){
        next.suggestedAnswer=next.answer
        next.answer=item.answer
        next.answerConflict=true
        next.reviewNote='与原答案冲突，已保留原答案'
      }
      next.originalNo=item.originalNo
      next.chapter=item.chapter
      next.volumeTitle=item.volumeTitle
      if (note) next.note = note
      setList(l => l.map(it => it === item ? { ...next, images, id: item.id, needReview: true } : it))
    } catch (err) {
      if (!controller.signal.aborted) onToast(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const candidates=useMemo(()=>skip ? list.filter(it=>!issues.get(it)?.has('重复')) : list,[list,issues,skip])
  const usable=candidates.filter(it=>it.text.length<500)
  const warnings=reviewSummary(candidates.filter(q=>isAbnormal(issues.get(q))),issues)
  const prepare=()=>{
    if (busyId) return onToast('请等待重整完成')
    if (!candidates.length) return onToast('没有可入库的题目')
    if (warnings.length) setConfirmIssues(true)
    else setNameOpen(true)
  }

  return (
    <div className="relative flex h-full flex-col c-bg">
      {/* 顶部汇总条 */}
      <header className="z-20 shrink-0 border-b c-line bg-[var(--surface)] px-4 pt-2 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={selected ? ()=>setSelected(null) : onBack}
            aria-label={tr("返回")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
          >
            <ArrowLeft size={18} strokeWidth={2.2} />
          </button>
          <h1 className="t-title min-w-0 flex-1 truncate font-semibold tracking-tight">
            {selected ? tr("已选")+' '+selected.size+' / '+list.length : isPhoto ? tr("拍照拆题预览与校对") : tr("拆题预览与校对")}
          </h1>
          {!selected && busyId==='repair' && progress ? <>
            <span role="status" className="shrink-0 c-accent t-label tabular-nums">{tr('修异常')} {progress.done}/{progress.total}</span>
            <button className="shrink-0 c-warn-bg c-warn rounded-full px-3 py-2 t-label" onClick={()=>request.current?.abort()}>{tr('停止')}</button>
          </> : !selected && <>
          {!progress && <button disabled={!badCount||!!busyId} onClick={startRepair}
            className="flex shrink-0 gap-1 items-center rounded-full c-accent-solid px-2 py-2 t-label disabled:opacity-40">
            <Wand2 size={14}/>{tr('修异常')} {badCount}
          </button>}
          <button className="flex shrink-0 gap-1 items-center rounded-full c-accent-bg c-accent px-2 py-2 t-label" disabled={!!busyId&&!progress} onClick={startExplanations}>
          <Sparkles size={14}/>{progress?tr("停止")+' '+progress.done+'/'+progress.total:tr("补解析")}</button></>}
          {selected && <>
            <button className="rounded-xl pq-danger px-3 py-2 t-sub disabled:opacity-40" disabled={!selected.size} onClick={()=>setDeleting(true)}>{tr("删除")}</button>
            <button className="c-accent px-2 py-2 t-sub" onClick={()=>{
              select('全部')
              setSelected(selected.size===list.length ? new Set() : new Set(list.map(q=>q.id)))
            }}>{selected.size===list.length?tr("取消全选"):tr("全选")}</button>
          </>}
        </div>

        <div className="mt-2 flex items-center gap-2">
          <span className="t-sub font-medium">
            {tr("已识别")}{' '}
            <span className="c-accent font-semibold tabular-nums">{list.length}</span>{' '}
            {tr("道题")}
          </span>
          <button
            type="button"
            onClick={() => select(onlyBad?'全部':'异常')}
            className={`t-label flex items-center gap-1 rounded-full border px-2 py-[3px] font-medium transition-colors ${
              onlyBad
                ? 'c-warn-bg c-warn c-warn-line'
                : 'c-warn-bg c-warn c-warn-line'
            }`}
          >
            <TriangleAlert size={11} />
            {badCount} {tr("题异常")}
            {onlyBad ? ' ' + tr("· 仅看异常") : ''}
          </button>
          {unreadableCount ? (
            <span className="t-label rounded-full c-bad-bg c-bad px-2 py-[3px] font-medium">
              {unreadableCount} {tr("题文本无法提取")}
            </span>
          ) : null}
        </div>
        <div className="mt-2 flex items-center gap-1 flex-wrap t-label">
          {['全部','缺答案','乱码','答案冲突','重复','待校对'].map(k=><button key={k}
            className={'rounded-lg p-1.5 '+(filter===k?'c-accent-solid':'c-surface-2')} onClick={()=>select(k)}>{tr(k)}</button>)}
          <button className="c-accent p-1.5" onClick={jump}>{tr("下一道异常题")}</button>
        </div>
        {[...issues.values()].some(v=>v.has('重复')) && <label className="flex gap-2 mt-2 items-center t-label c-warn">
          <input type="checkbox" checked={skip} onChange={e=>setSkip(e.target.checked)}/>{tr("入库时跳过重复题（含答案冲突）")}
        </label>}
      </header>
      {list.some(q=>q.volumeTitle)&&<p className="px-4 c-text-3 t-label">{tr("入库时按章节分别保存，题库使用章节名")}</p>}
      {list.some(q=>!q.answer||!q.explanation)&&<p className="px-4 py-1 c-text-3 t-label">{tr('部分答案或解析缺失，可配置 AI 识别或手动补充')}</p>}
      {list.length>MAX_DECK_QUESTIONS&&<p className="px-4 py-1 c-accent t-label">{tr("超过")} {MAX_DECK_QUESTIONS} {tr("题将自动分卷入库")}</p>}
      <BatchNav total={shown.length} page={batch} change={setPage}/>

      {/* 题目卡片流 */}
      <div ref={scroll} className="flex-1 overflow-y-auto no-scrollbar px-4 pt-3 pb-4">
        <ul className="flex flex-col gap-2.5">
          {shown.slice(batch*batchSize,(batch+1)*batchSize).map((item) => {
            const realIndex = indices.get(item.id)
            return (
              <li
                onPointerDown={beginPress} onPointerUp={cancelPress} onPointerCancel={cancelPress} onPointerLeave={cancelPress}
                onPointerMove={e=>{
                  const p=press.current
                  if(p && Math.hypot(e.clientX-p.x,e.clientY-p.y)>10) cancelPress()
                }}
                onContextMenu={e=>{
                  e.preventDefault()
                  cancelPress()
                  if (!busyId && !selected) {suppress.current=true;setSelected(new Set())}
                }}
                onClick={selected ? ()=>toggle(item.id) : undefined}
                role={selected?'checkbox':undefined} aria-checked={selected?.has(item.id)}
                tabIndex={selected?0:undefined}
                onKeyDown={e=>{
                  if (selected && [' ','Enter'].includes(e.key)) {e.preventDefault();suppress.current=false;toggle(item.id)}
                }}
                key={item.id} ref={target?.id===item.id?focus:null}
                style={target?.id===item.id?{outline:'2px solid var(--accent)'}:undefined}
                className={`select-none rounded-2xl border p-3.5 transition-colors ${
                  item.unreadable
                    ? 'c-bad-bg border c-bad-line'
                    : isAbnormal(issues.get(item))
                      ? 'c-warn-bg border c-warn-line'
                      : 'c-surface border c-line'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {selected && <span className={'mt-0.5 grid place-items-center shrink-0 w-5 h-5 rounded-full border '+(selected.has(item.id)?'pq-danger border-transparent':'c-line c-surface')}>
                    {selected.has(item.id) && <Check size={14}/>}
                  </span>}
                  <span className="t-label c-text-3 w-5 shrink-0 pt-[3px] tabular-nums">
                    {String(realIndex + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="t-label rounded c-surface-2 c-text-2 px-1.5 py-[2px]">
                        {tr(item.typeLabel)}
                      </span>
                      {item.unreadable ? (
                        <span className="t-label c-bad font-medium">{tr("文本无法提取")}</span>
                      ) : issues.has(item) ? (
                        <span className={isAbnormal(issues.get(item))?"t-label c-warn font-medium":"t-label c-text-3"}>{[...issues.get(item)].join(' · ')}</span>
                      ) : (
                        <Check size={12} className="c-ok shrink-0" />
                      )}
                    </div>
                    {item.sourcePage&&<p className="t-label c-text-3 mt-1">PDF · {tr('第')}{item.sourcePage}{tr('页')}{item.originalNo&&' · '+tr('原题')+' '+item.originalNo}</p>}
            {item.group_context && !item.text?.startsWith(item.group_context) && <details className="my-2 whitespace-pre-wrap break-anywhere" onClick={e=>e.stopPropagation()}><summary>{tr("阅读材料")}</summary><Formula text={item.group_context}/></details>}
                    <p className="t-sub c-text-2 mt-1.5 line-clamp-2 leading-[1.55]">
                      {item.volumeTitle&&<span className="c-accent t-label block">{item.volumeTitle}</span>}
                      <Formula text={item.text}/>
                    </p>
                    <p className="t-label c-text-3 mt-1.5">
                      {tr("答案预览：")}
                      <span className="c-text-2"><Formula text={item.answer||tr(item.typeLabel==='简答题'?'无参考答案，可自评':'待确认')}/></span>
                    </p>
                    {item.options.map((o,i) => <p key={i} className="t-label c-text-2">{o.key}. <Formula text={o.text}/></p>)}
                    {item.explanation && <div className="t-label c-text-3 mt-1"><Formula text={item.explanation}/></div>}
                    {item.images.map((im,i) => <Picture images={item.images} index={i} key={i} src={im.src} alt={im.name} loading="lazy" className="mt-2 max-h-[260px] w-full object-contain" />)}
                    {item.reviewNote ? (
                      <p className={item.answerConflict?"t-sub c-bad c-bad-bg p-2 rounded-lg":/^(?:AI 已修复|OCR \+ AI 已纠偏)：/.test(item.reviewNote)?"t-label c-text-3 mt-1":"t-label c-warn mt-1"}>{tr(item.reviewNote).replace(/^AI 已修复：/,tr('AI 已修复：'))}</p>
                    ) : null}
                  </div>
                </div>

                {!selected && <div className="mt-2.5 flex items-center justify-end gap-1 border-t c-line pt-2">
                  <button
                    type="button"
                    aria-label={tr("编辑本题")}
                    disabled={!!progress} onClick={() => openEdit(item)}
                    className="t-label c-text-2 flex items-center gap-1 rounded-lg px-2 py-1 transition-colors hover:c-surface-2"
                  >
                    <Pencil size={12} />
                    {tr("编辑")}
                  </button>
                  <button
                    type="button"
                    aria-label={tr("与下一题合并")}
                    disabled={!!progress} onClick={() => mergeWithNext(item, realIndex)}
                    className="t-label c-text-2 flex items-center gap-1 rounded-lg px-2 py-1 transition-colors hover:c-surface-2"
                  >
                    <Combine size={12} />
                    {tr("与下一题合并")}
                  </button>
                  <button
                    type="button"
                    aria-label={tr("单题重整")}
                    disabled={!!progress}
                    onClick={() => reparse(item)}
                    className="t-label c-accent flex items-center gap-1 rounded-lg px-2 py-1 font-medium"
                  >
                    <Sparkles size={12} className={busyId === item.id ? 'spin-slow' : ''} />
                    {busyId === item.id ? <span className="ai-flow">{tr("重整中…")}</span> : tr("单题重整")}
                  </button>
                </div>}
              </li>
            )
          })}
        </ul>

        {!shown.length ? (
          <div className="flex flex-col items-center py-14 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-2xl c-surface-2">
              <Check size={18} className="c-ok" />
            </span>
            <p className="t-sub mt-3">{tr("没有待校对的题目")}</p>
            <p className="t-label c-text-3 mt-1">{tr("所有题目的格式都已检查")}</p>
          </div>
        ) : null}
      </div>

      {/* 底部固定操作栏 */}
      <div className="z-20 shrink-0 border-t c-line c-surface px-4 pt-2.5 pb-7">
        <div className="flex items-center gap-3">
          <div className="t-label c-text-3 flex shrink-0 items-center gap-1.5 rounded-xl border c-line px-3 py-3">
            <FolderDown size={14} />
            {batchReview?tr("批量解析"):tr("可选目录")}
          </div>
          <button
            type="button"
            disabled={!!busyId} onClick={selected ? ()=>setSelected(null) : batchReview?()=>{onChange(candidates);onBack()}:prepare}
            className="flex-1 rounded-xl c-accent-solid py-3.5 t-body font-medium transition-all active:scale-[0.985]"
          >
            {selected?tr("取消选择"):batchReview?tr("完成校对，返回队列"):tr("命名文件夹并入库")}
          </button>
        </div>
      </div>

      <Modal open={repairPrompt} title={tr("AI 定点修异常")} onClose={()=>askRepair(false)}>
        <p className="t-sub c-text-2 my-4">{tr("将仅向已配置的模型发送")} <strong>{badCount}</strong> {tr("道异常题，跳过正常题和仅待校对的题目以节省 Token。停止后保留已完成的修复。")}</p>
        <div className="flex gap-2"><button className="flex-1 pq-card" onClick={()=>askRepair(false)}>{tr("取消")}</button><button className="flex-1 pq-primary" onClick={repair}>{tr("开始修复")}</button></div>
      </Modal>
      <Modal open={prompt} title={tr("AI 补全解析")} onClose={()=>ask(false)}>
        <p className="t-sub c-text-2 my-4">{tr("将向已配置的模型发送")} {targets.length} {tr("道题的题干、选项与答案。已有解析会保留，可随时停止。")}</p>
        <div className="flex gap-2"><button className="flex-1 pq-card" onClick={()=>ask(false)}>{tr("取消")}</button><button className="flex-1 pq-primary" onClick={explain}>{tr("开始补全")}</button></div>
      </Modal>
      <Modal open={deleting} onClose={()=>setDeleting(false)} title={tr("删除选中的")+(selected?.size || 0)+' ' + tr("道题？")}
        subtitle={tr("只从本次预览移除，不影响已保存的题库和原文件。")}>
        <div className="mt-4 flex gap-2">
          <button className="flex-1 rounded-xl border c-line p-3 t-sub" onClick={()=>setDeleting(false)}>{tr("取消")}</button>
          <button className="flex-1 rounded-xl pq-danger p-3 t-sub" onClick={deleteSelected}>{tr("确认删除")}</button>
        </div>
      </Modal>
      <Modal open={confirmIssues} onClose={()=>setConfirmIssues(false)} title={tr("仍有题目待校对")}>
        <ul className="mt-4 rounded-xl c-surface-2 px-3 py-2">
          {warnings.map(([label,count])=><li key={label} className="flex justify-between py-1 t-sub">
            <span>{tr(label)}</span><span className="c-warn">{count} {tr("题")}</span>
          </li>)}
        </ul>
        {candidates.length>usable.length && <p className="mt-2 t-label c-bad">其中 {candidates.length-usable.length} 题达到 500 字，继续入库将跳过这些题。</p>}
        <div className="mt-4 flex gap-2">
          <button className="flex-1 rounded-xl border c-line p-3 t-sub" onClick={()=>setConfirmIssues(false)}>{tr("返回校对")}</button>
          <button className="flex-1 rounded-xl c-accent-solid p-3 t-sub disabled:opacity-40" disabled={!usable.length}
            onClick={()=>{setConfirmIssues(false);setNameOpen(true)}}>{tr("继续入库")}</button>
        </div>
      </Modal>

      {/* 命名文件夹 */}
      <FolderNameSheet folders={folders}
        open={nameOpen}
        onClose={() => setNameOpen(false)}
        onConfirm={async ({ folderName, start,...target }) => {
          setNameOpen(false)
          const res = await onConfirm({ ...target,folderName, items: usable, source, start })
          if (!res || start) return
          setSaved(res)
          setDoneOpen(true)
          if (list.length > usable.length) onToast('已跳过 ' + (list.length - usable.length) + ' 题')
        }}
        defaultName={defaultFolderName}
        count={usable.length}
        source={source}
      />

      {/* 编辑题目 */}
      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={tr("编辑题目")}
        subtitle={tr("修正题干、题型或答案")}
      >
        <label className="block">
          <span className="t-label c-text-3">{tr("题型")}</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setEdit((e) => ({ ...e, typeLabel: t }))}
                className={`t-label rounded-lg border px-2.5 py-1.5 transition-colors ${
                  edit?.typeLabel === t
                    ? 'border-[color:var(--accent)] c-accent c-accent-bg font-medium'
                    : 'c-line c-text-2'
                }`}
              >
                {tr(t)}
              </button>
            ))}
          </div>
        </label>

        <label className="mt-3 block">
          <span className="t-label c-text-3">{tr("题干")}</span>
          <textarea
            value={edit?.text ?? ''}
            onChange={(e) => setEdit((ed) => ({ ...ed, text: e.target.value }))}
            rows={4}
            className="mt-1.5 w-full resize-none rounded-xl border c-line c-surface px-3.5 py-3 t-sub outline-none focus:border-[color:var(--accent)]"
          />
        </label>

        {['单选题','多选题','判断题'].includes(edit?.typeLabel) && <label className="mt-3 block">
          <span className="t-label c-text-3">{tr("选项（每行一个，如 A. 内容）")}</span>
          <textarea rows={4} value={edit.optionLines} onChange={e => setEdit({ ...edit, optionLines: e.target.value })}
            className="mt-1.5 w-full rounded-xl border c-line c-surface p-3 t-sub" />
        </label>}
        <label className="mt-3 block">
          <span className="t-label c-text-3">{tr("考点解析")}</span>
          <textarea rows={2} value={edit?.explanation || ''} onChange={e => setEdit({ ...edit, explanation: e.target.value })}
            className="mt-1.5 w-full rounded-xl border c-line c-surface p-3 t-sub" />
        </label>
        <label className="mt-3 block">
          <span className="t-label c-text-3">{tr("标准答案")}{edit?.typeLabel==='简答题'?tr("（选填）"):edit?.typeLabel === '填空题' ? tr("（多个空用顿号分隔）") : edit?.typeLabel==='计算题'?tr("（只填最终答案，过程写入解析）"):''}</span>
          <input
            value={edit?.answer ?? ''}
            onChange={(e) => setEdit((ed) => ({ ...ed, answer: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border c-line c-surface px-3.5 py-3 t-sub outline-none focus:border-[color:var(--accent)]"
          />
        </label>

        {edit?.suggestedAnswer && (
          <button type="button" className="mt-2 t-sub c-accent" onClick={() => setEdit(ed => ({ ...ed, answer: ed.suggestedAnswer }))}>
            {edit.originalAnswer ? tr("采用原文答案") : tr("采用 AI 建议答案")} · {edit.suggestedAnswer}
          </button>
        )}
        <button
          type="button"
          onClick={saveEdit}
          className="mt-4 w-full rounded-xl c-accent-solid py-3 t-body font-medium"
        >
          {tr("保存修改")}
        </button>
      </Sheet>

      {/* 存入确认 */}
      <Sheet
        open={doneOpen}
        onClose={onBack}
        title={tr("已存入题库")}
        subtitle={usable.length+' '+tr('道题已归入')+'「'+(saved.folderName||tr('默认'))+'」'}
      >
        <div className="flex items-center gap-3 rounded-2xl border c-line c-surface-2 px-3.5 py-3.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl c-ok-bg">
            <Check size={17} className="c-ok" />
          </span>
          <p className="t-sub c-text-2 flex-1">
            {tr("是否立即开始刷这批题目？也可以稍后从题库中打开。")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDoneOpen(false)
            if (saved.deckId) onStart?.(saved.deckId)
          }}
          className="mt-4 w-full rounded-xl c-accent-solid py-3.5 t-body font-medium"
        >
          {tr("立即开始刷题")}
        </button>
        <button
          type="button"
          onClick={() => {
            setDoneOpen(false)
            onBack?.()
          }}
          className="mt-2 w-full rounded-xl border c-line c-surface py-3 t-sub c-text-2"
        >
          {tr("稍后再说")}
        </button>
      </Sheet>
    </div>
  )
}
