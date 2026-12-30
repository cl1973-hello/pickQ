import { useI18n } from '../lib/i18n.js'
import ChildFolder from './ChildFolder.jsx'
import DeckList from './DeckList.jsx'
import {canCreateSubfolder,newFolder} from '../lib/library.js'
import {collectionRoot} from '../lib/archive.js'
import WindowList from './WindowList.jsx'
import {Formula} from './Formula.jsx'
import {rewrite} from '../lib/model.js'
import { virtualFolder } from '../lib/archive.js'
import BatchNav from './BatchNav.jsx'
import { batchSize, shortName } from '../lib/review.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  CircleDot,
  Filter,
  Play,
  Check, Folder
} from 'lucide-react'
import { Sheet, Toggle, Modal } from './ui.jsx'

export default function FolderPage({ moveFolder,remove,files,
  prefs,patch,title, folders, edit,openFolder, fileId, folderId, onMove, onDelete,
  subtitle,
  items,
  records,
  onOpenQuestion,
  onOpenAll,
  onBack,
  onToast,
}) {
  const tr = useI18n()

  const [type, setType] = useState('all')
  const [onlyUnmastered, setOnlyUnmastered] = useState(false)

  const indices = useMemo(() => new Map(items.map((q,i) => [q.id,i])), [items])
  const job=useRef(null)
  const [message,notify]=useState('')
  useEffect(()=>()=>job.current?.abort(),[])
  async function explain(){
    const missing=items.filter(q=>selected.has(q.id)&&!q.explanation?.trim())
    if(!missing.length)return onToast('选中题目已有解析')
    if(!window.confirm('向所选模型发送 '+missing.length+' 道题补充解析？将按服务商规则计费。'))return
    const ctrl=new AbortController()
    job.current=ctrl
    const failed=new Set()
    for(const [i,q] of missing.entries()){
      notify('生成 '+(i+1)+'/'+missing.length)
      try{
        const {explanation}=await rewrite(prefs,q,ctrl.signal)
        if(!ctrl.signal.aborted)patch(q.id,{explanation},q.deckId)
      }catch{failed.add(q.id)}
      if(ctrl.signal.aborted)break
    }
    job.current=null
    notify('')
    if(!ctrl.signal.aborted){
      if(failed.size)setSelected(failed)
      onToast(failed.size?'已选中失败题，可重试':'解析已补齐')
    }
  }
  const [selected, setSelected] = useState(null)
  const [choosing, setChoosing] = useState(false)
  const [target, setTarget] = useState(null)
  const removeOnly=!!collectionRoot(folders,folderId)
  const action=removeOnly?'移出':'删除'
  const [deleting,setDeleting]=useState(false)
  const [name,setName]=useState('')
  const root=target && !target.parentId && !virtualFolder(target.id)
  const create=root && !folders.some(f=>f.parentId===target.id)
  const canMove=target && (!root || (create && name.trim()))
  const [busy, setBusy] = useState(false)
  const press = useRef(null)
  const suppress = useRef(false)
  const cancelPress = () => {
    clearTimeout(press.current?.timer)
    press.current = null
  }
  useEffect(() => cancelPress, [])
  const beginPress = e => {
    suppress.current = false
    if (selected || e.button !== 0 || !e.isPrimary) return
    cancelPress()
    press.current = { x: e.clientX, y: e.clientY, timer: setTimeout(() => {
      suppress.current = true
      setSelected(new Set())
    }, 480) }
  }
  const toggle = q => {
    if (suppress.current) { suppress.current = false; return }
    if (!selected) return onOpenQuestion(indices.get(q.id))
    const next = new Set(selected)
    if (next.has(q.id)) next.delete(q.id)
    else next.add(q.id)
    setSelected(next)
  }
  const cancelSelection = () => {
    setTarget(null)
    setChoosing(false)
    setSelected(null)
    suppress.current = false
  }
  const confirmMove = async () => {
    if (!canMove || busy) return
    setBusy(true)
    try {
      const dest=create ? newFolder(folders,target.id,name) : target
      if (await onMove(dest, selected, create)) cancelSelection()
    } catch(err){onToast(err.message)} finally { setBusy(false) }
  }
  const [filterOpen, setFilterOpen] = useState(false)

  const types = useMemo(
    () => ['all', ...Array.from(new Set(items.map((q) => q.typeLabel)))],
    [items]
  )

  const shown = useMemo(
    () =>
      items.filter((q) => {
        if (type !== 'all' && q.typeLabel !== type) return false
        if (onlyUnmastered) {
          if (records[q.id]?.streak>=prefs.threshold) return false
        }
        return true
      }),
    [items, type, onlyUnmastered, records]
  )

  const [page,setPage] = useState(0)
  const batch=Math.min(page,Math.max(0,Math.ceil(shown.length/batchSize)-1))
  const scroll=useRef(null)
  useEffect(()=>{scroll.current?.scrollTo(0,0)},[batch])
  useEffect(()=>setPage(0),[type,onlyUnmastered])
  if (choosing) return (
    <div className="flex h-full flex-col c-bg">
      <header className="flex shrink-0 items-center gap-2 border-b c-line c-surface px-4 py-3">
        <button aria-label={tr("返回")} disabled={busy} onClick={() => setChoosing(false)} className="grid h-9 w-9 place-items-center"><ArrowLeft size={18} /></button>
        <h1 className="t-title font-semibold">{tr("迁移到文件夹")}</h1>
      </header>
      <main className="flex-1 overflow-y-auto no-scrollbar p-4">
        <p className="t-label c-text-3 mb-3">{tr("已选")} {selected.size} 题 · 迁入错题本、模糊题或收藏时保留原题库。</p>
        <div className="overflow-hidden rounded-2xl border c-line c-surface">
          {folders.map(f => (
            <button key={f.id} disabled={folderId === f.id || busy} aria-pressed={target?.id === f.id}
              onClick={() => {setTarget(f);setName('')}}
              className={'flex w-full items-center gap-3 border-b c-line px-4 py-3.5 text-left last:border-0 disabled:opacity-50 ' +
                (target?.id === f.id ? 'c-accent-bg c-accent' : '')}>
              <Folder size={16} style={{marginLeft:(f.depth-1)*14}}/>
              <span className="t-sub flex-1 truncate">{f.name}</span>
              {folderId === f.id ? <span className="t-label">{tr("当前文件夹")}</span> : target?.id === f.id && <Check size={17} />}
            </button>
          ))}
        </div>
      </main>
      {root && <div className="shrink-0 c-surface border-t c-line px-4 py-3">
        {create ? <label className="t-label c-text-2">「{target.name}」下暂无子文件夹，请先命名
          <input autoFocus value={name} onChange={e=>setName(shortName(e.target.value))}
            placeholder={tr("新建子文件夹（最多 10 个字符）")} className="mt-2 w-full border c-line rounded-xl c-surface p-3 t-sub"/>
        </label> : <p className="t-label c-text-2">请选择「{target.name}」下的子文件夹</p>}
      </div>}
      <footer className="flex justify-between border-t c-line c-surface p-4">
        <button disabled={busy} className="rounded-xl border c-line px-6 py-2.5 t-sub" onClick={cancelSelection}>{tr("取消")}</button>
        <button disabled={busy || !canMove} className="rounded-xl c-accent-solid px-6 py-2.5 t-sub disabled:opacity-40" onClick={confirmMove}>{busy ? tr("迁移中…") : tr("确认")}</button>
      </footer>
    </div>
  )

  return (
    <div className="relative flex h-full flex-col c-bg">
      {/* 顶部信息区 */}
      <header className="z-20 shrink-0 border-b c-line bg-[var(--surface)] px-4 pt-2 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={selected ? cancelSelection : onBack}
            aria-label={tr("返回")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full c-text-2 transition-colors hover:c-surface-2"
          >
            <ArrowLeft size={18} strokeWidth={2.2} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="t-title truncate font-semibold tracking-tight">{!fileId && folders.find(f=>f.id===folderId)?.kind==="system" ? tr(title) : title}</h1>
            <p className="t-label c-text-3 mt-0.5">
              {subtitle ?? (items.length+' '+tr('道题目'))}
            </p>
          </div>
          {selected ? (
            <button className="t-sub c-accent px-2 py-2" onClick={() => {
              setType('all')
              setOnlyUnmastered(false)
              setSelected(selected.size === items.length ? new Set() : new Set(items.map(q => q.id)))
            }}>{selected.size === items.length ? tr("取消全选") : tr("全选")}</button>
          ) : <button
            type="button"
            aria-label={tr("筛选")} 
            onClick={() => setFilterOpen(true)}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors ${
              (type !== 'all' || onlyUnmastered) ? 'c-accent-bg c-accent' : 'c-text-2'
            }`}
          >
            <Filter size={16} strokeWidth={2.2} />
          </button>}
        </div>
      </header>

      {/* 快捷练习悬浮条 */}
      {selected ? <p className="t-sub c-accent px-4 pt-3">已选择 {selected.size} / {items.length} {tr("题")}
        <button className="float-right t-label" disabled={!selected.size} onClick={()=>message?job.current?.abort():explain()}>{message?message+' · 停止':tr("补解析")}</button></p> :
      <div className="shrink-0 px-4 pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenAll?.()}
            disabled={!items.length}
            className="t-sub flex shrink-0 items-center gap-1.5 rounded-full c-accent-solid px-3.5 py-2.5 font-medium transition-all active:scale-[0.98] disabled:opacity-40"
          >
            <Play size={13} strokeWidth={2.4} />
            {tr("全部开刷")}
          </button>
        </div>
      </div>}

      {!selected&&!fileId&&<div className="flex flex-wrap gap-1 px-4 pt-2 max-h-[24%] overflow-auto">
        {canCreateSubfolder(folders,folderId)&&<button className="rounded-xl border c-line px-3 py-2 t-label c-accent disabled:opacity-40" aria-label={tr("新建子文件夹")} disabled={!canCreateSubfolder(folders,folderId)} onClick={()=>edit({parent:folderId})}>{tr("＋ 子文件夹")}</button>}
        {folders.filter(f=>f.parentId===folderId).map(f=><ChildFolder compact key={f.id} folder={f} files={files} folders={folders} move={moveFolder} edit={edit} remove={remove} open={openFolder}/>)}
      </div>}
      {!selected&&!fileId&&!collectionRoot(folders,folderId)&&<div className="px-4 max-h-[35%] overflow-auto"><DeckList files={files.filter(d=>d.folderId===folderId)} remove={remove} open={id=>openFolder(folderId,id)}/></div>}
      <BatchNav total={shown.length} page={batch} change={setPage}/>
      <div data-window-scroll ref={scroll} className="flex-1 overflow-y-auto no-scrollbar px-4 pt-3 pb-6">
        {shown.length ? (
          <WindowList scroll={scroll} rows={shown.slice(batch*batchSize,(batch+1)*batchSize)}>{(q,i)=>(
                  <button
                    type="button"
                    onPointerDown={beginPress}
                    onPointerMove={e => {
                      const p = press.current
                      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancelPress()
                    }}
                    onPointerUp={cancelPress} onPointerCancel={cancelPress} onPointerLeave={cancelPress}
                    onContextMenu={e => { e.preventDefault(); cancelPress(); if (!selected) { suppress.current = true; setSelected(new Set()) } }}
                    onClick={() => toggle(q)}
                    role={selected ? 'checkbox' : undefined} aria-checked={selected ? selected.has(q.id) : undefined}
                    style={{ userSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'pan-y' }}
                    className="flex w-full items-start gap-3 rounded-2xl border c-line c-surface px-3.5 py-3 text-left transition-colors hover:c-surface-2"
                  >
                    {selected && <span className={'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ' +
                      (selected.has(q.id) ? 'c-accent-solid border-transparent' : 'c-line')}>
                      {selected.has(q.id) && <Check size={14} />}
                    </span>}
                    <span className="t-label c-text-3 w-5 shrink-0 pt-[3px] tabular-nums">
                      {String(indices.get(q.id) + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="t-label rounded c-surface-2 c-text-2 px-1.5 py-[2px]">
                          {tr(q.typeLabel)}
                        </span>
                        {q.source ? (
                          <span className="t-label c-text-3 truncate">{q.source}</span>
                        ) : null}
                      </span>
                      <span className="t-sub mt-1.5 line-clamp-2 block leading-[1.55]">
                        <Formula text={q.stem}/>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 pt-1">
                      <ChevronRight size={15} className="c-text-3" />
                    </span>
                  </button>
          )}</WindowList>
        ) : (
          <div className="flex flex-col items-center py-14 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-2xl c-surface-2">
              <CircleDot size={18} className="c-text-3" />
            </span>
            <p className="t-sub mt-3">
              {items.length ? tr("当前筛选下没有题目") : tr("这个文件夹还是空的")}
            </p>
            <p className="t-label c-text-3 mt-1">
              {items.length ? tr("试试切换题型或关闭「仅看未掌握」") : tr("导入题目后会自动归入这里")}
            </p>
          </div>
        )}
      </div>

      {selected && <footer className="flex shrink-0 justify-between border-t c-line c-surface p-4">
        <button className="rounded-xl border c-line px-6 py-2.5 t-sub" onClick={cancelSelection}>{tr("取消")}</button>
        <button className="rounded-xl pq-danger px-6 py-2.5 t-sub disabled:opacity-40" disabled={!selected.size}
          onClick={()=>setDeleting(true)}>{tr(action)}</button>
        <button className="rounded-xl c-accent-solid px-6 py-2.5 t-sub disabled:opacity-40" disabled={!selected.size}
          onClick={() => setChoosing(true)}>{tr("迁移")}</button>
      </footer>}
      <Modal open={deleting} title={action+'选中的 '+(selected?.size || 0)+' ' + tr("道题？")}
        subtitle={removeOnly?tr("仅移出当前列表，保留原题、笔记和作答记录。"):tr("将从原题库永久删除，同时清除相关作答记录、收藏和笔记。此操作无法撤销。")}
        onClose={()=>{if(!busy) setDeleting(false)}}>
        <div className="flex gap-3 mt-5 t-sub">
          <button disabled={busy} className="flex-1 rounded-xl border c-line py-3" onClick={()=>setDeleting(false)}>{tr("取消")}</button>
          <button disabled={busy} className="flex-1 rounded-xl pq-danger py-3" onClick={async ()=>{
            setBusy(true)
            try { if (await onDelete(selected)) {setDeleting(false);cancelSelection()} }
            finally {setBusy(false)}
          }}>{tr("确认")}{tr(action)}</button>
        </div>
      </Modal>
      {/* 筛选面板 */}
      <Sheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title={tr("筛选")}
        subtitle={`共 ${items.length} 题 · 当前显示 ${shown.length} 题`}
      >
        <p className="t-label c-text-3 mb-2">{tr("按题型")}</p>
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`t-label rounded-lg border px-2.5 py-1.5 transition-colors ${
                type === t
                  ? 'border-[color:var(--accent)] c-accent c-accent-bg font-medium'
                  : 'c-line c-text-2'
              }`}
            >
              {t === 'all' ? tr("全部") : tr(t)}
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3 border-t c-line pt-3.5">
          <span className="t-sub flex-1">{tr("仅看未掌握")}</span>
          <Toggle
            checked={onlyUnmastered}
            onChange={setOnlyUnmastered}
            label="仅看未掌握"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setType('all')
            setOnlyUnmastered(false)
          }}
          className="mt-4 w-full rounded-xl border c-line c-surface py-2.5 t-sub c-text-2"
        >
          {tr("重置筛选")}
        </button>
      </Sheet>
    </div>
  )
}
