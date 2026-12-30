import {installRubberBand} from './lib/rubberBand.js'
import './lib/webview.js'
import {initLogs} from './lib/logger.js'
initLogs()
import { installFeedback } from './lib/motion.js'
import { SlowLoad } from './components/SlowLoad.jsx'
import React from 'react'
import { createRoot } from 'react-dom/client'
// Local unicode-range subsets are fetched only when the serif face is selected.
import '@fontsource/noto-serif-sc/400.css'
import './index.css'
import './themes.css'
import './reading.css'
import './mobile.css'
import App from './App.jsx'
import { loadLibrary } from './lib/storage.js'

if(window.Capacitor?.isNativePlatform?.())document.documentElement.classList.add('native')
installFeedback()
installRubberBand()
if(navigator.deviceMemory<=2 || navigator.hardwareConcurrency<=2) document.documentElement.classList.add('pq-low')
const root = createRoot(document.getElementById('root'))
root.render(<SlowLoad busy label="正在打开题库…"/>)
loadLibrary().then(store => {
  root.render(<React.StrictMode><App store={store} /></React.StrictMode>)
}).catch(() => { root.render(
  <p role="alert" className="p-4 c-text">无法打开本机题库，请检查浏览器存储权限或关闭其他页面后刷新。</p>
 )})
