import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Calendar,
  Copy,
  FileDown,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Import,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { Folder as FolderType, Notebook, NotebookKind } from '../types'
import { useStore } from '../lib/store'
import { Cover } from './Cover'
import { NotebookDialog } from './NotebookDialog'
import { ExportDialog } from './ExportDialog'
import { MoodboardStudio } from './MoodboardStudio'
import { Field, Modal, EmptyState, useToast } from './Ui'
import { downloadBlob, formatUpdated, plural } from '../lib/utils'
import { coverStyleLabel, notebookStats } from '../lib/notebook'

type FolderFilter = 'all' | 'unfiled' | string

export function Library({
  onOpenNotebook,
}: {
  onOpenNotebook: (id: string, page?: number) => void
}) {
  const store = useStore()
  const { toast } = useToast()
  const [kind, setKind] = useState<NotebookKind>('memories')
  const [folderFilter, setFolderFilter] = useState<FolderFilter>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Notebook | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null)
  const [exportTarget, setExportTarget] = useState<Notebook | null>(null)
  const [moveTarget, setMoveTarget] = useState<Notebook | null>(null)
  const [folderDialog, setFolderDialog] = useState<{ mode: 'create' | 'rename'; folder?: FolderType } | null>(null)
  const [folderName, setFolderName] = useState('')
  const [folderManagerOpen, setFolderManagerOpen] = useState(false)
  const [moodboardOpen, setMoodboardOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const importRef = useRef<HTMLInputElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuId) return
    const close = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuId(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [menuId])

  useEffect(() => {
    if (folderFilter === 'all' || folderFilter === 'unfiled') return
    if (!store.folders.some((folder) => folder.id === folderFilter)) {
      setFolderFilter('all')
    }
  }, [folderFilter, store.folders])

  const notebooks = store.notebooks
  const memories = notebooks.filter((notebook) => (notebook.kind ?? 'memories') === 'memories')
  const inspirations = notebooks.filter((notebook) => notebook.kind === 'inspiration')
  const kindNotebooks = kind === 'inspiration' ? inspirations : memories
  const kindFolders = store.folders.filter((folder) => folder.kind === kind)

  const totals = useMemo(() => {
    let pages = 0
    let photos = 0
    let places = 0
    for (const notebook of kindNotebooks) {
      const stats = notebookStats(notebook)
      pages += stats.pages
      photos += stats.photos
      places += stats.places
    }
    return {
      pages,
      photos,
      places,
      notebooks: kindNotebooks.length,
      folders: kindFolders.length,
    }
  }, [kindNotebooks, kindFolders.length])

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const notebook of kindNotebooks) {
      if (notebook.folderId) {
        counts.set(notebook.folderId, (counts.get(notebook.folderId) ?? 0) + 1)
      }
    }
    return counts
  }, [kindNotebooks])

  const unfiledCount = kindNotebooks.filter((notebook) => !notebook.folderId).length

  const filtered = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase('fr-FR')
    return kindNotebooks.filter((notebook) => {
      if (folderFilter === 'unfiled' && notebook.folderId) return false
      if (folderFilter !== 'all' && folderFilter !== 'unfiled' && notebook.folderId !== folderFilter) {
        return false
      }
      if (!query) return true
      return `${notebook.title} ${notebook.subtitle}`.toLocaleLowerCase('fr-FR').includes(query)
    })
  }, [kindNotebooks, filter, folderFilter])

  const openNew = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const folderForCreate = folderFilter !== 'all' && folderFilter !== 'unfiled' ? folderFilter : undefined
  const activeFolder = kindFolders.find((folder) => folder.id === folderFilter)
  const isInspiration = kind === 'inspiration'

  const exportBackup = () => {
    const backup = store.exportBackup()
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
    downloadBlob(blob, `nocturne-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`)
    toast('Une copie complète de vos carnets a été téléchargée.', 'success')
  }

  const importBackup = async (file?: File) => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      await store.importBackup(parsed)
      toast('Sauvegarde importée. Vos carnets ont été ajoutés.', 'success')
    } catch (error) {
      toast((error as Error).message || 'Ce fichier de sauvegarde est illisible.', 'error')
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }

  const openFolderDialog = (mode: 'create' | 'rename', folder?: FolderType) => {
    setFolderName(folder?.name ?? '')
    setFolderDialog({ mode, folder })
  }

  const saveFolder = () => {
    if (!folderDialog) return
    if (!folderName.trim()) {
      toast('Donnez un nom au dossier.', 'warning')
      return
    }
    if (folderDialog.mode === 'create') {
      const folder = store.createFolder(folderName, kind)
      setFolderFilter(folder.id)
      toast(`Dossier « ${folder.name} » créé.`)
    } else if (folderDialog.folder) {
      store.renameFolder(folderDialog.folder.id, folderName)
      toast('Dossier renommé.')
    }
    setFolderDialog(null)
  }

  const emptyTitle = isInspiration
    ? 'Votre premier mur d’inspiration'
    : 'Votre premier carnet vous attend'
  const emptyDescription = isInspiration
    ? 'Rassemblez des images, des couleurs et des pensées. Composez des planches qui nourrissent vos projets.'
    : 'Créez un carnet, choisissez sa couverture, puis composez librement vos premières pages de souvenirs.'

  return (
    <div className="library">
      <div className="library-kind-switch" role="tablist" aria-label="Type de carnet">
        <button
          type="button"
          role="tab"
          aria-selected={kind === 'memories'}
          className={kind === 'memories' ? 'is-active' : ''}
          onClick={() => {
            setKind('memories')
            setFolderFilter('all')
            setFilter('')
          }}
        >
          <BookOpen size={16} strokeWidth={1.6} />
          <span>Souvenirs</span>
          <em>{memories.length}</em>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={kind === 'inspiration'}
          className={kind === 'inspiration' ? 'is-active' : ''}
          onClick={() => {
            setKind('inspiration')
            setFolderFilter('all')
            setFilter('')
          }}
        >
          <Sparkles size={16} strokeWidth={1.6} />
          <span>Inspiration</span>
          <em>{inspirations.length}</em>
        </button>
      </div>

      <div className="library-hero">
        <div className="library-hero-copy">
          <div className="eyebrow">{isInspiration ? 'Le mur des idées' : 'Atelier de souvenirs'}</div>
          <h1>
            {isInspiration ? (
              <>
                Vos inspirations,
                <br />
                <em>matière à créer.</em>
              </>
            ) : (
              <>
                Vos carnets,
                <br />
                <em>page après page.</em>
              </>
            )}
          </h1>
          <p>
            {isInspiration
              ? 'Couleurs, images, matières et fragments de pensée. Composez des planches qui nourrissent vos projets et gardez ce qui vous touche.'
              : 'Des voyages, des visages, des matins ordinaires. Composez des pages qui vous ressemblent et retrouvez-les comme on ouvre un carnet papier.'}
          </p>
          <div className="library-hero-actions">
            {isInspiration ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-large"
                  onClick={() => setMoodboardOpen(true)}
                >
                  <Sparkles size={18} strokeWidth={1.7} /> Créer un moodboard
                </button>
                <button type="button" className="btn btn-outline btn-large" onClick={openNew}>
                  <Plus size={18} strokeWidth={1.7} /> Nouveau carnet
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-primary btn-large" onClick={openNew}>
                  <Plus size={18} strokeWidth={1.7} /> Nouveau carnet
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-large"
                  onClick={() => importRef.current?.click()}
                >
                  <Import size={17} strokeWidth={1.7} /> Importer
                </button>
              </>
            )}
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => void importBackup(event.target.files?.[0])}
            />
          </div>
        </div>
        <div className="library-hero-stats">
          <div>
            <strong>{String(totals.notebooks).padStart(2, '0')}</strong>
            <span>{totals.notebooks > 1 ? 'carnets' : 'carnet'}</span>
          </div>
          <div>
            <strong>{String(totals.pages).padStart(2, '0')}</strong>
            <span>{isInspiration ? 'planches' : 'pages'}</span>
          </div>
          <div>
            <strong>{String(totals.photos).padStart(2, '0')}</strong>
            <span>images</span>
          </div>
          <div>
            <strong>{String(isInspiration ? totals.folders : totals.places).padStart(2, '0')}</strong>
            <span>{isInspiration ? 'dossiers' : 'lieux'}</span>
          </div>
        </div>
      </div>

      <div className="folder-bar">
        <div className="folder-bar-label">
          <Folder size={14} strokeWidth={1.6} />
          Dossiers
        </div>
        <div className="folder-chips">
          <button
            type="button"
            className={`folder-chip ${folderFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setFolderFilter('all')}
          >
            Tous
            <span>{kindNotebooks.length}</span>
          </button>
          {kindFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              className={`folder-chip ${folderFilter === folder.id ? 'is-active' : ''}`}
              onClick={() => setFolderFilter(folder.id)}
            >
              {folder.name}
              <span>{folderCounts.get(folder.id) ?? 0}</span>
            </button>
          ))}
          {unfiledCount ? (
            <button
              type="button"
              className={`folder-chip ${folderFilter === 'unfiled' ? 'is-active' : ''}`}
              onClick={() => setFolderFilter('unfiled')}
            >
              Sans dossier
              <span>{unfiledCount}</span>
            </button>
          ) : null}
        </div>
        <div className="folder-bar-actions">
          <button type="button" className="link-button" onClick={() => openFolderDialog('create')}>
            <FolderPlus size={14} strokeWidth={1.7} /> Nouveau dossier
          </button>
          {kindFolders.length ? (
            <button type="button" className="link-button" onClick={() => setFolderManagerOpen(true)}>
              Gérer
            </button>
          ) : null}
        </div>
      </div>

      <div className="library-toolbar">
        <div className="library-section-title">
          <h2>
            {activeFolder
              ? activeFolder.name
              : isInspiration
                ? 'Toutes les inspirations'
                : 'Tous les carnets'}
          </h2>
          <span className="count-badge">{filtered.length}</span>
        </div>
        <div className="library-filter">
          <Search size={16} strokeWidth={1.7} />
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={isInspiration ? 'Filtrer les inspirations…' : 'Filtrer la bibliothèque…'}
            aria-label="Filtrer la bibliothèque"
          />
        </div>
      </div>

      {kindNotebooks.length === 0 ? (
        <EmptyState
          icon={isInspiration ? <Sparkles size={26} strokeWidth={1.4} /> : <BookOpen size={26} strokeWidth={1.4} />}
          title={emptyTitle}
          description={emptyDescription}
          action={
            <div className="btn-row">
              {isInspiration ? (
                <button type="button" className="btn btn-primary" onClick={() => setMoodboardOpen(true)}>
                  <Sparkles size={17} strokeWidth={1.7} /> Créer un moodboard
                </button>
              ) : null}
              <button type="button" className="btn btn-primary" onClick={openNew}>
                <Plus size={17} strokeWidth={1.7} /> {isInspiration ? 'Ouvrir un carnet' : 'Créer mon premier carnet'}
              </button>
            </div>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Folder size={26} strokeWidth={1.4} />}
          title="Ce dossier est vide"
          description="Créez un carnet ici ou rangez-y un carnet existant depuis son menu."
          action={
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={openNew}>
                <Plus size={17} strokeWidth={1.7} /> Créer ici
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setFolderFilter('all')}>
                Tout afficher
              </button>
            </div>
          }
        />
      ) : (
        <div className="notebook-grid">
          {filtered.map((notebook) => {
            const stats = notebookStats(notebook)
            const folder = store.folders.find((item) => item.id === notebook.folderId)
            return (
              <article key={notebook.id} className="notebook-card">
                <button
                  type="button"
                  className="notebook-cover-button"
                  onClick={() => onOpenNotebook(notebook.id, 0)}
                  aria-label={`Ouvrir ${notebook.title}`}
                >
                  <Cover notebook={notebook} assets={store.assets} />
                  <span className="notebook-card-open">Ouvrir le carnet</span>
                </button>
                <div className="notebook-card-body">
                  <div className="notebook-card-heading">
                    <div>
                      <h3>{notebook.title}</h3>
                      <p>{notebook.subtitle || (isInspiration ? 'Carnet d’inspiration' : 'Carnet personnel')}</p>
                    </div>
                    <div className="menu-wrap">
                      <button
                        type="button"
                        className="icon-button icon-button-small"
                        onClick={() => setMenuId(menuId === notebook.id ? null : notebook.id)}
                        aria-label="Actions du carnet"
                      >
                        <MoreHorizontal size={18} strokeWidth={1.7} />
                      </button>
                      {menuId === notebook.id ? (
                        <div className="menu" ref={menuRef} onPointerDown={(event) => event.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuId(null)
                              setEditing(notebook)
                              setDialogOpen(true)
                            }}
                          >
                            <Pencil size={15} strokeWidth={1.7} /> Renommer et habiller
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuId(null)
                              const copy = store.duplicateNotebook(notebook.id)
                              if (copy) toast(`« ${copy.title} » a été créé.`)
                            }}
                          >
                            <Copy size={15} strokeWidth={1.7} /> Dupliquer
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuId(null)
                              setExportTarget(notebook)
                            }}
                          >
                            <FileDown size={15} strokeWidth={1.7} /> Exporter en PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuId(null)
                              setMoveTarget(notebook)
                            }}
                          >
                            <Folder size={15} strokeWidth={1.7} /> Déplacer vers un dossier
                          </button>
                          <div className="menu-separator" />
                          <button
                            type="button"
                            className="menu-danger"
                            onClick={() => {
                              setMenuId(null)
                              setDeleteTarget(notebook)
                            }}
                          >
                            <Trash2 size={15} strokeWidth={1.7} /> Supprimer
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="notebook-card-meta">
                    <span>
                      <BookOpen size={13} strokeWidth={1.7} /> {stats.pages} {isInspiration ? 'planches' : 'pages'}
                    </span>
                    <span>
                      <ImageIcon size={13} strokeWidth={1.7} /> {stats.photos}
                    </span>
                    {!isInspiration && stats.places ? (
                      <span>
                        <MapPin size={13} strokeWidth={1.7} /> {stats.places}
                      </span>
                    ) : null}
                  </div>
                  <div className="notebook-card-footer">
                    <span>
                      <Calendar size={13} strokeWidth={1.7} />
                      {folder ? `${folder.name} · ` : ''}
                      {coverStyleLabel(notebook.cover.style)} · {formatUpdated(notebook.updatedAt)}
                    </span>
                  </div>
                </div>
              </article>
            )
          })}
          <button type="button" className="notebook-add-card" onClick={openNew}>
            <span className="notebook-add-icon">
              <Plus size={26} strokeWidth={1.4} />
            </span>
            <strong>{isInspiration ? 'Nouveau carnet' : 'Créer un carnet'}</strong>
            <span>{folderFilter !== 'all' && folderFilter !== 'unfiled' ? 'Dans ce dossier' : 'Une nouvelle histoire à composer'}</span>
          </button>
        </div>
      )}

      <footer className="library-footer">
        <div className="library-footer-note">
          <ShieldCheck size={16} strokeWidth={1.6} />
          <span>
            {store.persisted
              ? 'Vos carnets sont conservés en local et protégés contre l’effacement automatique.'
              : 'Vos carnets sont enregistrés dans le stockage local de cet appareil.'}
            {store.storage ? ` ${Math.round(store.storage.usage / 1024 / 1024)} Mo utilisés.` : ''}
          </span>
        </div>
        <div className="library-footer-actions">
          <button type="button" className="link-button" onClick={exportBackup}>
            <FileDown size={14} strokeWidth={1.7} /> Sauvegarder une copie
          </button>
          <span className="dot-separator" aria-hidden="true" />
          <button type="button" className="link-button" onClick={() => importRef.current?.click()}>
            <Import size={14} strokeWidth={1.7} /> Restaurer
          </button>
        </div>
      </footer>

      <NotebookDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        notebook={editing}
        kind={kind}
        folderId={folderForCreate}
        onCreated={(notebook) => onOpenNotebook(notebook.id, 0)}
      />

      {exportTarget ? (
        <ExportDialog
          open
          onClose={() => setExportTarget(null)}
          notebook={exportTarget}
          assets={store.assets}
        />
      ) : null}

      <MoodboardStudio
        open={moodboardOpen}
        onClose={() => setMoodboardOpen(false)}
        kind="inspiration"
        folderId={folderForCreate}
        onCreated={(notebookId) => onOpenNotebook(notebookId, 0)}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Supprimer ce carnet ?"
        eyebrow="Action définitive"
        width="460px"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>
              Conserver
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (deleteTarget) {
                  const title = deleteTarget.title
                  void store.deleteNotebook(deleteTarget.id)
                  toast(`« ${title} » a été supprimé.`)
                }
                setDeleteTarget(null)
              }}
            >
              <Trash2 size={16} strokeWidth={1.7} /> Supprimer le carnet
            </button>
          </>
        }
      >
        <p className="modal-copy">
          « {deleteTarget?.title} » et toutes ses pages, photos et lieux seront retirés de cet appareil.
          Cette action ne peut pas être annulée. Pensez à exporter une sauvegarde avant de continuer.
        </p>
      </Modal>

      <Modal
        open={Boolean(folderDialog)}
        onClose={() => setFolderDialog(null)}
        title={folderDialog?.mode === 'rename' ? 'Renommer le dossier' : 'Nouveau dossier'}
        eyebrow="Organisation"
        width="440px"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setFolderDialog(null)}>
              Annuler
            </button>
            <button type="button" className="btn btn-primary" onClick={saveFolder}>
              {folderDialog?.mode === 'rename' ? 'Renommer' : 'Créer le dossier'}
            </button>
          </>
        }
      >
        <Field label="Nom du dossier">
          <input
            className="input"
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            placeholder="Ex. Voyages, Famille, Couleurs…"
            autoFocus
            onKeyDown={(event) => {
              if (event.key === 'Enter') saveFolder()
            }}
          />
        </Field>
        <p className="field-hint">
          Les dossiers sont propres à chaque partie : Souvenirs et Inspiration.
        </p>
      </Modal>

      <Modal
        open={folderManagerOpen}
        onClose={() => setFolderManagerOpen(false)}
        title="Gérer les dossiers"
        eyebrow={isInspiration ? 'Inspiration' : 'Souvenirs'}
        width="520px"
        footer={
          <>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setFolderManagerOpen(false)
                openFolderDialog('create')
              }}
            >
              <FolderPlus size={15} strokeWidth={1.7} /> Nouveau dossier
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setFolderManagerOpen(false)}>
              Terminer
            </button>
          </>
        }
      >
        <div className="folder-manager">
          {kindFolders.length === 0 ? (
            <p className="folder-manager-empty">Aucun dossier pour cette partie.</p>
          ) : (
            kindFolders.map((folder) => (
              <div key={folder.id} className="folder-manager-row">
                <div>
                  <Folder size={15} strokeWidth={1.7} />
                  <strong>{folder.name}</strong>
                  <span>{plural(folderCounts.get(folder.id) ?? 0, 'carnet')}</span>
                </div>
                <div className="folder-manager-actions">
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    title="Renommer"
                    onClick={() => {
                      setFolderManagerOpen(false)
                      openFolderDialog('rename', folder)
                    }}
                  >
                    <Pencil size={15} strokeWidth={1.7} />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-small icon-danger"
                    title="Supprimer le dossier"
                    onClick={() => {
                      store.deleteFolder(folder.id)
                      if (folderFilter === folder.id) setFolderFilter('all')
                      toast('Dossier supprimé. Les carnets ont été conservés.')
                    }}
                  >
                    <Trash2 size={15} strokeWidth={1.7} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        title="Déplacer le carnet"
        eyebrow={moveTarget?.title}
        width="440px"
        footer={
          <button type="button" className="btn btn-ghost" onClick={() => setMoveTarget(null)}>
            Fermer
          </button>
        }
      >
        <div className="folder-manager">
          <button
            type="button"
            className={`folder-move-choice ${!moveTarget?.folderId ? 'is-active' : ''}`}
            onClick={() => {
              if (moveTarget) {
                store.moveNotebook(moveTarget.id, undefined)
                toast('Carnet déplacé.')
              }
              setMoveTarget(null)
            }}
          >
            <Folder size={15} strokeWidth={1.7} />
            Sans dossier
          </button>
          {kindFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              className={`folder-move-choice ${moveTarget?.folderId === folder.id ? 'is-active' : ''}`}
              onClick={() => {
                if (moveTarget) {
                  store.moveNotebook(moveTarget.id, folder.id)
                  toast(`Carnet rangé dans « ${folder.name} ».`)
                }
                setMoveTarget(null)
              }}
            >
              <Folder size={15} strokeWidth={1.7} />
              {folder.name}
            </button>
          ))}
          {kindFolders.length === 0 ? (
            <p className="folder-manager-empty">
              Créez d’abord un dossier depuis la bibliothèque.
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  )
}
