import { useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  ImagePlus,
  Layers,
  MapPin,
  PenLine,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react'
import type { Asset, FontFamily, Notebook, Page, PageElement, PhotoStyle, Place, StickerShape } from '../types'
import {
  CATEGORIES,
  INK_COLORS,
  INSPIRATION_CATEGORIES,
  PAGE_BACKGROUNDS,
  PHOTO_STYLES,
  STICKERS,
} from '../types'
import { StickerGlyph } from './PageCanvas'
import { Field, Spinner, useToast } from './Ui'
import { PlacePicker } from './PlacePicker'
import { useStore } from '../lib/store'
import { createMapSnapshot } from '../lib/geo'
import { cx, formatDate } from '../lib/utils'

const TYPE_LABELS: Record<string, string> = {
  photo: 'Photo',
  text: 'Texte',
  heading: 'Titre',
  subheading: 'Sur-titre',
  date: 'Date',
  place: 'Lieu',
  caption: 'Légende',
  quote: 'Citation',
  sticker: 'Autocollant',
  drawing: 'Dessin',
  tape: 'Ruban',
  line: 'Filet',
  map: 'Extrait de carte',
  swatch: 'Pastille couleur',
}

const FONT_OPTIONS: { id: FontFamily; label: string }[] = [
  { id: 'serif', label: 'Serif' },
  { id: 'sans', label: 'Sans' },
  { id: 'mono', label: 'Mono' },
  { id: 'hand', label: 'Manuscrit' },
]

const STICKER_SHAPES: { id: StickerShape; label: string }[] = [
  { id: 'plain', label: 'Libre' },
  { id: 'circle', label: 'Pastille' },
  { id: 'square', label: 'Timbre' },
  { id: 'stamp', label: 'Tampon' },
]

const TEXT_TYPES = ['text', 'heading', 'subheading', 'date', 'place', 'caption', 'quote']

export function Inspector({
  page,
  pageIndex,
  notebook,
  assets,
  selected,
  onClose,
  onUpdateElement,
  onUpdatePage,
  onDeleteElement,
  onDuplicateElement,
  onLayer,
  onDeletePage,
  onDuplicatePage,
  onAddMapFromPage,
  onEditDrawing,
}: {
  page: Page
  pageIndex: number
  notebook: Notebook
  assets: Record<string, Asset>
  selected: PageElement | null
  onClose: () => void
  onUpdateElement: (id: string, patch: Partial<PageElement>) => void
  onUpdatePage: (patch: Partial<Page>) => void
  onDeleteElement: (id: string) => void
  onDuplicateElement: (id: string) => void
  onLayer: (id: string, direction: 'front' | 'back') => void
  onDeletePage: () => void
  onDuplicatePage: () => void
  onAddMapFromPage: () => void
  onEditDrawing: (element: PageElement) => void
}) {
  const { addAssetFile, addAssetObject } = useStore()
  const { toast } = useToast()
  const [placeOpen, setPlaceOpen] = useState(false)
  const [mapPickerOpen, setMapPickerOpen] = useState(false)
  const [mapBusy, setMapBusy] = useState(false)
  const [confirmDeletePage, setConfirmDeletePage] = useState(false)
  const [confirmSketches, setConfirmSketches] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const photoRef = useRef<HTMLInputElement | null>(null)
  const categories = notebook.kind === 'inspiration' ? INSPIRATION_CATEGORIES : CATEGORIES

  const updatePlace = (place: Place | undefined) => {
    onUpdatePage({ place })
  }

  const replacePhoto = async (file?: File) => {
    if (!file || !selected) return
    setPhotoBusy(true)
    try {
      const asset = await addAssetFile(file)
      const ratio = asset.width / Math.max(1, asset.height)
      const width = selected.w
      const height = (width * 1000) / (1414 * ratio)
      onUpdateElement(selected.id, {
        assetId: asset.id,
        h: Math.min(0.8, Math.max(0.15, height)),
      })
      toast('Photo remplacée.')
    } catch (error) {
      toast((error as Error).message || 'Import impossible.', 'error')
    } finally {
      setPhotoBusy(false)
      if (photoRef.current) photoRef.current.value = ''
    }
  }

  const refreshMap = async (place: Place, zoom: number) => {
    setMapBusy(true)
    try {
      const asset = await createMapSnapshot(place, zoom)
      await addAssetObject(asset)
      if (selected?.type === 'map') {
        onUpdateElement(selected.id, {
          assetId: asset.id,
          mapPlace: place,
          mapZoom: zoom,
        })
      }
      toast('Extrait de carte mis à jour.')
    } catch (error) {
      console.error(error)
      toast('La carte est indisponible hors connexion pour le moment.', 'warning')
    } finally {
      setMapBusy(false)
    }
  }

  return (
    <aside className="inspector">
      <div className="inspector-grabber" aria-hidden="true" />
      <header className="inspector-header">
        <div>
          <div className="eyebrow">{selected ? 'Élément sélectionné' : 'Réglages de la page'}</div>
          <h2 className="inspector-title">
            {selected ? TYPE_LABELS[selected.type] ?? 'Élément' : `Page ${pageIndex + 1}`}
          </h2>
        </div>
        <div className="inspector-header-actions">
          {selected ? (
            <>
              <button
                type="button"
                className="icon-button icon-button-small"
                title="Dupliquer"
                onClick={() => onDuplicateElement(selected.id)}
              >
                <Layers size={16} strokeWidth={1.6} />
              </button>
              <button
                type="button"
                className="icon-button icon-button-small icon-danger"
                title="Supprimer"
                onClick={() => onDeleteElement(selected.id)}
              >
                <Trash2 size={16} strokeWidth={1.6} />
              </button>
            </>
          ) : null}
          <button type="button" className="icon-button icon-button-small inspector-close" onClick={onClose} aria-label="Fermer les réglages">
            <X size={17} strokeWidth={1.6} />
          </button>
        </div>
      </header>

      <div className="inspector-body">
        {selected ? (
          <>
            {TEXT_TYPES.includes(selected.type) ? (
              <>
                {selected.type === 'date' ? (
                  <Field label="Date affichée">
                    <input
                      className="input"
                      type="date"
                      value={/^\d{4}-\d{2}-\d{2}$/.test(selected.text ?? '') ? selected.text : ''}
                      onChange={(event) => onUpdateElement(selected.id, { text: event.target.value })}
                    />
                  </Field>
                ) : (
                  <Field label="Contenu">
                    <textarea
                      className={cx('input textarea', selected.type === 'heading' && 'textarea-large')}
                      rows={selected.type === 'heading' ? 2 : 4}
                      value={selected.text ?? ''}
                      onChange={(event) => onUpdateElement(selected.id, { text: event.target.value })}
                    />
                  </Field>
                )}
                <div className="field">
                  <span className="field-label">Typographie</span>
                  <div className="segmented">
                    {FONT_OPTIONS.map((font) => (
                      <button
                        key={font.id}
                        type="button"
                        aria-pressed={(selected.font ?? (selected.type === 'heading' ? 'serif' : 'serif')) === font.id}
                        onClick={() => onUpdateElement(selected.id, { font: font.id })}
                      >
                        <span className={`font-sample font-${font.id}`}>Aa</span>
                        {font.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Field label={`Taille — ${(selected.fontSize ?? 2.6).toFixed(1)}`}>
                  <input
                    type="range"
                    min={1}
                    max={selected.type === 'heading' ? 14 : 8}
                    step={0.1}
                    value={selected.fontSize ?? 2.6}
                    onChange={(event) =>
                      onUpdateElement(selected.id, { fontSize: Number(event.target.value) })
                    }
                  />
                </Field>
                <div className="field-row">
                  <div className="field">
                    <span className="field-label">Alignement</span>
                    <div className="segmented segmented-compact">
                      {(['left', 'center', 'right'] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          aria-pressed={(selected.align ?? 'left') === align}
                          onClick={() => onUpdateElement(selected.id, { align })}
                        >
                          {align === 'left' ? 'G' : align === 'center' ? 'C' : 'D'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <span className="field-label">Style</span>
                    <div className="segmented segmented-compact">
                      <button
                        type="button"
                        aria-pressed={Boolean(selected.bold)}
                        onClick={() => onUpdateElement(selected.id, { bold: !selected.bold })}
                      >
                        <strong>B</strong>
                      </button>
                      <button
                        type="button"
                        aria-pressed={Boolean(selected.italic)}
                        onClick={() => onUpdateElement(selected.id, { italic: !selected.italic })}
                      >
                        <em>I</em>
                      </button>
                    </div>
                  </div>
                </div>
                <div className="field">
                  <span className="field-label">Encre</span>
                  <div className="color-swatches color-swatches-small">
                    {INK_COLORS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        className={cx('color-swatch', (selected.color ?? '#2e2a24') === color.value && 'is-active')}
                        style={{ background: color.value }}
                        onClick={() => onUpdateElement(selected.id, { color: color.value })}
                        aria-label={color.name}
                        title={color.name}
                      />
                    ))}
                  </div>
                </div>
                {selected.type === 'place' && page.place ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-small"
                    onClick={() => onUpdateElement(selected.id, { text: page.place?.name })}
                  >
                    <MapPin size={15} strokeWidth={1.7} />
                    Utiliser « {page.place.name} »
                  </button>
                ) : null}
              </>
            ) : null}

            {selected.type === 'photo' ? (
              <>
                <div className="field">
                  <span className="field-label">Présentation</span>
                  <div className="photo-style-grid">
                    {PHOTO_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        className={cx('photo-style-option', selected.photoStyle === style.id && 'is-active')}
                        onClick={() => onUpdateElement(selected.id, { photoStyle: style.id as PhotoStyle })}
                        title={style.label}
                      >
                        <span className={cx('photo-style-mini', `mini-${style.id}`)}>
                          {selected.assetId && assets[selected.assetId] ? (
                            <img src={assets[selected.assetId].dataUrl} alt="" />
                          ) : null}
                        </span>
                        <span>{style.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <Field label="Légende">
                  <input
                    className="input"
                    value={selected.caption ?? ''}
                    onChange={(event) => onUpdateElement(selected.id, { caption: event.target.value })}
                    placeholder="Un mot sur cette photo…"
                  />
                </Field>
                <Field label={`Zoom — ${(selected.zoom ?? 1).toFixed(1)}×`}>
                  <input
                    type="range"
                    min={1}
                    max={2.6}
                    step={0.05}
                    value={selected.zoom ?? 1}
                    onChange={(event) => onUpdateElement(selected.id, { zoom: Number(event.target.value) })}
                  />
                </Field>
                <div className="field-row">
                  <Field label="Horizontal">
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.02}
                      value={selected.offsetX ?? 0}
                      onChange={(event) =>
                        onUpdateElement(selected.id, { offsetX: Number(event.target.value) })
                      }
                    />
                  </Field>
                  <Field label="Vertical">
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.02}
                      value={selected.offsetY ?? 0}
                      onChange={(event) =>
                        onUpdateElement(selected.id, { offsetY: Number(event.target.value) })
                      }
                    />
                  </Field>
                </div>
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) => void replacePhoto(event.target.files?.[0])}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => photoRef.current?.click()}
                  disabled={photoBusy}
                >
                  {photoBusy ? <Spinner /> : <ImagePlus size={15} strokeWidth={1.7} />}
                  Remplacer la photo
                </button>
              </>
            ) : null}

            {selected.type === 'sticker' ? (
              <>
                <div className="field">
                  <span className="field-label">Autocollant</span>
                  <div className="sticker-picker">
                    {STICKERS.map((sticker) => (
                      <button
                        key={sticker.id}
                        type="button"
                        className={cx('sticker-choice', selected.sticker === sticker.id && 'is-active')}
                        onClick={() => onUpdateElement(selected.id, { sticker: sticker.id })}
                        title={sticker.label}
                      >
                        <StickerGlyph name={sticker.id} />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field">
                  <span className="field-label">Forme</span>
                  <div className="segmented segmented-wrap">
                    {STICKER_SHAPES.map((shape) => (
                      <button
                        key={shape.id}
                        type="button"
                        aria-pressed={(selected.stickerShape ?? 'plain') === shape.id}
                        onClick={() => onUpdateElement(selected.id, { stickerShape: shape.id })}
                      >
                        {shape.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field">
                  <span className="field-label">Couleur</span>
                  <div className="color-swatches">
                    {INK_COLORS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        className={cx('color-swatch', selected.stickerColor === color.value && 'is-active')}
                        style={{ background: color.value }}
                        onClick={() => onUpdateElement(selected.id, { stickerColor: color.value })}
                        aria-label={color.name}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            {selected.type === 'tape' ? (
              <div className="field">
                <span className="field-label">Couleur du ruban</span>
                <div className="color-swatches">
                  {['#c9b28d', '#b98c77', '#9aa48c', '#b7a3b9', '#d3c4a4'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={cx('color-swatch', selected.tapeColor === color && 'is-active')}
                      style={{ background: color }}
                      onClick={() => onUpdateElement(selected.id, { tapeColor: color })}
                      aria-label={color}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {selected.type === 'swatch' ? (
              <div className="field">
                <span className="field-label">Couleur</span>
                <div className="color-swatches">
                  {INK_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      className={cx('color-swatch', selected.color === color.value && 'is-active')}
                      style={{ background: color.value }}
                      onClick={() => onUpdateElement(selected.id, { color: color.value })}
                      aria-label={color.name}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {selected.type === 'line' ? (
              <>
                <div className="field">
                  <span className="field-label">Trait</span>
                  <div className="segmented">
                    {(['solid', 'dashed', 'dotted'] as const).map((lineStyle) => (
                      <button
                        key={lineStyle}
                        type="button"
                        aria-pressed={selected.lineStyle === lineStyle}
                        onClick={() => onUpdateElement(selected.id, { lineStyle })}
                      >
                        {lineStyle === 'solid' ? 'Plein' : lineStyle === 'dashed' ? 'Tirets' : 'Pointillés'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field">
                  <span className="field-label">Couleur</span>
                  <div className="color-swatches">
                    {INK_COLORS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        className={cx('color-swatch', selected.color === color.value && 'is-active')}
                        style={{ background: color.value }}
                        onClick={() => onUpdateElement(selected.id, { color: color.value })}
                        aria-label={color.name}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : null}

            {selected.type === 'drawing' ? (
              <button
                type="button"
                className="btn btn-outline btn-small"
                onClick={() => onEditDrawing(selected)}
              >
                <PenLine size={15} strokeWidth={1.7} />
                Reprendre le dessin
              </button>
            ) : null}

            {selected.type === 'map' ? (
              <>
                <div className="map-inspector-note">
                  <MapPin size={16} strokeWidth={1.7} />
                  <span>{selected.mapPlace?.name ?? 'Aucun lieu associé'}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => setMapPickerOpen(true)}
                >
                  <MapPin size={15} strokeWidth={1.7} />
                  Changer le lieu
                </button>
                <Field label={`Niveau de zoom — ${selected.mapZoom ?? 12}`}>
                  <input
                    type="range"
                    min={4}
                    max={16}
                    step={1}
                    value={selected.mapZoom ?? 12}
                    onChange={(event) => {
                      onUpdateElement(selected.id, { mapZoom: Number(event.target.value) })
                    }}
                    onPointerUp={() => {
                      if (selected.mapPlace) {
                        void refreshMap(selected.mapPlace, selected.mapZoom ?? 12)
                      }
                    }}
                  />
                </Field>
                {selected.mapPlace ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => void refreshMap(selected.mapPlace!, selected.mapZoom ?? 12)}
                    disabled={mapBusy}
                  >
                    {mapBusy ? <Spinner /> : <RotateCw size={15} strokeWidth={1.7} />}
                    Régénérer l’extrait
                  </button>
                ) : null}
              </>
            ) : null}

            <div className="inspector-separator" />
            <div className="field-row">
              <Field label={`Rotation — ${Math.round(selected.rotation)}°`}>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={selected.rotation}
                  onChange={(event) =>
                    onUpdateElement(selected.id, { rotation: Number(event.target.value) })
                  }
                />
              </Field>
            </div>
            <div className="field">
              <span className="field-label">Ordre</span>
              <div className="btn-row">
                <button type="button" className="btn btn-outline btn-small" onClick={() => onLayer(selected.id, 'front')}>
                  <ArrowUp size={15} strokeWidth={1.7} /> Avant
                </button>
                <button type="button" className="btn btn-outline btn-small" onClick={() => onLayer(selected.id, 'back')}>
                  <ArrowDown size={15} strokeWidth={1.7} /> Arrière
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <Field label="Titre de la page">
              <input
                className="input"
                value={page.title}
                onChange={(event) => onUpdatePage({ title: event.target.value })}
                placeholder="Ex. Une matinée à Sienne"
              />
            </Field>
            <Field label="Date du souvenir">
              <input
                className="input"
                type="date"
                value={page.date ?? ''}
                onChange={(event) => onUpdatePage({ date: event.target.value })}
              />
            </Field>
            <div className="field">
              <span className="field-label">Catégorie</span>
              <div className="chips-wrap">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={cx('chip', page.category === category && 'is-active')}
                    onClick={() => onUpdatePage({ category: page.category === category ? '' : category })}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field-label">Lieu associé</span>
              {page.place ? (
                <div className="place-current">
                  <div className="place-current-text">
                    <MapPin size={16} strokeWidth={1.7} />
                    <div>
                      <strong>{page.place.name}</strong>
                      <small>
                        {page.place.lat.toFixed(3)}, {page.place.lng.toFixed(3)}
                      </small>
                    </div>
                  </div>
                  <div className="btn-row">
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => setPlaceOpen(true)}>
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => updatePlace(undefined)}
                    >
                      Retirer
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn btn-outline btn-small" onClick={() => setPlaceOpen(true)}>
                  <MapPin size={15} strokeWidth={1.7} />
                  Ajouter un lieu
                </button>
              )}
              {page.place ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={onAddMapFromPage}
                >
                  <Plus size={15} strokeWidth={1.7} />
                  Insérer un extrait de carte
                </button>
              ) : null}
            </div>
            <div className="field">
              <span className="field-label">Papier</span>
              <div className="paper-choices">
                {PAGE_BACKGROUNDS.map((background) => (
                  <button
                    key={background.id}
                    type="button"
                    className={cx('paper-choice', page.background === background.id && 'is-active')}
                    onClick={() => onUpdatePage({ background: background.id })}
                    title={background.label}
                  >
                    <span className={cx('paper-choice-swatch', `paper-${background.id}`)} />
                    <span>{background.label}</span>
                  </button>
                ))}
              </div>
            </div>
            {page.sketches?.length ? (
              <div className="field">
                <span className="field-label">Annotations au stylet</span>
                {confirmSketches ? (
                  <button
                    type="button"
                    className="btn btn-danger btn-small"
                    onClick={() => {
                      onUpdatePage({ sketches: [] })
                      setConfirmSketches(false)
                    }}
                  >
                    <Check size={15} strokeWidth={1.7} /> Effacer les annotations
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => setConfirmSketches(true)}
                    onBlur={() => setConfirmSketches(false)}
                  >
                    <PenLine size={15} strokeWidth={1.7} /> Effacer les annotations
                  </button>
                )}
              </div>
            ) : null}
            <div className="inspector-separator" />
            <div className="page-summary">
              <div>
                <Calendar size={15} strokeWidth={1.7} />
                <span>{page.date ? formatDate(page.date) : 'Sans date'}</span>
              </div>
              <div>
                <Layers size={15} strokeWidth={1.7} />
                <span>{page.elements.length} élément{page.elements.length > 1 ? 's' : ''}</span>
              </div>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-outline btn-small" onClick={onDuplicatePage}>
                <Layers size={15} strokeWidth={1.7} /> Dupliquer la page
              </button>
              {confirmDeletePage ? (
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  onClick={() => {
                    onDeletePage()
                    setConfirmDeletePage(false)
                  }}
                >
                  <Check size={15} strokeWidth={1.7} /> Confirmer
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => setConfirmDeletePage(true)}
                  onBlur={() => setConfirmDeletePage(false)}
                >
                  <Trash2 size={15} strokeWidth={1.7} /> Supprimer
                </button>
              )}
            </div>
            <p className="inspector-footnote">
              Carnet « {notebook.title} » · page {pageIndex + 1} sur {notebook.pages.length}
            </p>
          </>
        )}
      </div>

      <PlacePicker
        open={placeOpen}
        initial={page.place}
        onClose={() => setPlaceOpen(false)}
        onSelect={(place) => updatePlace(place)}
      />
      <PlacePicker
        open={mapPickerOpen}
        initial={selected?.mapPlace ?? page.place}
        onClose={() => setMapPickerOpen(false)}
        title="Choisir le lieu de la carte"
        onSelect={(place) => void refreshMap(place, selected?.mapZoom ?? 12)}
      />
    </aside>
  )
}
