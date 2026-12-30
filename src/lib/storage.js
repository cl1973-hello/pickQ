import {migrateLibrary} from './library.js'
import { gunzipSync, strFromU8 } from 'fflate'

const stores = ['decks', 'folders', 'records', 'starred', 'patches', 'meta']
export const byId = rows => Object.fromEntries(rows.map(row => [row.id, row]))

// Keep the fields used by navigation and statistics available before the
// first access to a question body. Each group inflates at most once.
const lazy=new WeakMap()
function deferred(summary,load){
  let ready=false
  function hydrate(target){
    if(!ready){
      Object.assign(target,load(),summary)
      ready=true
    }
  }
  const row=new Proxy({...summary},{
    get(target,key){
      if(!Reflect.has(target,key))hydrate(target)
      return Reflect.get(target,key)
    },
    ownKeys(target){hydrate(target);return Reflect.ownKeys(target)},
    getOwnPropertyDescriptor(target,key){
      if(!Reflect.has(target,key))hydrate(target)
      return Reflect.getOwnPropertyDescriptor(target,key)
    }
  })
  lazy.set(row,{summary,load})
  return row
}
export function decorate(q,extra){
  const src=lazy.get(q)
  return src?deferred({...src.summary,...extra},src.load):{...q,...extra}
}

// Only whole, changed decks are compressed. Keep small decks and legacy rows
// readable as plain objects. Answer history and edits stay independent.
export async function packDeck(deck) {
  if(deck.importedQuestions?.some(q=>lazy.has(q))){
    deck={...deck,importedQuestions:deck.importedQuestions.map(q=>lazy.has(q)?{...q}:q)}
  }
  // Intern shared page illustrations once per deck, before splitting chunks.
  const sources=new Map()
  if(deck.importedQuestions?.some(q=>q.images?.length)){
    const questions=deck.importedQuestions.map(q=>!q.images?.length?q:{...q,images:q.images.map(image=>{
      if(!sources.has(image.src))sources.set(image.src,sources.size)
      return {...image,src:sources.get(image.src)}
    })})
    const body={...deck,importedQuestions:questions}
    const images=[...sources.keys()]
    if(questions.length<=500)return packText({codec:'pickq-images-1',images,body})
    return {codec:'pickq-images-1',images,body:await packText(body)}
  }
  return packText(deck)
}
async function packText(deck) {
  if (deck.importedQuestions?.length > 500) {
    const { importedQuestions, ...header } = deck
    const chunks = []
    for (let i=0; i<importedQuestions.length; i+=500) {
      const part=importedQuestions.slice(i,i+500)
      const payload=await packText({importedQuestions:part})
      if(payload.codec==='pickq-gzip-1'){
        payload.index=part.map(({id,type,typeLabel,deckId,reordered,order})=>({id,type,typeLabel,deckId,reordered,order}))
      }
      chunks.push(payload)
    }
    return { codec:'pickq-parts-1', header, chunks }
  }
  if (typeof CompressionStream !== 'function' || typeof DecompressionStream !== 'function') return deck
  const blob = new Blob([JSON.stringify(deck)])
  if (blob.size < 8192) return deck
  try {
    const stream = blob.stream().pipeThrough(new CompressionStream('gzip'))
    const bytes = await new Response(stream).arrayBuffer()
    return bytes.byteLength < blob.size * 0.9 ? { codec: 'pickq-gzip-1', bytes } : deck
  } catch {
    // Storage must still work if native compression is unavailable.
    return deck
  }
}

export async function unpackDeck(value,onDemand=false) {
  if(value.codec==='pickq-images-1'){
    const deck=await unpackDeck(value.body,onDemand)
    return {...deck,importedQuestions:deck.importedQuestions.map(q=>{
      const inflate=()=>!q.images?.length?q:{...q,images:q.images.map(image=>({...image,src:value.images[image.src]}))}
      return lazy.has(q)?deferred(lazy.get(q).summary,inflate):inflate()
    })}
  }
  if (value.codec === 'pickq-parts-1') {
    const importedQuestions = []
    for(const chunk of value.chunks){
      if(onDemand&&chunk.index&&chunk.codec==='pickq-gzip-1'){
        let rows
        chunk.index.forEach((summary,i)=>importedQuestions.push(deferred(summary,()=>{
          rows??=JSON.parse(strFromU8(gunzipSync(new Uint8Array(chunk.bytes)))).importedQuestions
          return rows[i]
        })))
      }else importedQuestions.push(...(await unpackDeck(chunk)).importedQuestions)
    }
    return {...value.header,importedQuestions}
  }
  if (value.codec !== 'pickq-gzip-1') return value
  if (typeof DecompressionStream !== 'function') {
    return unpackDeck(JSON.parse(strFromU8(gunzipSync(new Uint8Array(value.bytes)))))
  }
  const stream = new Blob([value.bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return unpackDeck(await new Response(stream).json())
}

function finished(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error)
  })
}

export async function loadLibrary() {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('pickq-library', 2)
    open.onupgradeneeded = () => stores.forEach(name => {
      if (!open.result.objectStoreNames.contains(name)) open.result.createObjectStore(name)
    })
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('请关闭其他 pickQ 页面后重试'))
  })
  db.onversionchange = () => db.close()
  const tx = db.transaction(stores)
  const reads = stores.map(name => {
    const store = tx.objectStore(name)
    return [name, store.getAllKeys(), store.getAll()]
  })
  await finished(tx)
  let previous = {}
  for (const [name, keys, values] of reads) {
    previous[name] = Object.fromEntries(keys.result.map((k, i) => [k, values.result[i]]))
  }
  for (const id of Object.keys(previous.decks)) {
    previous.decks[id] = await unpackDeck(previous.decks[id],true)
  }
  const snapshots=new WeakMap()
  if(previous.meta.history){
    for(const report of previous.meta.history){
      if(!report.detail)continue
      snapshots.set(report,report.detail)
      report.rows=(await unpackDeck(report.detail,true)).importedQuestions
      delete report.detail
    }
  }
  let queue = Promise.resolve()
  let failure
  async function save(changes) {
    const names = Object.keys(changes).filter(name => changes[name] !== previous[name])
    if (!names.length) return
    // Await compression before opening a transaction so it cannot auto-commit.
    const packed = new Map()
    if (names.includes('decks')) {
      for (const [id, deck] of Object.entries(changes.decks)) {
        if (deck !== previous.decks[id]) packed.set(id, await packDeck(deck))
      }
    }
    const history=[]
    if(names.includes('meta')&&changes.meta.history!==previous.meta.history){
      for(const report of changes.meta.history||[]){
        const {rows,...header}=report
        if(!snapshots.has(report))snapshots.set(report,await packDeck({importedQuestions:rows}))
        history.push({...header,detail:snapshots.get(report)})
      }
    }
    const tx = db.transaction(names, 'readwrite')
    const done = finished(tx)
    try {
    for (const name of names) {
      const store = tx.objectStore(name)
      const before = previous[name], after = changes[name]
      for (const k of Object.keys(before)) if (!Object.hasOwn(after,k)) store.delete(k)
      for (const [k, value] of Object.entries(after)) {
        if (before[k] !== value) store.put(name==='decks'?packed.get(k):name==='meta'&&k==='history'?history:value,k)
      }
    }
    } catch(error) {
      try {tx.abort()} catch {}
      await done.catch(()=>{})
      throw error
    }
    await done
    previous = { ...previous, ...changes }
  }
  let revision = 0
  function persist(changes) {
    revision++
    const job = queue.then(() => save(changes))
    queue = job.then(() => { failure = null }, err => { failure = err })
    return job
  }
  await persist(migrateLibrary(previous))
  if (!previous.meta.initialized) {
    let legacy
    try { legacy = JSON.parse(localStorage.getItem('pickq-question-patches')) } catch {}
    await persist({ patches: legacy || {}, meta: { initialized: true } })
    try { localStorage.removeItem('pickq-question-patches') } catch {}
  }
  return {
    get state() { return previous },
    get revision() { return revision },
    persist,
    async ready() { await queue; if (failure) throw failure },
    close() { queue.finally(() => db.close()) }
  }
}