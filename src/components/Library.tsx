import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Calendar,
  Copy,
  FileDown,
  Image as ImageIcon,
  Import,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import type { Notebook } from '../types'
import { useStore } from '../lib/store'
import { Cover } from './Cover'
import { NotebookDialog } from './NotebookDialog'
import { ExportDialog } from './ExportDialog'
import { Modal, EmptyState, useToast } from './Ui'
import { downloadBlob, formatUpdated } from '../lib/utils'
import { coverStyleLabel, notebookStats } from '../lib/notebook'

export function Library({
  onOpenNotebook,
}: {
  onOpenNotebook: (id: string, page?: number) => void
}) {
  const store = useStore()
  const { toast } = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Notebook | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null)
  const [exportTarget, setExportTarget] = useState<Notebook | null>(null)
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

  const notebooks = store.notebooks
  const totals = useMemo(() => {
    let pages = 0
    let photos = 0
    let places = 0
    for (const notebook of notebooks) {
      const stats = notebookStats(notebook)
      pages += stats.pages
      photos += stats.photos
      places += stats.places
    }
    return { pages, photos, places, notebooks: notebooks.length }
  }, [notebooks])

  const filtered = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase('fr-FR')
    if (!query) return notebooks
    return notebooks.filter((notebook) =>
      `${notebook.title} ${notebook.subtitle}`.toLocaleLowerCase('fr-FR').includes(query),
    )
  }, [notebooks, filter])

  const openNew = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const exportBackup = () => {
    const backup = store.exportBackup()
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
    downloadBlob(blob, `feuillets-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`)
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

  return (
    <div className="library">
      <div className="library-hero">
        <div className="library-hero-copy">
          <div className="eyebrow">Atelier de souvenirs</div>
          <h1>
            Vos carnets,
            <br />
            <em>page après page.</em>
          </h1>
          <p>
            Des voyages, des visages, des matins ordinaires. Composez des pages qui vous ressemblent
            et retrouvez-les comme on ouvre un carnet papier.
          </p>
          <div className="library-hero-actions">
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
            <span>pages</span>
          </div>
          <div>
            <strong>{String(totals.photos).padStart(2, '0')}</strong>
            <span>photos</span>
          </div>
          <div>
            <strong>{String(totals.places).padStart(2, '0')}</strong>
            <span>lieux</span>
          </div>
        </div>
      </div>

      <div className="library-toolbar">
        <div className="library-section-title">
          <h2>Tous les carnets</h2>
          <span className="count-badge">{notebooks.length}</span>
        </div>
        <div className="library-filter">
          <Search size={16} strokeWidth={1.7} />
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filtrer la bibliothèque…"
            aria-label="Filtrer la bibliothèque"
          />
        </div>
      </div>

      {notebooks.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={26} strokeWidth={1.4} />}
          title="Votre premier carnet vous attend"
          description="Créez un carnet, choisissez sa couverture, puis composez librement vos premières pages de souvenirs."
          action={
            <button type="button" className="btn btn-primary" onClick={openNew}>
              <Plus size={17} strokeWidth={1.7} /> Créer mon premier carnet
            </button>
          }
        />
      ) : (
        <div className="notebook-grid">
          {filtered.map((notebook) => {
            const stats = notebookStats(notebook)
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
                      <p>{notebook.subtitle || 'Carnet personnel'}</p>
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
                      <BookOpen size={13} strokeWidth={1.7} /> {stats.pages} pages
                    </span>
                    <span>
                      <ImageIcon size={13} strokeWidth={1.7} /> {stats.photos}
                    </span>
                    {stats.places ? (
                      <span>
                        <MapPin size={13} strokeWidth={1.7} /> {stats.places}
                      </span>
                    ) : null}
                  </div>
                  <div className="notebook-card-footer">
                    <span>
                      <Calendar size={13} strokeWidth={1.7} />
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
            <strong>Créer un carnet</strong>
            <span>Une nouvelle histoire à composer</span>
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
        onCreated={(notebook) => onOpenNotebook(notebook.id, 0)}
      />

      {exportTarget ? (
        <ExportDialog
          open={Boolean(exportTarget)}
          onClose={() => setExportTarget(null)}
          notebook={exportTarget}
          assets={store.assets}
        />
      ) : null}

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
    </div>
  )
}
