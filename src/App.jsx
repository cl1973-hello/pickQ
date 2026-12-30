import {changeType} from './lib/review.js'
import {fonts,displayPrefs} from './lib/display.js'
import {moveFolder} from './lib/library.js'
import ImportGuidePage from './components/ImportGuidePage.jsx'
import {DEFAULT_RATIO,safeRatio} from './lib/aiConvert.js'
import {planDecks,MAX_DECK_QUESTIONS} from './lib/review.js'
import {logEvent} from './lib/logger.js'
import {sprintInbox,isoDay,clearSprintMail} from './lib/reminders.js'
import {sprint,overview} from './lib/study.js'
import {InboxPage} from './components/InboxPage.jsx'
import {destinations} from './lib/library.js'
import {zoomPrefs} from './lib/readingZoom.js'
import {StreakEffect} from './components/StreakEffect.jsx'
import {themeId} from './lib/themes.js'
import {deleteLibraryItems,orderedFolders,ancestry,newFolder} from './lib/library.js'
import {FolderEditor} from './components/LibraryPanel.jsx'
import ReadingPage from './components/ReadingPage.jsx'
import {HistoryPage} from './components/HistoryPage.jsx'
import {reduced} from './lib/motion.js'
import {syncReminder,isAndroid} from './lib/reminders.js'
import {decorate} from './lib/storage.js'
import { mixOptions, assemble, resultOf } from './lib/study.js'
import Review from './components/Review.jsx'
import { Sprint, SprintSummary } from './components/Insights.jsx'
import Backup from './components/Backup.jsx'
import ArchivePage from './components/ArchivePage.jsx'
import { defaultProvider } from './lib/providers.js'
import { useRelease, ReleaseNotice } from './components/ReleaseNotice.jsx'
import { removeFromCollection,convertBatches, shortName, uniqueQuestions } from './lib/review.js'
import { Duration, TimedQuiz, ExamResult } from './components/Exam.jsx'
import { recordAnswers, gradeExam, isAnswered, resetPractice, normalStatus } from './lib/exam.js'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  FolderOpen,
  Home,
  LayoutGrid,
  Moon,
  RotateCcw,
  Sun,
  Type,
  UserRound
} from 'lucide-react'
import HomePage from './components/HomePage.jsx'
import ManagePage from './components/ManagePage.jsx'
import ProfilePage from './components/ProfilePage.jsx'
import QuizPage from './components/QuizPage.jsx'
import ParseReviewPage from './components/ParseReviewPage.jsx'
import FolderPage from './components/FolderPage.jsx'
import SearchPage from './components/SearchPage.jsx'
import ModelSettingsPage from './components/ModelSettingsPage.jsx'
import DataSettingsPage from './components/DataSettingsPage.jsx'
import SettingsPage from './components/SettingsPage.jsx'
import PersonalizePage from './components/PersonalizePage.jsx'
import AboutPage from './components/AboutPage.jsx'
import NotifyPage from './components/NotifyPage.jsx'
import DeckPickerPage from './components/DeckPickerPage.jsx'
import { collectionRoot, moveQuestions, deleteQuestions, trimExams, virtualFolder } from './lib/archive.js'
import LearningDashboard from './components/LearningDashboard.jsx'
import ThemeBackdrop from './components/ThemeBackdrop.jsx'
import {android,native} from './lib/native.js'
import { configureFeedback } from './lib/feedback.js'
import { LanguageContext, t } from './lib/i18n.js'
import { Toast } from './components/ui.jsx'
import { BrandMark } from './components/Brand.jsx'
import TabBar from './components/TabBar.jsx'
import { folders as seedFolders } from './data.js'
import { configured } from './lib/model.js'
import { byId } from './lib/storage.js'
import { studySummary, dateKey } from './lib/stats.js'

function shuffle(items) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const DEFAULT_PREFS = { aiRatio:DEFAULT_RATIO, threshold:3,autoNext:false,mix:false,dense:false,
  prefsVersion: 4,
  dark: false,...displayPrefs(),
  scale: 'md',
  font: 'system',
  language: 'zh-CN',
  instantJudge: true,
  swipeGesture: true,
  animations: true,
  keySound: true,
  vibration: true,
  aiEnabled: true,
  visionEnabled: false,
  ...zoomPrefs(),
  apiProvider: defaultProvider.key,
  apiBase: defaultProvider.base,
  apiKey: '',
  model: defaultProvider.models[0],
  remindTime: '20:00',
  remindEnabled: true,
  notifyEnabled: true
}

const TABS = [
  { id: 'home', label: '首页', Icon: Home },
  { id: 'manage', label: '管理', Icon: LayoutGrid },
  { id: 'profile', label: '我的', Icon: UserRound }
]

const loadPrefs = () => {
  try {
    const raw = localStorage.getItem('pickq-prefs')
    if (raw) {
      const parsed = JSON.parse(raw)
      Object.assign(parsed,zoomPrefs(parsed))
      delete parsed.gatewayEnabled
      sessionStorage.removeItem('pickq-gateway-token')
      // 偏好版本变化时重置（保留深浅色和题型比例），确保新默认值生效
      if (parsed.prefsVersion !== DEFAULT_PREFS.prefsVersion) {
        return { ...DEFAULT_PREFS, ...displayPrefs(parsed), ...zoomPrefs(parsed), aiRatio:safeRatio(parsed.aiRatio) }
      }
      return { ...DEFAULT_PREFS, ...parsed,...displayPrefs(parsed), aiRatio:safeRatio(parsed.aiRatio) }
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_PREFS
}

export default function App({ store }) {
  const library = store.state
  const { persist } = store
  const [tab, setTab] = useState('home')
  const [stack, setStack] = useState([])
  const [settings,setPrefs]=useState(loadPrefs)
  const [systemDark,changeDark]=useState(()=>matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(()=>{
    const media=matchMedia('(prefers-color-scheme: dark)')
    const update=()=>changeDark(media.matches)
    media.addListener(update)
    update()
    return ()=>media.removeListener(update)
  },[])
  const prefs=useMemo(()=>({...settings,dark:settings.themeMode==='system'?systemDark:settings.themeMode==='dark'}),[settings,systemDark])
  useLayoutEffect(()=>{document.documentElement.style.setProperty('--app-font',fonts[prefs.font])},[prefs.font])
  const tr = key => t(key, prefs.language)
  const [decks, setFiles] = useState(() => Object.values(library.decks).sort((a,b) => b.created - a.created))
  const [questionPatches, setQuestionPatches] = useState(library.patches)
  const [folders, setFolders] = useState(() => Object.keys(library.folders).length
    ? orderedFolders(Object.values(library.folders)) : seedFolders.filter(f => f.depth === 1))
  const [records, setRecords] = useState(library.records)
  const [starred, setStarred] = useState(library.starred)
  const [positions, setPositions] = useState(library.meta.positions || {})
  const [readingPositions,setReadingPositions]=useState(library.meta.readingPositions||{})
  const [cacheVersion, setCacheVersion] = useState(0)
  const [day, setDay] = useState(dateKey)
  const saving = useRef(false)
  const [toast, setToast] = useState('')
  /* 首页跳转导入：聚焦管理页的导入区 */
  const [importFocus, setImportFocus] = useState(0)
  const [lastDeckId, setLastDeckId] = useState(library.meta.practiceId || (library.meta.lastTest?.deckId===library.meta.lastDeckId?'':library.meta.lastDeckId) || '')
  const [drafts,saveDrafts]=useState(library.meta.practiceDrafts||{})
  const [visits,setVisits]=useState(library.meta.visits||[])
  const [editing,edit]=useState(null)
  const guard=useRef(null)
  const visited=useRef(new WeakSet())
  const top=stack.at(-1)
  useEffect(()=>{
    const session=top?.session
    if(!session||visited.current.has(session))return
    visited.current.add(session)
    const {deckId,mode,title,total}=session
    if(mode!=='normal'&&mode!=='test')return
    if(mode==='normal'&&decks.some(d=>d.id===deckId))setLastDeckId(deckId)
    setVisits(v=>[{id:session.uid,deckId,mode,title,total,at:Date.now(),summary:mode==='test'?(session.deadline?'计时测试':'不设时'):'已进入'},...v].slice(0,200))
  },[top])
  const summarize=(session,summary)=>setVisits(v=>v.map(x=>x.id===session.uid?{...x,summary}:x))
  const clearDraft=id=>saveDrafts(p=>{const next={...p};delete next[id];return next})

  const release = useRelease()
  useLayoutEffect(() => {
    configureFeedback(prefs,android?()=>native.playClick():null)
    document.documentElement.lang = prefs.language
    document.title = prefs.language === 'en' ? 'PickQ · Practice' : 'PickQ · 题库刷题'
  }, [prefs.language,prefs.keySound,prefs.vibration])


  /* 应用容器宽度 >= 768px 时自动切换为左右分栏横屏 */
  const appRef = useRef(null)
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const el = appRef.current
    if (!el) return
    const measure = () => setWide(el.clientWidth >= 768)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', prefs.dark)
    document.documentElement.dataset.oled=String(!!prefs.oled&&prefs.dark)
    document.documentElement.dataset.accent=themeId(prefs.accent)
  }, [prefs.dark,prefs.oled,prefs.accent])

  useEffect(() => {
    try {
      localStorage.setItem('pickq-prefs', JSON.stringify(prefs))
    } catch {
      showToast('偏好设置保存失败，请检查浏览器存储权限')
    }
  }, [prefs])

  /* 重整结果回写题库数据（题干 / 选项 / 解析） */
  const patchQuestion = useCallback((qid, patch, deckId) => {
    if(patch.type){
      setFiles(files=>files.map(f=>f.id===deckId?{...f,importedQuestions:changeType(f.importedQuestions,qid,patch)}:f))
      setStack(stack=>stack.map(page=>page.kind==='quiz'&&page.session.deckId===deckId?
        {...page,session:{...page.session,questions:changeType(page.session.questions,qid,patch)}}:page))
    }
    setQuestionPatches((p) => ({ ...p, [qid]: { ...(p[qid] || {}), ...patch } }))
  }, [])

  const showToast = useCallback((msg,tone) => {
    setToast({message:msg,tone})
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(''), 1800)
  }, [])

  // Store only depth in browser history. Question content stays in memory.
  const pendingResults=useRef(new Map())
  useEffect(()=>{
    for(const [page,report] of pendingResults.current){
      if(stack.includes(page))continue
      pendingResults.current.delete(page)
      setReports(prev=>[report,...prev].slice(0,30))
      setRecords(prev=>recordAnswers(prev,report.answers,undefined,true))
      summarize(page.exam,'已交卷 · '+report.score+'/'+report.totalPoints+' 分')
    }
  },[stack])
  const [reports,setReports]=useState(library.meta.history||[])
  const [plans,setPlans]=useState(library.meta.plans||{})
  const [cheer,celebrate]=useState(0)
  const praise=()=>celebrate(Date.now())
  const [lastTest,setLastTest] = useState(library.meta.lastTest || null)
  const [inbox,setInbox]=useState(()=>Array.isArray(library.meta.inbox)?library.meta.inbox:[])
  useEffect(()=>setInbox(prev=>sprintInbox(prev,plans,decks,records,day)),[plans,decks,records,day])
  const [savedExams,setSavedExams] = useState(library.meta.savedExams || {})
  const [exit,setExit] = useState(null)
  const activeExam = useRef(false)
  activeExam.current = stack.at(-1)?.session?.duration != null
  const historyDepth = useRef(0)
  const closeTop=()=>setStack(s=>s.slice(0,-1))
  const leave=action=>{if(!guard.current?.(action))action()}
  const pop=()=>leave(closeTop)
  const prevLength=useRef(0)
  useLayoutEffect(()=>{
    const returning=prevLength.current>stack.length
    prevLength.current=stack.length
    if(!returning||prefs.animations===false)return
    const el=document.querySelector('[data-front="true"]')||document.querySelector('.app-root .app-fade')
    if(!el)return
    const minimal=reduced()
    const anim=el.animate(minimal?[{opacity:.6},{opacity:1}]:[{opacity:.65,translate:'-6%'},{opacity:1,translate:'0'}],
      {duration:minimal?120:240,easing:'cubic-bezier(.22,1,.36,1)'})
    return ()=>anim.cancel()
  },[stack.length,prefs.animations])
  useEffect(() => {
    history.replaceState({ pickq: 0 }, '')
    const back = e => {
      if (guard.current && (e.state?.pickq||0)<historyDepth.current && guard.current(closeTop,'back')) {
        history.pushState({pickq:historyDepth.current},'')
        return
      }
      if (activeExam.current && (e.state?.pickq || 0) < historyDepth.current) {
        history.pushState({pickq:historyDepth.current},'')
        setExit({}); return
      }
      const depth = Math.max(0, Math.min(historyDepth.current, e.state?.pickq || 0))
      historyDepth.current = depth
      setStack(s => s.slice(0, depth))
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  useEffect(() => {
    if (stack.length > historyDepth.current) history.pushState({ pickq: stack.length }, '')
    if (stack.length < historyDepth.current) history.go(stack.length - historyDepth.current)
    historyDepth.current = stack.length
  }, [stack.length])

  const push = (page) => setStack((s) => [...s, page])


  const deckMap = useMemo(() => byId(decks), [decks])
  const folderMap = useMemo(() => byId(folders), [folders])
  const meta = useMemo(() => ({ initialized: true, history:reports,plans,inbox,readingPositions,positions,lastDeckId,practiceId:lastDeckId,practiceDrafts:drafts,visits,savedExams,lastTest }), [inbox,drafts,visits,readingPositions,positions, lastDeckId, savedExams, lastTest,reports,plans])
  useEffect(() => {
    persist({
      decks: deckMap, folders: folderMap, records, starred, patches: questionPatches, meta
    }).catch(() => {logEvent('storage','保存失败',{},'error');showToast('本机保存失败，请检查空间并导出备份')})
  }, [deckMap, folderMap, records, starred, questionPatches, meta])

  useEffect(()=>{
    if(!isAndroid())return
    const t=setTimeout(()=>syncReminder(prefs).catch(()=>showToast('系统提醒设置失败，请检查通知权限')),450)
    return ()=>clearTimeout(t)
  },[prefs.remindEnabled,prefs.notifyEnabled,prefs.remindTime,prefs.notifySound,prefs.notifyGrant])
  useEffect(() => {
    const tick = () => {
      const now = new Date()
      const today = dateKey(now)
      setDay(today)
      if (!prefs.remindEnabled || !prefs.notifyEnabled || now.toTimeString().slice(0,5) !== prefs.remindTime) return
      if (localStorage.getItem('pickq-reminded') === today) return
      localStorage.setItem('pickq-reminded', today)
      showToast('复习时间到！！！')
      if (!isAndroid()&&window.Notification?.permission === 'granted') {
        try { new Notification('pickQ · 每日复习', { body: '复习时间到！！！', silent: !prefs.notifySound }) } catch {}
      }
    }
    const timer = setInterval(tick, 15000)
    return () => clearInterval(timer)
  }, [prefs])

  const deckQuestions = useMemo(() => decks.map(file => {
    const name = file.name.replace(/\.[a-zA-Z0-9]+$/, '')
    const questions = file.importedQuestions.map((q, deckIndex) => decorate(q,{
      ...questionPatches[q.id], deckId: file.id, deckName: name, source: name, deckIndex
    }))
    return { file, questions }
  }), [decks, questionPatches])
  const flatQuestions = useMemo(() => deckQuestions.flatMap(d => d.questions), [deckQuestions])

  const lookup=useMemo(()=>new Map(flatQuestions.map(q=>[q.id,q])),[flatQuestions])
  const statsQuestions = useMemo(() => decks.flatMap(d => d.importedQuestions), [decks])
  const normalRecords=useMemo(()=>Object.fromEntries(Object.entries(records).map(([id,r])=>[id,r.normalStudy??r])),[records])
  const scopeStats = useMemo(() => ({
    all: studySummary(statsQuestions, normalRecords),
    ...Object.fromEntries(decks.map(d => [d.id, studySummary(d.importedQuestions, normalRecords)]))
  }), [decks, statsQuestions, normalRecords, day])
  const studyStats = scopeStats.all
  const files = useMemo(() => deckQuestions.map(({ file, questions }) => ({
    ...file, importedQuestions: questions, done: scopeStats[file.id].done, normalDone: drafts[file.id]?.done ?? questions.reduce((n,q)=>n+Number(!!normalStatus(records[q.id])),0)
  })), [deckQuestions, scopeStats, records,drafts])

  const recent=files.find(f=>f.id===lastDeckId)
  const remaining=recent ? recent.qCount-(drafts[recent.id]?.done??recent.normalDone) : 0
  const savedProgress=useMemo(()=>Object.fromEntries(Object.entries(savedExams).map(([id,e])=>[id,
    {...e,done:e.done??e.ids.filter(qid=>lookup.has(qid)&&isAnswered(lookup.get(qid),e.draft.attempts[qid],e.draft.fillText[qid])).length}
  ])),[savedExams,lookup])

  const folderItems = useCallback(
    (folderId) => {
      if(!folders.some(f=>f.id===folderId))return []
      const ids = new Set([folderId])
      for (const id of ids) folders.filter(f => f.parentId === id).forEach(f => ids.add(f.id))
      const root=collectionRoot(folders,folderId)
      if(root)return uniqueQuestions(flatQuestions.filter(q=>{
        const r=records[q.id]
        const marked=root==='fd-star'?starred[q.id]:r?.book===root.slice(3)
        return marked&&(folderId===root||ids.has(r?.groups?.[root]))
      }))
      const deckIds = new Set(files.filter(f => ids.has(f.folderId)).map(f => f.id))
      return flatQuestions.filter(q => deckIds.has(q.deckId)||Object.values(records[q.id]?.groups||{}).some(id=>ids.has(id)))
    }, [flatQuestions, folders, files, records, starred]
  )

  const quickCounts=useMemo(()=>['fd-wrong','fd-vague','fd-star'].map(id=>folderItems(id).length),[folderItems])
  const makeSession = (title, list, mode = 'normal', target, deckId, range) => {
    const ordered = !range && prefs.order === 'random' ? shuffle(list) : list
    const questions=(range?.mix??prefs.mix)?ordered.map(q=>mixOptions(q)):ordered
    const startIndex = Math.max(0, questions.findIndex(q => q.id === target))
    return { uid:crypto.randomUUID(), title, total: questions.length, basePos: 0, questions, mode, startIndex,
      instantJudge: mode === 'normal' && prefs.instantJudge, deckId, started:mode==='test'?Date.now():undefined }
  }

  function resumePractice(session,target){
    const saved=drafts[session.deckId]
    if(!saved?.ids||session.total!==saved.ids.length)return
    const available=new Map(session.questions.map(q=>[q.id,lookup.get(q.id)||q]))
    if(!saved.ids.every(id=>available.has(id)))return
    session.questions=saved.ids.map(id=>saved.orders[id]?mixOptions(available.get(id),saved.orders[id]):available.get(id))
    session.startIndex=target?Math.max(0,saved.ids.indexOf(target)):saved.index
    session.draft=saved
  }
  const openDeck = (fileId, startIndex, mode = 'normal') => {
    const entry = deckQuestions.find(d => d.file.id === fileId)
    if (!entry?.questions.length) return showToast('该题库暂无题目')
    const { file, questions } = entry
    const target = questions[startIndex]?.id ?? (mode === 'normal' ? positions[fileId] : positions['read:'+fileId])
    if(mode==='reading'){
      push({kind:'reading',session:{uid:crypto.randomUUID(),mode,title:file.name,total:questions.length,deckId:fileId}})
      return
    }
    const session=makeSession(file.name.replace(/\.[a-zA-Z0-9]+$/, ''),questions,mode,target,fileId)
    if(mode==='normal')resumePractice(session,questions[startIndex]?.id)
    push({kind:'quiz',session})
  }

  const saveExam = (id,value) => setSavedExams(prev => {
    const next={...prev}
    if (value) next[id]=value
    else delete next[id]
    return next
  })
  const pickExam = (id, restart=false) => {
    const entry=deckQuestions.find(d => d.file.id === id)
    if (!entry?.questions.length) return showToast('该题库暂无题目')
    const saved=savedExams[id]
    const {questions,file}=entry
    if (saved && !restart) {
      const ordered=saved.ids.map(key => saved.orders?.[key]&&lookup.has(key)?mixOptions(lookup.get(key),saved.orders[key]):lookup.get(key))
      if (ordered.every(Boolean)) {
        push({ kind:'quiz', session:{ ...makeSession(file.name,[], 'test',null,id), questions:ordered,
          total:ordered.length, startIndex:saved.draft.index, draft:saved.draft,
          plan:saved.plan,title:saved.title||file.name,duration:saved.duration, elapsed:saved.elapsed||0, deadline:saved.untimed||saved.duration===0?null:Date.now()+saved.remaining } })
        return
      }
      showToast('题库已变动，请重新设置测试时间')
    }
    push({ kind:'duration', entry })
  }

  const changeQuestions = async (sourceId, target, ids, newFolder) => {
    if (saving.current) return false
    saving.current = true
    try {
      const nextFolders=newFolder ? [...folders,target] : folders
      const state={ decks, positions, lastDeckId, records, starred, patches:questionPatches,folders:nextFolders }
      const root=collectionRoot(folders,sourceId)
      const removeOnly=!target&&root
      let next
      if(target)next=moveQuestions(state,sourceId,target,ids)
      else if(removeOnly&&sourceId!==root){
        const updated={...records}
        for(const id of ids){
          const groups={...records[id]?.groups}
          delete groups[root]
          updated[id]={...records[id],groups}
        }
        next={...state,records:updated,count:ids.size}
      }else next=removeOnly?removeFromCollection(state,root,ids,flatQuestions):deleteQuestions(state,ids)
      const keptDrafts=Object.fromEntries(Object.entries(drafts).filter(([id,d])=>next.decks.includes(deckMap[id])||(!deckMap[id]&&!d.ids.some(k=>ids.has(k)))))

      const exams=trimExams(savedExams,next.decks)
      const patches=next.patches || questionPatches
      await persist({ decks: byId(next.decks), folders:byId(nextFolders), records: next.records, starred: next.starred, patches,
        meta: { ...meta,practiceDrafts:keptDrafts,practiceId:next.lastDeckId,positions: next.positions, lastDeckId: next.lastDeckId, savedExams:exams, lastTest } })
      saveDrafts(keptDrafts)
      setSavedExams(exams)
      setQuestionPatches(patches)
      setFolders(nextFolders)
      setFiles(next.decks)
      setRecords(next.records)
      setStarred(next.starred)
      setPositions(next.positions)
      setLastDeckId(next.lastDeckId)
      showToast(next.splitCount?'单库上限 '+MAX_DECK_QUESTIONS+' 题，已自动分配至 '+next.splitCount+' 个题库':target ? '已迁移 ' + next.count + ' 题至「' + target.name + '」' : (removeOnly?'已移出 ':'已删除 ')+next.count+' 题')
      return true
    } catch (error) {
      showToast(error.message || '保存失败，请重试')
      return false
    } finally { saving.current = false }
  }

  async function transferFolder(id,parentId){
    if(saving.current)return false
    saving.current=true
    try{
      const next=moveFolder(folders,id,parentId)
      await persist({folders:byId(next)})
      setFolders(next)
      showToast('文件夹已迁移至「'+next.find(f=>f.id===parentId).name+'」')
      return true
    }catch(e){showToast(e.message||'迁移失败');return false}
    finally{saving.current=false}
  }

  async function removeItems(target){
    if(saving.current)return false
    saving.current=true
    try{
      const next=deleteLibraryItems({decks,folders,records,starred,patches:questionPatches,meta},target)
      await persist({...next,folders:byId(next.folders),decks:byId(next.decks)})
      setFolders(next.folders)
      setFiles(next.decks)
      setRecords(next.records)
      setStarred(next.starred)
      setQuestionPatches(next.patches)
      const m=next.meta
      saveDrafts(m.practiceDrafts)
      setSavedExams(m.savedExams)
      setPlans(m.plans)
      setReadingPositions(m.readingPositions)
      setPositions(m.positions)
      setLastDeckId(m.lastDeckId)
      setLastTest(m.lastTest)
      setInbox(m.inbox)
      setVisits(m.visits)
      setReports(m.history)
      showToast('已删除所选内容及关联记录')
      return true
    }catch(e){showToast(e.message||'保存失败，请重试');return false}
    finally{saving.current=false}
  }

  const pageItems = page => page.fileId ? folderItems(page.folderId).filter(q => q.deckId === page.fileId) : folderItems(page.folderId)
  const restore = (questions,scopeId) => {
    clearDraft(scopeId)
    const next=resetPractice(records,positions,questions,scopeId)
    setRecords(next.records)
    setPositions(next.positions)
  }
  const openFolderQuiz = (page, i) => {
    const items = pageItems(page)
    if (!items.length) return showToast('该目录暂时没有题目')
    const deckId = !collectionRoot(folders,page.folderId) && items.every(q => q.deckId === items[0].deckId) ? items[0].deckId : undefined
    if (deckId) setLastDeckId(deckId)
    const scope=deckId || page.folderId
    const fresh=i==null && !collectionRoot(folders,page.folderId)
    if (fresh) restore(items,scope)
    const target=fresh ? null : items[i]?.id ?? positions[scope]
    const session=makeSession(page.title,items,'normal',target,scope)
    if(!fresh)resumePractice(session,target)
    push({kind:'quiz',session})
  }

  const openFolder = (folderId,fileId) => {
    if(fileId)return push({kind:'folder',folderId,fileId,title:deckMap[fileId].name})
    const name = folders.find((f) => f.id === folderId)?.name ?? '目录'
    const parent=folderId==='fd-default'
    push({kind:parent?'archive':'folder',folderId,title:name})
  }

  /* ---------- 导入确认：选择目标目录 ---------- */
  const handleParseConfirm = async ({ folderName, parentId="fd-default", direct=false, groups,items, source, start = false }) => {
    if (saving.current) return
    if (!items?.length&&!groups?.length) return showToast('没有可入库的题目')
    const target=destinations(folders).find(f=>f.id===parentId)
    if(!target||(!direct&&target.depth>=2))return showToast('请选择有效的目标目录')
    const name = folderName.trim() || '导入题库'
    if (shortName(name)!==name) return showToast('名称最多 10 个字符')
    const existing = direct?target:folders.find(f => f.parentId === parentId && f.name === name)
    const folder = existing || newFolder(folders,parentId,name)
    const nextFolders = existing ? folders : [...folders, folder]
    saving.current = true
    try {
      const added=[]
      const volumes=planDecks(groups||[{items,name}])
      for(const part of volumes){
        const id='f-'+crypto.randomUUID()
        const {importedQuestions,size}=await convertBatches(part.items,id,count=>{
          if(part.items.length>500)showToast('正在分批导入 '+count+' / '+part.items.length)
        })
        added.push({id,name:part.name||name,folderId:folder.id,created:Date.now(),format:'题库',size,
          updated:new Date().toLocaleDateString(),qCount:part.items.length,done:0,
          keywords:[source==='photo'?'拍照导入':'导入'],snippet:part.items.slice(0,2).map(i=>i.text).join('、'),importedQuestions})
      }
      await persist({decks:byId([...added,...decks]),folders:byId(nextFolders)})
      setFiles(f=>[...added,...f])
      setFolders(nextFolders)
      setCacheVersion(v=>v+1)
      showToast(volumes.some(v=>v.split)?'单库上限 '+MAX_DECK_QUESTIONS+' 题，已自动拆分为 '+volumes.length+' 个题库入库':volumes.length>1?'已存入「'+folder.name+'」文件夹，共 '+volumes.length+' 个题库':'已存入「'+folder.name+'」文件夹')
      const file=added[0]
      if(start)startImportedDeck(file.id,file,file.importedQuestions)
      return {deckId:file.id,folderName:folder.name}
    } catch {
      showToast('入库失败，请检查本机存储空间')
    } finally {
      saving.current = false
    }
  }

  const startImportedDeck = (deckId, file, questions) => {
    setLastDeckId(deckId)
    setStack(s => [...s.filter(p => p.kind !== 'parse'), {
      kind: 'quiz', session: makeSession(file.name, questions, 'normal', null, deckId)
    }])
  }

  const resetAll = () => {
    setTab('home')
    setStack([])
    setPrefs(p => ({ ...DEFAULT_PREFS, aiImportSelected:p.aiImportSelected, apiProvider: p.apiProvider, apiBase: p.apiBase, apiKey: p.apiKey, model: p.model, aiEnabled: p.aiEnabled, visionEnabled:p.visionEnabled }))
    setCacheVersion(v => v + 1)
    /* 引导也恢复为「未看过」，便于再次演示 */
    try {
      localStorage.removeItem('pickq-guide-seen')
      localStorage.removeItem('pickq-model-guide-seen')
    } catch {
      /* ignore */
    }

    showToast('已重置偏好，题库和记录已保留')
  }

  /* 首页「导入题库」→ 切到管理页并滚动到导入区（不自动开始解析） */
  const goImport = () => {
    setTab('manage')
    setImportFocus((k) => k + 1)
  }

  /* ---------- 页面渲染 ---------- */
  const practice=(rows,title='重点练习',mode='normal',mix=prefs.mix,plan)=>{
    if(!rows.length)return showToast('原题已移除')
    if(mode==='test')return push({kind:'duration',entry:{file:{id:rows[0].deckId,name:title},questions:rows,range:{mix},plan:rows.length===Object.values(plan?.counts||{}).reduce((a,b)=>a+b,0)?plan:null}})
    push({kind:'quiz',session:makeSession(title,rows,mode,null,null,{mix})})
  }
  const renderPage = (page) => {
    switch (page.kind) {
      case 'visits':
        return <HistoryPage visits={visits} back={pop} prefs={prefs} change={setPrefs} open={v=>{
          if(!deckMap[v.deckId])return folders.some(f=>f.id===v.deckId)?openFolder(v.deckId):showToast('本次为组合练习或原题库已移除')
          if(v.mode==='test')pickExam(v.deckId)
          else openDeck(v.deckId,undefined,v.mode)
        }}/>
      case 'reading':
        return <ReadingPage prefs={prefs} setPrefs={setPrefs} resumeIndex={readingPositions[page.session.deckId]?.index} onPosition={index=>setReadingPositions(p=>p[page.session.deckId]?.index===index?p:{...p,[page.session.deckId]:{index,updatedAt:Date.now()}})} patches={questionPatches} deck={files.find(f=>f.id===page.session.deckId)} guard={guard} back={pop} toast={showToast}
          save={async marks=>{
            const updates={...questionPatches}
            for(const [id,annotations] of Object.entries(marks))updates[id]={...updates[id],annotations}
            await persist({patches:updates})
            setQuestionPatches(updates)
          }}/>
      case 'inbox':
        return <InboxPage items={inbox} update={setInbox} back={pop} start={id=>{
          const rows=files.find(f=>f.id===id)?.importedQuestions
          if(!rows?.length||!plans[id])return showToast('对应题库或计划已移除')
          const stats=overview(rows,records,prefs.threshold)
          practice(sprint(rows,records,{...plans[id],threshold:prefs.threshold},isoDay(day),stats).list,'考前冲刺')
        }}/>
      case 'sprint':
        return <Sprint initial={page.id} files={files} folders={folders} plans={plans} save={setPlans}
          toast={showToast} clearMail={id=>setInbox(prev=>clearSprintMail(prev,id))} records={records} prefs={prefs} practice={practice} back={pop}/>
      case 'review':
        return <Review report={page.report} initial={page.filter} lookup={lookup} starred={starred} star={setStarred} patch={patchQuestion} prefs={prefs} back={pop} practice={practice} toast={showToast}/>
      case 'duration': {
        const {file,questions}=page.entry
        return <Duration initialPlan={page.entry.plan} questions={questions} title={file.name} restart={!!savedExams[file.id]} onCancel={() => stack.length===1 ? setStack([{kind:'decks',mode:'test'}]) : pop()}
          onStart={(duration,plan) => {
            const session=makeSession(file.name,questions,'test',null,file.id,page.entry.range)
            session.questions=assemble(session.questions,plan)
            session.total=session.questions.length
            session.plan=plan
            saveExam(file.id,null)
            setStack(s => [...s.slice(0,-1),{kind:'quiz',session:{...session,duration,deadline:duration ? Date.now()+duration : null}}])
          }}/>
      }
      case 'result': {
        const chosen=()=>pendingResults.current.get(page)||page.report
        return <ExamResult prefs={prefs} toast={showToast} select={page.exam?report=>pendingResults.current.set(page,report):null} active={stack.at(-1)===page} report={page.report} onBack={pop}
          review={filter=>push({kind:'review',report:chosen(),filter})}
          again={wrong=>practice(chosen().rows.filter(q=>!wrong||chosen().answers[q.id]?.status==='wrong').map(q=>lookup.get(q.id)).filter(Boolean),
            wrong?'重练错题':page.report.title,wrong||page.report.normal?'normal':'test',prefs.mix,page.report.plan)}/>
      }
      case 'quiz':
        if (page.session.duration != null) {
          const {session}=page
          return <TimedQuiz session={session} prefs={prefs} starred={starred} setStarred={setStarred}
            onBack={() => setExit({})} exit={!!exit} closeExit={() => setExit(null)}
            onPatchQuestion={patchQuestion} wide={wide} onToast={showToast}
            onSave={saved => {
              if(saved)summarize(session,'已答 '+saved.done+'/'+session.total)
              else setVisits(prev=>prev.filter(v=>v.id!==session.uid))
              saveExam(session.deckId,saved)
              setExit(null)
              if (exit?.tab) {setTab(exit.tab);setStack([])} else pop()
              showToast(saved?(saved.untimed?'已保留进度':'已保留进度，计时已暂停'):'已放弃本次测试')
            }}
            onFinish={(answers,base,times,written) => {
              const report=resultOf(session,answers,base,times,written)
              logEvent('quiz','测试交卷',{count:report.rows.length})

              setExit(null)
              saveExam(session.deckId,null)
              const resultPage={kind:'result',report,exam:session}
              pendingResults.current.set(resultPage,report)
              setStack(s => [...s.slice(0,-1),resultPage])
            }}/>
        }
        return (
          <QuizPage
            key={`${page.session.title}-${page.session.basePos}-${page.session.startIndex ?? 0}-${page.session.mode ?? 'quiz'}`}
            session={page.session}
            onPraise={praise}
            onDraft={snapshot=>{
              const session=page.session
              if(session.deckId)saveDrafts(p=>({...p,[session.deckId]:snapshot}))
              summarize(session,'已答 '+snapshot.done+'/'+session.total)
            }}
            onReport={page.session.mode==='normal' ? (attempts,fillText) => {
              const answers=gradeExam(page.session.questions,attempts,fillText)
              const pending=Object.fromEntries(Object.entries(answers).filter(([id])=>!attempts[id]?.status))
              if(Object.entries(pending).some(([id,a])=>a.status==='correct'&&(records[id]?.streak||0)+1===prefs.threshold))praise()
              const {session}=page
              const updated=resetPractice(recordAnswers(records,pending),positions,session.questions,session.deckId)
              setRecords(updated.records)
              setPositions(updated.positions)
              clearDraft(session.deckId)
              const completedIds=new Set(session.questions.map(q=>q.id))
              saveDrafts(p=>Object.fromEntries(Object.entries(p).filter(([,d])=>!d.ids.some(id=>completedIds.has(id)))))
              summarize(session,'已交卷 · 已答 '+Object.keys(answers).length+'/'+session.total)
              logEvent("quiz","普通交卷",{count:page.session.questions.length})
              const report=resultOf(page.session,answers,{normal:true},{},fillText)
              setStack(s=>[...s.slice(0,-1),{kind:'result',report}])
            } : undefined}
            onPosition={qid => {
              setPositions(p => ({ ...p, [page.session.mode==='recite'?'read:'+page.session.deckId:page.session.deckId]: qid }))
            }}
            prefs={prefs}
            records={records}
            setRecords={setRecords}
            starred={starred}
            setStarred={setStarred}
            onBack={pop}
            onToast={showToast}
            onPatchQuestion={patchQuestion}
            wide={wide}
          />
        )
      case 'parse':
        return (
          <ParseReviewPage batchReview={page.batch} folders={folders}
            files={files} items={page.items} onChange={page.onChange}
            total={page.items.length}
            prefs={prefs}
            suggestedName={page.name}
            source={page.source ?? 'file'}
            onBack={pop}
            onConfirm={handleParseConfirm}
            onStart={(deckId) => {
              const entry = deckQuestions.find((d) => d.file.id === deckId)
              if (!entry) return
              startImportedDeck(deckId, entry.file, entry.questions)
            }}
            onToast={showToast}
          />
        )
      case 'archive':
        return <ArchivePage moveFolder={transferFolder} remove={removeItems} edit={edit} parentId={page.folderId} folders={folders} files={files}
          setFiles={setFiles} setFolders={setFolders} onBack={pop} onToast={showToast}
          onOpenFolder={openFolder} onOpenFile={id=>{
            const file=deckMap[id]
            if (file) push({kind:'folder',folderId:file.folderId,fileId:id,title:file.name})
          }}/>
      case 'folder':
        return (
          <FolderPage moveFolder={transferFolder} remove={removeItems} files={files} edit={edit} openFolder={openFolder} fileId={page.fileId} prefs={prefs} patch={patchQuestion}
            title={page.title}
            items={pageItems(page)}
            folders={orderedFolders(folders)}
            folderId={page.folderId}
            onMove={(target, ids, create) => changeQuestions(page.folderId, target, ids, create)}
            onDelete={ids => changeQuestions(page.folderId, null, ids)}
            records={records}
            onOpenQuestion={i => openFolderQuiz(page, i)}
            onOpenAll={() => openFolderQuiz(page)}
            onBack={pop}
            onToast={showToast}
          />
        )
      case 'search':
        return (
          <SearchPage folders={folders} folderItems={folderItems} records={records} starred={starred}
            decks={files}
            questions={flatQuestions}
            initialQuery={page.query ?? ''}
            onBack={pop}
            onOpenDeck={(id) => openDeck(id)}
            onOpenQuestion={(deckId, deckIndex) => openDeck(deckId, deckIndex)}
          />
        )
      case 'learningDashboard':
        return (
          <LearningDashboard tablet={wide} active={stack.at(-1)===page} reports={reports} files={files} records={normalRecords} threshold={prefs.threshold} plans={plans} day={day} onBack={pop} toast={showToast} view={report=>push({kind:'review',report,filter:'all'})}/>
        )
      case 'model':
        return (
          <ModelSettingsPage
            prefs={prefs}
            setPrefs={setPrefs}
            onBack={pop}
            onToast={showToast}
            onOpenAbout={() => push({ kind: 'about' })}
          />
        )
      case 'settings':
        return (
          <SettingsPage files={files}
            prefs={prefs}
            setPrefs={setPrefs}
            onBack={pop}
            onToast={showToast}
            onOpenAbout={() => push({ kind: 'about' })}
            onOpenNotify={() => push({ kind: 'notify' })}
          />
        )
      case 'personalize':
        return (
          <PersonalizePage
            prefs={prefs}
            setPrefs={setPrefs}
            onBack={pop}
            onToast={showToast}
          />
        )
      case 'decks':
        return (
          <DeckPickerPage setPrefs={setPrefs} records={records} prefs={prefs} start={(rows,mix)=>practice(rows,'组合练习',page.mode,mix)}
            decks={files}
            mode={page.mode}
            onBack={pop}
            onRestore={deck=>{restore(deck.importedQuestions,deck.id);showToast('已恢复普通模式初始进度')}}
            saved={savedProgress} onPick={page.mode === 'test' ? pickExam : id => openDeck(id,undefined,page.mode)}
            onToast={showToast}
          />
        )
      case 'importGuide':return <ImportGuidePage onBack={pop} onToast={showToast} ratio={prefs.aiRatio}/> 
      case 'about':
        return <AboutPage release={release} onBack={pop} onToast={showToast} />
      case 'notify':
        return (
          <NotifyPage
            prefs={prefs}
            setPrefs={setPrefs}
            onBack={pop}
            onToast={showToast}
          />
        )
      case 'data':
        return (
          <DataSettingsPage backup={<Backup store={store} prefs={prefs} toast={showToast}/>}
            folders={folders}
            folderItems={folderItems}
            files={files}
            recordCount={studyStats.done}
            onResetRecords={() => {
              setLastTest(null);setReports([]);saveDrafts({});setVisits([])
              setSavedExams({})
              setRecords({})
              setPositions({})
              setLastDeckId('')
              showToast('已清空刷题记录，题目完整保留')
            }}
            onClearCache={() => { setCacheVersion(v => v + 1); showToast('已清理临时解析数据') }}
            onBack={pop}
            onToast={showToast}
          />
        )
      default:
        return null
    }
  }

  /* ---------- 平板左侧导航栏 ---------- */
  const railSummary = () => {
    if(stack.at(-1)?.session?.mode==='test')return [{label:'测试模式',value:'交卷后查看成绩'}]
    if (tab === 'home') {
      return [
        { label:'本轮未答',value:remaining+' 题' },
        { label: '累计完成', value: `${scopeStats.all.done.toLocaleString()} 题` },
        { label: '正确率', value: `${scopeStats.all.accuracy}%` }
      ]
    }
    if (tab === 'manage') {
      return [
        { label: '题库', value: `${files.length} 个` },
        { label: '文件夹', value: `${folders.length} 个` },
        { label: 'AI 模型', value: configured(prefs) ? '已启用' : '本地解析' }
      ]
    }
    return [
      { label: '累计完成', value: `${scopeStats.all.done.toLocaleString()} 题` },
      { label: '完成率', value: `${scopeStats.all.completion}%` },
      {
        label: 'AI 模型',
        value: configured(prefs) ? prefs.model : '未配置'
      }
    ]
  }

  return (
    <LanguageContext.Provider value={prefs.language}>
    <div className={'pq-app c-chrome transition-colors duration-300 '+(prefs.scale==='md'?'app-scale-md':'app-scale-lg')+(prefs.animations===false?' pq-still':'')}>
        <header className="compact-bar shrink-0 sticky top-0 z-40 flex h-11 items-center gap-2 border-b c-line bg-[var(--chrome)] px-3 backdrop-blur">
          <span className="text-[13px] font-semibold tracking-tight c-text">
            pick
            <span className="ml-[2px] text-[16px] font-bold c-accent">Q</span>
          </span>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({ ...p, scale: p.scale === 'md' ? 'lg' : 'md' }))
              }
              aria-label={tr("切换字号")} title={tr("切换字号")}
              className="grid h-8 w-8 place-items-center rounded-lg border c-line c-surface c-text-2"
            >
              <Type size={14} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, themeMode:prefs.dark?'light':'dark' }))}
              aria-label="切换深色 / 浅色" title="切换深色 / 浅色"
              className="grid h-8 w-8 place-items-center rounded-lg border c-line c-surface c-text-2"
            >
              {prefs.dark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              type="button"
              onClick={()=>leave(resetAll)}
              aria-label="重置偏好与引导" title="重置偏好与引导"
              className="grid h-8 w-8 place-items-center rounded-lg border c-line c-surface c-text-2"
            >
              <RotateCcw size={14} strokeWidth={2.2} />
            </button>
          </div>
        </header>
      <main className="flex-1 min-h-0">
        <div className={'relative overflow-hidden c-bg h-full w-full transition-colors duration-300'+(prefs.animations===false?' pq-still':'')}>
                {!!cheer&&<StreakEffect key={cheer} theme={themeId(prefs.accent)} close={()=>celebrate(0)}/>}

                <ThemeBackdrop enabled={prefs.animations} theme={themeId(prefs.accent)}/>

                <div className="relative h-full">
                  {/* ================= 应用主体 ================= */}
                  <div ref={appRef} className="app-root flex h-full">
                    {/* 平板左栏 */}
                    {wide ? (
                      <aside className="pq-main-nav flex w-[clamp(160px,21vw,236px)] overflow-y-auto shrink-0 flex-col border-r c-line c-surface">
                        <div className="px-5 pt-6 pb-5">
                          <BrandMark qSize={26} />
                          <p className="t-label c-text-3 mt-1.5">
                            导入题库 · 逐题刷题
                          </p>
                        </div>

                        <nav className="flex flex-col gap-1 px-3">
                          {TABS.map((t) => {
                            const on = tab === t.id && !stack.length
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  if (activeExam.current) return setExit({tab:t.id})
                                  leave(()=>{setTab(t.id);setStack([])})
                                }}
                                aria-label={tr(t.label)}
                                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                                  on
                                    ? 'c-accent-bg c-accent'
                                    : 'c-text-2 hover:c-surface-2'
                                }`}
                              >
                                <t.Icon size={17} strokeWidth={on ? 2.3 : 1.9} />
                                <span className="t-sub font-medium">{tr(t.label)}</span>
                              </button>
                            )
                          })}
                        </nav>

                        <div className="mt-auto border-t c-line p-4">
                          <p className="t-label c-text-3 mb-2 flex items-center gap-1.5">
                            <FolderOpen size={12} />
                            概览
                          </p>
                          <ul className="flex flex-col gap-2">
                            {railSummary().map((r) => (
                              <li
                                key={r.label}
                                className="flex items-baseline justify-between gap-2"
                              >
                                <span className="t-label c-text-3">{tr(r.label)}</span>
                                <span className="t-sub font-semibold tabular-nums">
                                  {r.value}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </aside>
                    ) : null}

                    {/* 内容列 */}
                    <div className="relative min-w-0 flex-1">
                      {/* 一级页面 */}
                      <div
                        className={`absolute inset-0 ${
                          stack.length && stack[0].kind!=='duration' ? 'hidden' : 'app-fade'
                        }`}
                      >
                        <div className={`h-full ${tab === 'home' ? '' : 'hidden'}`}>
                          <HomePage inbox={()=>push({kind:'inbox'})} unread={inbox.filter(v=>!v.read&&!v.deleted).length} summary={<SprintSummary plans={plans} files={files} folders={folders} open={id=>push({kind:'sprint',id})}/>} sprint={()=>push({kind:'sprint'})} counts={quickCounts}
                            files={files}
                            folders={folders}
                            lastDeckId={lastDeckId} recentDue={remaining}
                            refresh={async()=>{await store.ready();setDay(dateKey());setFiles(f=>f.slice())}}
                            onOpenDeck={id=>openDeck(id)}
                            onOpenFolder={openFolder}
                            onOpenMode={(mode) => push({ kind: 'decks', mode })}
                            onGoImport={goImport}
                            onOpenSearch={(kw) => push({ kind: 'search', query: kw ?? '' })}
                            onToast={showToast}
                            wide={wide}
                          />
                        </div>
                        <div
                          className={`h-full ${tab === 'manage' ? '' : 'hidden'}`}
                        >
                          <ManagePage setPrefs={setPrefs} library={{edit,remove:removeItems,questions:flatQuestions,folderItems,records,starred,openQuestion:q=>openDeck(q.deckId,q.deckIndex)}} prefs={prefs} cacheVersion={cacheVersion}
                            files={files}
                            folders={folders}
                            setFolders={setFolders}
                            importFocus={importFocus}
                            onOpenFolder={openFolder}
                            onOpenParse={(opts) => {

                              push({
                                kind: 'parse',batch:opts.batch,
                                source: opts?.source ?? 'file',
                                items: opts.items, name: opts.name, onChange:opts.onChange
                              })
                            }}
                            onImportItems={(payload) => handleParseConfirm(payload)}
                            onToast={showToast}
                            wide={wide}
                          />
                        </div>
                        <div
                          className={`h-full ${tab === 'profile' ? '' : 'hidden'}`}
                        >
                          <ProfilePage guide={()=>push({kind:'importGuide'})} visitCount={visits.filter(v=>v.mode==='normal'||v.mode==='test').length} deckCount={files.length} wide={wide} history={()=>push({kind:'visits'})} studyStats={studyStats}
                            prefs={prefs}
                            setPrefs={setPrefs}
                            onToast={showToast}
                            onOpenDashboard={() => push({ kind: 'learningDashboard' })}
                            onOpenPersonalize={() => push({ kind: 'personalize' })}
                            onOpenModel={() => push({ kind: 'model' })}
                            onOpenData={() => push({ kind: 'data' })}
                            onOpenSettings={() => push({ kind: 'settings' })}
                          />
                        </div>
                      </div>

                      {/* 底部 Tab 栏（二级页面时隐藏；平板用左栏替代） */}
                      {!stack.length && !wide ? (
                        <TabBar active={tab} onChange={setTab} />
                      ) : null}

                      {(!stack.length || stack.at(-1).kind==='about') && <ReleaseNotice release={release}/>}
                      {editing&&<FolderEditor edit={editing} close={()=>edit(null)} folders={folders} setFolders={setFolders} toast={showToast}/>}
                      {/* 二级 / 三级页面 */}
                      {stack.map((page, i) => (
                        <div
                          key={i}
                          data-front={i===stack.length-1}
                          className={`absolute inset-0 ${
                            prefs.animations === false ? '' : 'page-push'
                          }`}
                          style={{ zIndex: 30 + i, visibility:i===stack.length-1||top?.kind==='duration'?'visible':'hidden' }}
                        >
                          {renderPage(page)}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

        </div>
      </main>
      <Toast message={tr(toast.message)} tone={toast.tone} visible={!!toast} className="fixed inset-x-0 bottom-6" />
    </div>
    </LanguageContext.Provider>
  )
}
