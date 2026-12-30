import {unlockAudio, playClick} from './feedback.js'

// Older WebViews can deliver touch events but reject explicit pointer capture.
export function capturePointer({currentTarget, pointerId}) {
  try {
    currentTarget.setPointerCapture?.(pointerId)
  } catch (error) {
    if (!['InvalidPointerId', 'NotFoundError'].includes(error.name)) throw error
  }
}
export const MOTION = {
  duration: {
    press: 85,
    throttleMs: 300,
    pagePush: 300,
    pagePop: 240,
    swipeCard: 260,
    chartBar: 560,
    chartStagger: 35,
    streakPulse: 520,
    slowLoadThreshold: 800,
    slowBlinkCycle: 1800,
  },
  easing: {
    standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    easeOutCubic: (t) => 1 - (1 - t) ** 3,
  },
  prefersReducedMotion() {
    return typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  },
}

export const reduced = () => MOTION.prefersReducedMotion() ||
  document.documentElement.classList.contains('pq-low') || !!document.querySelector('.pq-still')

export function installFeedback(){
  // Native title tooltips cover mouse users. Touch users can hold an icon for its label.
  let tip,hold,origin
  const dismiss=()=>{clearTimeout(hold);tip?.remove();tip=null;origin=null}
  document.addEventListener('pointerover',e=>{
    const button=e.target.closest?.('button[aria-label]')
    if(button&&!button.title)button.title=button.getAttribute('aria-label')
  },true)
  document.addEventListener('pointerdown',e=>{
    dismiss()
    const button=e.target.closest?.('button:not(:disabled)')
    const label=button?.title||button?.getAttribute('aria-label')
    if(e.pointerType!=='touch'||!label||!button.querySelector('svg')||button.textContent.trim())return
    origin={x:e.clientX,y:e.clientY}
    hold=setTimeout(()=>{
      const rect=button.getBoundingClientRect()
      tip=document.createElement('span')
      tip.className='pq-tool-tip';tip.textContent=label;tip.setAttribute('aria-hidden','true')
      document.body.append(tip)
      const left=Math.max(5,Math.min(innerWidth-tip.offsetWidth-5,rect.left+(rect.width-tip.offsetWidth)/2))
      Object.assign(tip.style,{left:left+'px',top:(rect.top>40?rect.top-tip.offsetHeight-6:rect.bottom+6)+'px'})
    },500)
  },true)
  document.addEventListener('pointermove',e=>{
    if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>9)dismiss()
  },{passive:true,capture:true})
  for(const event of ['pointerup','pointercancel','scroll'])document.addEventListener(event,dismiss,true)
  for(const type of ['pointerdown','touchend','keydown'])
    document.addEventListener(type,unlockAudio,{passive:true,capture:true})
  let last
  document.addEventListener("input",()=>{last=null},true)
  document.addEventListener('click',event=>{
    const b=event.target.closest?.('button:not(:disabled)')
    if(!b || !event.detail || b.closest('[role=listbox]'))return
    const now=performance.now()
    // A reused React button may represent a different action after a question change.
    const action=(b.getAttribute('aria-label')||'')+b.textContent
    if(last?.button===b && last.action===action && now-last.now<MOTION.duration.throttleMs){
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    playClick()
    last={button:b,action,now}
    setTimeout(()=>{if(last?.now===now)last=null},300)
  },true)
}
export function swipeHandlers(ref,go,enabled=true){
  const finish=(e,cancel=false)=>{
    const s=ref.current
    if(!s?.active)return
    s.active=false
    const dx=e.clientX-s.x,dy=e.clientY-s.y,abs=Math.abs(dx)
    const host=e.currentTarget,ok=!cancel && abs>=16 && abs>Math.abs(dy)*1.733 &&
      (abs>host.clientWidth*.28 || abs/Math.max(1,e.timeStamp-s.time)>.45)
    host.style.transform=''
    if(ok){
      go(dx<0?1:-1)
      if(!reduced())host.animate([{transform:'translate3d('+(dx<0?12:-12)+'%,0,0)',opacity:.6},{transform:'none',opacity:1}],{duration:260,easing:'cubic-bezier(.25,1,.5,1)'})
      const block=e=>{e.preventDefault();e.stopPropagation()}
      host.addEventListener('click',block,{once:true,capture:true})
      setTimeout(()=>host.removeEventListener('click',block,true),120)
    }else if(s.drag&&!reduced())host.animate([{transform:'translate3d('+s.drag+'px,0,0)'},{transform:'none'}],{duration:200,easing:'ease-out'})
  }
  return {
    onPointerDown:e=>{
      const x=e.clientX-e.currentTarget.getBoundingClientRect().left
      ref.current={active:enabled&&e.isPrimary&&x>26&&e.button===0&&!e.target.closest('[data-hscroll],input,textarea,.pq-formula')&&!window.getSelection()?.toString(),x:e.clientX,y:e.clientY,time:e.timeStamp}
    },
    onPointerMove:e=>{
      const s=ref.current
      if(!s?.active||reduced())return
      const dx=e.clientX-s.x,dy=e.clientY-s.y
      if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.733)return
      s.drag=dx*.36
      e.currentTarget.style.transform='translate3d('+s.drag+'px,0,0)'
    },
    onPointerUp:e=>finish(e),onPointerCancel:e=>finish(e,true)
  }
}
