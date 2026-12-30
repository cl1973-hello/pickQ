import { useI18n } from '../lib/i18n.js'
import { useReadingZoom } from './ReadingZoom.jsx'
import { zoomLabel, zoomScale } from '../lib/readingZoom.js'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Hash, Save, Share2, MapPin } from 'lucide-react'
import { types } from '../lib/study.js'
import { readingDoc, editMark, readingFields } from '../lib/export.js'
import { saveFile } from '../lib/saveFile.js'
import { Modal, Sheet } from './ui.jsx'
import WindowList from './WindowList.jsx'
import { ReadingCard } from './ReadingCard.jsx'
import { AnnotationDock, highlightColors, penColors } from './AnnotationDock.jsx'
import { SlowLoad } from './SlowLoad.jsx'

export default function ReadingPage({ prefs,setPrefs,deck, patches, resumeIndex, onPosition, guard, save, back, toast }) {
  const tr = useI18n()
  const rows = useMemo(
    () => ['single','multi','judge','fill','short','calc'].flatMap((k) => deck.importedQuestions.filter((q) => q.type === k)),
    [deck.importedQuestions],
  )
  const groups = useMemo(
    () =>
      ['single','multi','judge','fill','short','calc'].map(k=>[k,types[k]])
        .map(([key, label]) => [rows.findIndex((q) => q.type === key), label])
        .filter(([i]) => i >= 0),
    [rows],
  )
  const [original, setOriginal] = useState(() =>
    Object.fromEntries(
      rows.filter((q) => patches[q.id]?.annotations).map((q) => [q.id, patches[q.id].annotations]),
    ),
  )
  const [marks, change] = useState(original),
    history = useRef(new Map())
  const horizontal = prefs.readingFlow === 'horizontal'
  const [index, setIndex] = useState(horizontal && resumeIndex>0 && resumeIndex<rows.length ? resumeIndex : 0),
    [single, setSingle] = useState(null),
    [chromeVisible, setChromeVisible] = useState(false),
    [active, setActive] = useState(null)
  const [resume, setResume] = useState(() =>
    resumeIndex > 0 && resumeIndex < rows.length ? resumeIndex : null,
  )
  const [finder, setFinder] = useState(false),
    [number, setNumber] = useState(''),
    [flash, setFlash] = useState(null)
  const [leaving, ask] = useState(null),
    [sharing, share] = useState(false),
    [include, toggle] = useState(true)
  const [busy, working] = useState(false),
    [saved, setSaved] = useState(false),
    [confirm, setConfirm] = useState(null)
  const [tool, choose] = useState('browse'),
    [pen, setPen] = useState(penColors[0]),
    [highlight, setHighlight] = useState(highlightColors[0]),
    [width, setWidth] = useState(4)
  const expanded = single !== null
  const [viewport, setViewport] = useState(380)
  const stage = useRef(null)
  const {percent, visible, pan} = useReadingZoom(stage, expanded ? single : horizontal ? 'track' : 'list', prefs, setPrefs)
  const scale = zoomScale(percent)
  const root = useRef(null),
    scroll = useRef(null),
    trackRef = useRef(null),
    jump = useRef(null)
  const exportHost = useRef(null),
    [printing, setPrinting] = useState(null)
  const position = single ?? index,
    latest = useRef(null)
  const qid = single !== null ? rows[single]?.id : (active ?? rows[index]?.id)
  const dirty =
    marks !== original &&
    (Object.keys(marks).some((id) => marks[id] !== original[id]) ||
      Object.keys(original).some((id) => !(id in marks)))
  useEffect(() => {
    const t = setTimeout(() => setResume(null), 5000)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(false), 800)
    return () => clearTimeout(t)
  }, [saved])
  useEffect(() => {
    if (flash === null) return
    const t = setTimeout(() => setFlash(null), 900)
    return () => clearTimeout(t)
  }, [flash])
  useLayoutEffect(() => {
    const size = () => setViewport(stage.current.clientWidth)
    size()
    const ro = new ResizeObserver(size)
    ro.observe(stage.current)
    return () => ro.disconnect()
  }, [expanded])
  useEffect(() => {
    if (single !== null || index > 0 || latest.current !== null) latest.current = position
    if (latest.current === null) return
    const t = setTimeout(() => onPosition(position), 200)
    return () => clearTimeout(t)
  }, [position, single])
  useEffect(
    () => () => {
      if (latest.current !== null) onPosition(latest.current)
    },
    [],
  )
  function go(i) {
    if (i < 0 || i >= rows.length) return
    setResume(null)
    setFinder(false)
    setActive(rows[i].id)
    if (expanded) {
      setSingle(i)
      return
    }
    setIndex(i)
    if (horizontal) trackRef.current.scrollLeft = i * trackRef.current.clientWidth
    else {
      setFlash(i)
      jump.current?.(i, true)
    }
  }
  function closeSingle() {
    setFinder(false)
    setIndex(single)
    setSingle(null)
    choose('browse')
  }
  useLayoutEffect(() => {
    if (expanded) return
    const target = index
    if (!horizontal) {
      if (target > 0) jump.current?.(target)
      return
    }
    const track = trackRef.current
    let width = track.clientWidth
    track.scrollLeft = target * width
    const resize = new ResizeObserver(() => {
      if (!width || track.clientWidth === width) return
      width = track.clientWidth
      track.scrollLeft = (latest.current ?? target) * width
    })
    resize.observe(track)
    return () => resize.disconnect()
  }, [horizontal, expanded])
  useLayoutEffect(() => {
    guard.current = (action, navigation) => {
      if (busy) return true
      if (navigation === 'back' && expanded) {
        closeSingle()
        return true
      }
      if (!dirty) return false
      ask(() => action)
      return true
    }
    const warn = (e) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      guard.current = null
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty, busy, guard, single,prefs.readingFlow])
  useEffect(() => {
    if (expanded || horizontal) return
    const el = scroll.current
    let frame
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const y = el.getBoundingClientRect().top + 10
        const first = [...el.querySelectorAll('[data-row]')].find(
          (item) => item.getBoundingClientRect().bottom > y,
        )
        if (first) {
          setIndex(+first.dataset.row)
          setActive(null)
        }
      })
    }
    el.addEventListener('scroll', update)
    return () => {
      el.removeEventListener('scroll', update)
      cancelAnimationFrame(frame)
    }
  }, [expanded, horizontal])
  function update(id, fields) {
    if (!Object.keys(fields).length && !marks[id]) return
    setSaved(false)
    const stack = history.current.get(id) || []
    stack.push(marks[id])
    history.current.set(id, stack)
    setActive(id)
    change({ ...marks, [id]: fields })
  }
  function annotate(el, id, key, text) {
    const selection = window.getSelection(),
      range = selection?.rangeCount && selection.getRangeAt(0)
    let start = 0,
      end = text.length
    if (range && !range.collapsed && el.contains(range.commonAncestorContainer) && el.textContent === text) {
      const head = range.cloneRange()
      head.selectNodeContents(el)
      head.setEnd(range.startContainer, range.startOffset)
      start = head.toString().length
      end = start + range.toString().length
    }
    const fields = { ...marks[id] },
      m = editMark({ text, start, end }, fields[key], tool, highlight)
    if (m) fields[key] = m
    else delete fields[key]
    update(id, fields)
    selection?.removeAllRanges()
  }
  // Mobile selection handles may finish updating after the tap event.
  useEffect(() => {
    if (!['highlight', 'bold', 'erase'].includes(tool)) return
    let timer
    const selected = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const sel = window.getSelection()
        const el = sel?.anchorNode?.parentElement?.closest('[data-field]')
        if (!el || !root.current.contains(el) || sel.isCollapsed || !el.contains(sel.focusNode)) return
        const i = Number(el.closest('article').dataset.question)
        const q = rows[i],
          key = el.dataset.field
        if (q) annotate(el, q.id, key, readingFields(q)[key])
      }, 400)
    }
    document.addEventListener('selectionchange', selected)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', selected)
    }
  }, [rows, marks, tool, highlight])
  function undo() {
    const stack = history.current.get(qid)
    if (!stack?.length) return
    setSaved(false)
    const next = { ...marks },
      previous = stack.pop()
    if (previous) next[qid] = previous
    else delete next[qid]
    change(next)
  }
  async function commit(exit) {
    working(true)
    try {
      const updates = {}
      for (const id of new Set([...Object.keys(original), ...Object.keys(marks)])) {
        if (original[id] !== marks[id]) updates[id] = marks[id] || {}
      }
      await save(updates)
      setOriginal(marks)
      setSaved(true)
      if (exit) leaving()
    } catch {
      toast('保存失败，请检查本机空间后重试')
    } finally {
      working(false)
    }
  }
  async function download() {
    working(true)
    try {
      const images = {}
      if (include) {
        for (const [i, q] of rows.entries()) {
          if (!marks[q.id]?.strokes?.length) continue
          const { toCanvas } = await import('html-to-image')
          flushSync(() => setPrinting(i))
          await document.fonts.ready
          const el = exportHost.current.firstElementChild
          const canvas = await toCanvas(el, {
            pixelRatio: 2,
            backgroundColor: getComputedStyle(el).backgroundColor,
          })
          images[q.id] = []
          const pageHeight = Math.floor(canvas.width * 1.35)
          for (let y = 0; y < canvas.height; y += pageHeight) {
            const slice = document.createElement('canvas')
            slice.width = canvas.width
            slice.height = Math.min(pageHeight, canvas.height - y)
            slice.getContext('2d').drawImage(canvas, 0, -y)
            const blob = await new Promise((resolve) => slice.toBlob(resolve, 'image/png'))
            images[q.id].push({
              bytes: new Uint8Array(await blob.arrayBuffer()),
              width: slice.width,
              height: slice.height,
            })
          }
        }
      }
      await saveFile(
        readingDoc(deck.name, rows, include ? marks : {}, images),
        deck.name.replace(/[\\/:*?"<>|]/g, '_') + '-阅读.docx',
      )
      share(false)
    } catch {
      toast('导出未完成，请重试')
    } finally {
      setPrinting(null)
      working(false)
    }
  }
  const card = (q, i, immersive = false) => (
    <ReadingCard
      pan={pan}
      key={q.id}
      q={q}
      i={i}
      marks={marks[q.id]}
      tool={tool}
      width={width}
      color={pen}
      scale={immersive ? scale : Math.min(1.5, (viewport - 32) / 380) * scale}
      pageWidth={immersive ? Math.max(1, viewport - 16) : 380}
      flash={!immersive && flash === i}
      activate={() => setActive(q.id)}
      save={(strokes) => {
        const fields = { ...marks[q.id] }
        if (strokes.length) fields.strokes = strokes
        else delete fields.strokes
        update(q.id, fields)
      }}
      annotate={(el, key, text) => annotate(el, q.id, key, text)}
      open={
        !immersive
          ? () => {
              setChromeVisible(false)
              setFlash(null)
              setSingle(i)
              setActive(q.id)
              setResume(null)
              setFinder(false)
            }
          : undefined
      }
    />
  )
  const count = Object.entries(marks[qid] || {}).reduce(
    (n, [k, v]) => n + (k === 'strokes' ? v.length : v.ranges?.length || 1),
    0,
  )
  const view = (
    <div ref={root} className="pq-reading relative flex h-full flex-col c-bg"
      data-expanded={expanded} data-chrome={!expanded || chromeVisible}>
      <header className="reading-toolbar">
        <button
          key={single === null ? 'exit' : 'list'}
          className="pq-action-btn"
          title={tr("返回")}
          aria-label={tr("返回")}
          onClick={expanded ? closeSingle : back}
        >
          <ArrowLeft size={19} />
        </button>
        {single === null && <b className="truncate flex-1 t-sub">{deck.name}</b>}
        <span className={'reading-progress ' + (single !== null ? 'mx-auto' : '')}>
          {position + 1} / {rows.length}
        </span>
        <button
          className="pq-action-btn relative"
          aria-label={tr("保存批注")}
          title={tr("保存批注")}
          disabled={(!dirty && !saved) || busy}
          onClick={() => commit(false)}
        >
          {saved ? <Check className="c-ok" size={18} /> : <Save size={18} />}{' '}
          {dirty && <i className="unsaved-dot" />}
        </button>
        <button
          className="pq-action-btn"
          title={tr("导出 Word")}
          aria-label={tr("导出 Word")}
          onClick={() => share(true)}
        >
          <Share2 size={17} />
        </button>
        {percent !== 0 && <button className="reading-reset c-accent t-label"
          aria-label={tr('重置缩放')} title={tr('重置缩放')}
          onClick={()=>setPrefs(p=>({...p,readingZoom:0,readingZoomVersion:2}))}>{zoomLabel(percent)}</button>}
        {!expanded && <button
          className="pq-action-btn"
          title={tr("定位题号")}
          aria-label={tr("定位题号")}
          aria-pressed={finder}
          onClick={() => {
            setResume(null)
            setFinder(!finder)
          }}
        >
          <Hash size={18} />
        </button>}
      </header>
      {finder && (
        <form
          className="reading-find"
          onSubmit={(e) => {
            e.preventDefault()
            go(Number(number) - 1)
          }}
        >
          <input
            autoFocus
            required
            type="number"
            min="1"
            max={rows.length}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            aria-label={tr("题号")}
            placeholder={'1–' + rows.length}
            className="pq-input w-24"
          />
          <button className="pq-action-btn" title={tr("跳转")} aria-label={tr("跳转")}>
            <Check size={18} />
          </button>
          {groups.map(([i, name]) => (
            <button type="button" key={name} className="pq-chip-btn" onClick={() => go(i)}>
              {name}
            </button>
          ))}
        </form>
      )}
      {resume !== null && !expanded && !horizontal && (
        <button className="resume-chip pq-glass" onClick={() => go(resume)}>
          <MapPin size={15} />
          上次位置 · 第 {resume + 1} {tr("题")}
        </button>
      )}
      <div ref={stage} className="reading-stage relative flex-1 min-h-0" data-ink={tool!=='browse'}>
        {expanded ? (
          <div key={single} className="reading-focus pq-card" data-window-scroll
            onClick={e=>{
              if(tool!=='browse'||window.getSelection()?.toString()||
                e.target.closest('button,img,a,input,details,[role=dialog],[data-hscroll],.ink-layer'))return
              setChromeVisible(v=>!v)
            }}>
            {card(rows[single],single,true)}
          </div>
        ) : horizontal ? (
          <div ref={trackRef} className="reading-track absolute inset-0 c-bg"
            onScroll={e=>{
              const track=e.currentTarget
              if(!track.clientWidth)return
              const i=Math.max(0,Math.min(rows.length-1,Math.round(track.scrollLeft/track.clientWidth)))
              if(i!==index){setIndex(i);setActive(rows[i].id);setResume(null)}
            }}>
            {rows.map((q,i)=>(
              <div key={q.id} className="reading-scroll reading-slide" data-window-scroll
                aria-label={tr('第')+(i+1)+tr('题')}>
                {Math.abs(i-index)<=2 && card(q,i)}
              </div>
            ))}
          </div>
        ) : (
          <div ref={scroll} data-window-scroll className="reading-scroll reading-list absolute inset-0">
            <WindowList rows={rows} scroll={scroll} controller={jump} estimate={230}>
              {(q, i) => card(q, i)}
            </WindowList>
          </div>
        )}
      </div>
      {(expanded || horizontal) && [[ChevronLeft,-1,'上一题'],[ChevronRight,1,'下一题']].map(([Icon,d,label])=>(
        <button key={position+':'+d} className={'reading-step '+(d<0?'left-1':'right-1')}
          aria-label={tr(label)} title={tr(label)}
          disabled={position+d<0 || position+d>=rows.length} onClick={()=>go(position+d)}>
          <Icon size={20}/>
        </button>
      ))}
      {!expanded && <button className="flow-btn c-surface c-accent border c-line"
        aria-label={tr(horizontal?'上下滑动':'左右滑动')} onClick={()=>{
          setResume(null)
          setFinder(false)
          setActive(rows[index]?.id)
          setPrefs(p=>({...p,readingFlow:horizontal?'vertical':'horizontal'}))
        }}>{horizontal?'↕':'↔'}</button>}
      <output className="reading-zoom" aria-hidden={!visible}>{zoomLabel(percent)}</output>
      <AnnotationDock
        tool={tool}
        choose={choose}
        color={tool === 'pen' ? pen : highlight}
        setColor={tool === 'pen' ? setPen : setHighlight}
        width={width}
        setWidth={setWidth}
        undo={undo}
        canUndo={!!history.current.get(qid)?.length}
        hasMarks={count > 0}
        clear={() => (count > 3 ? setConfirm(qid) : update(qid, {}))}
      />
      <Modal open={!!confirm} title={tr("清空本题批注？")} onClose={() => setConfirm(null)}>
        <div className="flex gap-2 mt-3">
          <button className="pq-card flex-1" onClick={() => setConfirm(null)}>
            {tr("取消")}
          </button>
          <button
            className="pq-card c-bad flex-1"
            onClick={() => {
              update(confirm, {})
              setConfirm(null)
            }}
          >
            {tr("清空")}
          </button>
        </div>
      </Modal>
      <Modal open={!!leaving} title={tr("批注尚未保存")} onClose={() => ask(null)}>
        <div className="grid gap-2 mt-4 t-sub">
          <button disabled={busy} className="pq-primary" onClick={() => commit(true)}>
            {tr("保存并退出")}
          </button>
          <button disabled={busy} className="pq-card c-bad" onClick={() => leaving()}>
            {tr("不保存退出")}
          </button>
          <button disabled={busy} className="py-2" onClick={() => ask(null)}>
            {tr("取消")}
          </button>
        </div>
      </Modal>
      <Sheet open={sharing} title={tr("导出 Word")} onClose={() => share(false)}>
        <label className="flex items-center gap-2 t-sub">
          <input type="checkbox" checked={include} onChange={(e) => toggle(e.target.checked)} />
          {tr("包含批注")}
        </label>
        <button disabled={busy} className="pq-primary w-full mt-4" onClick={download}>
          {tr("导出 Word")}
        </button>
      </Sheet>
      {printing !== null && (
        <div ref={exportHost} aria-hidden="true" style={{ position: 'fixed', left: '-200vw', top: 0 }}>
          <ReadingCard q={rows[printing]} i={printing} marks={marks[rows[printing].id]} />
        </div>
      )}
      <SlowLoad busy={busy} label="正在处理…" />
    </div>
  )
  // Escape the tablet sidebar and animated navigation container. The fixed
  // wrapper inherits the app's safe-area padding and the current type scale.
  return expanded ? createPortal(
    <div className={'pq-app reading-full '+(prefs.scale==='lg'?'app-scale-lg':'app-scale-md')+(prefs.animations===false?' pq-still':'')}>
      {view}
    </div>, document.body
  ) : view
}
