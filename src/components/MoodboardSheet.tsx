import { useEffect, useRef, useState } from 'react'
import { Camera, Check, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import type { Asset } from '../types'
import { assetFromFile } from '../lib/image'
import { findPhotosFromReference, type FoundPhoto } from '../lib/imageSearch'
import { useCreation, type CreationCard } from '../lib/creationStore'
import { Modal, useToast } from './Ui'
import { cx } from '../lib/utils'

// Création d'un moodboard IA, pensée pour le téléphone :
// une photo de référence → l'IA cherche des photos qui lui ressemblent vraiment
// → on garde celles qu'on aime → une carte.
export function MoodboardSheet({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (card: CreationCard) => void
}) {
  const creation = useCreation()
  const { toast } = useToast()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [reference, setReference] = useState<Asset | null>(null)
  const [title, setTitle] = useState('')
  const [thoughts, setThoughts] = useState('')
  const [found, setFound] = useState<FoundPhoto[]>([])
  const [kept, setKept] = useState<Set<string>>(new Set())
  const [palette, setPalette] = useState<string[]>([])
  const [concepts, setConcepts] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!open) return
    setReference(null)
    setTitle('')
    setThoughts('')
    setFound([])
    setKept(new Set())
    setPalette([])
    setConcepts([])
    setNote('')
  }, [open])

  const pick = async (file?: File) => {
    if (!file) return
    try {
      setReference(await assetFromFile(file))
      setFound([])
      setNote('')
    } catch (error) {
      toast((error as Error).message || 'Image illisible.', 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const search = async () => {
    if (!reference) return
    setSearching(true)
    setNote('Préparation de l’IA visuelle…')
    try {
      const result = await findPhotosFromReference(reference, thoughts, 9, setNote)
      setFound(result.photos)
      setKept(new Set(result.photos.map((photo) => photo.asset.id)))
      setPalette(result.palette)
      setConcepts(result.concepts)
      const mean = Math.round(
        (result.photos.reduce((sum, photo) => sum + photo.similarity, 0) / Math.max(1, result.photos.length)) * 100,
      )
      setNote(`${result.photos.length} photos proches · ressemblance ${mean} %`)
      if (!title && result.concepts[0]) {
        setTitle(result.concepts[0].charAt(0).toUpperCase() + result.concepts[0].slice(1))
      }
    } catch (error) {
      setNote('')
      toast((error as Error).message || 'Recherche impossible pour le moment.', 'error')
    } finally {
      setSearching(false)
    }
  }

  const toggle = (id: string) =>
    setKept((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const save = async () => {
    if (!reference) return
    const chosen = found.filter((photo) => kept.has(photo.asset.id))
    const assets = [reference, ...chosen.map((photo) => photo.asset)]
    try {
      await creation.addImages(assets)
      const card = creation.createCard({
        kind: 'moodboard',
        title: title.trim() || 'Moodboard',
        text: thoughts.trim(),
        tags: concepts.slice(0, 4),
        concepts,
        palette,
        color: '#b76548',
        imageIds: assets.map((asset) => asset.id),
        credits: chosen.map((photo) => ({
          creator: photo.creator,
          license: photo.license,
          sourceUrl: photo.sourceUrl,
        })),
      })
      toast('Moodboard ajouté à ton espace création.')
      onCreated(card)
      onClose()
    } catch (error) {
      toast((error as Error).message || 'Enregistrement impossible.', 'error')
    }
  }

  return (
    <Modal
      open={open}
      onClose={searching ? () => {} : onClose}
      eyebrow="IA visuelle · sur ton appareil"
      title="Nouveau moodboard"
      width="640px"
      className="sheet"
      footer={
        <>
          {found.length ? (
            <button type="button" className="btn btn-ghost" onClick={() => void search()} disabled={searching}>
              <RefreshCw size={15} strokeWidth={1.7} /> Relancer
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={searching}>
              Annuler
            </button>
          )}
          {found.length ? (
            <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={searching}>
              <Check size={16} strokeWidth={1.8} /> Créer la carte · {kept.size + 1}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void search()}
              disabled={!reference || searching}
            >
              {searching ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} strokeWidth={1.7} />}
              {searching ? 'L’IA cherche…' : 'Trouver des photos'}
            </button>
          )}
        </>
      }
    >
      <div className="mbs">
        <button
          type="button"
          className={cx('mbs-reference', reference && 'has-image')}
          onClick={() => fileRef.current?.click()}
          disabled={searching}
        >
          {reference ? (
            <>
              <img src={reference.dataUrl} alt="Référence" />
              <span className="mbs-reference-tag">Référence · toucher pour changer</span>
            </>
          ) : (
            <span className="mbs-reference-empty">
              <Camera size={26} strokeWidth={1.4} />
              <strong>Choisis une photo</strong>
              <small>Galerie ou appareil photo. L’IA cherche des images qui lui ressemblent.</small>
            </span>
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => void pick(event.target.files?.[0])}
        />

        <div className="mbs-fields">
          <input
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Titre (facultatif)"
          />
          <input
            className="input"
            value={thoughts}
            onChange={(event) => setThoughts(event.target.value)}
            placeholder="Tes mots pour guider l’IA : site web moderne, brume, néon…"
          />
        </div>

        {searching || note ? (
          <div className={cx('mbs-note', searching && 'is-working')}>
            {searching ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} strokeWidth={1.7} />}
            <span>{note}</span>
          </div>
        ) : null}

        {concepts.length ? (
          <div className="mbs-concepts">
            <span>L’IA voit</span>
            {concepts.map((concept) => (
              <em key={concept}>{concept}</em>
            ))}
          </div>
        ) : null}

        {found.length ? (
          <>
            <p className="mbs-hint">Touche une photo pour la retirer.</p>
            <div className="mbs-grid">
              {found.map((photo) => {
                const on = kept.has(photo.asset.id)
                return (
                  <button
                    key={photo.asset.id}
                    type="button"
                    className={cx('mbs-photo', !on && 'is-off')}
                    onClick={() => toggle(photo.asset.id)}
                  >
                    <img src={photo.asset.dataUrl} alt="" loading="lazy" />
                    <span className="mbs-photo-score">{Math.round(photo.similarity * 100)} %</span>
                    {on ? (
                      <span className="mbs-photo-check">
                        <Check size={13} strokeWidth={2.4} />
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
            {palette.length ? (
              <div className="mbs-palette">
                {palette.map((color) => (
                  <span key={color} style={{ background: color }} />
                ))}
              </div>
            ) : null}
            <p className="mbs-credit">Photos libres : Openverse · Wikimedia Commons</p>
          </>
        ) : null}
      </div>
    </Modal>
  )
}
