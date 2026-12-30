import { useI18n } from '../lib/i18n.js'
import {useEffect,useState} from 'react'
import {AppIcon} from './Brand.jsx'
import { MOTION } from '../lib/motion.js'

export function SlowLoad({busy,label='正在解析…',cancel}){
  const tr = useI18n()
  const [visible,show]=useState(false)
  useEffect(()=>{
    if(!busy){show(false);return}
    const t=setTimeout(()=>show(true),MOTION.duration.slowLoadThreshold)
    return ()=>clearTimeout(t)
  },[busy])
  if(!visible)return null
  return <div role="status" className="absolute inset-0 grid place-items-center z-40 bg-black/20 pointer-events-none">
    <div className="pq-glass rounded-3xl px-8 py-5 flex flex-col items-center gap-3 t-sub">
      <span className="pq-slow-blink"><AppIcon size={52}/></span>
      {tr(label)}
      {cancel&&<button className="c-accent pointer-events-auto p-2" onClick={cancel}>{tr("停止解析")}</button>}
    </div>
  </div>
}
