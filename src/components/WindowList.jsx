import { useCallback,useLayoutEffect,useRef,useState } from 'react'
import {reduced} from '../lib/motion.js'
import {useVirtualizer} from '@tanstack/react-virtual'

export default function WindowList({rows,scroll,children,controller,estimate=100}){
  const root=useRef(null)
  const [offset,setOffset]=useState(0)
  const large=rows.length>70
  // Parent refs attach after child layout effects on the initial mount.
  const getScrollElement=()=>scroll.current || root.current?.closest("[data-window-scroll]")
  useLayoutEffect(()=>{
    if(!large)return
    const parent=getScrollElement()
    if(!parent)return
    setOffset(root.current.getBoundingClientRect().top-parent.getBoundingClientRect().top+parent.scrollTop)
  },[large,rows,scroll])
  const getItemKey=useCallback(i=>rows[i].id,[rows])
  const v=useVirtualizer({
    count:rows.length,enabled:large,getScrollElement,
    getItemKey,estimateSize:()=>estimate,overscan:6,scrollMargin:offset
  })
  useLayoutEffect(()=>{
    if(!controller)return
    controller.current=(i,smooth=false)=>{
      if(large)v.scrollToIndex(i,{align:'start'})
      else {
        const el=scroll.current,row=el?.querySelector('li[data-row="'+i+'"]')
        if(row)el.scrollTo({top:el.scrollTop+row.getBoundingClientRect().top-el.getBoundingClientRect().top,behavior:smooth&&!reduced()?'smooth':'instant'})
      }
    }
  },[large,controller,v,scroll])
  if(!large)return <ul className="flex flex-col gap-2">{rows.map((row,i)=><li key={row.id} data-row={i}>{children(row,i)}</li>)}</ul>
  return <ul ref={root} className="relative" style={{height:v.getTotalSize()}}>
    {v.getVirtualItems().map(item=><li key={item.key} data-row={item.index} data-index={item.index} ref={v.measureElement}
      className="absolute left-0 top-0 w-full pb-2" style={{transform:'translateY('+(item.start-offset)+'px)'}}>
      {children(rows[item.index],item.index)}
    </li>)}
  </ul>
}
