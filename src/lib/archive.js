import { shortName,MAX_DECK_QUESTIONS } from './review.js'
import { zipSync } from 'fflate'
import { exportBlob } from './export.js'
import { ancestry, orderedFolders } from './library.js'

export const virtualFolder = id => ['fd-wrong','fd-vague','fd-star'].includes(id)

export function collectionRoot(folders,id){
  const root=folders?.length?ancestry(folders,id)[0]?.id:id
  return virtualFolder(root)?root:null
}

function updateDeck(file, questions) {
  return { ...file, importedQuestions: questions, qCount: questions.length,
    snippet: questions.slice(0,2).map(q => q.stem).join('、'),
    size: (new Blob([JSON.stringify(questions)]).size / 1024).toFixed(1) + ' KB',
    updated: new Date().toLocaleDateString() }
}

// Keep the order and remaining time for unaffected questions in paused tests.
export function trimExams(saved, decks) {
  const valid = new Map(decks.map(d=>[d.id,d]))
  const result = {}
  for (const [id, exam] of Object.entries(saved)) {
    const deck = valid.get(id)
    if (!deck) continue
    const keep = new Set(exam.combined?decks.flatMap(d=>d.importedQuestions.map(q=>q.id)):deck.importedQuestions.map(q=>q.id))
    const ids = exam.ids.filter(k=>keep.has(k))
    if (!ids.length) continue
    if (ids.length===exam.ids.length) { result[id]=exam; continue }
    const draft = {...exam.draft}
    draft.index=Math.min(ids.length-1,exam.ids.slice(0,draft.index).filter(k=>keep.has(k)).length)
    for (const field of ['attempts','fillText','open','noteOpen','selfRating']) {
      draft[field]=Object.fromEntries(Object.entries(draft[field] || {}).filter(([k])=>keep.has(k)))
    }
    result[id]={...exam,ids,draft,done:undefined}
  }
  return result
}

export function deleteQuestions(state, ids) {
  const decks=[]
  const positions={...state.positions}
  const records={...state.records}, starred={...state.starred}, patches={...state.patches}
  let count=0
  for (const file of state.decks) {
    const kept=file.importedQuestions.filter(q=>!ids.has(q.id))
    if (kept.length===file.importedQuestions.length) { decks.push(file); continue }
    count+=file.importedQuestions.length-kept.length
    if (kept.length) decks.push(updateDeck(file,kept))
    if (!kept.length || ids.has(positions[file.id])) delete positions[file.id]
  }
  if (!count) throw new Error('没有可删除的题目')
  for (const id of ids) {
    delete records[id]
    delete starred[id]
    delete patches[id]
  }
  const lastDeckId=decks.some(d=>d.id===state.lastDeckId)?state.lastDeckId:''
  return {decks,positions,records,starred,patches,lastDeckId,count}
}

export function moveQuestions(state, sourceId, target, ids) {
  const { decks, lastDeckId } = state
  if (!target || sourceId === target.id || !ids.size) throw new Error('请选择其他目标文件夹')
  const records = { ...state.records }, starred = { ...state.starred }, positions = { ...state.positions }
  const fromTag=collectionRoot(state.folders,sourceId)
  const toTag=collectionRoot(state.folders,target.id)
  const grouped=toTag && toTag!==target.id
  const moving = []
  const remaining = []
  let count = 0
  for (const file of decks) {
    const kept = []
    for (const q of file.importedQuestions) {
      if (!ids.has(q.id) || (!fromTag && file.folderId === target.id)) {
        kept.push(q)
        continue
      }
      count++
      // Smart folders change membership only. Never fabricate a graded attempt.
      if (fromTag && fromTag!==toTag) {
        if(fromTag==='fd-star')delete starred[q.id]
        else records[q.id]={...records[q.id],book:null}
      }
      if (toTag==='fd-star')starred[q.id]=true
      else if(toTag)records[q.id]={...records[q.id],book:toTag.slice(3)}
      if (grouped||records[q.id]?.groups) {
        const groups={...records[q.id]?.groups}
        if(fromTag)delete groups[fromTag]
        if(toTag)delete groups[toTag]
        if(grouped)groups[toTag]=target.id
        records[q.id]={...records[q.id],groups}
      }
      if (toTag || file.folderId === target.id) kept.push(q)
      else moving.push(q)
    }
    if (kept.length === file.importedQuestions.length) remaining.push(file)
    else {
      if (kept.length) remaining.push(updateDeck(file, kept))
      if (!kept.some(q => q.id === positions[file.id])) delete positions[file.id]
    }
  }
  if (!count) throw new Error('所选题目已在此文件夹')
  let resume = lastDeckId
  let splitCount=0
  if(moving.length){
    const current=positions[lastDeckId]||state.positions[lastDeckId]
    const anchor=moving.find(q=>q.id===current)||moving[0]
    const follow=anchor.id===current||(resume&&!remaining.some(f=>f.id===resume))
    const additions=[]
    let offset=0
    while(offset<moving.length){
      const index=remaining.findIndex(f=>f.folderId===target.id&&(target.depth>=2||f.migrated)&&f.importedQuestions.length<MAX_DECK_QUESTIONS)
      const dest=remaining[index]||{id:'f-'+crypto.randomUUID(),name:shortName(target.name)+(moving.length>MAX_DECK_QUESTIONS||splitCount?' ('+(splitCount+1)+')':''),folderId:target.id,created:Date.now(),format:'题库',keywords:['迁移'],migrated:true,importedQuestions:[]}
      const chunk=moving.slice(offset,offset+MAX_DECK_QUESTIONS-dest.importedQuestions.length)
      const updated=updateDeck(dest,[...dest.importedQuestions,...chunk.map(q=>({...q,deckId:dest.id}))])
      if(index<0)additions.push(updated)
      else remaining[index]=updated
      if(follow&&chunk.includes(anchor)){resume=dest.id;positions[resume]=anchor.id}
      offset+=chunk.length
      splitCount++
    }
    remaining.unshift(...additions)
  }
  return {decks:remaining,records,starred,positions,lastDeckId:resume,count,splitCount:splitCount>1?splitCount:0}
}

function safeName(value) {
  const name = value.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().slice(0,72).replace(/[. ]+$/g,'')
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? '_' + name : name || '未命名'
}

export async function archiveBlob(folders, files, folderItems, kind) {
  const entries = Object.create(null)
  const paths = new Map()
  const used = new Set()
  function unique(base, suffix) {
    let path = base + suffix
    for (let n = 2; used.has(path.toLowerCase()); n++) path = base + ' (' + n + ')' + suffix
    used.add(path.toLowerCase())
    return path
  }
  for (const f of orderedFolders(folders)) {
    const path = unique((paths.get(f.parentId) || 'pickQ/') + safeName(f.name), '/')
    paths.set(f.id, path)
    entries[path] = new Uint8Array()
    const targets = collectionRoot(folders,f.id)
      ? [{ name: f.name, importedQuestions: folderItems(f.id) }]
      : files.filter(file => file.folderId === f.id)
    for (const file of targets) {
      if (!file.importedQuestions.length) continue
      const blob = await exportBlob([file], kind)
      const name = unique(path + safeName(file.name.replace(/\.(docx|txt|pdf|md|json)$/i,'')), '.' + kind)
      entries[name] = new Uint8Array(await blob.arrayBuffer())
    }
  }
  return new Blob([zipSync(entries, { level: kind === 'txt' ? 6 : 0 })], { type: 'application/zip' })
}
