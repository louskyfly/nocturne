// Recherche visuelle par IA : l'atelier regarde vraiment l'image de référence.
//
// 1. CLIP (sur l'appareil) transforme la référence en vecteur visuel.
// 2. Ce vecteur est comparé à un vocabulaire de ~260 concepts (sujets, styles,
//    ambiances, lumières, saisons) pour savoir ce que montre l'image.
// 3. Ces concepts (et les pensées de l'utilisateur) deviennent des requêtes
//    Openverse et Wikimedia Commons.
// 4. Chaque résultat est lui aussi passé dans CLIP puis classé par ressemblance
//    réelle avec la référence ; les quasi-doublons sont écartés pour garder une
//    planche variée.
// 5. Un second tour explore les images « liées » aux meilleures trouvailles.
import type { Asset } from '../types'
import { extractPalette } from './moodboard'
import { normalize, uid } from './utils'

export interface FoundPhoto {
  asset: Asset
  creator: string
  license: string
  sourceUrl?: string
  similarity: number
}

export interface VisualSearchResult {
  photos: FoundPhoto[]
  queries: string[]
  palette: string[]
  concepts: string[]
}

export type SearchProgress = (message: string) => void

// ---------------------------------------------------------------- IA (worker)

let worker: Worker | null = null
let requestId = 0
const pending = new Map<
  number,
  { resolve: (value: (Float32Array | null)[]) => void; reject: (error: Error) => void; onProgress?: (loaded: number, total: number) => void }
>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./clipWorker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent) => {
    const data = event.data as
      | { type: 'progress'; id: number; loaded: number; total: number }
      | { type: 'done'; id: number; vectors?: (Float32Array | null)[] }
      | { type: 'error'; id: number; message: string }
    const entry = pending.get(data.id)
    if (!entry) return
    if (data.type === 'progress') {
      entry.onProgress?.(data.loaded, data.total)
      return
    }
    pending.delete(data.id)
    if (data.type === 'done') entry.resolve(data.vectors ?? [])
    else entry.reject(new Error(data.message))
  }
  worker.onerror = (event) => {
    for (const entry of pending.values()) entry.reject(new Error(event.message || 'IA visuelle indisponible'))
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

function call(
  message: { type: 'load' } | { type: 'embed'; images: Blob[] } | { type: 'text'; texts: string[] },
  onProgress?: (loaded: number, total: number) => void,
): Promise<(Float32Array | null)[]> {
  const id = ++requestId
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress })
    getWorker().postMessage({ ...message, id })
  })
}

export function loadVisualAI(onProgress?: (loaded: number, total: number) => void) {
  return call({ type: 'load' }, onProgress)
}

async function embedBlobs(blobs: Blob[]): Promise<(Float32Array | null)[]> {
  return call({ type: 'embed', images: blobs })
}

async function embedTexts(
  texts: string[],
  onProgress?: (loaded: number, total: number) => void,
): Promise<Float32Array[]> {
  const vectors = await call({ type: 'text', texts }, onProgress)
  return vectors.filter((vector): vector is Float32Array => Boolean(vector))
}

function dot(a: Float32Array, b: Float32Array, offset = 0): number {
  let sum = 0
  for (let k = 0; k < a.length; k++) sum += a[k] * b[offset + k]
  return sum
}

// ---------------------------------------------------------------- Concepts

interface Concept {
  category: 'subject' | 'style' | 'mood' | 'light' | 'season'
  fr: string
  en: string
}

let conceptsPromise: Promise<{ list: Concept[]; vectors: Float32Array; dim: number }> | null = null

function loadConcepts() {
  if (!conceptsPromise) {
    const base = import.meta.env.BASE_URL
    conceptsPromise = Promise.all([
      fetch(`${base}ai/concepts.json`).then((response) => {
        if (!response.ok) throw new Error('Vocabulaire visuel introuvable')
        return response.json() as Promise<{ dim: number; concepts: Concept[] }>
      }),
      fetch(`${base}ai/concepts.bin`).then((response) => {
        if (!response.ok) throw new Error('Vocabulaire visuel introuvable')
        return response.arrayBuffer()
      }),
    ]).then(([meta, buffer]) => ({ list: meta.concepts, vectors: new Float32Array(buffer), dim: meta.dim }))
    conceptsPromise.catch(() => {
      conceptsPromise = null
    })
  }
  return conceptsPromise
}

interface ScoredConcept extends Concept {
  index: number
  p: number
}

function readImage(
  vector: Float32Array,
  concepts: { list: Concept[]; vectors: Float32Array; dim: number },
  words: Float32Array | null = null,
): Record<Concept['category'], ScoredConcept[]> {
  const groups: Record<string, ScoredConcept[]> = {}
  concepts.list.forEach((concept, index) => {
    // Les mots donnés orientent fortement la lecture de l'image.
    const bias = words ? dot(words, concepts.vectors, index * concepts.dim) * 30 : 0
    const score = dot(vector, concepts.vectors, index * concepts.dim) * 100 + bias
    ;(groups[concept.category] ??= []).push({ ...concept, index, p: score })
  })
  for (const list of Object.values(groups)) {
    const max = Math.max(...list.map((entry) => entry.p))
    let total = 0
    for (const entry of list) {
      entry.p = Math.exp(entry.p - max)
      total += entry.p
    }
    for (const entry of list) entry.p /= total
    list.sort((a, b) => b.p - a.p)
  }
  return groups as Record<Concept['category'], ScoredConcept[]>
}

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
  site: 'website',
  sites: 'websites',
  web: 'web',
  internet: 'website',
  appli: 'app',
  application: 'app',
  app: 'app',
  interface: 'interface',
  ecran: 'screen',
  écran: 'screen',
  ecrans: 'screens',
  écrans: 'screens',
  ordinateur: 'computer',
  telephone: 'smartphone',
  téléphone: 'smartphone',
  mobile: 'mobile',
  moderne: 'modern',
  modernes: 'modern',
  epure: 'clean',
  épuré: 'clean',
  epuree: 'clean',
  épurée: 'clean',
  sombre: 'dark',
  clair: 'light',
  logo: 'logo',
  marque: 'brand',
  typographie: 'typography',
  police: 'typography',
  maquette: 'mockup',
  design: 'design',
  graphisme: 'graphic design',
  graphique: 'graphic',
  boutique: 'shop',
  portfolio: 'portfolio',
  tableau: 'dashboard',
  degrade: 'gradient',
  dégradé: 'gradient',
  degrades: 'gradients',
  dégradés: 'gradients',
  futuriste: 'futuristic',
  elegant: 'elegant',
  élégant: 'elegant',
  luxe: 'luxury',
  colore: 'colorful',
  coloré: 'colorful',
  coloree: 'colorful',
  colorée: 'colorful',
  noir: 'black',
  blanc: 'white',
  rouge: 'red',
  bleu: 'blue',
  vert: 'green',
  jaune: 'yellow',
  rose: 'pink',
  violet: 'purple',
  orange: 'orange',
  gris: 'grey',
  ville: 'city',
  voiture: 'car',
  sport: 'sport',
  jeu: 'game',
  jeux: 'games',
  affiche: 'poster',
  magazine: 'magazine',
  illustration: 'illustration',
  vintage: 'vintage',
  retro: 'retro',
  rétro: 'retro',
}

// Expressions de plusieurs mots, traduites avant le mot à mot.
const THOUGHT_PHRASES: [RegExp, string][] = [
  [/\bsites? (web|internet)\b/g, 'website'],
  [/\bpages? d.?accueil\b/g, 'landing page'],
  [/\bmise en page\b/g, 'layout'],
  [/\bmode sombre\b/g, 'dark mode'],
  [/\bappli(cation)? mobile\b/g, 'mobile app'],
  [/\btableau de bord\b/g, 'dashboard'],
  [/\bidentite visuelle\b/g, 'brand identity'],
  [/\bnoir et blanc\b/g, 'black and white'],
  [/\ben ligne\b/g, 'online'],
]

const STOP_WORDS = new Set(['pour', 'avec', 'dans', 'une', 'des', 'les', 'mais', 'sur', 'pas', 'qui', 'que', 'est', 'tres', 'plus', 'style', 'genre', 'type', 'facon'])

function translateLocally(thoughts: string): string {
  let text = normalize(thoughts).replace(/[^a-z0-9\s'’-]/g, ' ')
  const kept: string[] = []
  for (const [pattern, english] of THOUGHT_PHRASES) {
    text = text.replace(pattern, () => {
      kept.push(english)
      return ' '
    })
  }
  for (const word of text.split(/[\s'’]+/)) {
    if (word.length < 2 || STOP_WORDS.has(word)) continue
    kept.push(THOUGHT_WORDS[word] ?? word)
  }
  // Le français met l'adjectif après le nom : « site moderne » → « modern website ».
  const adjectives = new Set(['modern', 'clean', 'dark', 'light', 'minimal', 'colorful', 'elegant', 'luxury', 'futuristic', 'vintage', 'retro', 'warm', 'soft', 'calm', 'black', 'white', 'red', 'blue', 'green', 'yellow', 'pink', 'purple', 'orange', 'grey'])
  const adj = kept.filter((word) => adjectives.has(word))
  const rest = kept.filter((word) => !adjectives.has(word))
  return [...new Set([...adj, ...rest])].join(' ').trim()
}

// Traduction des mots de l'utilisateur en anglais (langue de l'IA visuelle).
async function translateThoughts(thoughts: string): Promise<string> {
  const local = translateLocally(thoughts)
  const clean = thoughts.trim()
  if (!clean) return ''
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const params = new URLSearchParams({ q: clean.slice(0, 200), langpair: 'fr|en' })
    const response = await fetch(`https://api.mymemory.translated.net/get?${params}`, { signal: controller.signal })
    clearTimeout(timer)
    if (response.ok) {
      const data = (await response.json()) as { responseStatus?: number; responseData?: { translatedText?: string } }
      const text = data.responseData?.translatedText?.trim()
      if (data.responseStatus === 200 && text && !/MYMEMORY|QUERY LENGTH/i.test(text)) {
        return text.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
      }
    }
  } catch {
    // Hors ligne ou service lent : traduction locale.
  }
  return local
}

const DIGITAL = /website|web design|landing page|interface|\bapps?\b|dashboard|ecommerce|portfolio|mockup|logo|brand identity|layout|magazine|infographic|graphic design|icon|3d render|glassmorphism|dark mode|bento|swiss design|flat design|brutalist|ui\b|ux\b/

function thoughtConcepts(thoughts: string, list: Concept[]): number[] {
  const tokens = normalize(thoughts)
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2)
  if (!tokens.length) return []
  const english = new Set(tokens.map((token) => THOUGHT_WORDS[token]).filter(Boolean))
  const matches: number[] = []
  list.forEach((concept, index) => {
    const fr = normalize(concept.fr).split(/[\s’'-]+/)
    const en = concept.en.split(/\s+/)
    if (tokens.some((token) => fr.includes(token)) || en.some((word) => english.has(word))) matches.push(index)
  })
  return matches.slice(0, 8)
}

// ---------------------------------------------------------------- Sources

interface Candidate {
  key: string
  thumb: string
  large: string
  title: string
  creator: string
  license: string
  sourceUrl?: string
  openverseId?: string
  vector?: Float32Array
  blob?: Blob
  score?: number
  similarity?: number
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`Recherche indisponible (${response.status})`)
  return (await response.json()) as T
}

interface OpenverseResult {
  id: string
  title?: string
  thumbnail?: string
  creator?: string
  license?: string
  width?: number
  height?: number
  mature?: boolean
  foreign_landing_url?: string
}

function fromOpenverse(results: OpenverseResult[]): Candidate[] {
  return results
    .filter((result) => result.thumbnail && !result.mature && (result.width ?? 999) >= 500)
    .map((result) => ({
      key: `ov:${result.id}`,
      thumb: result.thumbnail!,
      large: result.thumbnail!,
      title: result.title ?? '',
      creator: result.creator?.trim() || 'Auteur inconnu',
      license: result.license ? `CC ${result.license.toUpperCase()}` : 'CC',
      sourceUrl: result.foreign_landing_url,
      openverseId: result.id,
    }))
}

async function searchOpenverse(query: string, photosOnly = true): Promise<Candidate[]> {
  const params = new URLSearchParams({
    q: query,
    page_size: '20',
    mature: 'false',
  })
  // Captures d'écran, maquettes, graphisme : pas seulement des « photographies ».
  if (photosOnly) params.set('category', 'photograph')
  const data = await fetchJson<{ results: OpenverseResult[] }>(`https://api.openverse.org/v1/images/?${params}`)
  return fromOpenverse(data.results ?? [])
}

async function relatedOpenverse(id: string): Promise<Candidate[]> {
  const data = await fetchJson<{ results: OpenverseResult[] }>(`https://api.openverse.org/v1/images/${id}/related/`)
  return fromOpenverse(data.results ?? [])
}

// Are.na : planches façon Pinterest tenues par des designers, avec des sites et
// interfaces récents. Lecture publique (CORS ouvert, 30 requêtes / min sans compte).
const ARENA_DESIGN_CHANNELS = [
  'web-design-jbg6gddeq10',
  'web-pdxasb8ggam',
  'ui-ux-8u48hz_9tlo',
  'cool-websites-9ecxxoa1doq',
  'web-p46hbqdtupe',
  'design-csgih54c3wc',
]

interface ArenaBlock {
  id: number
  type: string
  title?: string | null
  user?: { name?: string }
  source?: { url?: string; provider?: { name?: string } } | null
  image?: { width?: number; small?: { src?: string }; medium?: { src?: string } } | null
}

async function searchArena(channel: string, page: number): Promise<Candidate[]> {
  const data = await fetchJson<{ data?: ArenaBlock[] }>(
    `https://api.are.na/v3/channels/${channel}/contents?per=24&page=${page}`,
  )
  return (data.data ?? []).flatMap((block) => {
    const thumb = block.image?.small?.src
    if (!thumb || (block.image?.width ?? 999) < 300) return []
    const site = block.source?.provider?.name?.replace(/^www\./, '')
    return [
      {
        key: `ar:${block.id}`,
        thumb,
        large: block.image?.medium?.src ?? thumb,
        title: block.title ?? site ?? 'Are.na',
        creator: site ? `${site} · via ${block.user?.name ?? 'Are.na'}` : `via ${block.user?.name ?? 'Are.na'}`,
        license: 'Référence Are.na',
        sourceUrl: block.source?.url ?? `https://www.are.na/block/${block.id}`,
      },
    ]
  })
}

async function searchArenaDesign(): Promise<Candidate[]> {
  // Pages récentes (designs actuels), un peu de hasard pour varier à chaque relance.
  const lists = await Promise.all(
    ARENA_DESIGN_CHANNELS.map((channel) =>
      searchArena(channel, 1 + Math.floor(Math.random() * 3)).catch(() => [] as Candidate[]),
    ),
  )
  const merged: Candidate[] = []
  for (let index = 0; merged.length < 160; index++) {
    let added = false
    for (const list of lists) {
      if (list[index]) {
        merged.push(list[index])
        added = true
      }
    }
    if (!added) break
  }
  return merged
}

interface CommonsPage {
  pageid: number
  title: string
  imageinfo?: {
    thumburl?: string
    mime?: string
    width?: number
    descriptionurl?: string
    extmetadata?: Record<string, { value?: string }>
  }[]
}

function stripHtml(value?: string): string {
  return (value ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

async function searchCommons(query: string): Promise<Candidate[]> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    iiextmetadatafilter: 'Artist|LicenseShortName',
    iiurlwidth: '400',
  })
  const data = await fetchJson<{ query?: { pages?: Record<string, CommonsPage> } }>(
    `https://commons.wikimedia.org/w/api.php?${params}`,
  )
  return Object.values(data.query?.pages ?? {}).flatMap((page) => {
    const info = page.imageinfo?.[0]
    if (!info?.thumburl || !/jpeg|png|webp/.test(info.mime ?? '') || (info.width ?? 0) < 600) return []
    const meta = info.extmetadata ?? {}
    return [
      {
        key: `wm:${page.pageid}`,
        thumb: info.thumburl,
        large: info.thumburl.replace(/\/400px-/, '/1200px-'),
        title: page.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
        creator: stripHtml(meta.Artist?.value).slice(0, 60) || 'Wikimedia Commons',
        license: stripHtml(meta.LicenseShortName?.value) || 'Licence libre',
        sourceUrl: info.descriptionurl,
      },
    ]
  })
}

async function fetchBlob(url: string): Promise<Blob | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    return blob.type.startsWith('image/') ? blob : null
  } catch {
    return null
  }
}

async function embedCandidates(candidates: Candidate[], onEach?: (done: number) => void) {
  let done = 0
  const queue = [...candidates]
  const workers = Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const batch = queue.splice(0, 8)
      const blobs = await Promise.all(batch.map((candidate) => fetchBlob(candidate.thumb)))
      const ready = batch.filter((_, index) => blobs[index])
      const vectors = await embedBlobs(blobs.filter((blob): blob is Blob => Boolean(blob)))
      ready.forEach((candidate, index) => {
        candidate.blob = blobs[batch.indexOf(candidate)] ?? undefined
        candidate.vector = vectors[index] ?? undefined
      })
      done += batch.length
      onEach?.(done)
    }
  })
  await Promise.all(workers)
}

// ---------------------------------------------------------------- Sélection

function scoreAll(
  candidates: Candidate[],
  reference: Float32Array,
  intent: Float32Array | null,
  weight = 0.22,
  avoid: Float32Array | null = null,
) {
  for (const candidate of candidates) {
    if (!candidate.vector) continue
    const similarity = dot(reference, candidate.vector)
    candidate.similarity = similarity
    // texte↔image : des valeurs plus basses (~0.2–0.35), on les remet à l'échelle.
    let score = intent ? (1 - weight) * similarity + weight * dot(intent, candidate.vector) * 3 : similarity
    // Ce que l'utilisateur ne veut pas (ex. « moderne » → pas de vieux sites des années 2000).
    if (avoid) score -= 0.5 * weight * dot(avoid, candidate.vector) * 3
    candidate.score = score
  }
}

// Maximal Marginal Relevance : proche de la référence, mais pas de doublons.
function pickDiverse(candidates: Candidate[], limit: number): Candidate[] {
  const pool = candidates
    .filter((candidate) => candidate.vector && candidate.score !== undefined && (candidate.similarity ?? 0) < 0.965)
    .sort((a, b) => b.score! - a.score!)
    .slice(0, 60)
  const chosen: Candidate[] = []
  while (chosen.length < limit && pool.length) {
    let bestIndex = 0
    let best = Number.NEGATIVE_INFINITY
    pool.forEach((candidate, index) => {
      const redundancy = chosen.length
        ? Math.max(...chosen.map((other) => dot(candidate.vector!, other.vector!)))
        : 0
      if (redundancy > 0.93) return
      if (chosen.filter((other) => other.creator === candidate.creator).length >= 2) return
      const value = 0.8 * candidate.score! - 0.2 * redundancy
      if (value > best) {
        best = value
        bestIndex = index
      }
    })
    if (best === Number.NEGATIVE_INFINITY) break
    chosen.push(pool.splice(bestIndex, 1)[0])
  }
  return chosen
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function toPhoto(candidate: Candidate): Promise<FoundPhoto | null> {
  const blob = (candidate.large !== candidate.thumb ? await fetchBlob(candidate.large) : null) ?? candidate.blob
  if (!blob) return null
  try {
    const dataUrl = await blobToDataUrl(blob)
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('Image illisible'))
      element.src = dataUrl
    })
    return {
      asset: {
        id: uid('asset'),
        dataUrl,
        width: image.naturalWidth,
        height: image.naturalHeight,
        name: `${candidate.title.slice(0, 60)} — ${candidate.creator}`,
        createdAt: new Date().toISOString(),
      },
      creator: candidate.creator,
      license: candidate.license,
      sourceUrl: candidate.sourceUrl,
      similarity: candidate.similarity ?? 0,
    }
  } catch {
    return null
  }
}

function buildQueries(
  groups: Record<Concept['category'], ScoredConcept[]>,
  thoughts: Concept[],
  phrase = '',
): string[] {
  const subjects = groups.subject.filter((entry, index) => index === 0 || entry.p > 0.1).slice(0, 3)
  const main = subjects[0].en
  const mood = groups.mood[0]
  const light = groups.light[0]
  const style = groups.style[0]
  const words = phrase.split(' ').filter(Boolean)
  const short = words.slice(0, 4).join(' ')
  const queries = [
    ...(phrase ? [short, words.length > 1 ? words.slice(-2).join(' ') : '', short.includes(main) ? '' : `${words[0]} ${main}`] : []),
    main,
    ...thoughts.slice(0, 2).map((concept) => (concept.en.includes(main) || main.includes(concept.en) ? concept.en : `${concept.en} ${main}`)),
    light.p > 0.18 && !phrase ? `${main} ${light.en}` : '',
    mood.p > 0.18 && !phrase ? `${mood.en.split(' ')[0]} ${main}` : '',
    style.p > 0.18 && !main.includes(style.en) ? `${style.en} ${main}` : '',
    ...(DIGITAL.test(`${phrase} ${main}`) ? ['ui design', 'landing page design', 'app ui screens'] : []),
    ...subjects.slice(1).map((entry) => entry.en),
    ...thoughts.slice(2, 4).map((concept) => concept.en),
  ]
  return [...new Set(queries.map((query) => query.trim()).filter(Boolean))].slice(0, phrase ? 9 : 7)
}

export async function findPhotosFromReference(
  reference: Asset,
  thoughts: string,
  limit = 8,
  onProgress: SearchProgress = () => {},
): Promise<VisualSearchResult> {
  onProgress('Préparation de l’IA visuelle…')
  let shown = 0
  const [concepts] = await Promise.all([
    loadConcepts(),
    loadVisualAI((loaded, total) => {
      if (total > 0) {
        shown = Math.max(shown, Math.min(99, Math.round((loaded / total) * 100)))
        const percent = shown
        onProgress(`Téléchargement de l’IA visuelle (1re fois seulement) · ${percent} %`)
      }
    }),
  ])

  onProgress('L’IA observe la référence…')
  const referenceBlob = await (await fetch(reference.dataUrl)).blob()
  const [referenceVector] = await embedBlobs([referenceBlob])
  if (!referenceVector) throw new Error('L’IA n’a pas pu lire cette image.')

  // Les mots de l'utilisateur : traduits, puis compris directement par l'IA.
  const phrase = thoughts.trim() ? await translateThoughts(thoughts) : ''
  let words: Float32Array | null = null
  let avoid: Float32Array | null = null
  if (phrase) {
    onProgress(`Compréhension de tes mots : « ${phrase} »…`)
    try {
      let seenText = 0
      const vectors = await embedTexts([phrase, `a screenshot or photo of ${phrase}`], (loaded, total) => {
        if (total > 0 && loaded < total) {
          seenText = Math.max(seenText, Math.min(99, Math.round((loaded / total) * 100)))
          onProgress(`Téléchargement de la compréhension des mots (1re fois seulement) · ${seenText} %`)
        }
      })
      if (/\b(modern|contemporary|new|current|recent|trendy|clean|sleek)\b/.test(phrase)) {
        const [old] = await embedTexts(['an old outdated low quality web page from the 2000s, dated design'])
        avoid = old ?? null
      }
      if (vectors.length) {
        words = new Float32Array(concepts.dim)
        for (const vector of vectors) for (let k = 0; k < words.length; k++) words[k] += vector[k]
      }
    } catch {
      words = null
    }
  }

  // Sans l'encodeur texte, repli sur le dictionnaire ; avec, l'IA choisit elle-même les concepts proches.
  const thoughtIndexes = words ? [] : thoughtConcepts(thoughts, concepts.list)
  if (words) {
    // Concepts les plus proches des mots, même sans correspondance exacte.
    const norm = Math.sqrt(dot(words, words)) || 1
    for (let k = 0; k < words.length; k++) words[k] /= norm
    const close = concepts.list
      .map((_, index) => ({ index, sim: dot(words!, concepts.vectors, index * concepts.dim) }))
      .sort((a, b) => b.sim - a.sim)
      .slice(0, 4)
      .map((entry) => entry.index)
    for (const index of close) if (!thoughtIndexes.includes(index)) thoughtIndexes.push(index)
  }
  const thoughtList = thoughtIndexes.map((index) => concepts.list[index])
  const groups = readImage(referenceVector, concepts, words)

  let intent: Float32Array | null = null
  if (thoughtIndexes.length || words) {
    intent = new Float32Array(concepts.dim)
    for (const index of thoughtIndexes) {
      for (let k = 0; k < concepts.dim; k++) intent[k] += concepts.vectors[index * concepts.dim + k]
    }
    if (words) for (let k = 0; k < concepts.dim; k++) intent[k] += words[k] * Math.max(2, thoughtIndexes.length)
    const norm = Math.sqrt(dot(intent, intent)) || 1
    for (let k = 0; k < intent.length; k++) intent[k] /= norm
  }
  // Avec des mots, ils pèsent presque autant que l'image elle-même.
  const intentWeight = words ? 0.45 : 0.22

  const seen = [
    groups.subject[0],
    ...groups.subject.slice(1, 3).filter((entry) => entry.p > 0.1),
    groups.style[0].p > 0.18 ? groups.style[0] : null,
    groups.mood[0].p > 0.18 ? groups.mood[0] : null,
    groups.light[0].p > 0.2 ? groups.light[0] : null,
    groups.season[0].p > 0.5 ? groups.season[0] : null,
  ]
    .filter((entry): entry is ScoredConcept => Boolean(entry))
    .map((entry) => entry.fr)
  for (const concept of thoughtList.slice(0, 3).reverse()) if (!seen.includes(concept.fr)) seen.unshift(concept.fr)
  onProgress(`L’IA voit : ${seen.join(', ')}`)

  const queries = buildQueries(groups, thoughtList, phrase)

  const digital = DIGITAL.test(`${phrase} ${groups.subject[0].en} ${groups.style[0].en}`)
  const pool = new Map<string, Candidate>()
  const add = (list: Candidate[]) => {
    for (const candidate of list) if (!pool.has(candidate.key)) pool.set(candidate.key, candidate)
  }
  // Design / sites : d'abord Are.na (designs actuels), un peu d'Openverse en complément.
  const arena = digital ? await searchArenaDesign() : []
  add(arena)
  await Promise.all(
    (digital && arena.length ? queries.slice(0, 2) : queries).flatMap((query, index) => [
      searchOpenverse(query, !digital).then(add).catch(() => {}),
      index < 4 && !(digital && arena.length) ? searchCommons(query).then(add).catch(() => {}) : Promise.resolve(),
    ]),
  )
  // Sur téléphone, moins d'images à comparer pour rester rapide.
  const compact = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const firstRound = [...pool.values()].slice(0, digital && arena.length ? (compact ? 96 : 140) : compact ? 72 : 110)
  if (!firstRound.length) throw new Error('Aucune image trouvée en ligne pour le moment. Réessayez dans un instant.')

  await embedCandidates(firstRound, (done) =>
    onProgress(`L’IA compare ${Math.min(done, firstRound.length)} / ${firstRound.length} images à la référence…`),
  )
  scoreAll(firstRound, referenceVector, intent, intentWeight, avoid)

  // Second tour : les images « liées » aux meilleures trouvailles Openverse.
  const leaders = firstRound
    .filter((candidate) => candidate.openverseId && candidate.score !== undefined)
    .sort((a, b) => b.score! - a.score!)
    .slice(0, 3)
  const before = new Set(pool.keys())
  await Promise.all(leaders.map((leader) => relatedOpenverse(leader.openverseId!).then(add).catch(() => {})))
  const secondRound = [...pool.values()].filter((candidate) => !before.has(candidate.key)).slice(0, compact ? 20 : 32)
  if (secondRound.length) {
    await embedCandidates(secondRound, (done) =>
      onProgress(`Exploration d’images voisines · ${Math.min(done, secondRound.length)} / ${secondRound.length}`),
    )
    scoreAll(secondRound, referenceVector, intent, intentWeight, avoid)
  }

  const chosen = pickDiverse([...pool.values()], limit + 2)
  onProgress('Récupération des photos en bonne qualité…')
  const photos = (await Promise.all(chosen.map((candidate) => toPhoto(candidate))))
    .filter((photo): photo is FoundPhoto => Boolean(photo))
    .slice(0, limit)
  if (!photos.length) throw new Error('Aucune photo assez proche trouvée. Essayez une autre référence.')
  const palette = await extractPalette([reference])
  return { photos, queries, palette, concepts: seen }
}
