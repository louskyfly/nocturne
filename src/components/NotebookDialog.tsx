import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Sparkles, Trash2 } from 'lucide-react'
import type { CoverStyle, Notebook, NotebookCover, NotebookKind } from '../types'
import { COVER_COLORS, COVER_STYLES } from '../types'
import { Cover } from './Cover'
import { Field, Modal, Spinner, useToast } from './Ui'
import { useStore } from '../lib/store'
import { todayISO } from '../lib/utils'

const TITLE_IDEAS = {
  memories: [
    { title: 'Voyage en Italie', subtitle: 'Routes, tables et lumière' },
    { title: 'Vacances d’été', subtitle: 'Les jours qui ralentissent' },
    { title: 'Mes souvenirs de l’année', subtitle: 'Petits moments, grandes joies' },
    { title: 'Week-end à Paris', subtitle: 'Deux jours, mille détours' },
  ],
  inspiration: [
    { title: 'Mur d’inspiration', subtitle: 'Couleurs, matières et fragments' },
    { title: 'Couleurs du moment', subtitle: 'Une palette à garder sous la main' },
    { title: 'Matières & lumière', subtitle: 'Ce qui attire l’œil en ce moment' },
    { title: 'Le cahier des idées', subtitle: 'Images et pensées en liberté' },
  ],
}

function toDateInput(value: string): string {
  return value.slice(0, 10)
}

export function NotebookDialog({
  open,
  onClose,
  notebook,
  onCreated,
  kind = 'memories',
  folderId,
}: {
  open: boolean
  onClose: () => void
  notebook?: Notebook | null
  onCreated?: (notebook: Notebook) => void
  kind?: NotebookKind
  folderId?: string
}) {
  const store = useStore()
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [date, setDate] = useState(todayISO())
  const [color, setColor] = useState(COVER_COLORS[0].value)
  const [style, setStyle] = useState<CoverStyle>('linen')
  const [imageId, setImageId] = useState<string | undefined>()
  const [selectedFolder, setSelectedFolder] = useState<string | undefined>(folderId)
  const [importing, setImporting] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const editing = Boolean(notebook)
  const effectiveKind: NotebookKind = notebook?.kind ?? kind
  const availableFolders = store.folders.filter((folder) => folder.kind === effectiveKind)

  useEffect(() => {
    if (!open) return
    if (notebook) {
      setTitle(notebook.title)
      setSubtitle(notebook.subtitle)
      setDate(toDateInput(notebook.createdAt))
      setColor(notebook.cover.color)
      setStyle(notebook.cover.style)
      setImageId(notebook.cover.imageId)
      setSelectedFolder(notebook.folderId)
    } else {
      setTitle('')
      setSubtitle('')
      setDate(todayISO())
      setColor(kind === 'inspiration' ? COVER_COLORS[1].value : COVER_COLORS[0].value)
      setStyle(kind === 'inspiration' ? 'paper' : 'linen')
      setImageId(undefined)
      setSelectedFolder(folderId)
    }
  }, [open, notebook, kind, folderId])

  const draftCover: NotebookCover = { color, style, imageId, ribbon: '#c9a978' }
  const previewNotebook: Notebook = {
    id: notebook?.id ?? 'preview',
    title: title.trim() || (effectiveKind === 'inspiration' ? 'Mon inspiration' : 'Mon nouveau carnet'),
    subtitle: subtitle.trim(),
    kind: effectiveKind,
    folderId: selectedFolder,
    createdAt: date ? new Date(`${date}T12:00:00`).toISOString() : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    cover: draftCover,
    pages: notebook?.pages ?? [],
  }

  const handleFile = async (file?: File) => {
    if (!file) return
    setImporting(true)
    try {
      const asset = await store.addAssetFile(file)
      setImageId(asset.id)
      if (!title.trim()) setTitle('Mon carnet')
    } catch (error) {
      toast((error as Error).message || 'Impossible d’importer cette image.', 'error')
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const save = async () => {
    if (!title.trim()) {
      toast('Donnez un titre à votre carnet.', 'warning')
      return
    }
    setSaving(true)
    try {
      const isoDate = date ? new Date(`${date}T12:00:00`).toISOString() : new Date().toISOString()
      if (notebook) {
        store.updateNotebook(notebook.id, (current) => ({
          ...current,
          title: title.trim(),
          subtitle: subtitle.trim(),
          createdAt: isoDate,
          folderId: selectedFolder,
          cover: { ...current.cover, color, style, imageId, ribbon: '#c9a978' },
        }))
        toast('Carnet mis à jour.')
      } else {
        const created = store.createNotebook({
          title,
          subtitle,
          createdAt: date || todayISO(),
          kind: effectiveKind,
          folderId: selectedFolder,
          cover: { color, style, imageId, ribbon: '#c9a978' },
        })
        toast('Votre carnet est prêt.')
        onCreated?.(created)
      }
      onClose()
    } catch (error) {
      toast((error as Error).message || 'Impossible d’enregistrer le carnet.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={editing ? 'Personnaliser' : effectiveKind === 'inspiration' ? 'Nouvelle inspiration' : 'Nouveau carnet'}
      title={
        editing
          ? 'Habiller le carnet'
          : effectiveKind === 'inspiration'
            ? 'Ouvrir un carnet d’inspiration'
            : 'Commencer un carnet'
      }
      width="860px"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={saving}>
            {saving ? <Spinner /> : null}
            {editing ? 'Enregistrer' : 'Créer le carnet'}
          </button>
        </>
      }
    >
      <div className="notebook-dialog">
        <div className="notebook-dialog-preview">
          <Cover notebook={previewNotebook} assets={store.assets} fixedWidth={280} />
          <div className="preview-caption">Aperçu de la couverture</div>
        </div>
        <div className="notebook-dialog-form">
          <Field label="Titre">
            <input
              className="input input-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex. Voyage en Italie"
              autoFocus
            />
          </Field>
          <Field label="Sous-titre">
            <input
              className="input"
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              placeholder="Une phrase pour ouvrir le carnet"
            />
          </Field>
          <Field label="Date de création">
            <input
              className="input"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          {availableFolders.length ? (
            <Field label="Dossier">
              <select
                className="select"
                value={selectedFolder ?? ''}
                onChange={(event) => setSelectedFolder(event.target.value || undefined)}
              >
                <option value="">Sans dossier</option>
                {availableFolders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <div className="cover-option-block">
            <span className="field-label">Couleur</span>
            <div className="color-swatches">
              {COVER_COLORS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`color-swatch ${color === option.value ? 'is-active' : ''}`}
                  style={{ background: option.value }}
                  onClick={() => setColor(option.value)}
                  aria-label={option.name}
                  title={option.name}
                />
              ))}
            </div>
          </div>
          <div className="cover-option-block">
            <span className="field-label">Matière</span>
            <div className="segmented segmented-wrap">
              {COVER_STYLES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={style === option.id}
                  onClick={() => setStyle(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="cover-photo-row">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() => fileRef.current?.click()}
              disabled={importing}
            >
              {importing ? <Spinner /> : <ImagePlus size={16} strokeWidth={1.7} />}
              Photo de couverture
            </button>
            {imageId ? (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setImageId(undefined)}
              >
                <Trash2 size={15} strokeWidth={1.7} />
                Retirer
              </button>
            ) : null}
          </div>
          {!editing ? (
            <div className="title-ideas">
              <span className="title-ideas-label">
                <Sparkles size={14} strokeWidth={1.7} /> Quelques idées
              </span>
              <div className="title-idea-chips">
                {TITLE_IDEAS[effectiveKind].map((idea) => (
                  <button
                    key={idea.title}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setTitle(idea.title)
                      setSubtitle(idea.subtitle)
                    }}
                  >
                    {idea.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
