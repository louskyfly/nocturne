import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Copy,
  Download,
  ImagePlus,
  Lightbulb,
  LayoutGrid,
  Pin,
  Plus,
  Search,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from 'lucide-react'
import type { Asset } from '../types'
import { useStore } from '../lib/store'
import { assetFromFile } from '../lib/image'
import {
  CARD_COLORS,
  useCreation,
  type CardKind,
  type CreationCard,
} from '../lib/creationStore'
import { MoodboardSheet } from './MoodboardSheet'
import { Modal, useToast } from './Ui'
import { cx, downloadBlob, formatUpdated, normalize } from '../lib/utils'

type Filter = 'all' | 'pinned' | CardKind

const KIND_LABEL: Record<CardKind, string> = {
  prompt: 'Prompt',
  idea: 'Idée',
  moodboard: 'Moodboard',
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'pinned', label: 'Épinglées' },
  { id: 'prompt', label: 'Prompts' },
  { id: 'idea', label: 'Idées' },
  { id: 'moodboard', label: 'Moodboards' },
]

function KindIcon({ kind, size = 13 }: { kind: CardKind; size?: number }) {
  if (kind === 'prompt') return <Terminal size={size} strokeWidth={1.8} />
  if (kind === 'idea') return <Lightbulb size={size} strokeWidth={1.8} />
  return <LayoutGrid size={size} strokeWidth={1.8} />
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

export function CreationView({ onOpenNotebook }: { onOpenNotebook: (id: string) => void }) {
  const creation = useCreation()
  const store = useStore()
  const { toast } = useToast()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState<{ card?: CreationCard; kind: CardKind } | null>(null)
  const [moodboardOpen, setMoodboardOpen] = useState(false)
  const [lightbox, setLightbox] = useState<string | null>(null)

  const oldInspirations = store.notebooks.filter((notebook) => notebook.kind === 'inspiration')

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: 0, pinned: 0, prompt: 0, idea: 0, moodboard: 0 }
    for (const card of creation.cards) {
      result.all += 1
      result[card.kind] += 1
      if (card.pinned) result.pinned += 1
    }
    return result
  }, [creation.cards])

  const visible = useMemo(() => {
    const q = normalize(query.trim())
    return creation.cards
      .filter((card) => {
        if (filter === 'pinned' && !card.pinned) return false
        if (filter !== 'all' && filter !== 'pinned' && card.kind !== filter) return false
        if (!q) return true
        return normalize(`${card.title} ${card.text} ${card.tags.join(' ')}`).includes(q)
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt.localeCompare(a.updatedAt))
  }, [creation.cards, filter, query])

  const start = (kind: CardKind) => {
    setMenuOpen(false)
    if (kind === 'moodboard') setMoodboardOpen(true)
    else setEditing({ kind })
  }

  const copyCard = async (card: CreationCard) => {
    const ok = await copyText(card.text || card.title)
    toast(ok ? 'Copié.' : 'Copie impossible.', ok ? 'success' : 'error')
  }

  const exportCreation = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      cards: creation.cards,
      images: Object.values(creation.images),
    }
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' })
    downloadBlob(blob, `nocturne-creation-${new Date().toISOString().slice(0, 10)}.json`)
    toast(
      `${creation.cards.length} cartes exportées, images comprises.`,
      'success',
    )
  }

  return (
    <div className="creation">
      <header className="creation-head">
        <div className="eyebrow">Espace création</div>
        <h1>
          Tes idées, <em>en cartes.</em>
        </h1>
        <label className="creation-search">
          <Search size={16} strokeWidth={1.7} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Chercher un prompt, une idée, un mot-clé…"
          />
          {query ? (
            <button type="button" onClick={() => setQuery('')} aria-label="Effacer">
              <X size={15} strokeWidth={1.7} />
            </button>
          ) : null}
        </label>
        <div className="creation-filters" role="tablist">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              className={cx(filter === item.id && 'is-active')}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
              <em>{counts[item.id]}</em>
            </button>
          ))}
        </div>
        <div className="creation-export">
          <button type="button" className="btn btn-outline" onClick={exportCreation}>
            <Download size={15} strokeWidth={1.7} /> Exporter mes prompts et idées
          </button>
          <span>
            {creation.cards.length} cartes, images comprises · fichier JSON
          </span>
        </div>
      </header>

      {creation.ready && !creation.cards.length ? (
        <div className="creation-empty">
          <Sparkles size={26} strokeWidth={1.3} />
          <h2>Ton espace est vide</h2>
          <p>Garde ici tes prompts, tes idées et tes moodboards IA, chacun sur sa carte.</p>
          <div className="creation-empty-actions">
            <button type="button" className="btn btn-primary" onClick={() => start('prompt')}>
              <Terminal size={15} strokeWidth={1.7} /> Un prompt
            </button>
            <button type="button" className="btn btn-outline" onClick={() => start('idea')}>
              <Lightbulb size={15} strokeWidth={1.7} /> Une idée
            </button>
            <button type="button" className="btn btn-outline" onClick={() => start('moodboard')}>
              <LayoutGrid size={15} strokeWidth={1.7} /> Un moodboard IA
            </button>
          </div>
        </div>
      ) : null}

      {creation.cards.length && !visible.length ? (
        <p className="creation-none">Aucune carte ne correspond.</p>
      ) : null}

      <div className="creation-grid">
        {visible.map((card) => (
          <article
            key={card.id}
            className={cx('ccard', `ccard-${card.kind}`)}
            style={{ ['--card' as string]: card.color }}
            onClick={() => setEditing({ card, kind: card.kind })}
          >
            {card.kind === 'moodboard' ? (
              <div className={cx('ccard-mosaic', `n${Math.min(4, card.imageIds.length)}`)}>
                {card.imageIds.slice(0, 4).map((imageId) => {
                  const image = creation.images[imageId]
                  return image ? <img key={imageId} src={image.dataUrl} alt="" loading="lazy" /> : null
                })}
              </div>
            ) : card.imageIds[0] && creation.images[card.imageIds[0]] ? (
              <img className="ccard-cover" src={creation.images[card.imageIds[0]].dataUrl} alt="" loading="lazy" />
            ) : null}
            <div className="ccard-body">
              <div className="ccard-meta">
                <span className="ccard-kind">
                  <KindIcon kind={card.kind} /> {KIND_LABEL[card.kind]}
                </span>
                {card.pinned ? <Pin size={12} strokeWidth={2} className="ccard-pin" /> : null}
              </div>
              {card.title ? <h3>{card.title}</h3> : null}
              {card.text ? <p className={cx(card.kind === 'prompt' && 'is-prompt')}>{card.text}</p> : null}
              {card.kind === 'moodboard' && card.palette?.length ? (
                <div className="ccard-palette">
                  {card.palette.map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </div>
              ) : null}
              {card.tags.length ? (
                <div className="ccard-tags">
                  {card.tags.slice(0, 4).map((tag) => (
                    <span key={tag}>#{tag}</span>
                  ))}
                </div>
              ) : null}
              {card.kind === 'prompt' ? (
                <button
                  type="button"
                  className="ccard-copy"
                  onClick={(event) => {
                    event.stopPropagation()
                    void copyCard(card)
                  }}
                >
                  <Copy size={13} strokeWidth={1.8} /> Copier
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {oldInspirations.length ? (
        <div className="creation-legacy">
          <BookOpen size={14} strokeWidth={1.7} />
          <span>Anciens carnets d’inspiration :</span>
          {oldInspirations.map((notebook) => (
            <button key={notebook.id} type="button" className="link-button" onClick={() => onOpenNotebook(notebook.id)}>
              {notebook.title}
            </button>
          ))}
        </div>
      ) : null}

      <div className={cx('creation-fab-wrap', menuOpen && 'is-open')}>
        {menuOpen ? <div className="creation-fab-scrim" onClick={() => setMenuOpen(false)} /> : null}
        {menuOpen ? (
          <div className="creation-fab-menu">
            <button type="button" onClick={() => start('moodboard')}>
              <LayoutGrid size={17} strokeWidth={1.7} /> Moodboard IA
            </button>
            <button type="button" onClick={() => start('idea')}>
              <Lightbulb size={17} strokeWidth={1.7} /> Idée
            </button>
            <button type="button" onClick={() => start('prompt')}>
              <Terminal size={17} strokeWidth={1.7} /> Prompt
            </button>
          </div>
        ) : null}
        <button
          type="button"
          className="creation-fab"
          onClick={() => setMenuOpen((value) => !value)}
          aria-label="Nouvelle carte"
        >
          <Plus size={24} strokeWidth={1.8} />
        </button>
      </div>

      <CardSheet
        target={editing}
        onClose={() => setEditing(null)}
        onCopy={(card) => void copyCard(card)}
        onImage={setLightbox}
      />
      <MoodboardSheet
        open={moodboardOpen}
        onClose={() => setMoodboardOpen(false)}
        onCreated={(card) => setEditing({ card, kind: 'moodboard' })}
      />

      {lightbox ? (
        <div className="creation-lightbox" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" />
        </div>
      ) : null}
    </div>
  )
}

function CardSheet({
  target,
  onClose,
  onCopy,
  onImage,
}: {
  target: { card?: CreationCard; kind: CardKind } | null
  onClose: () => void
  onCopy: (card: CreationCard) => void
  onImage: (src: string) => void
}) {
  const creation = useCreation()
  const { toast } = useToast()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [tags, setTags] = useState('')
  const [color, setColor] = useState(CARD_COLORS[0])
  const [pinned, setPinned] = useState(false)
  const [imageIds, setImageIds] = useState<string[]>([])
  const [pending, setPending] = useState<Asset | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const card = target?.card ? creation.cards.find((item) => item.id === target.card!.id) ?? target.card : undefined
  const kind = target?.kind ?? 'idea'

  useEffect(() => {
    if (!target) return
    const source = target.card
    setTitle(source?.title ?? '')
    setText(source?.text ?? '')
    setTags(source?.tags.join(', ') ?? '')
    setColor(source?.color ?? CARD_COLORS[target.kind === 'prompt' ? 3 : 1])
    setPinned(Boolean(source?.pinned))
    setImageIds(source?.imageIds ?? [])
    setPending(null)
    setConfirmDelete(false)
  }, [target])

  if (!target) return null

  const parsedTags = tags
    .split(/[,#]/)
    .map((tag) => tag.trim().toLocaleLowerCase('fr-FR'))
    .filter(Boolean)
    .slice(0, 8)

  const save = async () => {
    if (!title.trim() && !text.trim() && !pending && !imageIds.length) {
      onClose()
      return
    }
    let ids = imageIds
    if (pending) {
      await creation.addImages([pending])
      ids = [pending.id]
    }
    const patch = { title: title.trim(), text: text.trim(), tags: parsedTags, color, pinned, imageIds: ids }
    if (card) creation.updateCard(card.id, patch)
    else creation.createCard({ kind, ...patch })
    onClose()
  }

  const pickPhoto = async (file?: File) => {
    if (!file) return
    try {
      setPending(await assetFromFile(file))
    } catch (error) {
      toast((error as Error).message || 'Image illisible.', 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const coverSrc = pending?.dataUrl ?? (kind !== 'moodboard' && imageIds[0] ? creation.images[imageIds[0]]?.dataUrl : undefined)

  return (
    <Modal
      open
      onClose={() => void save()}
      eyebrow={card ? `${KIND_LABEL[kind]} · modifié ${formatUpdated(card.updatedAt)}` : `Nouvelle carte · ${KIND_LABEL[kind]}`}
      title={card ? title || KIND_LABEL[kind] : kind === 'prompt' ? 'Nouveau prompt' : 'Nouvelle idée'}
      width="600px"
      className="sheet"
      footer={
        <>
          {card ? (
            confirmDelete ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  creation.deleteCard(card.id)
                  toast('Carte supprimée.')
                  onClose()
                }}
              >
                <Trash2 size={15} strokeWidth={1.7} /> Confirmer
              </button>
            ) : (
              <button type="button" className="btn btn-ghost icon-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={15} strokeWidth={1.7} />
              </button>
            )
          ) : null}
          {card && (kind === 'prompt' || text) ? (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => onCopy({ ...card, text: text.trim(), title: title.trim() })}
            >
              <Copy size={15} strokeWidth={1.7} /> Copier
            </button>
          ) : null}
          <button type="button" className="btn btn-primary" onClick={() => void save()}>
            {card ? 'Terminé' : 'Ajouter'}
          </button>
        </>
      }
    >
      <div className="card-sheet">
        {kind === 'moodboard' ? (
          <div className="card-sheet-board">
            {imageIds.map((imageId, index) => {
              const image = creation.images[imageId]
              if (!image) return null
              return (
                <div key={imageId} className="card-sheet-board-item">
                  <img src={image.dataUrl} alt="" loading="lazy" onClick={() => onImage(image.dataUrl)} />
                  {index > 0 ? (
                    <button
                      type="button"
                      aria-label="Retirer"
                      onClick={() => setImageIds((current) => current.filter((item) => item !== imageId))}
                    >
                      <X size={12} strokeWidth={2.2} />
                    </button>
                  ) : (
                    <span>Réf.</span>
                  )}
                </div>
              )
            })}
          </div>
        ) : null}

        {kind === 'moodboard' && card?.palette?.length ? (
          <div className="card-sheet-palette">
            {card.palette.map((hex) => (
              <button
                key={hex}
                type="button"
                style={{ background: hex }}
                title={hex}
                onClick={() => void copyText(hex).then(() => toast(`${hex} copié.`))}
              />
            ))}
          </div>
        ) : null}

        <input
          className="input card-sheet-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Titre"
          autoFocus={!card}
        />
        <textarea
          className={cx('input textarea card-sheet-text', kind === 'prompt' && 'is-prompt')}
          rows={kind === 'prompt' ? 8 : 5}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={
            kind === 'prompt'
              ? 'Écris ou colle ton prompt…'
              : kind === 'idea'
                ? 'Note ton idée, même en vrac…'
                : 'Notes sur ce moodboard…'
          }
        />
        <input
          className="input"
          value={tags}
          onChange={(event) => setTags(event.target.value)}
          placeholder="Tags séparés par des virgules"
        />

        {kind === 'idea' ? (
          <div className="card-sheet-photo">
            {coverSrc ? (
              <div className="card-sheet-photo-preview">
                <img src={coverSrc} alt="" />
                <button
                  type="button"
                  aria-label="Retirer la photo"
                  onClick={() => {
                    setPending(null)
                    setImageIds([])
                  }}
                >
                  <X size={13} strokeWidth={2.2} />
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-outline btn-small" onClick={() => fileRef.current?.click()}>
                <ImagePlus size={15} strokeWidth={1.7} /> Ajouter une photo
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => void pickPhoto(event.target.files?.[0])}
            />
          </div>
        ) : null}

        <div className="card-sheet-row">
          <div className="card-sheet-colors">
            {CARD_COLORS.map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`Couleur ${value}`}
                className={cx(color === value && 'is-active')}
                style={{ background: value }}
                onClick={() => setColor(value)}
              />
            ))}
          </div>
          <button
            type="button"
            className={cx('card-sheet-pin', pinned && 'is-active')}
            onClick={() => setPinned((value) => !value)}
          >
            <Pin size={14} strokeWidth={1.8} /> {pinned ? 'Épinglée' : 'Épingler'}
          </button>
        </div>

        {kind === 'moodboard' && card?.credits?.length ? (
          <p className="card-sheet-credits">
            Photos libres (Openverse · Wikimedia Commons) : {card.credits.map((credit) => `${credit.creator} · ${credit.license}`).join(' — ')}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
