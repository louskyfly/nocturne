import type { Asset } from '../types'
import { extractPalette } from './moodboard'
import { normalize, uid } from './utils'

interface OpenverseResult {
  id: string
  title?: string
  url?: string
  thumbnail?: string
  creator?: string
  license?: string
  license_version?: string
  width?: number
  height?: number
  mature?: boolean
  source?: string
  category?: string
  tags?: { name: string }[]
  foreign_landing_url?: string
}

interface OpenverseResponse {
  results: OpenverseResult[]
}

export interface FoundPhoto {
  asset: Asset
  creator: string
  license: string
  sourceUrl?: string
}

export interface VisualSearchResult {
  photos: FoundPhoto[]
  queries: string[]
  palette: string[]
}

const COLOR_NAMES: { name: string; hex: string; words: string[] }[] = [
  { name: 'terracotta', hex: '#b76548', words: ['terracotta', 'clay', 'rust'] },
  { name: 'beige', hex: '#d8c7b3', words: ['beige', 'sand', 'linen'] },
  { name: 'ivory', hex: '#f4efe7', words: ['ivory', 'cream', 'white'] },
  { name: 'ochre', hex: '#b08a4f', words: ['ochre', 'gold', 'honey'] },
  { name: 'olive', hex: '#6a6746', words: ['olive', 'moss', 'green'] },
  { name: 'sage', hex: '#7f8a75', words: ['sage', 'green'] },
  { name: 'brown', hex: '#6d4d37', words: ['brown', 'wood', 'earth'] },
  { name: 'charcoal', hex: '#2e2a24', words: ['charcoal', 'black', 'dark'] },
  { name: 'stone', hex: '#a29a8d', words: ['stone', 'concrete', 'grey'] },
  { name: 'plum', hex: '#663b4a', words: ['plum', 'burgundy'] },
]

const THOUGHT_WORDS: Record<string, string> = {
  lumiere: 'light',
  lumière: 'light',
  lumineux: 'luminous',
  chaude: 'warm',
  chaud: 'warm',
  douce: 'soft',
  doux: 'soft',
  nature: 'nature',
  naturel: 'natural',
  naturelle: 'natural',
  matiere: 'texture',
  matière: 'texture',
  matieres: 'texture',
  matières: 'texture',
  bois: 'wood',
  pierre: 'stone',
  pierres: 'stone',
  lin: 'linen',
  coton: 'cotton',
  textile: 'textile',
  sable: 'sand',
  terre: 'earth',
  terracotta: 'terracotta',
  foret: 'forest',
  forêt: 'forest',
  ocean: 'ocean',
  océan: 'ocean',
  mer: 'sea',
  montagne: 'mountain',
  montagnes: 'mountain',
  voyage: 'travel',
  cuisine: 'food',
  table: 'table',
  cafe: 'coffee',
  café: 'coffee',
  fleur: 'flower',
  fleurs: 'flowers',
  jardin: 'garden',
  architecture: 'architecture',
  minimal: 'minimal',
  minimale: 'minimal',
  calme: 'calm',
  silence: 'silence',
  soir: 'evening',
  matin: 'morning',
  nuit: 'night',
  ete: 'summer',
  été: 'summer',
  hiver: 'winter',
  maison: 'home',
  interieur: 'interior',
  intérieur: 'interior',
  art: 'art',
  photo: 'photography',
  portrait: 'portrait',
  mode: 'fashion',
  papier: 'paper',
  mur: 'wall',
  ombre: 'shadow',
  ombres: 'shadows',
  horizon: 'horizon',
  ciel: 'sky',
  eau: 'water',
  pluie: 'rain',
  feuille: 'leaves',
  feuilles: 'leaves',
  vegetal: 'botanical',
  végétal: 'botanical',
  couleurs: 'colors',
  couleur: 'color',
  chambre: 'bedroom',
  atelier: 'studio',
  cinema: 'cinema',
  cinéma: 'cinema',
  lecture: 'reading',
  livre: 'book',
  livres: 'books',
  musique: 'music',
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]
}

function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a)
  const [r2, g2, b2] = hexToRgb(b)
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)
}

function paletteWords(palette: string[]): string[] {
  const words = new Set<string>()
  for (const color of palette.slice(0, 3)) {
    let best = COLOR_NAMES[0]
    let bestDistance = Number.POSITIVE_INFINITY
    for (const candidate of COLOR_NAMES) {
      const distance = colorDistance(color, candidate.hex)
      if (distance < bestDistance) {
        best = candidate
        bestDistance = distance
      }
    }
    words.add(best.name)
    if (best.name === 'brown') words.add('wood')
    if (best.name === 'beige') words.add('linen')
  }
  return [...words]
}

function thoughtWords(thoughts: string): string[] {
  const tokens = normalize(thoughts)
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2)
  const words = new Set<string>()
  for (const token of tokens) {
    const translated = THOUGHT_WORDS[token]
    if (translated) words.add(translated)
  }
  return [...words].slice(0, 6)
}

function brightnessWords(palette: string[]): string {
  if (!palette.length) return 'natural light'
  let total = 0
  for (const color of palette) {
    const [r, g, b] = hexToRgb(color)
    total += (r + g + b) / 3
  }
  const average = total / palette.length
  if (average > 185) return 'soft daylight airy'
  if (average < 95) return 'moody low light'
  return 'warm natural light'
}

export function buildSearchQueries(thoughts: string, palette: string[]): string[] {
  const colors = paletteWords(palette)
  const words = thoughtWords(thoughts)
  const light = brightnessWords(palette)
  const candidates = [
    `${colors[0] ?? 'natural'} texture`,
    [words[0], 'texture'].filter(Boolean).join(' '),
    [colors[0], colors[1], 'material'].filter(Boolean).join(' '),
    [words[0], words[1], 'material'].filter(Boolean).join(' '),
    [colors[1], 'fabric'].filter(Boolean).join(' '),
    [colors[0], 'wall'].filter(Boolean).join(' '),
    [light, colors[0]].filter(Boolean).join(' '),
  ]
    .map((query) => query.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  return [...new Set(candidates)].slice(0, 5)
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  })
  if (!response.ok) throw new Error(`Recherche visuelle indisponible (${response.status})`)
  return (await response.json()) as T
}

const PEOPLE_TAGS = [
  'people', 'person', 'woman', 'women', 'man', 'men', 'girl', 'boy', 'child',
  'portrait', 'model', 'nude', 'lingerie', 'body', 'human', 'face',
]
const ANIMAL_TAGS = ['dog', 'cat', 'animal', 'pet', 'wildlife', 'bird', 'horse', 'insect']
const BAD_TAGS = [
  'logo', 'screenshot', 'poster', 'map', 'diagram', 'chart', 'text', 'clipart',
  'fashion', 'hairstyle', 'hair', 'makeup', 'beauty', 'jewelry', 'bride',
  'wedding', 'trends', 'trend', 'style', 'model', 'glamour', 'cosmetic',
]

async function searchQuery(query: string, limit: number, thoughts: string): Promise<OpenverseResult[]> {
  const params = new URLSearchParams({
    q: query,
    page_size: String(limit),
    mature: 'false',
    license: 'cc0,pdm,by,by-sa,by-nc,by-nc-sa',
  })
  const data = await fetchJson<OpenverseResponse>(`https://api.openverse.org/v1/images/?${params.toString()}`)
  const thoughtText = normalize(thoughts)
  const allowPeople = PEOPLE_TAGS.some((word) => thoughtText.includes(word))
  const allowAnimals = ANIMAL_TAGS.some((word) => thoughtText.includes(word))
  return (data.results ?? []).filter((result) => {
    if (!result.thumbnail || result.mature) return false
    if (result.width && result.width < 600) return false
    if (result.height && result.height < 400) return false
    if (result.category && result.category !== 'photograph') return false
    const tags = (result.tags ?? []).map((tag) => normalize(tag.name)).join(' ')
    const text = normalize(`${result.title ?? ''} ${tags}`)
    if (BAD_TAGS.some((word) => text.includes(word))) return false
    if (!allowPeople && PEOPLE_TAGS.some((word) => text.includes(word))) return false
    if (!allowAnimals && ANIMAL_TAGS.some((word) => text.includes(word))) return false
    return true
  })
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function downloadResult(result: OpenverseResult): Promise<FoundPhoto | null> {
  if (!result.thumbnail) return null
  try {
    const response = await fetch(result.thumbnail)
    if (!response.ok) return null
    const blob = await response.blob()
    if (!blob.type.startsWith('image/')) return null
    const dataUrl = await blobToDataUrl(blob)
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('Image Openverse illisible'))
      element.src = dataUrl
    })
    const creator = result.creator?.trim() || 'Auteur inconnu'
    const license = result.license ? result.license.toUpperCase() : 'CC'
    return {
      asset: {
        id: uid('asset'),
        dataUrl,
        width: image.naturalWidth,
        height: image.naturalHeight,
        name: `Openverse — ${creator}`,
        createdAt: new Date().toISOString(),
      },
      creator,
      license,
      sourceUrl: result.foreign_landing_url,
    }
  } catch {
    return null
  }
}

export async function findPhotosFromReference(
  reference: Asset,
  thoughts: string,
  limit = 8,
): Promise<VisualSearchResult> {
  const palette = await extractPalette([reference])
  const queries = buildSearchQueries(thoughts, palette)
  const seen = new Set<string>()
  const results: OpenverseResult[] = []
  for (const query of queries) {
    try {
      const found = await searchQuery(query, 12, thoughts)
      for (const result of found) {
        if (seen.has(result.id)) continue
        seen.add(result.id)
        results.push(result)
        if (results.length >= 24) break
      }
    } catch {
      // On garde les résultats des autres requêtes.
    }
    if (results.length >= 24) break
  }

  const candidates = await Promise.all(results.slice(0, 18).map((result) => downloadResult(result)))
  const scored: { photo: FoundPhoto; score: number }[] = []
  for (const photo of candidates) {
    if (!photo) continue
    const colors = await extractPalette([photo.asset])
    let total = 0
    for (const referenceColor of palette) {
      let closest = Number.POSITIVE_INFINITY
      for (const color of colors) {
        closest = Math.min(closest, colorDistance(referenceColor, color))
      }
      total += closest
    }
    scored.push({ photo, score: total / Math.max(1, palette.length) })
  }
  scored.sort((a, b) => a.score - b.score)
  const coherent = scored.filter((entry) => entry.score < 118)
  const selected = (coherent.length >= 4 ? coherent : scored).slice(0, limit).map((entry) => entry.photo)
  if (!selected.length) {
    throw new Error('Aucune photo libre trouvée pour cette ambiance. Essayez d’autres mots.')
  }
  return { photos: selected, queries, palette }
}
