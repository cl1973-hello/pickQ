import { useI18n } from '../lib/i18n.js'
import { batchSize } from '../lib/review.js'
export default function BatchNav({ total, page, change }) {
  const tr = useI18n()
  const pages = Math.ceil(total/batchSize)
  if (pages<2) return null
  return <div className="flex justify-between gap-1 px-1 py-2 items-center t-label c-surface border-b c-line">
    <button disabled={!page} className="c-accent disabled:opacity-40" onClick={()=>change(page-1)}>{tr("上一批")}</button>
    <span>第 {page+1} / {pages} 批</span>
    <button disabled={page+1>=pages} className="c-accent disabled:opacity-40" onClick={()=>change(page+1)}>{tr("下一批")}</button>
  </div>
}
