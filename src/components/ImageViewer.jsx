import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {useI18n} from '../lib/i18n.js'
import {capturePointer} from '../lib/motion.js'

export function Picture({images,index,...props}){
  const [open,set]=useState(false)
  const tr=useI18n()
  return <><img {...props} tabIndex={0} style={{cursor:'zoom-in'}}
    onKeyDown={e=>{if(e.key==='Enter')e.target.click()}}
    onClick={e=>{e.stopPropagation();set(true)}}/>
    {open&&createPortal(<Viewer images={images} start={index} tr={tr} close={()=>set(false)}/>,document.body)}</>
}
const initial={scale:1,x:0,y:0}
function Viewer({images,start,tr,close}){
  const [i,page]=useState(start),[view,set]=useState(initial)
  const points=useRef(new Map()).current,gesture=useRef({}),last=useRef(0)
  useEffect(()=>{
    if(!history.state?.viewer)history.pushState({...history.state,viewer:true},'')
    const back=()=>close()
    const key=e=>{if(e.key==='Escape')history.back()}
    window.addEventListener('popstate',back,true)
    window.addEventListener('keydown',key)
    return ()=>{window.removeEventListener('popstate',back,true);window.removeEventListener('keydown',key)}
  },[])
  const step=d=>{if(images[i+d]){page(i+d);set(initial)}}
  function measure(){
    const [a,b=a]=points.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,length:Math.hypot(b.x-a.x,b.y-a.y)||1}
  }
  function down(e){
    capturePointer(e)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    gesture.current={...measure(),view,multi:points.size>1,blank:e.target.tagName!=='IMG'}
  }
  function move(e){
    if(!points.has(e.pointerId))return
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const a=gesture.current,b=measure()
    const scale=Math.min(6,Math.max(1,a.view.scale*b.length/a.length))
    const clamp=(v,w)=>Math.max(-w*(scale-1)/2,Math.min(w*(scale-1)/2,v))
    set({scale,x:clamp(a.view.x+b.x-a.x,innerWidth),y:clamp(a.view.y+b.y-a.y,innerHeight)})
  }
  function up(e){
    const a=gesture.current,dx=e.clientX-a.x,dy=e.clientY-a.y
    points.delete(e.pointerId)
    if(points.size){gesture.current={...measure(),view,multi:true};return}
    if(a.multi)return
    if(Math.hypot(dx,dy)<9){
      if(a.blank)return history.back()
      if(Date.now()-last.current<320)set(view.scale===1?{...initial,scale:2.5}:initial)
      last.current=Date.now()
    }else if(view.scale===1&&Math.abs(dx)>Math.max(42,Math.abs(dy)))step(dx<0?1:-1)
  }
  return <div role="dialog" aria-modal="true" className="fixed inset-0 overflow-hidden bg-black text-white" style={{zIndex:99999,touchAction:'none'}} onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}>
    <div className="absolute inset-0 grid place-items-center" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>points.clear()}>
      <img draggable={false} className="max-w-full max-h-screen" src={images[i].src} alt={tr('题目配图')} style={{transform:'translate3d('+view.x+'px,'+view.y+'px,0) scale('+view.scale+')'}}/>
    </div>
    <div className="absolute top-4 left-4">{i+1} / {images.length}</div>
    <button aria-label={tr('关闭')} className="absolute top-1 right-2 p-4 text-2xl" onClick={()=>history.back()}>×</button>
  </div>
}
