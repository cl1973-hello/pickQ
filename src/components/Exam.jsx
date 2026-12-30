import {configured,gradeSubjective} from '../lib/model.js'
import {gradingInput,mergeGrades} from '../lib/exam.js'
import { useI18n } from '../lib/i18n.js'
import {types} from '../lib/study.js'
import { useChartMotion } from './useChartMotion.js'
import {Paper} from './Scope.jsx'
import {filters} from './Review.jsx'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Timer } from 'lucide-react'
import { Modal, TimeWheel } from './ui.jsx'
import { clockText, examReport, gradeExam, isAnswered } from '../lib/exam.js'
import QuizPage from './QuizPage.jsx'

const numbers = Array.from({length:60}, (_,i) => String(i).padStart(2,'0'))
const actions = 'flex gap-3 mt-5 t-sub'
const cancel = 'flex-1 rounded-xl border c-line py-3'
const confirm = 'flex-1 rounded-xl c-accent-solid py-3 disabled:opacity-40'

export function Duration({ questions, title, restart, onCancel, onStart,initialPlan }) {
  const tr = useI18n()
  const [plan,setPlan]=useState(()=>{
    if(!initialPlan)return null
    const points=Object.fromEntries(Object.entries(initialPlan.points).map(([k,n])=>[k,Math.max(1,Math.round(n)||1)]))
    const total=Object.keys(points).reduce((n,k)=>n+points[k]*initialPlan.counts[k],0)
    return {...initialPlan,points,pass:initialPlan.manual?Math.max(0,Math.min(total,Math.round(initialPlan.pass))):Math.round(total*.6)}
  })
  function start(ms){
    if(plan){
      const sum=Object.keys(plan.points).reduce((n,k)=>n+plan.counts[k]*plan.points[k],0)
      if(!sum||plan.pass>sum+1e-8) return
    }
    onStart(ms,plan)
  }
  const [time,setTime] = useState(['00','30','00'])
  const seconds = time[0]*3600 + time[1]*60 + Number(time[2])
  return <Modal className="max-h-[92%] overflow-auto" open title={tr("设置测试时间")} subtitle={title + (restart ? ' · 开始后替换上次保留的进度' : '')} onClose={onCancel}>
    <div className="mt-4 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center text-center">
      {time.map((value,i) => <div className="contents" key={i}>
        {i > 0 && <span>：</span>}
        <TimeWheel items={i ? numbers : numbers.slice(0,24)} ariaLabel={['时','分','秒'][i]} value={value}
          onChange={v => setTime(t => t.map((n,j) => j === i ? v : n))}/>
      </div>)}
    </div>
    <p className="t-label c-text-3 mt-2 text-center">{tr("时　：　分　：　秒")}</p>
    <form onSubmit={e=>{e.preventDefault();start(Number(e.nativeEvent.submitter?.value??0))}}>
    <Paper questions={questions} plan={plan} setPlan={setPlan}/>
    {plan&&!Object.values(plan.counts).some(Boolean)&&<p className="c-bad t-label">{tr("请至少选择一道题")}</p>}
    <div className={actions}><button type="button" className={cancel} onClick={onCancel}>{tr("取消")}</button>
      <button className="flex-1 rounded-xl bg-[var(--untimed,#059669)] text-[var(--on-right,white)] py-3" value="0">{tr("不设时")}</button>
      <button className={confirm} disabled={!seconds} value={seconds*1000}>{tr("确定")}</button></div></form>
  </Modal>
}

function Countdown({ deadline, duration, finish, hidden, onHide }) {
  const tr = useI18n()
  const [left,setLeft] = useState(() => deadline-Date.now())
  const [expanded,expand] = useState(false)
  const [pos,move] = useState({x:1,y:0.67})
  const drag = useRef(null)
  const hold = useRef(null)
  const cancelHold = () => clearTimeout(hold.current)
  useEffect(() => cancelHold, [])
  const submit = useRef(finish)
  submit.current = finish
  useEffect(() => {
    const tick = () => {
      const ms = deadline-Date.now()
      setLeft(Math.max(0,ms))
      if (ms <= 0) submit.current()
    }
    const timer = setInterval(tick,200)
    document.addEventListener('visibilitychange',tick)
    tick()
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange',tick) }
  },[deadline])
  if (hidden) return null
  const ratio = Math.max(0,Math.min(1,left/duration))
  const clamp = v => Math.max(0,Math.min(1,v))
  return <div className="absolute inset-x-2 top-14 bottom-20 z-30 pointer-events-none">
    <button aria-label={tr("剩余时间")} aria-expanded={expanded}
      className="absolute pointer-events-auto touch-none select-none rounded-full shadow-lg c-surface grid place-items-center h-11 w-11"
      style={{ left:'calc((100% - 44px) * '+pos.x+')', top:'calc((100% - 44px) * '+pos.y+')',color:ratio<=.1?'var(--card-wrong)':'var(--card-right)' }}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return
        cancelHold()
        hold.current=setTimeout(()=>{ expand(false); onHide() },550)
        const el=e.currentTarget
        el.setPointerCapture(e.pointerId)
        const area=el.parentElement.getBoundingClientRect(), box=el.getBoundingClientRect()
        drag.current={x:e.clientX,y:e.clientY,w:area.width-box.width,h:area.height-box.height,pos}
      }}
      onPointerUp={cancelHold} onPointerCancel={cancelHold} onLostPointerCapture={cancelHold}
      onContextMenu={e=>e.preventDefault()}
      onPointerMove={e => {
        const d=drag.current
        if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        const x=e.clientX-d.x, y=e.clientY-d.y
        if (Math.hypot(x,y)>6) { d.moved=true; cancelHold() }
        if (d.moved) move({x:clamp(d.pos.x+x/d.w),y:clamp(d.pos.y+y/d.h)})
      }}
      onClick={e => { if (!e.detail || !drag.current?.moved) expand(v => !v) }}>
      <svg width="44" height="44" className="absolute -rotate-90">
        <circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" opacity=".12" strokeWidth="3"/>
        <circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" strokeWidth="3" pathLength="1"
          strokeDasharray="1" strokeDashoffset={ratio-1} style={{transition:'stroke-dashoffset 200ms linear'}}/>
      </svg>
      <Timer size={19}/>
      {expanded && <span className={'absolute c-surface rounded-xl shadow-md py-2 px-3 whitespace-nowrap t-sub tabular-nums '+(pos.x>.5?'right-[50px]':'left-[50px]')}>{clockText(Math.ceil(Math.max(0,left)/1000))}</span>}
    </button>
  </div>
}

export function TimedQuiz({ session, exit, closeExit, onSave, onFinish, ...props }) {
  const tr = useI18n()
  const draft = useRef(session.draft || { attempts:{},fillText:{} })
  const [hidden,setHidden] = useState(false)
  const tap = useRef(null)
  const restore = e => {
    if (!hidden || !e.isPrimary || e.button !== 0) return
    const prev=tap.current
    if (prev && e.timeStamp-prev.time<340 && Math.hypot(e.clientX-prev.x,e.clientY-prev.y)<24) {
      tap.current=null
      setHidden(false)
      e.stopPropagation()
    } else tap.current={time:e.timeStamp,x:e.clientX,y:e.clientY}
  }
  const ended = useRef(false)
  const end = action => {
    if (ended.current) return
    ended.current=true
    const remaining=session.deadline ? Math.max(0,session.deadline-Date.now()) : 0
    const elapsed=session.deadline ? session.duration-remaining : (session.elapsed||0)+Date.now()-session.started
    if (action !== 'submit' && (!session.deadline||remaining>0)) return onSave(action === 'save' ? {
      done:session.questions.filter(q=>isAnswered(q,draft.current.attempts[q.id],draft.current.fillText[q.id])).length,
      draft:{...draft.current,times:draft.current.snapshot(),snapshot:undefined}, combined:session.questions.some(q=>q.deckId!==session.deckId),plan:session.plan,title:session.title, orders:Object.fromEntries(session.questions.filter(q=>Array.isArray(q.order)).map(q=>[q.id,q.order])), remaining, untimed:!session.deadline,elapsed, duration:session.duration, ids:session.questions.map(q=>q.id)
    } : null)
    const answers=gradeExam(session.questions,draft.current.attempts,draft.current.fillText)
    const times=draft.current.snapshot()
    for(const [id,a] of Object.entries(answers)) answers[id]={...a,elapsed:times[id]||0}
    onFinish(answers,{ ...examReport(session.questions,answers), elapsed:Math.floor(elapsed/1000), expired:!!session.deadline && !remaining },times,draft.current.fillText)
  }
  return <div className="relative h-full touch-manipulation" onPointerUpCapture={restore}>
    <QuizPage {...props} timerHidden={hidden} session={session} draft={draft} onSubmit={() => end('submit')}/>
    {session.deadline && <Countdown {...session} hidden={hidden} onHide={()=>{
      setHidden(true)
      props.onToast('倒计时仍在运行，双击页面恢复')
    }} finish={() => end('submit')}/>}
    <Modal open={exit} title={tr("保留进度并退出？")} onClose={closeExit}
      subtitle={session.deadline?tr("保留后暂停计时，下次从当前题目继续。"):tr("保留当前作答进度，下次从当前题目继续。")}>
      <div className={actions}>
        <button className={cancel} onClick={() => end('discard')}>{tr("不保存")}</button>
        <button className={confirm} onClick={() => end('save')}>{tr("保留退出")}</button>
      </div>
      <button className="mt-3 t-sub w-full c-text-2" onClick={closeExit}>{tr("继续答题")}</button>
    </Modal>
  </div>
}

export function ExamResult({ prefs,toast,select,report:local, onBack,review,again,active }) {
  const tr = useI18n()
  const [r,choose]=useState(local)
  const [busy,loading]=useState(false)
  const cache=useRef(null),request=useRef(null)
  useEffect(()=>()=>request.current?.abort(),[])
  function show(value){choose(value);select(value)}
  async function grade(){
    if(cache.current)return show(cache.current)
    if(request.current)return
    const input=gradingInput(local)
    if(!input.length)return toast('没有可评分的简答或计算作答')
    if(!configured(prefs))return toast('请先在「我的 → 模型」配置在线 AI')
    const ctrl=new AbortController()
    request.current=ctrl
    loading(true)
    try{
      const grades=await gradeSubjective(prefs,input,ctrl.signal)
      if(!ctrl.signal.aborted)show(cache.current=mergeGrades(local,grades))
    }catch{if(!ctrl.signal.aborted)toast('AI 评分失败，已保留本地成绩')}
    finally{if(request.current===ctrl){request.current=null;loading(false)}}
  }
  const { progress, count, points } = useChartMotion(r, active)
  const groupColor=g=>'var(--type-'+(Object.keys(types).find(k=>types[k]===g.label)||'single')+')'
  const card='rounded-2xl border c-line c-surface p-4 text-center'
  const metrics=[['完成率',Math.round(r.done*100/r.total)],['正确率',r.accuracy],
    [r.worst?.label || '最高错误率',r.worst?Math.round(100*r.worst.wrong/r.worst.total):0]]
  return <div className="h-full c-bg overflow-auto">
    <header className="flex items-center gap-3 c-surface p-3 t-sub"><button onClick={onBack} aria-label={tr("返回")}><ArrowLeft size={19}/></button>{r.normal?tr("本轮成绩"):tr("测试情况")}
      {!r.normal&&select&&<div className="ml-auto c-surface-2 rounded-xl flex">
        <button className={'rounded-xl px-3 py-2 '+(r===local?'c-accent-bg c-accent':'')} onClick={()=>{request.current?.abort();request.current=null;loading(false);show(local)}}>{tr('本地')}</button>
        <button className={'rounded-xl px-3 py-2 '+(r!==local?'c-accent-bg c-accent':'')} onClick={grade} disabled={busy}>{busy?'AI…':'AI'}</button>
      </div>}</header>
    <div className="max-w-xl mx-auto p-4 grid gap-3 t-sub">
      <section className={card}><b>{r.title}</b>
        <div className="my-2"><strong className={"text-3xl tabular-nums "+(r.score*10>=r.totalPoints*9?"c-ok":"c-accent")}>{points(r.score)} {tr("分数单位")}</strong> / {tr("满分")} {r.totalPoints} {tr("分数单位")}</div>
        <div className="t-label mb-2">{r.score>=r.pass?tr("已及格 · 超出"):tr("未及格 · 还差")} {points(+Math.abs(r.score-r.pass).toFixed(2))} {tr("分数单位")} · {tr("及格线")} {r.pass}</div>
        {r.self&&<p className="t-label c-text-3">{tr("简答题分数为自评估算")}</p>}
        <p className="c-text-2">{r.normal?tr("普通模式"):(r.expired?tr("时间到，已自动交卷"):tr("已交卷"))+' ' + tr("· 本次用时")}</p>
        {!r.normal&&<b className="block text-2xl tabular-nums mt-2">{clockText(count(r.elapsed))}</b>}
        {r.normal && <p className="t-label c-text-3 mt-2">{tr("退出后不保留本轮成绩，逐题记录已保存")}</p>}</section>
      <section className={card+' grid grid-cols-3 px-1'}>
        {metrics.map(([label,value],i)=><div key={i}><b className="text-xl tabular-nums" style={{color:i===2?'var(--card-wrong)':'var(--card-right)'}}>{count(value,i)}%</b>
          <p className="t-label c-text-2">{tr(label)}{i===2 && r.worst && <><br/>{tr("最高错误率")}</>}</p></div>)}
        <p className="col-span-3 mt-3 t-label c-text-3">{tr("已答")} {count(r.done)}/{r.total} {tr("· 正确")} {count(r.correct)} {tr("· 错误")} {count(r.wrong)} · {tr("未答")} {count(r.total-r.done)} {tr("· 模糊")} {count(r.vague)}</p>
      </section>
      <div className="grid grid-cols-2 gap-3">{r.groups.map((g,i)=><section key={g.label} className={card}>
        <p>{tr(g.label)}{r.groups.length===4&&g.label==='简答题'?tr("（含填空）"):''}</p>
        <div className="relative mt-3 mx-auto max-w-32">
          <svg viewBox="0 0 120 66">{[false,true].map(filled=><path key={String(filled)} d="M 8 58 A 52 52 0 0 1 112 58" fill="none"
            stroke={filled?groupColor(g):'var(--surface-3)'} strokeWidth="10" strokeLinecap="round" pathLength="100"
            strokeDasharray={filled?g.accuracy*progress(i)+' 100':undefined} opacity={filled&&!(g.accuracy*progress(i))?0:1}/>)}</svg>
          <b className="absolute bottom-0 inset-x-0 text-lg" style={{color:groupColor(g)}}>{g.total?count(g.accuracy,i)+'%':'—'}</b>
        </div><p className="mt-2 t-label c-text-3">{tr("正确")} {count(g.correct,i)} / {tr("共")} {g.total} {tr("题")}<br/>{points(g.earned,i)} / {g.points} {tr("分数单位")}</p>
      </section>)}</div>
      {r.grading==='ai'&&gradingInput(r).map(({index,max})=>{
        const answer=r.answers[r.rows[index].id]
        return <div className="pq-card" key={index}>#{index+1} · {+answer.score.toFixed(2)} / {+max.toFixed(2)}　{answer.comment}</div>
      })}
      {Object.entries(filters).map(([k,v],i)=><button className="pq-card flex justify-between" key={k} onClick={()=>review(k)}>查看{v}<span>{count([r.total,r.wrong,r.total-r.done,r.vague][i])} 题 ›</span></button>)}
      <div className="grid grid-cols-2 gap-2"><button className="pq-card disabled:opacity-40" disabled={!r.wrong} onClick={()=>again(true)}>{tr("重练错题")}</button><button className="pq-primary" onClick={()=>again(false)}>{tr("再测一次")}</button></div>
    </div>
  </div>
}
