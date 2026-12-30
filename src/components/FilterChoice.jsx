import {useState} from 'react'
import {Sheet} from './ui.jsx'

export default function FilterChoice({label,value,choices,choose,wrap=false}){
  const [open,setOpen]=useState(false)
  return <>
    <button type="button" className={'filter-btn min-w-0 rounded-xl border c-line c-surface p-2 '+(wrap?'break-anywhere':'truncate')} aria-label={label} aria-expanded={open} onClick={()=>setOpen(true)}>{choices.find(([id])=>id===value)?.[1]||label} ▾</button>
    <Sheet className="t-sub" open={open} title={label} onClose={()=>setOpen(false)}>
      <div className="overflow-y-auto max-h-[60vh]">{choices.map(([id,name])=>
        <button type="button" key={id} aria-pressed={id===value} className={'w-full break-anywhere text-left rounded-xl p-3 '+(id===value?'c-accent-bg c-accent':'c-surface')} onClick={()=>{choose(id);setOpen(false)}}>{id===value?'✓ ':''}{name}</button>)}</div>
    </Sheet>
  </>
}
