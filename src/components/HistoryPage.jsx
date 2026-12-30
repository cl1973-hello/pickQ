import { useI18n } from '../lib/i18n.js'
import {ArrowLeft,ArrowUpDown} from 'lucide-react'
const labels={normal:'普通模式',test:'测试模式'}
export function HistoryPage({visits,prefs,change,back,open}){
  const tr = useI18n()
  const visible=visits.filter(v=>Object.hasOwn(labels,v.mode))
  const asc=prefs.visitSort==='asc'
  return <div className="flex flex-col h-full c-bg">
    <header className="flex items-center p-3 gap-3 c-surface border-b c-line">
      <button aria-label={tr("返回")} onClick={back}><ArrowLeft size={20}/></button>
      <h1 className="t-title font-semibold flex-1">{tr("记录")}</h1>
      <button className="flex gap-1 items-center c-accent t-sub py-2" onClick={()=>change(p=>({...p,visitSort:asc?'desc':'asc'}))}><ArrowUpDown size={15}/>{asc?tr("最早优先"):tr("最新优先")}</button>
    </header>
    <div className="overflow-auto p-4 space-y-2">
      {!visible.length&&<p className="c-text-3 text-center mt-12 t-sub">{tr("暂无题库记录")}</p>}
      {visible.sort((a,b)=>asc?a.at-b.at:b.at-a.at).map(v=><button key={v.id} className="pq-card w-full text-left t-body" onClick={()=>open(v)}>
        <i aria-hidden="true" className="inline-block size-2 mr-2 rounded-full" style={{background:v.mode==='test'?'var(--card-wrong)':'var(--card-right)'}}/><b>{v.title}</b><div className="t-sub c-accent my-1">{tr(labels[v.mode])} · {v.summary}</div>
        <time className="t-label c-text-3 tabular-nums">{new Date(v.at).toLocaleString()}</time>
      </button>)}
    </div>
  </div>
}
