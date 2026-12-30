import { useI18n } from '../lib/i18n.js'
import {logEvent} from '../lib/logger.js'
import {saveFile} from '../lib/saveFile.js'
import {useState,useMemo} from 'react'
import {decodeBackup,encodeBackup,usage} from '../lib/backup.js'
import {Modal} from './ui.jsx'
export default function Backup({store,prefs,toast}){
  const tr = useI18n()
  const [preview,set]=useState(null),[include,toggle]=useState(false),[busy,wait]=useState(false)
  const [error,fail]=useState('')
  const usageRows=useMemo(()=>usage(store.state),[store.revision])
  async function run(fn){
    wait(true);fail('')
    try{await store.ready();await fn()}catch(e){logEvent("storage","备份操作失败",{},"error");fail(e.message||'请检查文件格式及可用空间')}
    finally{wait(false)}
  }
  async function download(){
    const blob=await encodeBackup(store.state,include?prefs:null)
    const name='pickQ-'+new Date().toISOString().slice(0,10)+'.pickq'
    await saveFile(blob,name)
    logEvent("storage","备份完成")
  }
  async function restore(){
    const old=localStorage.getItem('pickq-prefs')
    try{
      localStorage.setItem('pickq-prefs',JSON.stringify({...prefs,...preview.prefs}))
      await store.persist(preview.state)
      logEvent("storage","恢复完成")
    }catch(e){
      if(old==null)localStorage.removeItem('pickq-prefs')
      else localStorage.setItem('pickq-prefs',old)
      set(null)
      throw Error('恢复失败，已回滚，请检查剩余存储空间')
    }
    location.reload()
  }
  return <section className="pq-card grid gap-3 mb-3 t-sub">
    <b>{tr("完整备份 · .pickq")}</b>
    <p className="t-label c-text-3">{tr("含题库、配图、笔记、收藏、进度和测试记录。不含 API Key。文件未加密，请妥善保管。")}</p>
    <label><input type="checkbox" checked={include} onChange={e=>toggle(e.target.checked)}/> {tr("同时备份个性化设置")}</label>
    <button disabled={busy} className="pq-primary" onClick={()=>run(download)}>{tr("创建本地备份")}</button>
    <label className="text-center c-accent py-1">{tr("查看备份内容 / 从备份恢复")}
      <input hidden disabled={busy} type="file" accept=".pickq" onChange={e=>{
        const file=e.target.files[0];e.target.value=''
        if(file)run(async()=>set(await decodeBackup(file,store.state)))
      }}/></label>
    {error&&<p className="c-bad" role="alert">{error}</p>}
    <p className="t-label c-text-3">{tr("本机内容估算（压缩前）")}</p>
    <div className="flex justify-between t-label">{usageRows.map(([name,n])=><span key={name}>{name} {(n/1048576).toFixed(2)} MB</span>)}</div>
    <Modal open={!!preview} onClose={()=>!busy&&set(null)} title={tr("备份内容")}>
      {preview&&<div className="grid gap-3 mt-4">
        <span>{new Date(preview.created).toLocaleString()} · {preview.count} {tr("题 ·")} {preview.state.meta.history?.length||0} {tr("次测试")}</span>
        <div className="max-h-36 overflow-auto">{Object.values(preview.state.decks).map(d=><p key={d.id}>{d.name} · {d.qCount} {tr("题")}</p>)}</div>
        <p>{tr("同名或同编号题库")} {preview.duplicates} 个 · {Object.keys(preview.prefs).length?tr("含偏好设置"):tr("保留本机偏好")}</p>
        <p className="c-bad">{tr("确认后将替换全部本机题库和学习记录。请先备份当前数据。")}</p>
        <button className="pq-primary" disabled={busy} onClick={()=>run(restore)}>{tr("确认替换并恢复")}</button>
        <button disabled={busy} onClick={()=>set(null)}>{tr("取消")}</button>
      </div>}
    </Modal>
  </section>
}
