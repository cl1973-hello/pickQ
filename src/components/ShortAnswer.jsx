import { useI18n } from '../lib/i18n.js'
import {createPortal} from 'react-dom'
import {Picture} from './ImageViewer.jsx'
import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,Maximize2} from 'lucide-react'
import {Formula} from './Formula.jsx'

const ratings=[['forgot','忘了'],['vague','模糊'],['mastered','已掌握']]

export default function ShortAnswer({q,value,change,rating,rate,test,opened,reveal}){
  const tr = useI18n()
  const [expanded,expand]=useState(false)
  const dialog=useRef(null)
  function close(){
    if(history.state?.writing) history.back()
    else expand(false)
  }
  useLayoutEffect(()=>{
    if(!expanded)return
    if(!history.state?.writing) history.pushState({...history.state,writing:true},'')
    const back=()=>{if(!history.state?.writing)expand(false)}
    const key=e=>{if(e.key==='Escape'&&!history.state?.viewer)close()}
    const viewport=window.visualViewport
    const resize=()=>{
      dialog.current.style.height=(viewport?.height||innerHeight)+'px'
      dialog.current.style.top=(viewport?.offsetTop||0)+'px'
    }
    resize()
    dialog.current.focus()
    window.addEventListener('popstate',back)
    window.addEventListener('keydown',key)
    window.addEventListener('resize',resize)
    viewport?.addEventListener('resize',resize)
    viewport?.addEventListener('scroll',resize)
    return ()=>{
      window.removeEventListener('popstate',back)
      window.removeEventListener('keydown',key)
      window.removeEventListener('resize',resize)
      viewport?.removeEventListener('resize',resize)
      viewport?.removeEventListener('scroll',resize)
    }
  },[expanded])
  const editor=large=><div className={large?'writing-editor':'relative rounded-2xl border c-line c-surface focus-within:c-accent-line flex flex-col mt-4'}>
    {!large&&<div className="flex items-center px-3 pt-2 gap-2">
      <span className="t-label c-text-2">{tr("我的作答")}</span>
      <span className="ml-auto t-label c-text-3 tabular-nums">{Array.from(value).length} / 500</span>
      <button aria-label={tr("放大作答框")} onClick={()=>expand(true)} className="p-2 c-accent"><Maximize2 size={17}/></button>
    </div>}
    <textarea aria-label={large?tr("独立作答"):tr("简答题作答")} value={value} rows={4} readOnly={opened}
      onChange={e=>change(Array.from(e.target.value).slice(0,500).join(''))}
      className="w-full min-h-0 flex-auto resize-none bg-transparent outline-none px-3 py-3 t-body placeholder:text-[color:var(--text-3)]"
      placeholder={large?undefined:tr("请在此作答，不超过 500 字")}/>
  </div>
  return <div data-hscroll>
    {editor(false)}
    {expanded&&createPortal(
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={tr("独立作答")}
        data-hscroll className="pq-writing c-bg c-text" onClick={e=>e.stopPropagation()}>
        <header className="flex shrink-0 items-center gap-3 t-body font-semibold">
          <button type="button" aria-label={tr("返回")} className="p-3" onClick={close}><ArrowLeft size={20}/></button>
          {tr("简答题")}
          <span className="t-label c-text-3 tabular-nums">{Array.from(value).length} / 500</span>
          <button type="button" className="ml-auto c-accent p-3" onClick={close}>{tr("完成")}</button>
        </header>
        <div className="writing-halves">
          <div className="overflow-auto whitespace-pre-wrap break-anywhere t-body">
            {q.group_context&&!q.stem?.startsWith(q.group_context)&&<p className="mb-3"><Formula text={q.group_context}/></p>}
            <Formula text={q.stem}/>
            {q.images?.map((image,i)=><Picture key={i} images={q.images} index={i} src={image.src}
              className="block max-w-full my-2" alt={image.name||tr("题目配图")}/>)}
          </div>
          {editor(true)}
        </div>
      </div>,document.body)}
    {!q.answer?.[0]&&!opened&&<p className="t-sub mt-3 c-text-2">{tr("暂无标准答案，请按个人理解自评")}</p>}
    <p className="t-label c-text-3 mt-4 mb-2">{test?tr("作答或思考后自评，交卷后查看答案和解析"):tr("作答或思考后，请先自评")}</p>
    <div className="grid grid-cols-3 gap-2">
      {ratings.map(([k,label])=><button key={k} aria-pressed={rating===k} disabled={opened} onClick={()=>rate(k)}
        className={'rounded-xl border py-3 t-sub '+(rating===k?'c-accent-solid c-accent-line':'c-surface c-line c-text-2')}>{tr(label)}</button>)}
    </div>
    {!test&&!opened&&<button className="pq-primary t-sub w-full mt-3" disabled={!rating} onClick={reveal}>{q.answer?.[0]?tr("查看参考答案和解析"):tr("查看参考与自评")}</button>}
  </div>
}
