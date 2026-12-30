export const subjects = { general: '通用', health_econ: '卫生经济学', labor_rel: '劳动关系学' }
export function subjectOf(s) {
  if (
    /卫生经济|成本[-－—]?效[果用]|QALY|DALY|ICER|卫生服务需求|价格弹性|\b(?:DRG|DIP)\b|按病种付费|道德风险|逆向选择|卫生总费用|卫生筹资|质量调整生命年/i.test(
      s,
    )
  )
    return 'health_econ'
  if (
    /劳动关系|集体协商|集体合同|劳动合同|三方机制|工会法|劳动争议|调解仲裁|经济补偿金|竞业限制|最低工资|劳务派遣/.test(
      s,
    )
  )
    return 'labor_rel'
  return 'general'
}
export const initialFilters = { type: '', subject: '', folder: '', order: 'recent' }
export function filterRows(rows, filter, query, records, stars, folders, folderItems) {
  const term = query.trim().toLowerCase()
  const ids = filter.folder ? new Set(folderItems(filter.folder).map((q) => q.id)) : null
  const hits = rows.filter((q) => {
    if ((ids && !ids.has(q.id)) || (filter.type && q.type !== filter.type)) return false
    if (
      (filter.star && !stars[q.id]) ||
      (filter.wrong && records[q.id]?.book !== 'wrong') ||
      (filter.risk && !records[q.id]?.isVulnerable)
    )
      return false
    if (filter.flag && !(q.needReview || q.needs_review || q.ungradable)) return false
    if (
      filter.subject &&
      filter.subject !== (q.subject || subjectOf([q.stem, q.chapter, q.explanation].join(' ')))
    )
      return false
    return (
      !term ||
      [q.stem, q.note, q.explanation, q.model, q.deckName, q.chapter, ...(q.options || []).map((o) => o.text)]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  })
  return filter.order === 'name'
    ? hits.sort((a, b) => a.stem.localeCompare(b.stem, 'zh-CN'))
    : filter.order === 'old'
      ? hits.reverse()
      : hits
}

export const MAX_FOLDER_DEPTH = 2
export function ancestry(folders, id) {
  const nodes = []
  while (id) {
    const node = folders.find((f) => f.id === id)
    if (!node || nodes.includes(node) || nodes.length === MAX_FOLDER_DEPTH)
      throw Error('目录结构异常，请检查父目录')
    nodes.unshift(node)
    id = node.parentId
  }
  return nodes
}
export function canCreateSubfolder(folders, id) {
  return !id || ancestry(folders, id).length < MAX_FOLDER_DEPTH
}
export function newFolder(folders, parentId, name) {
  if (!canCreateSubfolder(folders, parentId)) throw Error('此目录下不能再新建子文件夹')
  const value = name.trim()
  if (!value || [...value].length > 10) throw Error('请输入 1 至 10 个字符')
  if (folders.some((f) => f.parentId === parentId && f.name === value)) throw Error('该文件夹已重复')
  return {
    id: 'fd-' + crypto.randomUUID(),
    name: value,
    kind: 'custom',
    parentId,
    depth: ancestry(folders, parentId).length + 1,
  }
}
export const PINNED_ROOT_IDS = ['fd-vague', 'fd-wrong', 'fd-default']
const systemRoots = [...PINNED_ROOT_IDS, 'fd-star']
export const canDeleteRoot = (folder) =>
  folder && !folder.parentId && folder.kind === 'custom' && !systemRoots.includes(folder.id)

export function orderedFolders(folders) {
  const byParent = new Map()
  for (const folder of folders) {
    const key = folder.parentId || null
    if (!byParent.has(key)) byParent.set(key, [])
    byParent.get(key).push(folder)
  }
  const rank = (id) => (systemRoots.includes(id) ? systemRoots.indexOf(id) : systemRoots.length)
  byParent.get(null)?.sort((a, b) => rank(a.id) - rank(b.id))
  const visit = (key, depth) =>
    depth > MAX_FOLDER_DEPTH
      ? []
      : (byParent.get(key) || []).flatMap((f) => [
          f.depth === depth ? f : { ...f, depth },
          ...visit(f.id, depth + 1),
        ])
  const list = visit(null, 1)
  if (list.length !== folders.length) throw Error('目录结构异常')
  return list
}

// Preserve IDs and owning roots. Existing second-level names take precedence.
export function migrateLibrary({ folders, decks }) {
  const old = Object.values(folders)
  const names = new Map()
  function unique(parent, name) {
    if (!names.has(parent)) names.set(parent, new Set())
    const used = names.get(parent)
    let value = name,
      i = 1
    while (used.has(value)) {
      const suffix = '·' + ++i
      value = [...name].slice(0, 10 - suffix.length).join('') + suffix
    }
    used.add(value)
    return value
  }
  const moves = [],
    kept = []
  for (const f of old) {
    if (f.id === 'fd-custom') continue
    let root = f
    const seen = new Set()
    while (root.parentId && root.parentId !== 'fd-custom') {
      if (seen.has(root.id) || !Object.hasOwn(folders, root.parentId)) throw Error('目录结构异常')
      if (seen.size >= 2) throw Error('目录结构异常')
      seen.add(root.id)
      root = folders[root.parentId]
    }
    const parentId = root.id === f.id ? null : root.id
    if ((f.parentId ?? null) === parentId) {
      unique(parentId, f.name)
      kept.push(f)
    } else moves.push({ ...f, parentId, kind: 'custom' })
  }
  if (
    !moves.length &&
    !folders['fd-custom'] &&
    old.every((f) => f.depth == null || f.depth === (f.parentId ? 2 : 1))
  )
    return { folders, decks }
  for (const f of moves) kept.push({ ...f, name: unique(f.parentId, f.name) })
  return {
    folders: Object.fromEntries(orderedFolders(kept).map((f) => [f.id, f])),
    decks: Object.fromEntries(
      Object.entries(decks).map(([id, d]) => [
        id,
        d.folderId === 'fd-custom' ? { ...d, folderId: 'fd-default' } : d,
      ]),
    ),
  }
}

export function deletionScope(folders, decks, { folderId, deckIds = [] }) {
  const folderIds = new Set()
  if (folderId) {
    const f = folders.find((v) => v.id === folderId)
    if (!f || systemRoots.includes(folderId) || (!f.parentId && !canDeleteRoot(f)))
      throw Error('系统文件夹不可删除')
    folderIds.add(folderId)
    for (const id of folderIds)
      for (const child of folders)
        if (child.parentId === id) {
          if (systemRoots.includes(child.id)) throw Error('系统文件夹不可删除')
          folderIds.add(child.id)
        }
  }
  const selected = new Set(deckIds)
  const removed = decks.filter((d) => folderIds.has(d.folderId) || selected.has(d.id))
  if (!folderId && !removed.length) throw Error('请选择题库')
  return {
    folderIds,
    ids: new Set(removed.map((d) => d.id)),
    questions: new Set(removed.flatMap((d) => d.importedQuestions.map((q) => q.id))),
  }
}

export function deleteLibraryItems(state, target) {
  const { folders, decks, meta } = state
  const { folderIds, ids, questions } = deletionScope(folders, decks, target)
  const gone = (id) => ids.has(id) || folderIds.has(id)
  const filter = (map = {}, keep) => Object.fromEntries(Object.entries(map).filter(([id, v]) => keep(id, v)))
  const cleaned = (map) => filter(map, (k) => !questions.has(k))
  const records = cleaned(state.records)
  for (const [key, r] of Object.entries(records)) {
    if (r.groups && Object.values(r.groups).some(gone))
      records[key] = { ...r, groups: filter(r.groups, (_, id) => !gone(id)) }
  }
  const drafts = (map) => filter(map, (id, v) => !gone(id) && !v.ids.some((k) => questions.has(k)))
  const last = meta.lastTest
  return {
    folders: folders.filter((f) => !folderIds.has(f.id)),
    decks: decks.filter((d) => !ids.has(d.id)),
    records,
    starred: cleaned(state.starred),
    patches: cleaned(state.patches),
    meta: {
      ...meta,
      practiceDrafts: drafts(meta.practiceDrafts),
      savedExams: drafts(meta.savedExams),
      plans: filter(meta.plans, (k) => !gone(k)),
      readingPositions: filter(meta.readingPositions, (k) => !gone(k)),
      positions: filter(meta.positions, (k, v) => !gone(k.replace(/^read:/, '')) && !questions.has(v)),
      lastDeckId: gone(meta.lastDeckId) ? '' : meta.lastDeckId,
      practiceId: gone(meta.practiceId) ? '' : meta.practiceId,
      lastTest: last && (gone(last.deckId) || last.unanswered?.some((k) => questions.has(k))) ? null : last,
      inbox: (meta.inbox || []).filter((v) => !gone(v.deckId)),
      visits: (meta.visits || []).filter((v) => !gone(v.deckId)),
      history: (meta.history || []).filter(
        (v) => !gone(v.deckId) && !v.rows.some((q) => gone(q.deckId) || questions.has(q.id)),
      ),
    },
  }
}

export function removeRoot(folders, decks, id) {
  if (!canDeleteRoot(folders.find((f) => f.id === id))) throw Error('系统文件夹不可删除')
  const { folderIds, ids } = deletionScope(folders, decks, { folderId: id })
  return { folders: folders.filter((f) => !folderIds.has(f.id)), decks: decks.filter((d) => !ids.has(d.id)) }
}

export function destinations(folders) {
  return orderedFolders(folders).flatMap((f) => {
    const chain = ancestry(folders, f.id)
    return ['fd-vague', 'fd-wrong', 'fd-star'].includes(chain[0].id)
      ? []
      : [{ ...f, path: chain.map((a) => a.name).join(' / ') }]
  })
}

export function folderParents(folders, child) {
  return folders.filter(
    (f) =>
      !f.parentId &&
      f.id !== child.parentId &&
      f.id !== child.id &&
      (f.id === 'fd-default' || canDeleteRoot(f)),
  )
}
export function moveFolder(folders, id, parentId) {
  const folder = folders.find((f) => f.id === id)
  if (!folder?.parentId || !folderParents(folders, folder).some((f) => f.id === parentId))
    throw Error('请选择其他普通一级文件夹')
  if (folders.some((f) => f.parentId === parentId && f.name.trim() === folder.name.trim()))
    throw Error('目标目录下存在同名文件夹，请先重命名')
  return orderedFolders(folders.map((f) => (f === folder ? { ...f, parentId, depth: 2 } : f)))
}
