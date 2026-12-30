import {Modal} from './ui.jsx'
import FilterChoice from './FilterChoice.jsx'
import { useI18n } from '../lib/i18n.js'
import {useState,useEffect,useMemo} from 'react'
import {sprintOptions} from '../lib/reminders.js'
import { ArrowLeft } from 'lucide-react'
import { overview,sprint } from '../lib/study.js'


export function SprintSummary({plans,files,folders,open}){
  const tr = useI18n()
  const today=iso(new Date())
  const first=sprintOptions(files,folders,plans,tr).filter(({deck})=>plans[deck.id]?.date>=today)
    .sort((a,b)=>plans[a.deck.id].date.localeCompare(plans[b.deck.id].date))[0]
  if(!first)return null
  const {deck:f,label}=first
  const count=f.importedQuestions.length,done=f.done||0
  const days=Math.round((Date.parse(plans[f.id].date)-Date.parse(iso(new Date())))/86400000)
  const pending=Math.max(0,count-done)
  return <button className="block w-full mt-2 p-3 border c-line c-surface rounded-2xl text-left t-label" onClick={()=>open(f.id)}>
    <span className="float-right c-accent">{days?'距考试 '+days+' ' + tr("天"):'今天考试'} ›</span>
    <b className="break-anywhere">{label} · {tr("冲刺")}</b>
    <span className="block mt-2 h-1 rounded-full c-surface-3"><span className="block h-full rounded-full bg-[var(--card-right)]" style={{width:(100*done/count)+'%'}}/></span>
    <span className="block mt-2 c-text-3">已复习 {done}/{count} 题 · 每日建议 {Math.ceil(pending/Math.max(days,1))} 道新题</span>
  </button>
}
function iso(date){return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-')}
export function Sprint({initial,files,folders,plans,save,clearMail,toast,records,prefs,practice,back}) {
  const tr = useI18n()
  const options=useMemo(()=>sprintOptions(files,folders,plans,tr),[files,folders,plans,tr])
  const [selected,select]=useState(initial)
  const [confirm,setConfirm]=useState(null)
  const current=options.find(o=>o.deck.id===selected)||options[0]
  const id=current?.deck.id
  useEffect(()=>{
    if(selected!==id){select(id);setConfirm(null)}
  },[selected,id])
  const today=iso(new Date()),later=new Date()
  later.setDate(later.getDate()+7)
  const [drafts,setDrafts]=useState({})
  function cancelSprint(){
    if(!id || confirm?.id!==id || !plans[id])return
    const next={...plans}
    delete next[id]
    save(next)
    clearMail?.(id)
    setDrafts(prev=>{
      const remaining={...prev}
      delete remaining[id]
      return remaining
    })
    setConfirm(null)
    toast?.(tr('已取消「{name}」的考前冲刺').replace('{name}',()=>current.label))
  }
  const p=drafts[id]||plans[id]||{date:iso(later),minutes:30,goal:80,limit:''}
  const rows=current?.deck.importedQuestions||[]
  const s=overview(rows,records,prefs.threshold)
  const a=sprint(rows,records,{...p,threshold:prefs.threshold},today,s)
  return <div className="h-full c-bg overflow-auto t-sub">
    <header className="p-3 c-surface flex items-center gap-3"><button aria-label={tr("返回")} onClick={back}><ArrowLeft size={18}/></button>{tr("考前冲刺")}</header>
    {id?<form className="m-4 max-w-lg grid gap-4" onSubmit={e=>{e.preventDefault();setConfirm({id,action:"start"})}}>
      <FilterChoice wrap label={tr("筛选题库")} value={id} choices={options.map(o=>o.choice)} choose={select}/>
      <section className="pq-card grid gap-3">
        {[['date','考试日期'],['minutes','每日可用分钟',1440],['goal','目标分数（百分制）',100],['limit','本轮题量',rows.length]].map(([key,label,max])=>
          <label key={key} className="flex items-center justify-between">{tr(label)}
            <input type={max?'number':'date'} className="pq-input w-36" placeholder="按时间推荐" min={max?1:today} max={max} required={key!=='limit'} value={p[key]} onChange={e=>setDrafts({...drafts,[id]:{...p,[key]:e.target.value}})}/></label>)}
      </section>
      <section className="pq-card grid gap-2">
        <b className="text-xl">距考试 {Math.max(0,Math.round((Date.parse(p.date||today)-Date.parse(today))/86400000))} {tr("天")}</b>
        <p>{tr("未做")} {s.unseen} 题 · 已掌握 {s.mastered} {tr("题")}</p>
        <p>每日建议完成 {a.perDay} 道新题，约 {a.minutes} 分钟</p>
        {a.minutes>p.minutes&&<p className="c-bad">每天还需增加约 {a.minutes-p.minutes} 分钟才能做完新题</p>}
        <p className="c-text-3 t-label">目标 {p.goal} 分 · {s.estimated?'暂按 45 秒 / 题':'近期平均 '+Math.round(s.avg)+' 秒 / 题'}。优先安排重复错题、模糊题和未做题。</p>
      </section>
      <button type="submit" className="pq-primary" disabled={!a.list.length}>{tr("开始冲刺")} · {a.list.length} {tr("题")}</button>
      {plans[id]&&<button type="button" className="c-bad-bg c-bad rounded-xl p-3" onClick={()=>setConfirm({id,action:'cancel'})}>{tr('取消冲刺')}</button>}
    </form>:<p className="p-5">{tr("请先导入题库")}</p>}
    <Modal open={confirm?.action==='cancel'&&confirm.id===id&&!!plans[id]} onClose={()=>setConfirm(null)}
      title={tr('确定取消该题库的考前冲刺吗？')}>
      <p className="t-body font-semibold text-center break-anywhere mt-3">{current?.label}</p>
      <p className="t-sub c-text-2 leading-relaxed my-4">{tr('取消后将停止该题库的冲刺倒计时与每日冲刺提醒，题库与刷题记录均保留。')}</p>
      <div className="flex gap-3">
        <button type="button" className="pq-card flex-1" onClick={()=>setConfirm(null)}>{tr('取消')}</button>
        <button type="button" className="c-bad-bg c-bad rounded-xl p-3 flex-1" onClick={cancelSprint}>{tr('确定')}</button>
      </div>
    </Modal>
    <Modal className="max-h-[92vh] overflow-y-auto" open={confirm?.action==='start'&&confirm.id===id} onClose={()=>setConfirm(null)} title={tr("确定按当前考试安排开始冲刺吗？")}>
      <div className="grid gap-2 my-4 break-words">
        <b>{current?.label}</b>
        <p>{tr("考试日期")}　{p.date}</p>
        <p>{tr("每日可用分钟")}　{p.minutes}</p>
        <p>{tr("目标分数（百分制）")}　{p.goal}</p>
        <p>{tr("本轮题量")}　{a.list.length}</p>
      </div>
      <div className="flex gap-3">
        <button type="button" className="pq-card flex-1" onClick={()=>setConfirm(null)}>{tr("取消")}</button>
        <button type="button" className="pq-primary flex-1" onClick={()=>{
          setConfirm(null)
          save({...plans,[id]:p})
          practice(a.list,'考前冲刺')
        }}>{tr("确定")}</button>
      </div>
    </Modal>
  </div>
}
