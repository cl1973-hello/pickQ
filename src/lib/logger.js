const key = 'pickq-logs-v1'
const messages = {
  import: ['解析完成', '解析失败', '解析取消'],
  storage: ['备份完成', '恢复完成', '备份操作失败', '保存失败'],
  ui: ['启动', '运行异常', '异步异常'],
  quiz: ['测试交卷', '普通交卷'],
  ai: ['接口响应', '请求失败'],
}
export function redact(text) {
  return String(text).replace(
    /(?:api[_ -]?key|authorization|token|bearer)["'\s:=]+(?:bearer\s+)?[^\s,;"]+|sk-[\w-]+/gi,
    '[已隐藏]',
  )
}
// Only event names and numeric measurements may cross the persistence boundary.
function safe(row) {
  if (!row || !Object.hasOwn(messages, row.module) || !messages[row.module].includes(row.message)) return null
  const meta = {}
  for (const name of ['ms', 'count', 'status', 'line'])
    if (Number.isFinite(row.meta?.[name])) meta[name] = row.meta[name]
  return {
    timestamp: Number.isSafeInteger(row.timestamp) ? row.timestamp : 0,
    level: ['info', 'warn', 'error'].includes(row.level) ? row.level : 'info',
    module: row.module,
    message: row.message,
    meta,
  }
}
function load() {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]')
      .slice(-500)
      .map(safe)
      .filter(Boolean)
  } catch {
    return []
  }
}
let rows = load()
const listeners = new Set()
export const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const logs = () => rows
function update(next) {
  rows = next
  try {
    localStorage.setItem(key, JSON.stringify(rows))
  } catch {}
  listeners.forEach((fn) => fn())
}
export function logEvent(module, message, meta = {}, level = 'info') {
  const row = safe({ timestamp: Date.now(), module, message, meta, level })
  if (row) update([...rows.slice(-499), row])
}
export const clearLogs = () => update([])
export function initLogs() {
  logEvent('ui', '启动')
  window.addEventListener('error', (e) => logEvent('ui', '运行异常', { line: e.lineno }, 'error'))
  window.addEventListener('unhandledrejection', () => logEvent('ui', '异步异常', {}, 'error'))
}
