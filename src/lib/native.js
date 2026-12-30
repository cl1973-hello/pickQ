import {Capacitor,registerPlugin} from '@capacitor/core'
export const android=Capacitor.getPlatform()==='android'
export const native=registerPlugin('PickQNative')

// A cancelled caller can leave an in-flight native task. Queue new work behind its cleanup.
let idle=Promise.resolve()
function recognize(src,signal) {
  const task=idle.then(async()=>{
    signal?.throwIfAborted()
    return (await native.ocrImage({src})).text
  })
  idle=task.then(()=>{},()=>{})
  return task
}
export async function offlineReader() {
  if (!android) return null
  try {
    if ((await native.hasNativeOcr()).available) return recognize
  } catch { /* An older Android host can still import text. */ }
  return null
}
