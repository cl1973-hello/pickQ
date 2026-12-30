export function installRubberBand(){
  let drag
  function end(){
    if(!drag)return
    const {el,offset}=drag
    drag=null
    if(!offset)return
    el.style.transform=''
    el.animate([{transform:'translate3d(0,'+offset+'px,0)'},{transform:'none'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'})
  }
  document.addEventListener('touchstart',e=>{
    end()
    if(e.touches.length!==1||matchMedia('(prefers-reduced-motion: reduce)').matches||
      e.target.closest('.pq-still,input,textarea,canvas,[data-hscroll],[role=listbox],[role=slider],.reading-dock'))return
    const el=e.target.closest('.overflow-y-auto,.overflow-auto,.rep-scroll,.overflow-y-scroll,.reading-scroll')
    if(!el||el.style.transform||el.closest('[data-ink=true]'))return
    const {clientX:x,clientY:y}=e.touches[0]
    drag={el,x,y,offset:0}
  },{passive:true,capture:true})
  document.addEventListener('touchmove',e=>{
    if(!drag)return
    if(e.touches.length!==1||!e.cancelable||e.defaultPrevented)return end()
    const {el,x,y}=drag
    const dy=e.touches[0].clientY-y
    if(Math.abs(dy)<5&&!drag.offset)return
    if(Math.abs(e.touches[0].clientX-x)>Math.abs(dy)||
      (dy>0?(el.scrollTop>0||el.matches('.pq-refresh')):el.scrollTop+el.clientHeight<el.scrollHeight-1))return end()
    e.preventDefault()
    drag.offset=Math.sign(dy)*72*(1-Math.exp(-Math.abs(dy)/155))
    el.style.transform='translate3d(0,'+drag.offset+'px,0)'
  },{passive:false})
  for(const name of ['touchend','touchcancel'])document.addEventListener(name,end,true)
}
