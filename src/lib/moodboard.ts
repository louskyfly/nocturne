import type { Asset, Page, PageElement } from '../types'
import { createElement, createPage } from './notebook'
import { loadImage, todayISO } from './utils'

export type MoodboardLayout = 'editorial' | 'grid' | 'collage' | 'cinema'

export const MOODBOARD_LAYOUTS: { id: MoodboardLayout; label: string; hint: string }[] = [
  { id: 'editorial', label: 'Éditorial', hint: 'Une grande image, du souffle.' },
  { id: 'grid', label: 'Grille', hint: 'Une composition précise et régulière.' },
  { id: 'collage', label: 'Collage', hint: 'Des images posées, superposées, vivantes.' },
  { id: 'cinema', label: 'Cinéma', hint: 'Une image large, un récit en dessous.' },
]

const DEFAULT_PALETTE = ['#b76548', '#d8c7b3', '#5c6656', '#a97c3f', '#2e2a24']

function colorDistance(a: string, b: string): number {
  const parse = (value: string) => {
    const hex = value.replace('#', '')
    return [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16))
  }
  const [r1, g1, b1] = parse(a)
  const [r2, g2, b2] = parse(b)
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2)
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

export async function extractPalette(assets: Asset[]): Promise<string[]> {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>()
  for (const asset of assets.slice(0, 8)) {
    try {
      const image = await loadImage(asset.dataUrl)
      const canvas = document.createElement('canvas')
      canvas.width = 36
      canvas.height = 36
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) continue
      context.drawImage(image, 0, 0, 36, 36)
      const data = context.getImageData(0, 0, 36, 36).data
      for (let index = 0; index < data.length; index += 16) {
        const alpha = data[index + 3]
        if (alpha < 200) continue
        const r = data[index]
        const g = data[index + 1]
        const b = data[index + 2]
        const brightness = (r + g + b) / 3
        if (brightness < 22 || brightness > 238) continue
        const key = `${Math.round(r / 28)}-${Math.round(g / 28)}-${Math.round(b / 28)}`
        const current = buckets.get(key)
        if (current) {
          current.count += 1
          current.r += r
          current.g += g
          current.b += b
        } else {
          buckets.set(key, { count: 1, r, g, b })
        }
      }
    } catch {
      // Une image illisible ne doit pas bloquer la composition.
    }
  }

  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count)
  const colors: string[] = []
  for (const bucket of sorted) {
    const hex = toHex(
      Math.round(bucket.r / bucket.count),
      Math.round(bucket.g / bucket.count),
      Math.round(bucket.b / bucket.count),
    )
    if (colors.every((color) => colorDistance(color, hex) > 38)) colors.push(hex)
    if (colors.length >= 5) break
  }
  return colors.length ? colors : DEFAULT_PALETTE
}

function makeTitle(thoughts: string, provided?: string): string {
  if (provided?.trim()) return provided.trim().slice(0, 70)
  const firstLine = thoughts
    .split(/[.!?\n]/)
    .map((line) => line.trim())
    .find((line) => line.length > 2)
  if (!firstLine) return 'Moodboard'
  const shortened = firstLine.length > 58 ? `${firstLine.slice(0, 55).trim()}…` : firstLine
  return shortened.charAt(0).toUpperCase() + shortened.slice(1)
}

function photo(
  asset: Asset,
  x: number,
  y: number,
  w: number,
  h: number,
  z: number,
  style: 'classic' | 'white' | 'polaroid' | 'rounded' | 'taped',
  rotation = 0,
): PageElement {
  return createElement(
    'photo',
    {
      assetId: asset.id,
      x,
      y,
      w,
      h,
      rotation,
      photoStyle: style,
      caption: '',
    },
    z,
  )
}

export function generateMoodboardPage({
  assets,
  thoughts,
  title,
  layout,
  palette,
  variant = 0,
  credit,
}: {
  assets: Asset[]
  thoughts: string
  title?: string
  layout: MoodboardLayout
  palette: string[]
  variant?: number
  credit?: string
}): Page {
  const page = createPage({
    title: makeTitle(thoughts, title),
    date: todayISO(),
    category: 'Moodboard',
    background: layout === 'collage' ? 'aged' : 'plain',
  })
  const elements: PageElement[] = []
  let z = 1
  const ordered = variant % 2 === 1 ? [...assets].reverse() : assets
  const photos = ordered.slice(0, 6)
  const heading = makeTitle(thoughts, title)
  const quoteText = thoughts.trim().slice(0, 320)

  const addText = (type: PageElement['type'], x: number, y: number, w: number, h: number, text: string, extra: Partial<PageElement> = {}) => {
    const element = createElement(type, { x, y, w, h, text, ...extra }, z)
    z += 1
    elements.push(element)
  }

  elements.push(
    createElement('subheading', {
      x: 0.08, y: 0.065, w: 0.5, h: 0.035,
      text: layout === 'collage' ? 'INSPIRATION / COLLAGE' : 'INSPIRATION / MOODBOARD',
      fontSize: 1.6, color: '#8a7659',
    }, z),
  )
  z += 1

  if (layout === 'editorial') {
    addText('heading', 0.08, 0.1, 0.84, 0.12, heading, { fontSize: heading.length > 28 ? 5.8 : 7.2 })
    if (photos[0]) {
      elements.push(photo(photos[0], 0.07, 0.25, 0.86, 0.44, z, 'white', -0.6 + (variant % 3) * 0.5))
      z += 1
    }
    if (photos[1]) {
      elements.push(photo(photos[1], 0.58, 0.47, 0.28, 0.22, z, 'polaroid', 3 + (variant % 3)))
      z += 1
    }
    if (photos[2]) {
      elements.push(photo(photos[2], 0.1, 0.5, 0.25, 0.19, z, 'taped', -3 - (variant % 3)))
      z += 1
    }
  } else if (layout === 'grid') {
    addText('heading', 0.08, 0.1, 0.84, 0.1, heading, { fontSize: heading.length > 30 ? 5.2 : 6.5 })
    const cells = [
      [0.08, 0.23, 0.4, 0.27],
      [0.52, 0.23, 0.4, 0.27],
      [0.08, 0.53, 0.4, 0.27],
      [0.52, 0.53, 0.4, 0.27],
    ]
    photos.slice(0, 4).forEach((asset, index) => {
      const cell = cells[index]
      elements.push(photo(asset, cell[0], cell[1], cell[2], cell[3], z, index === 0 ? 'white' : 'classic', 0))
      z += 1
    })
  } else if (layout === 'collage') {
    addText('heading', 0.08, 0.09, 0.84, 0.11, heading, { fontSize: heading.length > 28 ? 5.7 : 7 })
    const placements = [
      [0.1, 0.24, 0.5, 0.33, -3, 'polaroid'],
      [0.52, 0.21, 0.34, 0.24, 5, 'taped'],
      [0.2, 0.48, 0.38, 0.27, 2, 'white'],
      [0.57, 0.47, 0.33, 0.24, -6, 'polaroid'],
      [0.08, 0.67, 0.3, 0.2, -2, 'classic'],
      [0.43, 0.69, 0.42, 0.22, 4, 'taped'],
    ] as const
    photos.forEach((asset, index) => {
      const slot = placements[index]
      if (!slot) return
      elements.push(
        photo(asset, slot[0], slot[1], slot[2], slot[3], z, slot[5], slot[4] + (variant % 3) * 0.7),
      )
      z += 1
    })
  } else {
    addText('heading', 0.08, 0.08, 0.84, 0.1, heading, { fontSize: heading.length > 28 ? 5.4 : 6.8 })
    if (photos[0]) {
      elements.push(photo(photos[0], 0.05, 0.2, 0.9, 0.37, z, 'classic', 0))
      z += 1
    }
    if (photos[1]) {
      elements.push(photo(photos[1], 0.06, 0.59, 0.42, 0.26, z, 'white', -1))
      z += 1
    }
    if (photos[2]) {
      elements.push(photo(photos[2], 0.51, 0.59, 0.43, 0.26, z, 'white', 1))
      z += 1
    }
  }

  if (quoteText) {
    addText('quote', 0.1, layout === 'grid' ? 0.815 : 0.79, 0.8, layout === 'grid' ? 0.095 : 0.11, quoteText, {
      fontSize: layout === 'grid' ? 2.2 : 2.5,
      font: 'serif',
      italic: true,
    })
  }

  const paletteY = layout === 'grid' ? 0.945 : 0.925
  palette.slice(0, 5).forEach((color, index) => {
    const swatch = createElement(
      'swatch',
      { x: 0.1 + index * 0.09, y: paletteY, w: 0.065, h: 0.026, color },
      z,
    )
    z += 1
    elements.push(swatch)
  })

  elements.push(
    createElement('date', {
      x: 0.58, y: layout === 'grid' ? 0.942 : 0.922, w: 0.32, h: 0.03,
      text: todayISO(),
      fontSize: 1.5,
      align: 'right',
      color: '#8a7659',
    }, z),
  )
  z += 1

  if (layout !== 'grid') {
    elements.push(
      createElement('sticker', {
        x: 0.84, y: 0.07, w: 0.08, h: 0.06,
        sticker: layout === 'collage' ? 'feather' : layout === 'cinema' ? 'camera' : 'star',
        stickerColor: '#9d553e',
        rotation: 8,
      }, z),
    )
    z += 1
  }

  if (credit) {
    elements.push(
      createElement('text', {
        x: 0.08, y: 0.965, w: 0.84, h: 0.018,
        text: credit,
        fontSize: 0.95,
        font: 'mono',
        align: 'center',
        color: '#8a7659',
      }, z),
    )
  }

  page.elements = elements
  return page
}
