import { useI18n } from '../lib/i18n.js'
import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Sheet } from './ui.jsx'
import { types,rangeOf } from '../lib/study.js'

const toggle=(arr,x)=>arr.includes(x)?arr.filter(k=>k!==x):[...arr,x]
export function Scope({decks,records,prefs,start}) {
  const tr = useI18n()
  const [open,set]=useState(false)
  const [c,change]=useState(()=>({ids:decks.map(d=>d.id),types:Object.keys(types),filter:'全部',limit:'全部',random:prefs.order==='random',mix:prefs.mix}))
  const patch=fields=>change({...c,...fields})
  const available=open?rangeOf(decks,records,c,prefs.threshold,true).length:0
  const btn=(key,label,active,action)=><button key={key} aria-pressed={!!active} className={'px-3 py-2 rounded-xl break-all '+(active?'c-accent-solid':'c-surface-2')} onClick={action}>{tr(label)}</button>
  const group=(name,keys,field,multi=false)=><section><p className="mb-2 c-text-2">{tr(name)}</p><div className="flex flex-wrap gap-2">
    {keys.map(k=>btn(k,types[k]||k,multi?c[field].includes(k):c[field]===k,()=>patch({[field]:multi?toggle(c[field],k):k})))}</div></section>
  return <>
    <button aria-label={tr("练习范围")} className="p-2" onClick={()=>set(true)}><SlidersHorizontal size={18}/></button>
    {open&&<Sheet open onClose={()=>set(false)} title={tr("练习范围")} subtitle={tr("可组合多个题库，按当前范围开始新一轮")}>
      <div className="grid gap-4 t-sub">
        <section>{tr("题库")}　<button className="c-accent" onClick={()=>patch({ids:c.ids.length===decks.length?[]:decks.map(d=>d.id)})}>{c.ids.length===decks.length?tr("全不选"):tr("全选")}</button>
          <div className="flex flex-wrap gap-2 max-h-32 overflow-auto mt-2">{decks.map(d=>btn(d.id,d.name+' · '+d.qCount,c.ids.includes(d.id),()=>patch({ids:toggle(c.ids,d.id)})))}</div></section>
        {group('题型',Object.keys(types),'types',true)}
        <p className="t-label c-text-3">{tr("已选")} {c.ids.length} {tr("个题库")} · {available} {tr("题")}</p>
        {group('进度',['全部','仅未做','仅错题','未做优先','未掌握','学习中','易错','待巩固','已掌握'],'filter')}
        {group('题量',['全部',20,50,100],'limit')}
        <input className="pq-input" type="number" min="1" placeholder={tr("自定义题量")} value={typeof c.limit==='string'&&c.limit!=='全部'?c.limit:''} onChange={e=>patch({limit:e.target.value})}/>
        <div className="flex gap-2">{btn('r','题目乱序',c.random,()=>patch({random:!c.random}))}{btn('o','选项乱序',c.mix,()=>patch({mix:!c.mix}))}</div>
        <button className="pq-primary sticky bottom-0" disabled={!available} onClick={()=>{set(false);start(rangeOf(decks,records,c,prefs.threshold),c.mix)}}>{tr("开始")} · {available} {tr("题")}</button>
      </div>
    </Sheet>}
  </>
}

export function Paper({questions,plan,setPlan}){
  const tr = useI18n()
  const max=Object.fromEntries(Object.keys(types).map(k=>[k,questions.filter(q=>q.type===k).length]))
  const keys=Object.keys(types).filter(k=>max[k])
  const points=Object.fromEntries(keys.map(k=>[k,1]))
  const update=(field,key,v)=>{
    const p={...plan,[field]:{...plan[field],[key]:Math.max(field==='points'?1:0,Math.round(+v)||0)}}
    const sum=keys.reduce((n,k)=>n+p.counts[k]*p.points[k],0)
    setPlan({...p,pass:plan.manual?Math.min(sum,plan.pass):Math.round(sum*.6)})
  }
  const total=plan&&keys.reduce((n,k)=>n+plan.counts[k]*plan.points[k],0)
  return <section className="mt-3 t-label">
    <button type="button" className="w-full c-surface-2 p-2 rounded-xl" aria-expanded={!!plan} onClick={()=>setPlan(plan?null:{counts:max,points,pass:Math.round(questions.length*.6)})}>
      {plan?tr("取消模拟组卷 · 恢复整卷"):tr("组卷设置 ›　默认整卷 100 分")}</button>
    {plan&&<div className="pt-2 grid gap-2">
      {keys.map(k=><div key={k} className="flex items-center gap-1"><span className="flex-1">{tr(types[k])} / {max[k]}</span>
        <input aria-label={tr(types[k])+tr("题数")} className="pq-input w-14" type="number" min="0" max={max[k]} value={plan.counts[k]||""} placeholder="0" onChange={e=>update('counts',k,e.target.value)}/> ×
        <input aria-label={tr(types[k])+tr("分值")} className="pq-input w-14" type="number" required min="1" step="1" value={plan.points[k]} onChange={e=>update('points',k,e.target.value)}/> {tr("分数单位")}</div>)}
      <label>{tr("共")} {Object.values(plan.counts).reduce((a,b)=>a+b,0)} {tr("题 ·")} {+total.toFixed(2)} {tr("分数单位")}　{tr("及格线")} <input className="pq-input w-16" type="number" min="0" max={total} step="1" value={plan.pass} onChange={e=>setPlan({...plan,manual:true,pass:Math.min(total,Math.max(0,Math.round(+e.target.value)))})}/></label>
      <p className="c-text-3">{tr("题数不可超过库存，简答题按自评估分。")}</p>
    </div>}
  </section>
}
