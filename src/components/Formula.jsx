import {tablePattern,cells} from '../lib/tables.js'
import { useEffect, useState } from 'react'
const pattern=/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+\$)/g
let loader
function MathText({value}) {
  const [html,set]=useState('')
  useEffect(()=>{
    let live=true
    loader??=Promise.all([import('katex'),import('katex/dist/katex.min.css')])
    loader.then(([k])=>{
      const display=value.startsWith('$$')||value.startsWith('\\[')
      const trim=value.startsWith('$')&&!display?1:2
      if(live)set(k.default.renderToString(value.slice(trim,-trim),{displayMode:display,trust:false,maxSize:20,maxExpand:500}))
    }).catch(()=>{if(live)set('')})
    return ()=>{live=false}
  },[value])
  return html?<span className="pq-formula" dangerouslySetInnerHTML={{__html:html}}/>:value
}
function Inline({text}) {
  return String(text??'').split(pattern).map((s,i)=>i%2?<MathText key={i+s} value={s}/>:s)
}

export function Formula({text}){
  const value=String(text??'')
  if(!value.includes('|'))return <Inline text={value}/>
  const nodes=[]
  let offset=0
  for(const m of value.matchAll(tablePattern)){
    nodes.push(<Inline key={'t'+offset} text={value.slice(offset,m.index)}/>)
    const rows=m[0].split('\n').map(cells)
    nodes.push(<span key={m.index} data-hscroll="" className="pq-table"><table>
      <thead><tr>{rows[0].map((v,i)=><th key={i}><Inline text={v}/></th>)}</tr></thead>
      <tbody>{rows.slice(2).map((row,r)=><tr key={r}>{row.map((v,i)=><td key={i}><Inline text={v}/></td>)}</tr>)}</tbody>
    </table></span>)
    offset=m.index+m[0].length
  }
  return <>{nodes}<Inline text={value.slice(offset)}/></>
}
