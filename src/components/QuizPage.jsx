import {normalizeItem,toQuestion,validationError} from '../lib/questions.js'
import {changeType} from '../lib/review.js'
import {Picture} from './ImageViewer.jsx'
import { useI18n } from '../lib/i18n.js'
import {createPortal} from 'react-dom'
import {swipeHandlers} from '../lib/motion.js'
import ShortAnswer from './ShortAnswer.jsx'
import { Formula } from './Formula.jsx'
import { displayKey,types } from '../lib/study.js'
import { Tutor } from './Tutor.jsx'
import BatchNav from './BatchNav.jsx'
import { batchSize } from '../lib/review.js'
import { isAnswered, matchesCalculation,recordAnswers, normalStatus } from '../lib/exam.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleCheck,
  CircleX,
  LayoutGrid,
  Lightbulb,
  NotebookPen,
  Pencil,
  PenLine,
  Sparkles,
  Star,
  Wand2,
  X,
  ZoomIn
} from 'lucide-react'
import { Modal, Paragraphs, Sheet, Toast } from './ui.jsx'
import { rewrite } from '../lib/model.js'
import { accuracyOf } from '../lib/stats.js'
import PenOverlay from './PenOverlay.jsx'


export default function QuizPage({
  session,
  onPosition,onPraise,onDraft,
  prefs,
  records: historyRecords, draft, onSubmit, onReport, timerHidden,
  setRecords,
  starred,
  setStarred,
  onBack,
  onToast,
  onPatchQuestion,
  wide = false
}) {
  const tr = useI18n()
  const { title, total, questions, basePos = 0 } = session
  const [sidePane,setSidePane]=useState(null)
  const inPane=content=>wide&&sidePane?createPortal(content,sidePane):content
  const [combo,streak]=useState(0)
  const sequence=useRef(0)
  const isRecite = session.mode === 'recite'
  const [index, setIndex] = useState(session.startIndex ?? 0)
  const [open, setOpen] = useState(session.draft?.open || {})
  const [notes, setNotes] = useState({})
  const [attempts,setAttempts]=useState(()=>{
    // Older suspended tests can contain a per-question grade. A resumed
    // objective answer must always be graded from the final selection.
    const entries={...session.draft?.attempts}
    if(draft)for(const q of questions){
      const answer=entries[q.id]
      if(q.type!=='short'&&answer?.status)entries[q.id]={selected:answer.selected}
    }
    return entries
  })
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  const [noteOpen, setNoteOpen] = useState(session.draft?.noteOpen || {})
  const [aiDone, setAiDone] = useState(() =>
    Object.fromEntries(
      (session.questions ?? [])
        .filter((x) => x.reordered)
        .map((x) => [x.id, true])
    )
  )
  const [aiBusy, setAiBusy] = useState(false)
  const [cardOpen, setCardOpen] = useState(false)
  const [fillText,setFillText]=useState(()=>{
    if(draft||session.draft)return session.draft?.fillText||{}
    const restored={}
    if(onReport)for(const q of questions){
      const text=historyRecords[q.id]?.written
      if(text&&q.type==='calc'&&!normalStatus(historyRecords[q.id]))restored[q.id]={0:text}
    }
    return restored
  })
  const [selfRating, setSelfRating] = useState(session.draft?.selfRating || {})
  const [tweak, setTweak] = useState(null) // { qid, mode }
  const [edited, setEdited] = useState({}) // { qid: { stem, options } }
  const [zoom, setZoom] = useState(false)
  const [toast, setToast] = useState('')
  const [penOpen, setPenOpen] = useState(false)
  const [viewed, setViewed] = useState({})

  const swipe = useRef({ active: false, x0: 0, y0: 0, t0: 0, blocked: false })
  const lastTap = useRef({ t: 0, x: 0, y: 0 })
  const rateRef = useRef(null)
  const scrollRef = useRef(null)

  const practice = useMemo(()=>{
    if (!onReport) return historyRecords
    const rows={}
    for (const q of questions) {
      const r=historyRecords[q.id]
      if (r) rows[q.id]=r.status===normalStatus(r) ? r : {...r,status:normalStatus(r)}
    }
    return rows
  },[questions,historyRecords,session.mode])
  const records=draft ? {} : practice
  const times=useRef({...session.draft?.times})
  const entered=useRef(0)
  const timer=useRef()
  const initial=useRef(new Map(Object.entries(session.draft?.initial||{})))
  const order=useMemo(()=>onReport?{
    ids:questions.map(q=>q.id),orders:Object.fromEntries(questions.filter(q=>Array.isArray(q.order)).map(q=>[q.id,q.order]))
  }:null,[questions])
  const pendingDraft=useRef(null),submitted=useRef(false)
  function flushDraft(){
    if(!pendingDraft.current||submitted.current)return
    const data=pendingDraft.current
    pendingDraft.current=null
    onDraft({...data,done:questions.filter(q=>isAnswered(q,data.attempts[q.id],data.fillText[q.id])).length})
  }
  useEffect(()=>{
    if(!onReport)return
    pendingDraft.current={...order,index,open,attempts,fillText,selfRating,noteOpen,initial:Object.fromEntries(initial.current)}
    const t=setTimeout(flushDraft,180)
    return ()=>clearTimeout(t)
  },[index,open,attempts,fillText,selfRating,noteOpen])
  useEffect(()=>{
    if(!onReport)return
    window.addEventListener('pagehide',flushDraft)
    return ()=>{window.removeEventListener('pagehide',flushDraft);flushDraft()}
  },[])

  const [suggestion,suggest]=useState(null)
  const snapshot=()=>({...times.current,[qid]:(times.current[qid]||0)+Date.now()-entered.current})
  if (draft) draft.current = { index, open, attempts, fillText, selfRating, noteOpen,snapshot }
  const [unanswered, setUnanswered] = useState(null)
  const answered = item => isAnswered(item, attempts[item.id], fillText[item.id])
  const finishRound = () => {
    submitted.current=true
    pendingText.current=null
    setUnanswered(null)
    if (onReport) onReport(attempts, fillText)
    else onSubmit()
  }
  const requestSubmit = () => {
    clearTimeout(timer.current)
    setCardOpen(false)
    const missing = questions.reduce((n, item) => n + Number(!answered(item)), 0)
    if (draft || missing) setUnanswered(missing)
    else finishRound()
  }
  const submitButton = (onSubmit || onReport) && <div className="flex items-center justify-end flex-wrap gap-2 mt-3">
    {onReport && <span className="t-label c-text-3">已判 {Object.values(attempts).filter(a=>a?.status).length} {tr("题")}</span>}
    <button className="rounded-xl c-accent-solid py-2.5 px-6 t-sub" onClick={requestSubmit}>{tr("交卷")}</button>
  </div>
  const base = questions[index]
  const q = base ? { ...base, ...(edited[base.id] || {}) } : null
  const qid = q?.id
  const explanationText = q?.explanation
  const pos = basePos + index + 1 // 当前题号（1-based，全库坐标）
  const rec = qid ? records[qid] : null
  const note = notes[qid] ?? q?.note ?? ''
  const saveNote = e => {
    const value = e.target.value
    setNotes(n => ({ ...n, [qid]: value }))
    onPatchQuestion(qid, { note: value }, q.deckId)
  }
  const written=fillText[qid]?.[0]??(!draft&&q?.type==='short'?rec?.written:'')??''
  const writeAnswer=value=>{
    setFillText(t=>({...t,[qid]:{0:value}}))
    if(!draft)pendingText.current={qid,value}
  }
  // Flush on blur, navigation or a short pause, avoiding whole-library
  // statistics and IndexedDB updates on every keystroke.
  const pendingText=useRef(null)
  const flushText=()=>{
    if(!pendingText.current)return
    const {qid:id,value}=pendingText.current
    pendingText.current=null
    setRecords(p=>({...p,[id]:{...p[id],written:value}}))
  }
  useEffect(()=>{
    if(!pendingText.current)return
    const id=setTimeout(flushText,280)
    return ()=>clearTimeout(id)
  },[written,qid])
  useEffect(()=>{
    if(draft||isRecite)return
    window.addEventListener('pagehide',flushText)
    return ()=>{window.removeEventListener('pagehide',flushText);flushText()}
  },[qid])
  const judged = !draft && !isRecite && attempts[qid]?.status
  const drawerOpen = !draft && (isRecite || !!open[qid])
  const selected = attempts[qid]?.selected ?? (draft ? [] : rec?.draft) ?? []
  useEffect(() => {
    if(draft)entered.current=Date.now()
    if (!draft && qid && session.deckId) onPosition(qid)
    return ()=>{clearTimeout(timer.current);if(draft)times.current=snapshot()}
  }, [qid])
  const hasSelection = selected.length > 0

  const toastTimer=useRef()
  useEffect(()=>()=>clearTimeout(toastTimer.current),[])
  const showToast = (msg,tone) => {
    setToast({message:msg,tone})
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 1700)
  }

  // 背题模式：记录已看过的题
  useEffect(() => {
    if (!qid) return
    setViewed((v) => (v[qid] ? v : { ...v, [qid]: true }))
  }, [qid])

  // 展开后将参考答案滚入可视区
  useEffect(() => {
    if (!drawerOpen || q?.type !== 'short') return
    const t = window.setTimeout(() => {
      rateRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }, 340)
    return () => window.clearTimeout(t)
  }, [drawerOpen, qid])

  /* ---------- 导航 ---------- */
  const goto = (i) => {
    const n = Math.max(0, Math.min(questions.length - 1, i))
    if (n !== index) {
      scrollRef.current?.scrollTo(0,0)
      sidePane?.parentNode?.scrollTo(0,0)
      streak(0)
      if(n!==index+1||judged!=='correct')sequence.current=0
    }
    setIndex(n)

  }
  const next = () => {
    if (index >= questions.length - 1) {
      if (onReport) {if(wide)sidePane?.parentNode?.scrollTo(0,sidePane.parentNode.scrollHeight);else setCardOpen(true); return}
      showToast('已是最后一题，可用答题卡跳题')
      return
    }
    goto(index + 1)
  }
  const prev = () => goto(index - 1)

  /* ---------- 作答 ---------- */
  const patch = (change) => {
    if (isRecite) return
    if(change.status&&!draft){
      flushText()
      if(change.status!=='correct')sequence.current=0
      else if(judged!=='correct')sequence.current++
      streak(sequence.current)
      if(!initial.current.has(qid)) initial.current.set(qid,historyRecords[qid]||null)
      const previous=initial.current.get(qid)
      clearTimeout(timer.current)
      if(change.status==='correct'){
        if(judged!=='correct'&&((previous?.streak||0)+1===prefs.threshold||sequence.current>=2)) onPraise?.()
        if(q.type!=='short'&&prefs.autoNext&&index<questions.length-1) timer.current=setTimeout(next,500)
      }
    }
    setAttempts(p => ({ ...p, [qid]: { ...p[qid], ...change } }))
    if (draft) return
    setRecords(p => {
      const prev = p[qid] || {}
      const { status } = change
      if (!status) return { ...p, [qid]: { ...prev, draft: change.selected } }
      const before=initial.current.get(qid)
      return recordAnswers({...p,[qid]:{...before,written:prev.written,groups:prev.groups}},{[qid]:change})
    })
  }

  const judge = (sel) => {
    const right =
      sel.length === q.answer.length && q.answer.every((k) => sel.includes(k))
    patch({ selected: sel, status: right ? 'correct' : 'wrong' })
    setOpen((o) => ({ ...o, [qid]: true }))
    showToast(right ? '回答正确' : '回答错误，已展开解析',right?'success':'error')
  }

  const chooseOption = (key) => {
    if (!q || judged || isRecite) return
    if (q.type === 'multi') {
      const nextSel = selected.includes(key)
        ? selected.filter((k) => k !== key)
        : [...selected, key]
      patch({ selected: nextSel })
      return
    }
    if (!session.instantJudge) {
      patch({ selected: [key] })
      return
    }
    judge([key])
  }

  const submitFill = () => {
    if (!q) return
    const blanks = q.accept ?? []
    const typed = blanks.map((_, i) => (fillText[qid]?.[i] ?? '').trim())
    if (typed.some((t) => !t)) {
      showToast('请先填写所有空格')
      return
    }
    const right = blanks.every((alts, i) =>
      alts.some((a) => a.toLowerCase().replace(/\s/g, '') === typed[i].toLowerCase().replace(/\s/g, ''))
    )
    patch({ selected: typed, status: right ? 'correct' : 'wrong' })
    setOpen((o) => ({ ...o, [qid]: true }))
    showToast(right ? '填空正确' : '与标准答案不一致，可手动纠正')
  }

  const primaryLabel = () => {
    if(q.type==='calc')return '确认提交'
    if (judged || drawerOpen) return '下一题'
    if (q?.type === 'multi' || q?.type === 'fill') return '确认提交'
    if (['single','judge'].includes(q?.type) && hasSelection && !session.instantJudge)
      return '提交答案'
    return '查看解析'
  }

  const onPrimary = () => {
    if (!q) return
    if (draft)return
    if (judged || drawerOpen) {
      next()
      return
    }
    if (q.type === 'multi') {
      if (!hasSelection) {
        showToast('请先选择答案')
        return
      }
      return judge(selected)
    }
    if (q.type === 'fill') return submitFill()
    if(q.type==='calc'){
      if(!written.trim())return showToast('请填写最终答案')
      const ok=matchesCalculation(written,q.answer[0])
      patch({selected:[written.trim()],status:ok?'correct':'wrong'})
      setOpen(o=>({...o,[qid]:true}))
      showToast(ok?'回答正确':'最终答案与参考答案不一致')
      return
    }
    if (hasSelection) return judge(selected)
    setOpen((o) => ({ ...o, [qid]: true }))
  }

  const rate = (kind) => {
    // 忘记 → 错题本；模糊 → 只进「模糊题」；掌握 → 判为正确
    const map = { forgot: 'wrong', vague: 'vague', mastered: 'correct' }
    patch({status:map[kind],selected:[written]})
    setSelfRating(s=>({...s,[qid]:kind}))
  }

  const toggleStar = () => {
    if (!qid) return
    const next = !starred[qid]
    setStarred((s) => ({ ...s, [qid]: next }))
    showToast(next ? '已收藏本题' : '已取消收藏')
  }

  /* ---------- 手势 ---------- */
  const edge=useRef(null)
  const swipeProps=swipeHandlers(swipe,d=>d>0?next():prev(),prefs.swipeGesture!==false)
  const onStemPointerUp = (e) => {
    if (timerHidden) { lastTap.current.t=0; return }
    const now = Date.now()
    const { t, x, y } = lastTap.current
    if (now - t < 320 && Math.abs(e.clientX - x) < 32 && Math.abs(e.clientY - y) < 32) {
      lastTap.current = { t: 0, x: 0, y: 0 }
      toggleStar()
    } else {
      lastTap.current = { t: now, x: e.clientX, y: e.clientY }
    }
  }

  /* ---------- 重整：手动修改 / AI 重整（结果回写题库） ---------- */
  const openTweak = () => {
    if (!q || aiBusy) return
    setTweak({
      qid,
      mode: 'menu',
      draft: {
        type:q.type,answer:q.answer.join(q.type==='fill'?'、':''),stem: q.stem,
        options: (q.options ?? []).map((o) => o.text),
        explanation: explanationText
      }
    })
  }

  const runAiRewrite = async () => {
    if (!q || aiBusy) return
    const controller = new AbortController()
    request.current = controller
    setAiBusy(true)
    try {
      const changes = await rewrite(prefs, q, controller.signal)
      if (controller.signal.aborted) return
      suggest({id:qid,deck:q.deckId,old:{stem:q.stem,explanation:q.explanation||''},changes})
    } catch (err) {
      if (!controller.signal.aborted) showToast(err.message)
    } finally {
      setAiBusy(false)
    }
  }

  const applySuggestion=(id,deck,fields)=>{
    setAiDone(d=>({...d,[id]:!!fields.beforeRewrite}))
    setEdited(e=>({...e,[id]:{...e[id],...fields}}))
    onPatchQuestion(id,fields,deck)
    suggest(null)
  }
  const applyManual = () => {
    if (!tweak.draft.stem.trim() || tweak.draft.options.some(o => !o.trim())) return showToast('题干和选项不能为空')
    const raw = tweak.draft.options ?? []
    const {type,answer,stem,explanation}=tweak.draft
    const options=['single','multi'].includes(type)?raw.map((text,i)=>({key:q.options?.[i]?.key||String.fromCharCode(65+i),text})).sort((a,b)=>a.key.localeCompare(b.key)):[]
    const item=normalizeItem({typeLabel:types[type],text:stem,answer,options,explanation})
    if(validationError(item,false))return showToast(validationError(item,false))
    const row=toQuestion(item,q.deckId,q.deckIndex)
    const patch={stem:row.stem,options:row.options,explanation,answer:row.answer,type:row.type,typeLabel:row.typeLabel,
      accept:row.accept,model:row.model,ungradable:false,reordered:true,order:undefined}
    setEdited(e=>({...e,[qid]:patch}))
    if(q.type!==type&&session.deckId===q.deckId){
      setIndex(changeType(questions,qid,patch).findIndex(v=>v.id===qid))
      const resetCurrent = ({[qid]: discarded, ...rest}) => rest
      setAttempts(resetCurrent)
      setFillText(resetCurrent)
      setSelfRating(resetCurrent)
      setOpen(resetCurrent)
    }
    onPatchQuestion?.(qid,patch,q.deckId)
    setTweak(null)
    showToast(q.type!==type?tr('已移至')+tr(types[type])+' #'+changeType(questions,qid,patch).find(v=>v.id===qid).number:'修改已保存，并更新到题库')
  }

  /* ---------- 样式 ---------- */
  const optionState = (key) => {
    if (q.ungradable) return 'idle'
    if (isRecite) return q.answer.includes(key) ? 'right' : 'idle'
    if (!judged) return selected.includes(key) ? 'selected' : 'idle'
    if (q.answer.includes(key)) return 'right'
    if (selected.includes(key)) return 'wrong'
    return 'idle'
  }
  const optionClass = (state) =>
    ({
      selected: 'c-accent-line border-2 c-accent-bg',
      right: 'c-ok-line border-2 c-ok-bg',
      wrong: 'c-bad-line border-2 c-bad-bg',
      idle: 'border c-line c-surface'
    })[state]
  const badgeClass = (state) =>
    ({
      selected: 'c-accent-solid',
      right: 'bg-[var(--card-right)] text-[var(--on-right,white)]',
      wrong: 'bg-[var(--card-wrong)] text-[var(--on-wrong,white)]',
      idle: 'c-surface-2 c-text-2'
    })[state]

  const stats=useMemo(()=>draft?null:accuracyOf(questions.map(q=>records[q.id])),[draft,records,questions])
  const cardSummary=draft?tr('已答')+' '+questions.filter(answered).length+'/'+total:isRecite?
    tr('共')+' '+total+' '+tr('题 · 已看')+' '+Object.keys(viewed).length+' '+tr('题'):
    tr('共')+' '+total+' '+tr('题 · 已作答')+' '+stats.done+' '+tr('· 正确')+' '+stats.correct+' '+tr('· 错误')+' '+stats.wrong+' '+tr('· 模糊')+' '+stats.vague
  const canExplain=!draft&&(q?.type!=='short'||drawerOpen)


  const progressPct = (pos / total) * 100
  const canFillCorrect =
    q?.type === 'fill' && judged && rec?.status === 'wrong'
  const answerText = q?.ungradable ? tr('待校对') :
    q?.type === 'short' ? (q.answer?.[0] || tr('暂无标准答案，请按个人理解自评')) : (q?.answer ?? []).map(k=>displayKey(q,k)).join('、')

  return (
    <div className={'relative flex h-full flex-col c-bg '+(prefs.dense?'pq-dense':'')}>
      <Sheet open={!!suggestion} title={tr("AI 重整建议")} subtitle={tr("仅更新题干和解析，保留原答案")} onClose={()=>suggest(null)}>
        {suggestion&&<><div className="grid grid-cols-2 gap-2 t-sub mb-4 break-anywhere">{[suggestion.old,suggestion.changes].map((row,i)=>
          <div key={i} className="c-surface-2 p-3 rounded-xl"><b>{i?tr("修改建议"):tr("原题")}</b><p className="my-2"><Formula text={row.stem}/></p><Formula text={row.explanation}/></div>)}</div>
          <button className="pq-primary w-full" onClick={()=>applySuggestion(suggestion.id,suggestion.deck,{...suggestion.changes,beforeRewrite:suggestion.old})}>{tr("应用修改")}</button></>}
      </Sheet>
      {/* 顶部极简栏（48px） */}
      <header className="z-20 flex h-12 shrink-0 items-center gap-1.5 bg-[var(--surface)] px-2.5">
        <button
          type="button"
          onClick={() => {
            onBack()
            if (!draft && !isRecite) onToast?.('进度已自动保存')
          }}
          aria-label={tr("返回")}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
        >
          <ArrowLeft size={18} strokeWidth={2.2} />
        </button>
        {!wide&&<button
          type="button"
          aria-label={tr("答题卡")} title={tr("答题卡")} data-tool-group="study"
          onClick={() => setCardOpen(true)}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
        >
          <LayoutGrid size={17} strokeWidth={2.2} />
        </button>}
        <span className="t-sub min-w-0 flex-1 truncate font-medium">
          {title}
        </span>

        {onReport&&combo>=2&&<span key={combo} className="pq-spark rounded-full c-accent-bg c-accent text-xs px-2 py-1 whitespace-nowrap"><span className="pq-streak-pulse block rounded-full">{tr("连对 ×")}{combo}</span></span>}
        <span className="t-sub shrink-0 tabular-nums">
          {pos}
          <span className="c-text-3"> / {total}</span>
        </span>

        <button
          type="button"
          aria-label={tr("收藏")} title={tr("收藏")} aria-pressed={!!starred[qid]} data-tool-group="mark"
          onClick={toggleStar}
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors ${
            starred[qid] ? 'c-accent-bg c-accent' : 'c-text-2 hover:c-surface-2'
          }`}
        >
          <Star
            size={17}
            strokeWidth={2.2}
            fill={starred[qid] ? 'currentColor' : 'none'}
          />
        </button>

      </header>

      {/* 细进度条 */}
      <div className="h-[3px] w-full shrink-0 bg-[var(--surface-2)]">
        <div
          className="h-full rounded-r-full bg-[var(--accent-solid)] transition-[width] duration-300"
          style={{ width: `${Math.max(2, Math.min(100, progressPct))}%` }}
        />
      </div>

      {/* 中部：平板视图左侧常驻答题卡 */}
      <div className="flex min-h-0 flex-1">
        {wide ? (
          <aside className="w-[32%] min-w-[210px] max-w-[300px] shrink-0 overflow-y-auto border-r c-line c-surface px-3 py-4">
            <div ref={setSidePane} className="mb-3"/>
            <p className="t-sub font-semibold">{tr("答题卡")}</p>
            <p className="t-label c-text-3 mt-1 leading-relaxed">{cardSummary}</p>
            {!draft&&!isRecite&&<p className="t-label c-text-3 mt-0.5">{tr("正确率")} {stats.accuracy}%</p>}
            <div className="mt-3.5">
              <AnswerCardGrid
                total={total}
                basePos={basePos}
                questions={questions}
                records={records}
                answered={draft ? answered : null}
                viewed={viewed}
                isRecite={isRecite}
                pos={pos}
                onJump={(p) => {
                  const idx = p - basePos - 1
                  if (idx < 0 || idx >= questions.length) {
                    showToast('演示样本仅包含部分题目')
                    return
                  }
                  goto(idx)
                }}
              />
            </div>
            {submitButton}
            <AnswerLegend test={!!draft} recite={isRecite}/>
          </aside>
        ) : null}

        {/* 中部单题滚动区 */}
        <div
          className={`swipe-host flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-24 ${
            wide ? 'max-w-[760px]' : ''
          }`}
          ref={scrollRef}
           {...swipeProps}
          onPointerDown={e=>{
            swipeProps.onPointerDown(e)
            edge.current=!wide&&e.isPrimary&&e.pointerType!=='pen'&&e.clientX-e.currentTarget.getBoundingClientRect().left<=26?{x:e.clientX,y:e.clientY}:null
          }}
          onPointerUp={e=>{
            if(edge.current&&e.clientX-edge.current.x>48&&Math.abs(e.clientY-edge.current.y)<36)setCardOpen(true)
            edge.current=null
            swipeProps.onPointerUp(e)
          }}
        >
        {q ? (
          <>
            {/* 测试页隐藏全部题型、考点和难度标签。 */}
            {!draft && <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="t-label rounded-full border c-line c-surface-2 px-2.5 py-[3px] font-medium c-text-2">
                {tr(q.typeLabel)}
              </span>
              {q.ungradable && <span className="t-label c-warn">{tr("待校对 · 暂不判分")}</span>}
              {isRecite ? (
                <span className="t-label rounded-full bg-[var(--accent-solid)] px-2.5 py-[3px] font-medium text-[var(--on-accent)]">
                  {tr("背题")}
                </span>
              ) : null}
              {rec?.isVulnerable && <span className="t-label rounded-full c-warn-bg c-warn border c-warn-line px-2 py-[3px] font-semibold">{tr("易错题")}</span>}
              {(q.tags ?? []).filter(t => !/^易错(题)?$/.test(String(t).trim())).map((t) => (
                <span
                  key={t}
                  className="t-label rounded-full c-warn-bg c-warn border c-warn-line px-2 py-[3px] font-medium"
                >
                  {t}
                </span>
              ))}
              {canExplain&&<button
                type="button"
                onClick={openTweak}
                className="t-label c-accent ml-auto flex shrink-0 items-center gap-1 font-medium"
              >
                <Wand2 size={12} />
                {tr("重整")}
              </button>}
            </div>}

            <div className="flex items-center gap-2 mb-2 c-text-3 t-label flex-wrap">
              {!draft&&<span>{q.chapter} {tr("原题")} {q.originalNo||q.deckIndex+1}</span>}
              {Array.isArray(q.order)&&drawerOpen&&<span>原选项 {q.order.map(k=>k+'→'+displayKey(q,k)).join(' ')}</span>}
              {canExplain&&<Tutor key={qid} q={q} prefs={prefs} save={response=>{saveNote({target:{value:[note,response].filter(Boolean).join('\n')}});showToast('已摘录到笔记')}}/>}
              {canExplain&&q.beforeRewrite&&<button className="c-accent" onClick={()=>applySuggestion(qid,q.deckId,{...q.beforeRewrite,beforeRewrite:null,reordered:false})}>{tr("撤销重整")}</button>}
            </div>
            {q.group_context && !q.stem?.startsWith(q.group_context) && <details className="my-2 whitespace-pre-wrap break-anywhere" onClick={e=>e.stopPropagation()}><summary>{tr("阅读材料")}</summary><Formula text={q.group_context}/></details>}
            {/* 题干 */}
            <h2
              onPointerUp={onStemPointerUp}
              className="t-q whitespace-pre-wrap font-medium tracking-[0.01em] select-none break-anywhere"
            >
              <Formula text={q.stem||'未识别出题干'}/>
            </h2>

            {/* 导入题库中的配图（DOCX 内嵌图 / 拍照原图），随题目一起展示 */}
            {(q.images ?? []).length ? (
              <div className="mt-3 flex flex-col gap-2">
                {q.images.map((im, i) => (
                  <figure
                    key={i}
                    className="overflow-hidden rounded-xl border c-line c-surface-2 bg-[var(--surface-2)]"
                  >
                    <Picture images={q.images} index={i}
                      src={im.src}
                      alt={im.name ?? '题目配图'}
                      loading="lazy"
                      className="block max-h-[260px] w-full max-w-full object-contain"
                    />
                    {im.name ? (
                      <figcaption className="t-label c-text-3 border-t c-line px-3 py-1.5">
                        {im.name}
                      </figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            ) : null}

            {q.code ? (
              <div className="mt-3.5 overflow-hidden rounded-xl border c-line c-surface-2">
                <div className="flex items-center justify-between border-b c-line px-3.5 py-1.5">
                  <span className="t-label c-text-3 mono uppercase">
                    {q.codeLang || 'code'}
                  </span>
                  <span className="t-label c-text-3">{tr("横向滑动查看")}</span>
                </div>
                <pre
                  data-hscroll
                  className="mono t-sub overflow-x-auto px-3.5 py-3 leading-relaxed thin-scroll"
                >
                  <code>{q.code}</code>
                </pre>
              </div>
            ) : null}

            {q.figure ? (
              <button
                type="button"
                onClick={() => setZoom(true)}
                className="mt-3.5 block w-full overflow-hidden rounded-xl border c-line c-surface-2 p-3 text-left transition-colors hover:c-surface-2"
              >
                <CORSFigure />
                <span className="t-label c-text-3 mt-2 flex items-center gap-1">
                  <ZoomIn size={12} />
                  {tr("点击查看大图")}
                </span>
              </button>
            ) : null}

            {/* ---------- 背题模式：直接显示答案 ---------- */}
            {isRecite || (q.ungradable&&!draft) ? (
              <section className="mt-4 rounded-2xl border c-line c-surface p-4">
                {/* 选择题：只读展示，标出正确项（选项在前） */}
                {(q.options ?? []).length ? (
                  <ul className="flex flex-col gap-2">
                    {q.options.map((opt) => {
                      const state = optionState(opt.key)
                      return (
                        <li key={opt.key}>
                          <div
                            className={`flex w-full items-start gap-3 rounded-xl p-3 ${
                              state === 'right' ? 'c-ok-bg c-ok-line border' : 'c-surface-2'
                            }`}
                          >
                            <span
                              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full t-label font-semibold ${badgeClass(
                                state
                              )}`}
                            >
                              {displayKey(q,opt.key)}
                            </span>
                            <span className="t-sub flex-1 pt-[2px] leading-[1.55]">
                              <Formula text={opt.text}/>
                            </span>
                            {state === 'right' ? (
                              <CircleCheck size={16} className="c-ok mt-[2px] shrink-0" />
                            ) : null}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : null}

                {inPane(<>
                <div className="mt-3 border-t c-line pt-3">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="t-label shrink-0 whitespace-nowrap rounded-md c-ok-bg px-2 py-[3px] text-[var(--review-correct)]">
                        {tr("标准答案")}
                      </span>
                      <span className="t-body min-w-0 whitespace-pre-wrap break-anywhere font-semibold">
                        <Formula text={answerText}/>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={openTweak}
                      disabled={aiBusy}
                      className="t-label c-accent flex shrink-0 items-center gap-1 font-medium disabled:opacity-50"
                    >
                      <Sparkles size={12} className={aiBusy ? 'spin-slow' : ''} />
                      {aiBusy ? tr("重整中…") : tr("重整此题")}
                    </button>
                  </div>



                  <div className="border-t c-line pt-3">
                    <p className="t-label c-text-3 mb-1.5 flex items-center gap-1">
                      <Lightbulb size={12} />
                      {aiDone[qid] ? '重整后的考点解析' : tr("考点解析")}
                    </p>
                    <Paragraphs
                      text={explanationText}
                      className="t-sub c-text-2"
                    />
                  </div>
                </div>

                {/* 个人笔记 */}
                <div className="mt-3 border-t c-line pt-2.5">
                  <button
                    type="button"
                    onClick={() => setNoteOpen((n) => ({ ...n, [qid]: !n[qid] }))}
                    className="t-label c-text-2 flex items-center gap-1.5 font-medium"
                  >
                    <NotebookPen size={13} />
                    {note ? tr("编辑笔记") : tr("添加笔记")}
                    <ChevronDown
                      size={13}
                      className={`transition-transform duration-200 ${
                        noteOpen[qid] ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <div
                    className="grid transition-[grid-template-rows] duration-300 ease-out"
                    style={{ gridTemplateRows: noteOpen[qid] ? '1fr' : '0fr' }}
                  >
                    <div className="overflow-hidden">
                      <textarea
                        value={note}
                        onChange={saveNote}
                        rows={3}
                        placeholder={tr("记下你此刻的想法…")}
                        className="mt-2 w-full resize-none rounded-xl border c-line c-surface-2 p-3 t-sub outline-none placeholder:text-[color:var(--text-3)] focus:border-[color:var(--accent)]"
                      />
                    </div>
                  </div>
                </div>
                </>)}
              </section>
            ) : (
              <>
                {/* 作答区 */}
                {q.type === 'fill' ? (
                  <div className="mt-4 flex flex-col gap-2.5">
                    {(q.accept ?? []).map((alts, i) => (
                      <input
                        key={i}
                        value={fillText[qid]?.[i] ?? ''}
                        disabled={!!judged}
                        onChange={(e) =>
                          setFillText((t) => ({
                            ...t,
                            [qid]: { ...(t[qid] ?? {}), [i]: e.target.value }
                          }))
                        }
                        placeholder={`第 ${i + 1} 空`}
                        className={`w-full rounded-xl border px-3.5 py-3 t-body outline-none transition-colors placeholder:text-[color:var(--text-3)] focus:border-[color:var(--accent)] ${
                          judged
                            ? rec?.status === 'wrong'
                              ? 'c-bad-line c-bad-bg border'
                              : 'c-ok-line c-ok-bg border'
                            : 'c-line c-surface border'
                        }`}
                      />
                    ))}
                    {canFillCorrect ? (
                      <button
                        type="button"
                        onClick={() => {
                          patch({ status: 'correct' })
                          showToast('已标记为答对')
                        }}
                        className="t-label c-accent flex items-center gap-1 self-start font-medium"
                      >
                        <Check size={13} />
                        {tr("标记为我答对了")}
                      </button>
                    ) : null}
                  </div>
                ) : q.type==='short' ? (
                  <ShortAnswer key={qid} q={q} value={written} change={writeAnswer}
                    rating={selfRating[qid]} rate={rate} test={!!draft} opened={drawerOpen}
                    reveal={()=>setOpen(o=>({...o,[qid]:true}))}/>
                ) : q.type==='calc' ? (
                  <label className="block mt-4 t-sub c-text-2">{tr("最终答案")}
                    <input aria-label={tr("最终答案")} className="pq-input block w-full mt-2 t-body" placeholder={tr("只填写最终结果，按题意保留单位")}
                      value={written} onChange={e=>writeAnswer(e.target.value)} disabled={!!judged}/>
                  </label>
                ) : (
                  <ul className="mt-4 flex flex-col gap-2.5">
                    {(q.options ?? []).map((opt) => {
                      const state = optionState(opt.key)
                      return (
                        <li key={opt.key}>
                          <button
                            type="button"
                            onClick={() => chooseOption(opt.key)}
                            disabled={!!judged}
                            className={`flex w-full items-start gap-3 rounded-2xl p-3.5 text-left transition-all duration-200 ${optionClass(
                              state
                            )} ${judged ? 'cursor-default' : 'pressable'}`}
                          >
                            <span
                              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full t-label font-semibold ${badgeClass(
                                state
                              )}`}
                            >
                              {displayKey(q,opt.key)}
                            </span>
                            <span className="t-body flex-1 pt-[2px] leading-[1.55]">
                              <Formula text={opt.text}/>
                            </span>
                            {state === 'right' ? (
                              <CircleCheck size={17} className="c-ok mt-[3px] shrink-0" />
                            ) : null}
                            {state === 'wrong' ? (
                              <CircleX size={17} className="c-bad mt-[3px] shrink-0" />
                            ) : null}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {drawerOpen&&inPane(<div ref={rateRef}
                  className="grid transition-[grid-template-rows] duration-300 ease-out"
                  style={{ gridTemplateRows: drawerOpen ? '1fr' : '0fr' }}
                >
                  <div className="overflow-hidden">
                    <div className="mt-4 rounded-2xl border c-line c-surface p-4">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="t-label shrink-0 whitespace-nowrap rounded-md c-surface-2 c-text-2 px-2 py-[3px]">
                            {tr("标准答案")}
                          </span>
                          <span className="t-body min-w-0 whitespace-pre-wrap break-anywhere font-semibold">
                            <Formula text={answerText}/>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={openTweak}
                          disabled={aiBusy}
                          className="t-label c-accent flex shrink-0 items-center gap-1 font-medium disabled:opacity-50"
                        >
                          <Sparkles size={12} className={aiBusy ? 'spin-slow' : ''} />
                          {aiBusy ? tr("重整中…") : tr("重整此题")}
                        </button>
                      </div>



                      <div className="mt-3 border-t c-line pt-3">
                        <p className="t-label c-text-3 mb-1.5 flex items-center gap-1">
                          <Lightbulb size={12} />
                          {aiDone[qid] ? '重整后的考点解析' : tr("考点解析")}
                        </p>
                        <Paragraphs
                          text={explanationText}
                          className="t-sub c-text-2"
                        />
                      </div>

                      {/* 个人笔记 */}
                      <div className="mt-3 border-t c-line pt-2.5">
                        <button
                          type="button"
                          onClick={() => setNoteOpen((n) => ({ ...n, [qid]: !n[qid] }))}
                          className="t-label c-text-2 flex items-center gap-1.5 font-medium"
                        >
                          <NotebookPen size={13} />
                          {note ? tr("编辑笔记") : tr("添加笔记")}
                          <ChevronDown
                            size={13}
                            className={`transition-transform duration-200 ${
                              noteOpen[qid] ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        <div
                          className="grid transition-[grid-template-rows] duration-300 ease-out"
                          style={{ gridTemplateRows: noteOpen[qid] ? '1fr' : '0fr' }}
                        >
                          <div className="overflow-hidden">
                            <textarea
                              value={note}
                              onChange={saveNote}
                              rows={3}
                              placeholder={tr("记下你此刻的想法…")}
                              className="mt-2 w-full resize-none rounded-xl border c-line c-surface-2 p-3 t-sub outline-none placeholder:text-[color:var(--text-3)] focus:border-[color:var(--accent)]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>)}

                {/* 主操作：查看解析 / 确认提交 / 提交答案 */}
                {!draft && q.type!=='short' && !judged && !drawerOpen ? (
                  <button
                    type="button"
                    onClick={onPrimary}
                    className="t-body mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl border c-line c-surface py-3 font-medium transition-colors hover:c-surface-2"
                  >
                    {tr(primaryLabel())}
                    <ChevronDown size={14} />
                  </button>
                ) : null}
              </>
            )}


          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="t-body font-medium">该题不在本次演示样本内</p>
            <p className="t-label c-text-3 mt-1">
              样本包含 {questions.length} 题，可用答题卡跳转
            </p>
            <button
              type="button"
              onClick={() => setCardOpen(true)}
              className="mt-4 rounded-xl border c-line c-surface px-4 py-2 t-sub font-medium"
            >
              {tr("打开答题卡")}
            </button>
          </div>
        )}
        </div>
      </div>

      {/* 底部拇指操作栏：上一题 / 画笔 / 下一题 */}
      <div className="z-20 shrink-0 border-t c-line c-surface px-4 pt-2.5 pb-7">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={prev}
            disabled={index === 0}
            className="t-sub c-text-2 shrink-0 rounded-lg px-1 py-2.5 transition-opacity disabled:opacity-30"
          >
            {tr("上一题")}
          </button>
          <button
            type="button"
            aria-label={tr("画笔批注")} title={tr("画笔批注")} data-tool-group="ink"
            onClick={() => setPenOpen(true)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border c-line c-surface-2 c-text-2 transition-colors active:scale-95"
          >
            <PenLine size={18} strokeWidth={2.1} />
          </button>
          <button
            type="button"
            onClick={next}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3.5 t-body font-medium c-accent-solid transition-all active:scale-[0.985]"
          >
            {tr("下一题")}
            <ArrowRight size={16} strokeWidth={2.4} />          </button>
        </div>
      </div>

      {/* 画笔：批注 + 白板草稿（退出不保留） */}
      {penOpen ? (
        <PenOverlay
          onClose={() => setPenOpen(false)}
          onToast={(m) => showToast(m)}
        />
      ) : null}

      {/* 答题卡（半屏圆形题号面板） */}
      <Sheet
        left open={cardOpen}
        onClose={() => setCardOpen(false)}
        title={tr("答题卡")}
        subtitle={cardSummary}
      >
        {!draft&&!isRecite&&<p className="mb-3 t-label c-text-3">{tr("正确率")} {stats.accuracy}%</p>}
        <div className="max-h-[52vh] overflow-y-auto no-scrollbar thin-scroll">
          <AnswerCardGrid
            total={total}
            basePos={basePos}
            questions={questions}
            records={records}
            answered={draft ? answered : null}
            viewed={viewed}
            isRecite={isRecite}
            pos={pos}
            onJump={(p) => {
              const idx = p - basePos - 1
              if (idx < 0 || idx >= questions.length) {
                showToast('演示样本仅包含部分题目')
                return
              }
              goto(idx)
              setCardOpen(false)
            }}
          />
        </div>
        <AnswerLegend test={!!draft} recite={isRecite}/>
        {submitButton}
      </Sheet>

      <Modal open={unanswered !== null} onClose={() => setUnanswered(null)}
        title={unanswered ? (prefs.language==='en'?unanswered+' unanswered. Submit test?':`还有 ${unanswered} 题未作答，是否交卷？`) : tr("确认交卷？")}
        subtitle={unanswered > 0 && questions.some(item => item.type === 'short' && !answered(item))
          ? tr("未自评的简答题按未答计算，已填写的内容可在复盘中查看。")
          : tr("交卷后将结束本轮答题并查看成绩。")}>
        <div className="flex gap-3 mt-5 t-sub">
          <button className="flex-1 rounded-xl border c-line py-3" onClick={() => setUnanswered(null)}>{tr("继续答题")}</button>
          <button className="flex-1 rounded-xl c-accent-solid py-3" onClick={finishRound}>{tr("确认交卷")}</button>
        </div>
      </Modal>

      {/* 重整：手动修改 / AI 重整 */}
      <Sheet
        open={!!tweak}
        onClose={() => setTweak(null)}
        title={tr("重整此题")}
        subtitle={tr("两种方式任选其一，结果会保存回题库数据")}
      >
        {tweak?.mode === 'manual' ? (
          <>
            {!draft&&<div className="flex gap-2 flex-wrap mb-3">{Object.entries(types).map(([type,label])=><button key={type} className={'p-2 rounded-lg '+(type===tweak.draft.type?'c-accent-bg c-accent':'c-surface-2')} onClick={()=>setTweak(t=>({...t,draft:{...t.draft,type,answer:t.draft.type===type?t.draft.answer:'',options:['single','multi'].includes(type)?(t.draft.options.length?t.draft.options:['','','','']):[]}}))}>{tr(label)}</button>)}</div>}
            <label>{tr("参考答案")}<input className="pq-input w-full mb-3" value={tweak.draft.answer} onChange={e=>setTweak({...tweak,draft:{...tweak.draft,answer:e.target.value}})}/></label>
            <label className="block">
              <span className="t-label c-text-3">{tr("题干")}</span>
              <textarea
                value={tweak?.draft?.stem ?? ''}
                onChange={(e) =>
                  setTweak((t) => ({ ...t, draft: { ...t.draft, stem: e.target.value } }))
                }
                rows={4}
                className="mt-1.5 w-full resize-none rounded-xl border c-line c-surface px-3.5 py-3 t-sub outline-none focus:border-[color:var(--accent)]"
              />
            </label>
            {(tweak?.draft?.options ?? []).map((text, i) => (
              <label key={i} className="mt-3 block">
                <span className="t-label c-text-3">{tr("选项")} {q.options?.[i]?.key||String.fromCharCode(65+i)}</span>
                <input
                  value={text}
                  onChange={(e) =>
                    setTweak((t) => {
                      const options = [...(t.draft.options ?? [])]
                      options[i] = e.target.value
                      return { ...t, draft: { ...t.draft, options } }
                    })
                  }
                  className="mt-1.5 w-full rounded-xl border c-line c-surface px-3.5 py-2.5 t-sub outline-none focus:border-[color:var(--accent)]"
                />
              </label>
            ))}
            <label className="mt-3 block">
              <span className="t-label c-text-3">{tr("考点解析")}</span>
              <textarea
                value={tweak?.draft?.explanation ?? ''}
                onChange={(e) =>
                  setTweak((t) => ({
                    ...t,
                    draft: { ...t.draft, explanation: e.target.value }
                  }))
                }
                rows={5}
                className="mt-1.5 w-full resize-none rounded-xl border c-line c-surface px-3.5 py-3 t-sub leading-relaxed outline-none focus:border-[color:var(--accent)]"
              />
            </label>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setTweak((t) => ({ ...t, mode: 'menu' }))}
                className="rounded-xl border c-line c-surface px-4 py-3 t-body font-medium c-text-2"
              >
                {tr("返回")}
              </button>
              <button
                type="button"
                onClick={applyManual}
                className="flex-1 rounded-xl c-accent-solid py-3 t-body font-medium"
              >
                {tr("保存并更新题库")}
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setTweak((t) => ({ ...t, mode: 'manual' }))}
              className="flex w-full items-center gap-3 rounded-2xl border c-line c-surface px-3.5 py-3.5 text-left transition-colors hover:c-surface-2"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl c-surface-2">
                <Pencil size={16} className="c-text-2" />
              </span>
              <span className="min-w-0">
                <span className="t-sub block font-medium">{tr("手动修改")}</span>
                <span className="t-label c-text-3 block">
                  {tr("自己改题干、选项与考点解析，改完即存回题库")}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                runAiRewrite()
                setTweak(null)
              }}
              disabled={aiBusy}
              className="mt-2 flex w-full items-center gap-3 rounded-2xl border c-line c-surface px-3.5 py-3.5 text-left transition-colors hover:c-surface-2 disabled:opacity-60"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl c-accent-bg">
                <Sparkles size={16} className="c-accent" />
              </span>
              <span className="min-w-0">
                <span className="t-sub block font-medium">
                  {aiBusy ? tr("AI 重整中…") : tr("AI 重整")}
                </span>
                <span className="t-label c-text-3 block">
                  {tr("规整题干并补充解析，保留原选项与答案")}
                </span>
              </span>
            </button>
            <p className="t-label c-text-3 mt-3 leading-relaxed">
              AI 重整先展示对比，应用后可撤销一次。标准答案保持不变。
            </p>
          </>
        )}
      </Sheet>

      {/* 图片全屏缩放 */}
      {zoom ? (
        <div className="absolute inset-0 z-50 flex flex-col c-bg">
          <div className="flex h-12 shrink-0 items-center justify-between px-3">
            <span className="t-label c-text-2">示意图 · CORS 预检流程</span>
            <button
              type="button"
              onClick={() => setZoom(false)}
              aria-label={tr("关闭")}
              className="grid h-9 w-9 place-items-center rounded-full c-surface-2 c-text-2"
            >
              <X size={17} />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center px-6 pb-10">
            <div className="w-full">
              <CORSFigure large />
              <p className="t-label c-text-3 mt-4 text-center leading-relaxed">
                简单请求直接发出并由服务端响应；非简单请求先发 OPTIONS 预检，
                预检通过后才发出真实请求。
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <Toast message={tr(toast.message)} tone={toast.tone} visible={!!toast} className="absolute inset-x-0 bottom-[92px]" />
    </div>
  )
}

/* ---------- 答题卡：圆形题号 ---------- */
function AnswerLegend({test,recite}){
  const tr = useI18n()
  const entries=test?[['card-answered','已答'],['surface-2','未答']]:
    recite?[['card-viewed','已看'],['accent-solid','当前'],['surface-3','未看']]:
    [['card-right','已对'],['card-wrong','已错'],['card-vague','模糊'],['accent-solid','当前'],['surface-3','未做']]
  return <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 t-label c-text-3">
    {entries.map(([token,label])=><span key={label} className="flex items-center gap-1">
      <i className="size-2.5 rounded-full" style={{background:'var(--'+token+')'}}/>{tr(label)}
    </span>)}
  </div>
}

function AnswerCardGrid({
  total,
  basePos,
  questions,
  records,
  answered,
  viewed,
  isRecite,
  pos,
  onJump
}) {
  const tr = useI18n()
  const grouped=useMemo(()=>{
    const groups=new Map(Object.keys(types).map(k=>[k,[]]))
    questions.forEach((q,i)=>groups.get(q.type)?.push({q,p:basePos+i+1}))
    return [...groups.values()].flat()
  },[questions,basePos])
  const currentPage=Math.max(0,Math.floor(grouped.findIndex(row=>row.p===pos)/batchSize))
  const [page,setPage] = useState(currentPage)
  const grid = useRef(null)
  useEffect(()=>setPage(currentPage),[currentPage])
  const change = next => {
    setPage(next)
    grid.current?.scrollIntoView({block:'start'})
  }
  const slice=grouped.slice(page*batchSize,(page+1)*batchSize)
  return (
    <div ref={grid}>
      <BatchNav total={total} page={page} change={change}/>
      {Object.entries(types).map(([type,label])=>{
        const group=slice.filter(row=>row.q.type===type)
        if(!group.length)return null
        return <section key={type} aria-label={tr(label)} className="mb-4">
        <h4 className="mb-2 t-label c-text-2 font-medium">{tr(label)}</h4>
        <div className="grid gap-1.5" style={{gridTemplateColumns:'repeat(auto-fill,minmax(32px,1fr))'}}>
        {group.map(({q:sampleQ,p})=>{
        const r=records[sampleQ.id]
        const isCurrent = p === pos
        let cls = 'bg-[var(--surface-3)] text-[color:var(--text-3)]'
        const done = answered?.(sampleQ)
        if (answered) {
          cls = done ? 'bg-[var(--card-answered)] text-[var(--on-answered,white)]' : 'c-surface-2 c-text-2'
          if (isCurrent) cls += ' ring-2 ring-[var(--accent)]'
        } else if (isRecite) {
          if (sampleQ && viewed[sampleQ.id]) cls = 'bg-[var(--card-viewed)] text-[var(--on-viewed,white)]'
        } else {
          if (r?.status === 'correct' || r?.status === 'mastered')
            cls = 'bg-[var(--card-right)] text-[var(--on-right,white)]'
          else if (r?.status === 'pending') cls = 'c-accent-solid'
          else if (r?.status === 'wrong') cls = 'bg-[var(--card-wrong)] text-[var(--on-wrong,white)]'
          else if (r?.status === 'vague') cls = 'bg-[var(--card-vague)] text-[var(--on-vague,white)]'
        }
        if (isCurrent && !answered)
          cls =
            'bg-[var(--accent-solid)] text-[var(--on-accent)] ring-2 ring-inset ring-white/85'
        return (
          <button
            key={p}
            type="button"
            aria-label={tr('第 {n} 题').replace('{n}',p)}
            aria-current={isCurrent ? "step" : undefined}
            aria-description={answered ? tr(done ? '已答' : '未答') : undefined}
            onClick={() => onJump(p)}
            className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-[10.5px] font-medium tabular-nums transition-colors duration-200 ${cls}`}
          >
            {p}
          </button>
        )
      })}
        </div></section>
      })}
    </div>
  )
}

/* ---------- CORS 示意图 ---------- */
function CORSFigure({ large }) {
  return (
    <svg
      viewBox="0 0 320 150"
      className={large ? 'w-full' : 'w-full'}
      role="img"
      aria-label="CORS 简单请求与预检请求对比示意图"
    >
      <rect x="2" y="2" width="150" height="146" rx="12" fill="none" stroke="var(--line)" />
      <rect x="168" y="2" width="150" height="146" rx="12" fill="none" stroke="var(--line)" />
      <text x="14" y="24" fontSize="11" fill="var(--text-2)">
        简单请求
      </text>
      <text x="180" y="24" fontSize="11" fill="var(--text-2)">
        预检请求
      </text>

      <rect x="14" y="38" width="126" height="26" rx="8" fill="var(--surface-2)" />
      <text x="24" y="55" fontSize="11" fill="var(--text)">
        GET /api/data
      </text>
      <path d="M77 68 v12" stroke="var(--text-3)" strokeWidth="1.4" />
      <path d="M73 77 l4 5 l4 -5" fill="none" stroke="var(--text-3)" strokeWidth="1.4" />
      <rect x="14" y="90" width="126" height="26" rx="8" fill="var(--surface-2)" />
      <text x="24" y="107" fontSize="11" fill="var(--text)">
        200 OK
      </text>

      <rect x="180" y="38" width="126" height="26" rx="8" fill="var(--accent-soft)" />
      <text x="190" y="55" fontSize="11" fill="var(--accent)">
        OPTIONS /api/data
      </text>
      <path d="M243 68 v12" stroke="var(--text-3)" strokeWidth="1.4" />
      <path d="M239 77 l4 5 l4 -5" fill="none" stroke="var(--text-3)" strokeWidth="1.4" />
      <rect x="180" y="90" width="126" height="26" rx="8" fill="var(--surface-2)" />
      <text x="190" y="107" fontSize="11" fill="var(--text)">
        200 Allow-Origin
      </text>
      <path d="M243 120 v10" stroke="var(--text-3)" strokeWidth="1.4" />
      <path d="M239 127 l4 5 l4 -5" fill="none" stroke="var(--text-3)" strokeWidth="1.4" />
      <text x="180" y="143" fontSize="10" fill="var(--text-3)">
        预检通过后才发真实请求
      </text>
    </svg>
  )
}
