import { useI18n } from '../lib/i18n.js'
import DeckList from './DeckList.jsx'
import ChildFolder from './ChildFolder.jsx'
import { FolderPlus, ArrowLeft } from 'lucide-react'

export default function ArchivePage({
  remove,
  moveFolder,
  parentId,
  edit,
  files,
  folders,
  onBack,
  onOpenFolder,
  onOpenFile,
}) {
  const tr = useI18n()
  const children = folders.filter((f) => f.parentId === parentId)
  const direct = files.filter((f) => f.folderId === parentId)
  return (
    <div className="relative flex h-full flex-col c-bg">
      <header className="flex shrink-0 items-center gap-2 border-b c-line c-surface px-3 py-2">
        <button aria-label={tr("返回")} onClick={onBack} className="grid h-9 w-9 place-items-center">
          <ArrowLeft size={18} />
        </button>
        <h1 className="t-title font-semibold">{folders.find((f) => f.id === parentId)?.name}</h1>
        <button
          className="ml-auto c-accent p-2"
          aria-label={tr("新建子文件夹")}
          onClick={() => edit({ parent: parentId })}
        >
          <FolderPlus size={18} />
        </button>
      </header>
      <main className="flex-1 overflow-y-auto no-scrollbar p-4">
        <ul className="overflow-hidden rounded-2xl c-surface divide-y divide-[var(--line)]">
          {children.map((folder) => (
            <li key={folder.id}>
              <ChildFolder
                folder={folder}
                folders={folders}
                files={files}
                move={moveFolder}
                edit={edit}
                remove={remove}
                open={onOpenFolder}
              />
            </li>
          ))}
        </ul>
        <DeckList files={direct} remove={remove} open={onOpenFile} />
        {!children.length && !direct.length && (
          <p className="mt-12 text-center t-sub c-text-3">暂无题库，可返回管理页新建子文件夹</p>
        )}
      </main>
    </div>
  )
}
