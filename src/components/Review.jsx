import {Picture} from './ImageViewer.jsx'
import { useI18n } from '../lib/i18n.js'
import {useState} from 'react'
import {ArrowLeft, Star} from 'lucide-react'
import { displayKey,types } from '../lib/study.js'
import {Formula} from './Formula.jsx'
import {Tutor} from './Tutor.jsx'
export const filters={all:'全部题目',wrong:'本次错题',blank:'未答题目',vague:'模糊题'}
const states={correct:'正确',wrong:'错误',blank:'未答',vague:'模糊'}
export default function Review({report:r,initial,lookup,starred,star,patch,prefs,back,practice,toast}){
  const tr = useI18n()
  const [filter,set]=useState(initial),[index,go]=useState(0)
  const status=q=>r.answers[q.id]?.status||'blank'
  const rows=r.rows.filter(q=>filter==='all'||status(q)===filter)
  const q=rows[index], live=q&&lookup.get(q.id), a=q&&r.answers[q.id]
  const values=list=>list?.map(v=>displayKey(q,v)).join('、')
  const note=live?.note||''
  return <div className="h-full c-bg flex flex-col t-sub">
    <header className="flex items-center gap-3 c-surface p-3"><button aria-label={tr("返回")} onClick={back}><ArrowLeft size={18}/></button>考试复盘 · {r.title}</header>
    <nav className="p-2 flex justify-around t-label">{Object.entries(filters).map(([k,v])=><button key={k} onClick={()=>{set(k);go(0)}} className={'rounded-xl px-2 py-2 '+(k===filter?'c-accent-solid':'c-surface')}>{v}</button>)}</nav>
    {q?<><div key={q.id} className="flex-1 overflow-auto px-4 pb-4">
      <section className="pq-card grid gap-3 break-anywhere whitespace-pre-wrap">
        <div className="flex items-center gap-2 t-label c-text-2">{tr(types[q.type])} · 原题 {q.originalNo||q.deckIndex+1} · {states[status(q)]}{!r.normal&&' · '+q.seconds+' ' + tr("秒")}
          {live&&<button aria-label={tr("收藏")} className="ml-auto" onClick={()=>star(p=>({...p,[q.id]:!p[q.id]}))}><Star size={18} fill={starred[q.id]?'var(--card-vague)':'none'}/></button>}</div>
        {q.group_context&&!q.stem.startsWith(q.group_context)&&<details className="my-2 whitespace-pre-wrap"><summary>{tr("阅读材料")}</summary><Formula text={q.group_context}/></details>}
        <b><Formula text={q.stem}/></b>
        {live?.images?.map((img,i)=><Picture images={live.images} index={i} key={i} src={img.src} alt={tr("题目配图")}/>)}
        {q.options?.map(o=><div key={o.key} className={q.answer?.includes(o.key)?'text-[var(--review-correct)]':a?.selected?.includes(o.key)?'c-bad':''}>{a?.selected?.includes(o.key)?'● ':'○ '}{displayKey(q,o.key)}. <Formula text={o.text}/></div>)}
        <div className="rounded-xl c-surface-2 p-3">{tr("我的答案")}　<Formula text={values(a?.selected)||q.response||states[status(q)]}/><br/>{tr("参考答案")}　<Formula text={values(q.answer)||'待校对'}/></div>
        <div><Formula text={q.explanation||'暂无解析'}/></div>
        {Array.isArray(q.order)&&<p className="t-label c-text-3">解析中原选项 {q.order.map(k=>k+'→'+displayKey(q,k)).join('　')}</p>}
        {live?<><textarea placeholder={tr("学习笔记")} className="pq-input" value={note} onChange={e=>patch(q.id,{note:e.target.value},live.deckId)}/>
          <button className="c-accent" onClick={()=>practice([live])}>{tr("单题重练")}</button></>:<p>原题已删除，仅显示历史快照</p>}
      </section>
    </div><footer className="flex justify-between items-center p-4 c-surface">
      <button disabled={!index} onClick={()=>go(index-1)}>{tr("上一题")}</button>
      <label><input aria-label="跳题" type="number" className="pq-input w-16" min={1} max={rows.length} key={index} defaultValue={index+1} onBlur={e=>{const n=+e.target.value;if(Number.isInteger(n)&&n>=1&&n<=rows.length)go(n-1)}} onKeyDown={e=>{if(e.key==='Enter')e.target.blur()}}/> / {rows.length}</label>
      <Tutor key={q.id} q={q} prefs={prefs} save={live?response=>{patch(q.id,{note:[note,response].filter(Boolean).join('\n')},live.deckId);toast('已摘录')}:null}/>
      <button disabled={index===rows.length-1} onClick={()=>go(index+1)}>{tr("下一题")}</button>
    </footer></>:<p className="m-8 text-center c-text-3">本次没有{filters[filter]}</p>}
  </div>
}
