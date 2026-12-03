export type CoverStyle = 'linen' | 'leather' | 'paper' | 'cloth'

export interface NotebookCover {
  color: string
  style: CoverStyle
  imageId?: string
  ribbon: string
}

export interface Place {
  name: string
  lat: number
  lng: number
  country?: string
  region?: string
}

export type PageBackground = 'plain' | 'lined' | 'grid' | 'aged' | 'kraft'
export type NotebookKind = 'memories' | 'inspiration'

export interface Folder {
  id: string
  name: string
  kind: NotebookKind
  createdAt: string
}

export type ElementType =
  | 'photo'
  | 'text'
  | 'heading'
  | 'subheading'
  | 'date'
  | 'place'
  | 'caption'
  | 'quote'
  | 'sticker'
  | 'drawing'
  | 'tape'
  | 'line'
  | 'map'
  | 'swatch'

export type PhotoStyle = 'classic' | 'white' | 'polaroid' | 'rounded' | 'taped'
export type FontFamily = 'serif' | 'sans' | 'hand' | 'mono'
export type StickerShape = 'plain' | 'circle' | 'square' | 'stamp'

export interface PageElement {
  id: string
  type: ElementType
  x: number
  y: number
  w: number
  h: number
  rotation: number
  z: number
  assetId?: string
  text?: string
  font?: FontFamily
  fontSize?: number
  color?: string
  align?: 'left' | 'center' | 'right'
  bold?: boolean
  italic?: boolean
  photoStyle?: PhotoStyle
  zoom?: number
  offsetX?: number
  offsetY?: number
  caption?: string
  sticker?: string
  stickerShape?: StickerShape
  stickerColor?: string
  tapeColor?: string
  lineStyle?: 'solid' | 'dashed' | 'dotted'
  mapPlace?: Place
  mapZoom?: number
  createdAt: string
}

export interface Page {
  id: string
  title: string
  date?: string
  place?: Place
  category?: string
  background: PageBackground
  elements: PageElement[]
  sketches?: string[]
  createdAt: string
  updatedAt: string
}

export interface Notebook {
  id: string
  title: string
  subtitle: string
  kind?: NotebookKind
  folderId?: string
  createdAt: string
  updatedAt: string
  cover: NotebookCover
  pages: Page[]
}

export interface Asset {
  id: string
  dataUrl: string
  width: number
  height: number
  name?: string
  createdAt: string
}

export interface SavedNotebook {
  version: 1
  exportedAt: string
  notebooks: Notebook[]
  assets: Asset[]
  folders?: Folder[]
}

export const CATEGORIES = [
  'Voyage',
  'Souvenir',
  'Paysage',
  'Gastronomie',
  'Rencontre',
  'Aventure',
  'Personnel',
] as const

export const INSPIRATION_CATEGORIES = [
  'Moodboard',
  'Palette',
  'Matière',
  'Ambiance',
  'Texte',
] as const

export const COVER_COLORS = [
  { name: 'Terracotta', value: '#a85a41' },
  { name: 'Sauge', value: '#68725d' },
  { name: 'Ardoise', value: '#3b3832' },
  { name: 'Ocre', value: '#a98150' },
  { name: 'Bordeaux', value: '#663b34' },
  { name: 'Sable', value: '#b39a7d' },
  { name: 'Encre', value: '#262321' },
  { name: 'Olive', value: '#6a6746' },
]

export const COVER_STYLES: { id: CoverStyle; label: string }[] = [
  { id: 'linen', label: 'Toile de lin' },
  { id: 'leather', label: 'Cuir patiné' },
  { id: 'paper', label: 'Papier' },
  { id: 'cloth', label: 'Toile' },
]

export const PAGE_BACKGROUNDS: { id: PageBackground; label: string }[] = [
  { id: 'plain', label: 'Ivoire' },
  { id: 'lined', label: 'Ligné' },
  { id: 'grid', label: 'Quadrillé' },
  { id: 'aged', label: 'Ancien' },
  { id: 'kraft', label: 'Kraft' },
]

export const PHOTO_STYLES: { id: PhotoStyle; label: string }[] = [
  { id: 'classic', label: 'Classique' },
  { id: 'white', label: 'Bordure' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'rounded', label: 'Arrondi' },
  { id: 'taped', label: 'Papier collé' },
]

export const INK_COLORS = [
  { name: 'Encre', value: '#2e2a24' },
  { name: 'Sépia', value: '#6f5a44' },
  { name: 'Terracotta', value: '#9d553e' },
  { name: 'Sauge', value: '#5f715b' },
  { name: 'Ocre', value: '#a97c3f' },
  { name: 'Bordeaux', value: '#663b3a' },
]

export const STICKERS = [
  { id: 'plane', label: 'Avion' },
  { id: 'compass', label: 'Boussole' },
  { id: 'map', label: 'Carte' },
  { id: 'mountain', label: 'Montagne' },
  { id: 'sun', label: 'Soleil' },
  { id: 'palm', label: 'Palmier' },
  { id: 'camera', label: 'Appareil photo' },
  { id: 'coffee', label: 'Café' },
  { id: 'wine', label: 'Vin' },
  { id: 'tent', label: 'Tente' },
  { id: 'bike', label: 'Vélo' },
  { id: 'boat', label: 'Bateau' },
  { id: 'train', label: 'Train' },
  { id: 'utensils', label: 'Table' },
  { id: 'shell', label: 'Coquillage' },
  { id: 'flower', label: 'Fleur' },
  { id: 'heart', label: 'Cœur' },
  { id: 'star', label: 'Étoile' },
  { id: 'anchor', label: 'Ancre' },
  { id: 'ticket', label: 'Billet' },
  { id: 'stamp', label: 'Timbre' },
  { id: 'feather', label: 'Plume' },
] as const
