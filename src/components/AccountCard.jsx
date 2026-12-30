import { useI18n } from '../lib/i18n.js'
import {useState,useEffect,useRef} from 'react'
import {Pencil,RefreshCw} from 'lucide-react'
import {Modal} from './ui.jsx'

export default function AccountCard({prefs,change,configure,toast}){
  const tr = useI18n()
  const [nickname,set]=useState(null),[balance,show]=useState('—'),[busy,wait]=useState(false)
  const [exit,ask]=useState(false)
  const active=useRef(null)
  const linked=prefs.apiProvider==='deepseek'&&prefs.apiBase==='https://api.deepseek.com/v1'&&!!prefs.apiKey
  useEffect(()=>{
    show('—')
    return ()=>active.current?.abort()
  },[prefs.apiKey,prefs.apiBase,prefs.apiProvider])
  async function sync(){
    if(!linked)return configure()
    const c=new AbortController()
    active.current=c
    const t=setTimeout(()=>c.abort(),12000)
    wait(true)
    try{
      const r=await fetch('https://api.deepseek.com/user/balance',{headers:{Authorization:'Bearer '+prefs.apiKey},redirect:'error',cache:'no-store',signal:c.signal})
      if(!r.ok)throw Error()
      const {balance_infos}=await r.json()
      if(!c.signal.aborted)show(balance_infos.map(b=>b.currency+' '+b.total_balance).join(' / ')||'—')
    }catch{if(active.current===c)toast('余额同步失败，请检查网络与 DeepSeek API Key')}
    finally{clearTimeout(t);wait(false)}
  }
  return <section className="pq-card grid gap-3 t-sub">
    <div className="flex justify-between items-center"><b className="t-body">{tr("我的信息")}</b>
      <button className="flex gap-2 items-center py-1" aria-label={tr("编辑昵称")} onClick={()=>set(prefs.nickname||'')}>{prefs.nickname||tr("设置昵称")}<Pencil size={14}/></button>
    </div>
    <button className="flex justify-between gap-2 items-center text-left" disabled={busy} onClick={sync}>
      {tr("DeepSeek 账号同步")}<span className="c-accent flex items-center gap-1">{linked?(busy?tr("同步中"):tr("同步余额")):tr("配置 API Key")}<RefreshCw size={14}/></span>
    </button>
    <div className="flex justify-between gap-3 items-center">{tr("账户余额")}<span className="tabular-nums">{balance}</span></div>
    {linked&&<button className="c-bad text-left" onClick={()=>ask(true)}>{tr("退出登录")}</button>}
    <Modal open={nickname!==null} title={tr("昵称")} onClose={()=>set(null)}>
      <input aria-label={tr("昵称")} value={nickname??''} maxLength={16} className="pq-input w-full mt-3" placeholder={tr("输入本机昵称")} onChange={e=>set(e.target.value)}/>
      <button className="pq-primary mt-3 w-full" onClick={()=>{change(p=>({...p,nickname:nickname.trim()}));set(null)}}>{tr("保存")}</button>
    </Modal>
    <Modal open={exit} title="断开 DeepSeek 连接？" subtitle="移除本机 DeepSeek API Key，保留题库、笔记和学习记录。" onClose={()=>ask(false)}>
      <div className="flex justify-between mt-5"><button onClick={()=>ask(false)}>{tr("取消")}</button>
      <button className="c-bad" onClick={()=>{change(p=>({...p,apiKey:''}));ask(false)}}>{tr("退出登录")}</button></div>
    </Modal>
  </section>
}
