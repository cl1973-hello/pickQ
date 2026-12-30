import { useEffect,useState,useRef } from 'react'
import { Modal } from './ui.jsx'
import { appInfo } from '../data.js'
import { latestRelease,isNewer,repo } from '../lib/releases.js'

export function useRelease() {
  const [latest,setLatest]=useState('')
  const [pending,setPending]=useState('')
  const [checking,setChecking]=useState(false)
  const [error,setError]=useState('')
  const manual=useRef(null)
  useEffect(()=>{
    if (!repo) return
    const key='pickq-release:'+repo
    let busy=false, disposed=false
    const check=async (manual=false)=>{
      if (busy) return
      let cached
      try { cached=JSON.parse(localStorage.getItem(key)) } catch {}
      if (!manual && cached?.time>Date.now()-6*3600000) {
        setLatest(cached.tag)
        return
      }
      busy=true
      setChecking(true)
      try {
        const tag=await latestRelease()
        if (disposed) return
        setLatest(tag)
        setError('')
        try {localStorage.setItem(key,JSON.stringify({tag,time:Date.now()}))} catch {}
        if (tag && isNewer(tag,appInfo.version)) setPending(tag)
      } catch {
        if (manual) setError('暂时无法获取发布信息，请检查网络及仓库设置')
      } finally {busy=false;setChecking(false)}
    }
    const auto=()=>{if(!document.hidden) check()}
    manual.current=()=>check(true)
    auto()
    const timer=setInterval(auto,6*3600000)
    window.addEventListener('focus',auto)
    return ()=>{disposed=true;clearInterval(timer);window.removeEventListener('focus',auto);manual.current=null}
  },[])
  return {latest,pending,checking,error,close:()=>setPending(''),
    checkUpdate:()=>repo?manual.current?.():setError('请先配置 GitHub 仓库 VITE_GITHUB_REPO')}
}

export function ReleaseNotice({ release }) {
  const {pending,close}=release
  return <Modal open={!!pending} title={'发现新版本 '+pending} subtitle={'当前版本 v'+appInfo.version+' · 前往 GitHub 查看更新说明并下载'} onClose={close}>
    <div className="flex gap-3 mt-4 text-center t-sub">
      <button className="flex-1 py-3 border c-line rounded-xl" onClick={close}>稍后再说</button>
      <a className="flex-1 py-3 c-accent-solid rounded-xl" href={'https://github.com/'+repo+'/releases/tag/'+pending} target="_blank" rel="noreferrer" onClick={close}>前往更新</a>
    </div>
  </Modal>
}
