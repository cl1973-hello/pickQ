export function isNewer(tag, current) {
  const parts = value => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value)?.slice(1).map(Number)
  const a=parts(tag), b=parts(current)
  if (!a || !b) return false
  const i=a.findIndex((n,j)=>n!==b[j])
  return i>=0 && a[i]>b[i]
}

export const repo = import.meta.env?.VITE_GITHUB_REPO?.trim() || 'cl1973-hello/pickQ'
export const repoUrl = 'https://github.com/' + repo
export const apiUrl = 'https://api.github.com/repos/' + repo
export async function latestRelease() {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) throw new Error('请先配置 GitHub 仓库')
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),8000)
  try {
    const result=await fetch(apiUrl+'/releases/latest',{signal:controller.signal, cache:'no-cache'})
    // A public repository without a published release returns 404.
    if (result.status === 404) return null
    if (!result.ok) throw new Error()
    const data=await result.json()
    if (data.prerelease || data.draft || !/^v?\d+\.\d+\.\d+$/.test(data.tag_name)) throw new Error()
    return data.tag_name
  } finally { clearTimeout(timeout) }
}
