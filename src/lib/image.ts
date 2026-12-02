import type { Asset } from '../types'
import { loadImage, uid } from './utils'

const MAX_DIMENSION = 1800
const JPEG_QUALITY = 0.86

function canvasToDataUrl(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = JPEG_QUALITY): string {
  return canvas.toDataURL(type, quality)
}

export async function assetFromFile(file: File): Promise<Asset> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif|jpe?g|png|webp|gif)$/i.test(file.name)) {
    throw new Error('Ce fichier n’est pas une image.')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await loadImage(objectUrl)
    const ratio = Math.min(1, MAX_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight))
    const width = Math.max(1, Math.round(image.naturalWidth * ratio))
    const height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Impossible de traiter l’image.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, width, height)
    return {
      id: uid('asset'),
      dataUrl: canvasToDataUrl(canvas),
      width,
      height,
      name: file.name,
      createdAt: new Date().toISOString(),
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function assetFromDataUrl(dataUrl: string, name?: string): Promise<Asset> {
  const image = await loadImage(dataUrl)
  return {
    id: uid('asset'),
    dataUrl,
    width: image.naturalWidth || 1200,
    height: image.naturalHeight || 800,
    name,
    createdAt: new Date().toISOString(),
  }
}

export async function assetFromCanvas(canvas: HTMLCanvasElement, name?: string): Promise<Asset> {
  const dataUrl = canvas.toDataURL('image/png')
  return {
    id: uid('asset'),
    dataUrl,
    width: canvas.width,
    height: canvas.height,
    name,
    createdAt: new Date().toISOString(),
  }
}

export function photoAspect(asset?: Asset): number {
  if (!asset || !asset.height) return 4 / 3
  return asset.width / asset.height
}

export async function resizeDataUrl(dataUrl: string, maxDimension = 900): Promise<Asset> {
  const image = await loadImage(dataUrl)
  const ratio = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
  const width = Math.max(1, Math.round(image.naturalWidth * ratio))
  const height = Math.max(1, Math.round(image.naturalHeight * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas indisponible')
  context.drawImage(image, 0, 0, width, height)
  return {
    id: uid('asset'),
    dataUrl: canvas.toDataURL('image/jpeg', 0.82),
    width,
    height,
    createdAt: new Date().toISOString(),
  }
}
