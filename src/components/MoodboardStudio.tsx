import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, Loader2, RefreshCw, Search, Sparkles } from 'lucide-react'
import type { Asset, Notebook, NotebookKind } from '../types'
import { useStore } from '../lib/store'
import { createPage } from '../lib/notebook'
import {
  MOODBOARD_LAYOUTS,
  extractPalette,
  generateMoodboardPage,
  type MoodboardLayout,
} from '../lib/moodboard'
import { findPhotosFromReference, type FoundPhoto } from '../lib/imageSearch'
import { PageCanvas } from './PageCanvas'
import { Modal, Spinner, useToast } from './Ui'
import { cx } from '../lib/utils'

function usableAssets(assets: Record<string, Asset>): Asset[] {
  return Object.values(assets)
    .filter((asset) => {
      const name = asset.name ?? ''
      return !/^(Dessin|Annotation|Carte —)/.test(name) && !/stylet/i.test(name)
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 24)
}

export function MoodboardStudio({
  open,
  onClose,
  kind = 'inspiration',
  targetNotebook,
  folderId,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  kind?: NotebookKind
  targetNotebook?: Notebook
  folderId?: string
  onCreated: (notebookId: string, pageIndex?: number) => void
}) {
  const store = useStore()
  const { toast } = useToast()
  const [title, setTitle] = useState('')
  const [thoughts, setThoughts] = useState('')
  const [layout, setLayout] = useState<MoodboardLayout>('editorial')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [palette, setPalette] = useState<string[]>([])
  const [variant, setVariant] = useState(0)
  const [generated, setGenerated] = useState<ReturnType<typeof generateMoodboardPage> | null>(null)
  const [generating, setGenerating] = useState(false)
  const [searching, setSearching] = useState(false)
  const [credits, setCredits] = useState<string[]>([])
  const [searchNote, setSearchNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const available = useMemo(() => usableAssets(store.assets), [store.assets])
  const selectedAssets = selectedIds
    .map((id) => store.assets[id])
    .filter((asset): asset is Asset => Boolean(asset))

  useEffect(() => {
    if (!open) return
    setTitle('')
    setThoughts('')
    setLayout('editorial')
    setSelectedIds([])
    setPalette([])
    setVariant(0)
    setGenerated(null)
    setCredits([])
    setSearchNote('')
  }, [open])

  const togglePhoto = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= 6) {
        toast('Six images suffisent pour une planche équilibrée.', 'warning')
        return current
      }
      return [...current, id]
    })
    setGenerated(null)
  }

  const importPhotos = async (files: File[]) => {
    if (!files.length) return
    setImporting(true)
    try {
      const imported: Asset[] = []
      for (const file of files.slice(0, 6)) {
        const asset = await store.addAssetFile(file)
        imported.push(asset)
      }
      setSelectedIds((current) => [...current, ...imported.map((asset) => asset.id)].slice(0, 6))
      setGenerated(null)
      setCredits([])
      setSearchNote('')
      toast(`${imported.length} image${imported.length > 1 ? 's' : ''} ajoutée${imported.length > 1 ? 's' : ''}.`)
    } catch (error) {
      toast((error as Error).message || 'Import impossible.', 'error')
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const findPhotos = async () => {
    const reference = selectedIds[0] ? store.assets[selectedIds[0]] : undefined
    if (!reference) {
      toast('Choisissez d’abord une image de référence.', 'warning')
      return
    }
    setSearching(true)
    setSearchNote('Préparation de l’IA visuelle…')
    try {
      const result = await findPhotosFromReference(reference, thoughts, 8, setSearchNote)
      const added: FoundPhoto[] = []
      for (const photo of result.photos) {
        await store.addAssetObject(photo.asset)
        added.push(photo)
      }
      const allAssets = [reference, ...added.map((photo) => photo.asset)].slice(0, 6)
      const ids = allAssets.map((asset) => asset.id)
      const nextVariant = variant + 1
      const effectiveLayout: MoodboardLayout =
        allAssets.length <= 3
          ? layout
          : layout === 'grid' && allAssets.length <= 4
            ? 'grid'
            : 'collage'
      setSelectedIds(ids)
      setVariant(nextVariant)
      setPalette(result.palette)
      setCredits(added.map((photo) => `${photo.creator} · ${photo.license}`))
      const meanSimilarity = Math.round((added.reduce((sum, photo) => sum + photo.similarity, 0) / Math.max(1, added.length)) * 100)
      setSearchNote(
        `L’IA voit : ${result.concepts.join(', ')} · ${added.length} photo${added.length > 1 ? 's' : ''} proche${added.length > 1 ? 's' : ''} (ressemblance ${meanSimilarity} %)`,
      )
      setLayout(effectiveLayout)
      setGenerated(
        generateMoodboardPage({
          assets: allAssets,
          thoughts,
          title,
          layout: effectiveLayout,
          palette: result.palette,
          variant: nextVariant,
          credit: 'Photos libres : Openverse · Wikimedia Commons',
        }),
      )
      toast('Photos trouvées et planche composée.')
    } catch (error) {
      setSearchNote('')
      toast((error as Error).message || 'Recherche visuelle impossible pour le moment.', 'error')
    } finally {
      setSearching(false)
    }
  }

  const generate = async () => {
    setGenerating(true)
    try {
      const colors = await extractPalette(selectedAssets)
      const nextVariant = variant + 1
      setPalette(colors)
      setVariant(nextVariant)
      setGenerated(
        generateMoodboardPage({
          assets: selectedAssets,
          thoughts,
          title,
          layout,
          palette: colors,
          variant: nextVariant,
        }),
      )
    } catch (error) {
      toast((error as Error).message || 'Impossible de composer la planche.', 'error')
    } finally {
      setGenerating(false)
    }
  }

  const save = async () => {
    if (!generated) return
    setSaving(true)
    try {
      if (targetNotebook) {
        const index = targetNotebook.pages.length
        store.updateNotebook(targetNotebook.id, (current) => ({
          ...current,
          pages: [...current.pages, generated],
        }))
        toast('Moodboard ajouté au carnet.')
        onCreated(targetNotebook.id, index)
        onClose()
      } else {
        const coverPalette = palette[0] ?? '#68725d'
        const notebook = store.createNotebook({
          title: generated.title || 'Mur d’inspiration',
          subtitle: 'Moodboards & inspirations',
          kind,
          folderId,
          withIntroPage: false,
          cover: { color: coverPalette, style: 'paper', ribbon: '#c9a978' },
        })
        store.updateNotebook(notebook.id, (current) => ({
          ...current,
          pages: [generated, createPage({ background: 'plain', category: 'Moodboard' })],
        }))
        toast('Votre carnet d’inspiration est prêt.')
        onCreated(notebook.id, 0)
        onClose()
      }
    } catch (error) {
      toast((error as Error).message || 'Impossible de créer la planche.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="IA locale · composition assistée"
      title="Créer un moodboard"
      width="980px"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => void generate()}
            disabled={generating || saving}
          >
            {generating ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} strokeWidth={1.7} />}
            {generated ? 'Regénérer' : 'Générer la planche'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void save()}
            disabled={!generated || saving}
          >
            {saving ? <Spinner /> : null}
            Créer la page
          </button>
        </>
      }
    >
      <div className="moodboard-studio">
        <div className="moodboard-form">
          <p className="moodboard-intro">
            Choisissez des images, laissez quelques pensées, et l’atelier assemble une planche :
            palette extraite des photos, composition, titre et texte. Tout se passe sur votre appareil.
          </p>
          <div className="field">
            <span className="field-label">Titre <small className="field-optional">facultatif</small></span>
            <input
              className="input"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                setGenerated(null)
              }}
              placeholder="Ex. Lumière du soir"
            />
          </div>
          <div className="field">
            <span className="field-label">Pensées, matières, mots-clés</span>
            <textarea
              className="input textarea"
              rows={4}
              value={thoughts}
              onChange={(event) => {
                setThoughts(event.target.value)
                setGenerated(null)
              }}
              placeholder="Ce qui vous touche : une lumière, une texture, un souvenir, quelques mots…"
            />
          </div>

          <div className="field">
            <span className="field-label">Images de la planche — {selectedIds.length}/6</span>
            <div className="moodboard-photos">
              {available.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  className={cx('moodboard-photo', selectedIds.includes(asset.id) && 'is-selected')}
                  onClick={() => togglePhoto(asset.id)}
                  title={asset.name ?? 'Image'}
                >
                  <img src={asset.dataUrl} alt="" />
                  <span>
                    {selectedIds[0] === asset.id
                      ? 'RÉF'
                      : selectedIds.includes(asset.id)
                        ? '✓'
                        : ''}
                  </span>
                </button>
              ))}
              <button
                type="button"
                className="moodboard-photo moodboard-photo-add"
                onClick={() => fileRef.current?.click()}
                disabled={importing}
              >
                {importing ? <Loader2 size={18} className="spin" /> : <ImagePlus size={18} strokeWidth={1.5} />}
                <span>Importer</span>
              </button>
            </div>
            <span className="field-hint">
              La première image sélectionnée sert de référence. Une IA visuelle, sur l’appareil,
              comprend ce qu’elle montre, cherche des photos libres et garde celles qui lui
              ressemblent vraiment.
            </span>
            <div className="moodboard-find-row">
              <button
                type="button"
                className="btn btn-outline btn-small"
                onClick={() => void findPhotos()}
                disabled={searching || generating || !selectedIds.length}
              >
                {searching ? <Loader2 size={15} className="spin" /> : <Search size={15} strokeWidth={1.7} />}
                Trouver d’autres photos
              </button>
              {searchNote ? <span className="moodboard-search-note">{searchNote}</span> : null}
            </div>
            {credits.length ? (
              <div className="moodboard-credits">
                <span>Photos libres — Openverse · Wikimedia Commons</span>
                <small>{credits.join(' · ')}</small>
              </div>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(event) => void importPhotos(Array.from(event.target.files ?? []))}
            />
          </div>

          <div className="field">
            <span className="field-label">Composition</span>
            <div className="moodboard-layouts">
              {MOODBOARD_LAYOUTS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={cx('moodboard-layout', layout === option.id && 'is-active')}
                  onClick={() => {
                    setLayout(option.id)
                    setGenerated(null)
                  }}
                >
                  <strong>{option.label}</strong>
                  <span>{option.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {palette.length ? (
            <div className="field">
              <span className="field-label">Palette extraite</span>
              <div className="moodboard-palette">
                {palette.map((color) => (
                  <span key={color} style={{ background: color }} />
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="moodboard-preview-wrap">
          <div className="moodboard-preview-head">
            <span className="eyebrow">Aperçu de la planche</span>
            {generated ? (
              <button
                type="button"
                className="link-button"
                onClick={() => void generate()}
                disabled={generating}
              >
                <RefreshCw size={13} strokeWidth={1.7} /> Variante
              </button>
            ) : null}
          </div>
          <div className="moodboard-preview">
            {generated ? (
              <PageCanvas
                page={generated}
                assets={store.assets}
                pageNumber={1}
                fixedWidth={360}
              />
            ) : (
              <div className="moodboard-placeholder">
                <Sparkles size={26} strokeWidth={1.3} />
                <p>Votre planche apparaîtra ici.</p>
                <span>Images + pensées → une composition prête à être retouchée.</span>
              </div>
            )}
          </div>
          {generated ? (
            <p className="moodboard-preview-note">
              Une proposition, pas une contrainte : tous les éléments restent déplaçables et modifiables
              dans le carnet.
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
