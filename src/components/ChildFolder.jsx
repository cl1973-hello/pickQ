import { useI18n } from '../lib/i18n.js'
import { useState, useRef, useEffect } from 'react'
import { Folder, MoreHorizontal, ArrowRightLeft, Pencil, Trash2 } from 'lucide-react'
import { Sheet } from './ui.jsx'
import { DeleteDialog } from './DeckList.jsx'
import { folderParents } from '../lib/library.js'

export default function ChildFolder({ folder, folders, files, open, move, remove, edit, compact = false }) {
  const tr = useI18n()
  const [menu, set] = useState('')
  const [saving, lock] = useState(false)
  const press = useRef({}),
    held = useRef(false)
  const cancel = () => clearTimeout(press.current.timer)
  useEffect(() => cancel, [])
  const choices = folderParents(folders, folder)
  const direct = files.filter((d) => d.folderId === folder.id)
  const close = () => {
    if (!saving) set('')
  }
  async function transfer(id) {
    lock(true)
    try {
      if (await move(folder.id, id)) set('')
    } finally {
      lock(false)
    }
  }
  return (
    <div
      className={'flex items-center min-w-0 c-surface ' + (compact ? 'rounded-xl border c-line' : 'w-full')}
    >
      <button
        className="text-left select-none min-w-0 flex-1 flex gap-2 items-center px-3 py-2.5"
        style={{ WebkitTouchCallout: 'none' }}
        onPointerDown={(e) => {
          cancel()
          held.current = false
          if (!e.isPrimary || e.button !== 0) return
          press.current = {
            x: e.clientX,
            y: e.clientY,
            timer: setTimeout(() => {
              held.current = true
              set('actions')
            }, 480),
          }
        }}
        onPointerLeave={cancel}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerMove={(e) => {
          if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) cancel()
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          cancel()
          held.current = true
          set('actions')
        }}
        onClick={() => {
          if (held.current) {
            held.current = false
            return
          }
          open(folder.id)
        }}
      >
        <Folder size={16} className="c-accent shrink-0" />
        <span className="min-w-0">
          <span className="block truncate t-sub">{folder.name}</span>
          {!compact && (
            <span className="block t-label c-text-3">
              {direct.length} 个题库 · {direct.reduce((n, f) => n + f.qCount, 0)} {tr("题")}
            </span>
          )}
        </span>
      </button>
      <button
        className="pq-action-btn"
        aria-label={tr("文件夹操作")+' '+folder.name}
        onClick={() => set('actions')}
      >
        <MoreHorizontal size={18} />
      </button>
      <Sheet
        open={menu === 'actions' || menu === 'move'}
        onClose={close}
        title={menu === 'move' ? '迁移文件夹' : folder.name}
        subtitle={menu === 'move' ? '选择「' + folder.name + '」的新一级文件夹' : tr("文件夹操作")}
      >
        <div className="grid gap-2 t-sub">
          {menu === 'move' ? (
            <>
              {choices.length ? (
                choices.map((f) => (
                  <button
                    key={f.id}
                    disabled={saving}
                    className="pq-card text-left"
                    onClick={() => transfer(f.id)}
                  >
                    {f.name}
                  </button>
                ))
              ) : (
                <p className="c-text-2 py-3">请先在管理页新建其他一级文件夹</p>
              )}
              <button className="pq-card" disabled={saving} onClick={() => set('actions')}>
                {tr("取消")}
              </button>
            </>
          ) : (
            <>
              <button
                className="pq-card flex items-center gap-3"
                onClick={() => {
                  close()
                  edit({ folder, parent: folder.parentId })
                }}
              >
                <Pencil size={16} />
                {tr("重命名")}
              </button>
              <button className="pq-card flex items-center gap-3" onClick={() => set('move')}>
                <ArrowRightLeft size={16} />
                迁移文件夹
              </button>
              <button className="pq-card flex items-center gap-3 c-bad" onClick={() => set('delete')}>
                <Trash2 size={16} />
                {tr("删除文件夹")}
              </button>
            </>
          )}
        </div>
      </Sheet>
      {menu === 'delete' && (
        <DeleteDialog remove={remove} folder={folder} files={files} folders={folders} close={close} />
      )}
    </div>
  )
}
