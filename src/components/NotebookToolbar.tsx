import {
  AlignLeft,
  Calendar,
  ImageIcon,
  MapPin,
  Map as MapIcon,
  PenLine,
  PenTool,
  Quote,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Type,
  Underline,
} from 'lucide-react'
import type { ElementType } from '../types'

const TOOLS: { type: ElementType; label: string; icon: typeof Type }[] = [
  { type: 'heading', label: 'Titre', icon: Type },
  { type: 'text', label: 'Texte', icon: AlignLeft },
  { type: 'date', label: 'Date', icon: Calendar },
  { type: 'place', label: 'Lieu', icon: MapPin },
  { type: 'caption', label: 'Légende', icon: Underline },
  { type: 'quote', label: 'Citation', icon: Quote },
  { type: 'tape', label: 'Ruban', icon: Sparkles },
  { type: 'line', label: 'Filet', icon: AlignLeft },
]

export function NotebookToolbar({
  onAdd,
  onPhoto,
  onDrawing,
  onStylus,
  onSticker,
  onMap,
  onSettings,
  onMoodboard,
}: {
  onAdd: (type: ElementType) => void
  onPhoto: () => void
  onDrawing: () => void
  onStylus: () => void
  onSticker: () => void
  onMap: () => void
  onSettings: () => void
  onMoodboard?: () => void
}) {
  return (
    <div className="toolbar" role="toolbar" aria-label="Outils de composition">
      <div className="toolbar-group">
        <button type="button" className="tool" onClick={onPhoto}>
          <ImageIcon size={19} strokeWidth={1.6} />
          <span>Photo</span>
        </button>
        <button type="button" className="tool" onClick={() => onAdd('heading')}>
          <Type size={19} strokeWidth={1.6} />
          <span>Titre</span>
        </button>
        <button type="button" className="tool" onClick={() => onAdd('text')}>
          <AlignLeft size={19} strokeWidth={1.6} />
          <span>Texte</span>
        </button>
        <button type="button" className="tool" onClick={() => onAdd('date')}>
          <Calendar size={19} strokeWidth={1.6} />
          <span>Date</span>
        </button>
        <button type="button" className="tool" onClick={() => onAdd('place')}>
          <MapPin size={19} strokeWidth={1.6} />
          <span>Lieu</span>
        </button>
        <button type="button" className="tool" onClick={() => onAdd('caption')}>
          <Underline size={19} strokeWidth={1.6} />
          <span>Légende</span>
        </button>
        <button type="button" className="tool" onClick={onSticker}>
          <Sticker size={19} strokeWidth={1.6} />
          <span>Autocollant</span>
        </button>
        <button type="button" className="tool" onClick={onDrawing}>
          <PenLine size={19} strokeWidth={1.6} />
          <span>Dessin</span>
        </button>
        <button type="button" className="tool" onClick={onStylus}>
          <PenTool size={19} strokeWidth={1.6} />
          <span>Stylo</span>
        </button>
        <button type="button" className="tool" onClick={onMap}>
          <MapIcon size={19} strokeWidth={1.6} />
          <span>Carte</span>
        </button>
        <button type="button" className="tool" onClick={() => onAdd('tape')}>
          <Sparkles size={19} strokeWidth={1.6} />
          <span>Ruban</span>
        </button>
        <button type="button" className="tool" onClick={() => onAdd('line')}>
          <Underline size={19} strokeWidth={1.6} />
          <span>Filet</span>
        </button>
      </div>
      {onMoodboard ? (
        <button type="button" className="tool tool-moodboard" onClick={onMoodboard}>
          <Sparkles size={19} strokeWidth={1.6} />
          <span>Moodboard</span>
        </button>
      ) : null}
      <div className="toolbar-divider" aria-hidden="true" />
      <button type="button" className="tool tool-settings" onClick={onSettings}>
        <SlidersHorizontal size={19} strokeWidth={1.6} />
        <span>Réglages</span>
      </button>
    </div>
  )
}

export const ALL_TOOLS = TOOLS
