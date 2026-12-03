import type {
  ElementType,
  Notebook,
  NotebookCover,
  NotebookKind,
  Page,
  PageElement,
  Place,
  FontFamily,
} from '../types'
import { todayISO, uid } from './utils'

export interface NotebookDraft {
  title: string
  subtitle?: string
  cover?: Partial<NotebookCover>
  createdAt?: string
  withIntroPage?: boolean
  kind?: NotebookKind
  folderId?: string
}

export const DEFAULT_COVER: NotebookCover = {
  color: '#a85a41',
  style: 'linen',
  ribbon: '#c9a978',
}

const ELEMENT_DEFAULTS: Record<
  ElementType,
  Partial<PageElement> & { w: number; h: number; x: number; y: number }
> = {
  photo: { x: 0.18, y: 0.2, w: 0.64, h: 0.42 },
  text: { x: 0.14, y: 0.22, w: 0.72, h: 0.16, text: 'Écrivez ici vos souvenirs…', fontSize: 2.7 },
  heading: { x: 0.12, y: 0.18, w: 0.76, h: 0.14, text: 'Un titre', fontSize: 7.4 },
  subheading: { x: 0.14, y: 0.26, w: 0.72, h: 0.06, text: 'SOUS-TITRE', fontSize: 2.1 },
  date: { x: 0.16, y: 0.16, w: 0.4, h: 0.05, fontSize: 1.9 },
  place: { x: 0.16, y: 0.21, w: 0.55, h: 0.055, fontSize: 2.0 },
  caption: { x: 0.2, y: 0.66, w: 0.6, h: 0.06, text: 'Une légende…', fontSize: 2.3 },
  quote: {
    x: 0.16,
    y: 0.25,
    w: 0.68,
    h: 0.18,
    text: '« Les souvenirs sont des paysages que l’on porte en soi. »',
    fontSize: 3.4,
  },
  sticker: { x: 0.44, y: 0.24, w: 0.11, h: 0.08, rotation: -4 },
  drawing: { x: 0.18, y: 0.22, w: 0.64, h: 0.4 },
  tape: { x: 0.35, y: 0.18, w: 0.3, h: 0.06, rotation: -3 },
  line: { x: 0.25, y: 0.4, w: 0.5, h: 0.01 },
  map: { x: 0.18, y: 0.2, w: 0.64, h: 0.44 },
  swatch: { x: 0.2, y: 0.75, w: 0.08, h: 0.035, color: '#b76548' },
}

export const FONT_STACKS: Record<FontFamily, string> = {
  serif: '"DM Serif Display", "Iowan Old Style", Palatino, Georgia, serif',
  sans: '"DM Sans", "Helvetica Neue", Arial, sans-serif',
  mono: '"DM Mono", "SFMono-Regular", Consolas, monospace',
  hand: 'Caveat, "Bradley Hand", cursive',
}

export function createElement(
  type: ElementType,
  partial: Partial<PageElement> = {},
  z = 1,
): PageElement {
  const defaults = ELEMENT_DEFAULTS[type]
  const now = new Date().toISOString()
  const base: PageElement = {
    id: uid('el'),
    type,
    rotation: 0,
    z,
    createdAt: now,
    ...defaults,
    ...partial,
  }
  if (type === 'photo') {
    base.photoStyle = partial.photoStyle ?? 'classic'
    base.zoom = partial.zoom ?? 1
    base.offsetX = partial.offsetX ?? 0
    base.offsetY = partial.offsetY ?? 0
    base.caption = partial.caption ?? ''
  }
  if (type === 'sticker') {
    base.sticker = partial.sticker ?? 'plane'
    base.stickerShape = partial.stickerShape ?? 'plain'
    base.stickerColor = partial.stickerColor ?? '#9c5741'
  }
  if (type === 'tape') {
    base.tapeColor = partial.tapeColor ?? '#c9b28d'
  }
  if (type === 'line') {
    base.lineStyle = partial.lineStyle ?? 'solid'
    base.color = partial.color ?? '#a08d72'
  }
  if (type === 'swatch') {
    base.color = partial.color ?? '#b76548'
  }
  if (type === 'date') {
    base.text = partial.text ?? todayISO()
  }
  if (type === 'place') {
    base.text = partial.text ?? 'Quelque part'
  }
  if (type === 'map') {
    base.mapPlace = partial.mapPlace
    base.mapZoom = partial.mapZoom ?? 12
  }
  return base
}

export function createPage(partial: Partial<Page> = {}): Page {
  const now = new Date().toISOString()
  return {
    id: uid('page'),
    title: '',
    date: todayISO(),
    category: 'Souvenir',
    background: 'plain',
    elements: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  }
}

export function createNotebook(draft: NotebookDraft): Notebook {
  const now = new Date().toISOString()
  const id = uid('nb')
  const title = draft.title.trim() || 'Carnet sans titre'
  const subtitle = draft.subtitle?.trim() ?? ''
  const cover: NotebookCover = { ...DEFAULT_COVER, ...draft.cover }
  const kind: NotebookKind = draft.kind ?? 'memories'
  const pages: Page[] = []
  const introCategory = kind === 'inspiration' ? 'Moodboard' : 'Personnel'
  const introKicker = kind === 'inspiration' ? 'INSPIRATION' : 'CARNET'
  const introText =
    kind === 'inspiration'
      ? subtitle || 'Un mur pour les idées, les matières et les couleurs.'
      : subtitle || 'Quelques pages pour garder ce qui compte.'

  if (draft.withIntroPage !== false) {
    const intro = createPage({ title: kind === 'inspiration' ? 'Inspiration' : 'Bienvenue', background: 'plain', category: introCategory })
    intro.elements = [
      createElement(
        'subheading',
        { x: 0.12, y: 0.24, w: 0.76, h: 0.05, text: introKicker, align: 'center', fontSize: 2, color: '#8a7659' },
        1,
      ),
      createElement(
        'heading',
        { x: 0.12, y: 0.3, w: 0.76, h: 0.22, text: title, align: 'center', fontSize: 8.2 },
        2,
      ),
      createElement(
        'line',
        { x: 0.4, y: 0.53, w: 0.2, h: 0.008, color: '#b6a184' },
        3,
      ),
      createElement(
        'text',
        {
          x: 0.16,
          y: 0.57,
          w: 0.68,
          h: 0.1,
          text: introText,
          align: 'center',
          fontSize: 2.6,
        },
        4,
      ),
      createElement(
        'date',
        { x: 0.3, y: 0.76, w: 0.4, h: 0.05, text: draft.createdAt ?? todayISO(), align: 'center', fontSize: 1.9, color: '#8a7659' },
        5,
      ),
    ]
    pages.push(intro)
    pages.push(createPage({ background: 'plain' }))
  } else {
    pages.push(createPage({ background: 'plain' }))
  }

  return {
    id,
    title,
    subtitle,
    kind,
    folderId: draft.folderId,
    createdAt: draft.createdAt ?? now,
    updatedAt: now,
    cover,
    pages,
  }
}

export function cloneNotebook(notebook: Notebook): Notebook {
  const now = new Date().toISOString()
  const pages = notebook.pages.map((page) => ({
    ...page,
    id: uid('page'),
    createdAt: now,
    updatedAt: now,
    elements: page.elements.map((element) => ({
      ...element,
      id: uid('el'),
      createdAt: now,
    })),
  }))
  return {
    ...notebook,
    id: uid('nb'),
    title: `${notebook.title} (copie)`,
    createdAt: now,
    updatedAt: now,
    pages,
    cover: { ...notebook.cover },
  }
}

export function elementCountOfType(page: Page, type: ElementType): number {
  return page.elements.filter((element) => element.type === type).length
}

export function nextZ(page: Page): number {
  return page.elements.reduce((max, element) => Math.max(max, element.z), 0) + 1
}

export function collectAssetIds(notebooks: Notebook[]): Set<string> {
  const ids = new Set<string>()
  for (const notebook of notebooks) {
    if (notebook.cover.imageId) ids.add(notebook.cover.imageId)
    for (const page of notebook.pages) {
      for (const element of page.elements) {
        if (element.assetId) ids.add(element.assetId)
      }
      for (const sketchId of page.sketches ?? []) {
        ids.add(sketchId)
      }
    }
  }
  return ids
}

export function notebookStats(notebook: Notebook): {
  pages: number
  photos: number
  places: number
  words: number
} {
  let photos = 0
  let words = 0
  const places = new Set<string>()
  for (const page of notebook.pages) {
    if (page.place) places.add(page.place.name)
    for (const element of page.elements) {
      if (element.type === 'photo') photos += 1
      if (element.text) words += element.text.trim().split(/\s+/).filter(Boolean).length
      if (element.caption) words += element.caption.trim().split(/\s+/).filter(Boolean).length
    }
  }
  return { pages: notebook.pages.length, photos, places: places.size, words }
}

export function placeLabel(place?: Place): string {
  if (!place) return ''
  return place.name
}

export function coverStyleLabel(style: string): string {
  switch (style) {
    case 'leather':
      return 'Cuir patiné'
    case 'paper':
      return 'Papier'
    case 'cloth':
      return 'Toile'
    default:
      return 'Toile de lin'
  }
}

export function pagePlainText(page: Page): string {
  const parts: string[] = [page.title, page.category ?? '', page.place?.name ?? '']
  for (const element of page.elements) {
    if (element.text) parts.push(element.text)
    if (element.caption) parts.push(element.caption)
  }
  return parts.filter(Boolean).join(' · ')
}
