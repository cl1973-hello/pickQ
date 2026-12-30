import FilterChoice from './FilterChoice.jsx'
import { useI18n } from '../lib/i18n.js'
import DeckList,{DeleteDialog} from './DeckList.jsx'
import { useState,useMemo,useRef,useEffect } from 'react'
import { Folder,FolderOpen,Star,BookX,CircleHelp,MoreHorizontal,Check,RotateCcw,Search } from 'lucide-react'
import { canDeleteRoot, newFolder, canCreateSubfolder, subjects, filterRows, initialFilters, orderedFolders } from '../lib/library.js'
import { shortName } from '../lib/review.js'
import { types } from '../lib/study.js'
import { Sheet, Modal } from './ui.jsx'
import WindowList from './WindowList.jsx'

export function FilterBar({filter,set,reset,folders}){
  const tr = useI18n()
  const [resetDone,showReset]=useState(false)
  useEffect(()=>{if(!resetDone)return;const t=setTimeout(()=>showReset(false),800);return ()=>clearTimeout(t)},[resetDone])
  const change=(k,v)=>set(prev=>({...prev,[k]:v}))
  return <div className="grid gap-2 t-label mt-2">
    <div className="pq-filters grid grid-cols-3 gap-2">
      {[['type','全部题型',Object.entries(types)],['subject','全部学科',Object.entries(subjects)],['folder','全部目录',orderedFolders(folders).filter(f=>!f.parentId).map(f=>[f.id,'　'.repeat(f.depth-1)+(f.kind==='system'?tr(f.name):f.name)])]].map(([k,label,options])=>
        <FilterChoice key={k} label={tr(label)} value={filter[k]} choices={[["",tr(label)],...options.map(([id,name])=>[id,k==="folder"?name:tr(name)])]} choose={id=>change(k,id)}/>)}
    </div>
    <div className="flex items-center flex-wrap gap-1">
      {[['wrong','错题'],['risk','易错题'],['star','已收藏'],['flag','待校对']].map(([k,name])=>
        <button key={k} aria-pressed={!!filter[k]} onClick={()=>change(k,!filter[k])} className={'rounded-xl border px-2 py-2 '+(filter[k]?'c-accent c-accent-line c-accent-bg':'c-line c-surface')}>{tr(name)}</button>)}
      <button className="pq-action-btn c-accent ml-auto" aria-label={tr("重置筛选")} title={tr("重置筛选")} onClick={()=>{reset();showReset(true)}}>{resetDone?<Check size={16} className="c-ok"/>:<RotateCcw size={16}/>}</button>
    </div>
  </div>
}
export function filtersOn(f){
  return !!(f.subject||f.folder||f.type||f.risk||f.star||f.wrong||f.flag)
}
export function FolderEditor({edit,close,folders,setFolders,toast}){
  const tr = useI18n()
  const [name,rename]=useState(edit.folder?.name||'')
  const duplicate=folders.some(f=>f.parentId===edit.parent&&f.id!==edit.folder?.id&&f.name===name.trim())
  function save(){
    if(!name.trim()||duplicate)return
    try{
      const next=edit.folder?folders.map(f=>f.id===edit.folder.id?{...f,name:name.trim()}:f):[...folders,newFolder(folders,edit.parent,name)]
      setFolders(next)
      close()
      toast(edit.folder?'已重命名文件夹':'已创建文件夹')
    }catch(e){toast(e.message)}
  }
  return <Sheet open onClose={close} title={edit.folder?tr("重命名文件夹"):edit.parent?tr("新建子文件夹"):tr("新建一级文件夹")} subtitle={folders.find(f=>f.id===edit.parent)?.name}>
    <input className="pq-input w-full" value={name} autoFocus aria-invalid={duplicate} onChange={e=>rename(shortName(e.target.value))} placeholder={tr("输入名称（最多 10 个字符）")} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)save()}}/>
    {duplicate&&<p className="c-bad t-label mt-1">该文件夹已重复</p>}
    <button className="pq-primary w-full mt-3" disabled={!name.trim()||duplicate} onClick={save}>{tr("保存")}</button>
  </Sheet>
}
export function LibraryPanel({remove,folders,files,edit,open,openQuestion,wide,questions,folderItems,records,starred}){
  const tr = useI18n()
  const [filter,set]=useState(initialFilters)
  const [query,search]=useState('')
  const [picked,pick]=useState('fd-default')
  const [menu,setMenu]=useState(null),[confirm,setConfirm]=useState(null)
  const press=useRef({}), held=useRef(false)
  const cancelPress=()=>clearTimeout(press.current.timer)
  useEffect(()=>cancelPress,[])
  const hold=(e,f)=>{
    cancelPress()
    held.current=false
    if(!canDeleteRoot(f)||e.button!==0)return
    press.current={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{held.current=true;setConfirm(f)},480)}
  }
  const active=!!query.trim()||filtersOn(filter)
  const reset=()=>{set(initialFilters);search('')}
  const rows=useMemo(()=>active?filterRows(questions,filter,query,records,starred,folders,folderItems):[],[active,questions,filter,query,records,starred,folders,folderItems])
  const tree=orderedFolders(folders)
  const selected=tree.find(f=>f.id===picked)||tree[0]
  const visible=tree.filter(f=>!f.parentId)
  const list=useRef(null)
  useEffect(()=>{list.current?.scrollTo(0,0)},[query,filter,picked])
  const members=useMemo(()=>wide&&!active&&selected?folderItems(selected.id):[],[wide,active,selected,folderItems])
  const ids=new Set(members.map(q=>q.deckId))
  return <section className="min-w-0 mt-5 md:mt-0">
    <div className="flex items-center justify-between mb-2"><h2 className="t-body font-semibold">{tr("题库")}</h2>
      <button className="t-label c-accent py-2" onClick={()=>edit({parent:null})}>{tr("＋ 新建")}</button>
    </div>
    <label className="pq-search mt-4 flex items-center rounded-xl border c-line c-surface gap-2 px-3 py-2"><Search size={15}/><input placeholder={tr("搜索题目")} className="outline-none w-full t-sub" value={query} onChange={e=>search(e.target.value)}/></label>
    <FilterBar filter={filter} set={set} reset={reset} folders={folders}/>
    <div className={wide?'grid grid-cols-[45%_minmax(0,1fr)] mt-3 gap-2':'mt-3'}>
      {(!active||wide)&&<div className="grid gap-2 content-start">
        {visible.map(f=>{
          const Icon=({'fd-star':Star,'fd-wrong':BookX,'fd-vague':CircleHelp,'fd-default':FolderOpen})[f.id]||Folder
          return <div key={f.id} className={'flex min-w-0 rounded-2xl border items-center '+(wide&&selected?.id===f.id?'c-accent-bg c-accent-line':'c-surface c-line')} style={{paddingLeft:(f.depth-1)*7}}>
            <button className="min-w-0 flex-1 text-left flex gap-2 items-center pl-2 py-4" onFocus={()=>{if(wide)pick(f.id)}} onPointerDown={e=>hold(e,f)} onPointerMove={e=>{if(Math.hypot(e.clientX-press.current.x,e.clientY-press.current.y)>10)cancelPress()}}
              onPointerUp={cancelPress} onPointerLeave={cancelPress} onPointerCancel={cancelPress}
              onContextMenu={e=>{if(canDeleteRoot(f))e.preventDefault()}}
              onClick={()=>{if(held.current){held.current=false;return}pick(f.id);open(f.id)}}>
              <Icon className="shrink-0 c-accent" size={16}/><span className="t-sub truncate">{f.kind==='system'?tr(f.name):f.name}</span>
            </button>
            <button className="pq-action-btn" aria-label={tr("文件夹操作")+' '+f.name} title={tr("文件夹操作")} onClick={()=>setMenu(f)}><MoreHorizontal size={18}/></button>
          </div>
        })}
      </div>}
      {active?<div className="min-w-0">
        <div className="flex items-center justify-between t-label c-text-2 mb-2">匹配 {rows.length} {tr("题")}
          <FilterChoice label={tr("题目排序")} value={filter.order} choices={[["recent",tr("最新优先")],["old",tr("最早优先")],["name",tr("题干排序")]]} choose={order=>set({...filter,order})}/>
        </div>
        <div data-window-scroll ref={list} className="overflow-auto max-h-[50vh]">
          <WindowList scroll={list} rows={rows}>{q=><button className="pq-card w-full text-left t-sub" onClick={()=>openQuestion(q)}><small className="c-text-2">{q.deckName} · {tr(q.typeLabel)}</small><span className="block line-clamp-2">{q.stem}</span></button>}</WindowList>
          {!rows.length&&<button className="pq-card c-accent w-full t-sub" onClick={reset}>{tr("没有匹配的题目 · 重置筛选")}</button>}
        </div></div>:wide&&selected&&<div className="min-w-0">
        <button className="pq-card w-full text-left t-sub mb-2" onClick={()=>open(selected.id)}>{selected.name} · {members.length} 题 ›</button>
        {['fd-wrong','fd-star','fd-vague'].includes(selected.id)?files.filter(f=>ids.has(f.id)).map(d=><button key={d.id} className="pq-card text-left w-full t-sub mb-2" onClick={()=>open(selected.id,d.id)}>{d.name} ›</button>):
        <DeckList key={selected.id} files={files.filter(f=>ids.has(f.id))} open={id=>open(selected.id,id)} remove={remove}/>}
        {!members.length&&<p className="t-label text-center c-text-3 py-6">{tr("此目录暂无题目")}</p>}
      </div>}
    </div>
  <Sheet open={!!menu} title={menu?.name} onClose={()=>setMenu(null)}>
      {menu&&<div className="grid gap-2 t-sub">
        <button className="pq-card" onClick={()=>{open(menu.id);setMenu(null)}}>{tr("打开")}</button>
        {canCreateSubfolder(folders,menu.id)&&<button className="pq-card" onClick={()=>{edit({parent:menu.id});setMenu(null)}}>{tr("新建子文件夹")}</button>}
        {menu.kind==='custom'&&(menu.parentId||canDeleteRoot(menu))&&<button className="pq-card" onClick={()=>{edit({folder:menu,parent:menu.parentId});setMenu(null)}}>{tr("重命名")}</button>}
        {canDeleteRoot(menu)&&<button className="pq-card c-bad" onClick={()=>{setConfirm(menu);setMenu(null)}}>{tr("删除文件夹")}</button>}
      </div>}
    </Sheet>
    {confirm&&<DeleteDialog folder={confirm} remove={remove} files={files} folders={folders} close={()=>setConfirm(null)} done={()=>pick('fd-default')}/>}
  </section>
}

