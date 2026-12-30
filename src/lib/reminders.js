export const isAndroid = () => window.Capacitor?.getPlatform?.() === 'android'
const id = 21073
let queue = Promise.resolve()
export async function permit() {
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  return (await LocalNotifications.requestPermissions()).display === 'granted'
}
export function syncReminder(prefs) {
  queue = queue
    .catch(() => {})
    .then(async () => {
      const { LocalNotifications: n } = await import('@capacitor/local-notifications')
      await n.cancel({ notifications: [{ id }] })
      if (!prefs.notifyEnabled || !prefs.remindEnabled || (await n.checkPermissions()).display !== 'granted')
        return
      const [hour, minute] = prefs.remindTime.split(':').map(Number)
      const channelId = prefs.notifySound ? 'daily-sound' : 'daily-quiet'
      await n.createChannel({
        id: channelId,
        name: prefs.notifySound ? '每日复习' : '每日复习（静音）',
        importance: prefs.notifySound ? 4 : 2,
        vibration: !!prefs.notifySound,
      })
      await n.schedule({
        notifications: [
          {
            id,
            channelId,
            title: 'pick Q',
            body: '复习时间到！！！',
            schedule: { on: { hour, minute }, allowWhileIdle: true },
          },
        ],
      })
    })
  return queue
}

export const isoDay = (key) =>
  key
    .split('-')
    .map((v) => v.padStart(2, '0'))
    .join('-')
export function sprintDecks(files) {
  const seen = new Set()
  return files.filter(deck => {
    if (!deck.id || !deck.importedQuestions?.length || seen.has(deck.id)) return false
    seen.add(deck.id)
    return true
  })
}

export function sprintOptions(files, folders = [], plans = {}, tr = s => s) {
  const names = new Map(folders.map(f => [f.id, f.name]))
  const counts = new Map()
  const rows = sprintDecks(files).map(deck => {
    const name = deck.name.trim().replace(/\.[a-zA-Z0-9]+$/, '').trim() || tr('未命名题库')
    const key = name.normalize('NFKC').toLowerCase()
    counts.set(key, (counts.get(key) || 0) + 1)
    return {deck, name, key}
  })
  const used = new Set()
  return rows.map(({deck, name, key}) => {
    const folder = names.get(deck.folderId) || tr('默认')
    const count = deck.importedQuestions.length
    const base = counts.get(key) > 1 ? name+'（'+folder+' · '+count+' '+tr('题')+'）' : name
    const status = plans[deck.id] ? ' · '+tr('冲刺中') : ''
    let label = base, number = 1
    while (used.has(label) || used.has(label+status)) label = base+' #'+(++number)
    used.add(label)
    used.add(label+status)
    return {deck, label, choice: [deck.id, label+status]}
  })
}

const sprintTypes = new Set(['daily','count','delay','goal'])
export function clearSprintMail(inbox, deckId) {
  return inbox.filter(m => m.deckId !== deckId || !sprintTypes.has(m.type))
}

export function sprintInbox(previous, plans, decks, records, day) {
  const today = isoDay(day)
  const inbox = previous.filter((v) => !sprintTypes.has(v.type) || v.day !== day || v.deleted)
  const index = new Map(previous.map((v) => [v.id, v]))
  for (const deck of sprintDecks(decks)) {
    const plan = plans[deck.id]
    if (!plan?.date || !(+plan.minutes > 0)) continue
    const left = Math.round((Date.parse(plan.date) - Date.parse(today)) / 86400000)
    if (!(left >= 0)) continue
    let pending = 0,
      done = 0,
      seconds = 0,
      timed = 0
    for (const q of deck.importedQuestions) {
      const r = records[q.id]
      if (!r?.status) pending++
      if (r?.days?.[day] && Object.keys(r.days).length === 1) done++
      if (r?.elapsed) {
        seconds += r.elapsed / 1000
        timed++
      }
    }
    const avg = timed ? seconds / timed : 45
    const quota = Math.ceil((pending + done) / Math.max(1, left))
    const required = Math.ceil((Math.max(0, quota - done) * avg) / 60)
    function add(type, title, body) {
      const id = deck.id + '|' + day + '|' + type,
        old = index.get(id)
      if (old?.deleted) return
      inbox.unshift({
        id,
        day,
        deckId: deck.id,
        name: deck.name,
        type,
        title,
        body,
        done,
        quota,
        read: old?.read || false,
      })
    }
    add(
      'daily',
      '每日冲刺简报',
      quota
        ? '今天建议完成 ' + quota + ' 道新题，约 ' + Math.ceil((quota * avg) / 60) + ' 分钟。'
        : '新题已完成，今天可以复习错题。',
    )
    if ([7, 3, 1, 0].includes(left))
      add('count', '考试提醒', left ? '距离考试还有 ' + left + ' 天。' : '今天考试，祝你发挥顺利！')
    if (required > plan.minutes)
      add(
        'delay',
        '进度提醒',
        '剩余新题预计需要 ' + required + ' 分钟，比计划多 ' + (required - plan.minutes) + ' 分钟。',
      )
    if (quota && done >= quota) add('goal', '今日目标达成', '已完成 ' + done + ' 道新题，记得休息一下。')
  }
  const next = inbox.filter((v) => !v.deleted || v.day === day)
  return JSON.stringify(next) === JSON.stringify(previous) ? previous : next
}
