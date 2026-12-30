let playNative, resuming, generation = 0
let context, sound = true, vibration = true, last = -Infinity
export function configureFeedback(prefs, nativeClick) {
  playNative=nativeClick
  const muted=!sound
  sound = prefs.keySound !== false
  if(!sound) generation++
  if(muted&&sound)unlockAudio()
  vibration = prefs.vibration !== false
}

export function unlockAudio() {
  if (!sound) return
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!context && Audio) context = new Audio()
    if (context?.state === 'suspended') {
      resuming ??= context.resume().catch(() => {}).finally(()=>{resuming=null})
      return resuming
    }
  } catch { /* Audio may be disabled by the host. */ }
}

export function haptic(ms = 8) {
  try { if (vibration) navigator.vibrate?.(ms) } catch {}
}

async function pulse(dial) {
  const now = performance.now()
  if (now - last < (dial ? 28 : 55)) return
  last = now
  haptic(dial ? 6 : 8)
  if (!sound) return
  const version=generation
  if(playNative && !dial){
    try { await playNative(); return } catch { /* Fall back to Web Audio. */ }
  }
  if(!sound || version!==generation)return
  const ready=unlockAudio()
  if(ready)await ready
  if(!sound || version!==generation || context?.state!=='running')return
  const t = context.currentTime
  const duration = dial ? .014 : .042
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(dial ? .22 : .26, t + .001)
  gain.gain.exponentialRampToValueAtTime(.0001, t + duration)
  gain.connect(context.destination)
  let source
  if (dial) {
    source = context.createBufferSource()
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    source.buffer = buffer
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 3250
    filter.Q.value = 2
    source.connect(filter).connect(gain)
  } else {
    source = context.createOscillator()
    source.frequency.setValueAtTime(1050, t)
    source.frequency.exponentialRampToValueAtTime(420, t + duration)
    source.connect(gain)
  }
  source.start(t)
  source.stop(t + duration)
}

export const playClick = () => pulse(false)
export const playDialTick = () => pulse(true)

