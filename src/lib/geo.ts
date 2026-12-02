import type { Asset, Place } from '../types'
import { uid } from './utils'

export interface GeoResult extends Place {
  displayName: string
}

const NOMINATIM = 'https://nominatim.openstreetmap.org'

interface NominatimItem {
  display_name: string
  name?: string
  lat: string
  lon: string
  address?: Record<string, string>
}

function toResult(item: NominatimItem): GeoResult {
  const address = item.address ?? {}
  const locality =
    item.name ||
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.county ||
    address.state ||
    ''
  const country = address.country
  const region = address.state || address.region || address.county
  const name = [locality, region && region !== locality ? region : '', country]
    .filter(Boolean)
    .join(', ')
  return {
    name: name || item.display_name,
    displayName: item.display_name,
    lat: Number(item.lat),
    lng: Number(item.lon),
    country,
    region,
  }
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<GeoResult[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []
  const url = `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=7&accept-language=fr&q=${encodeURIComponent(trimmed)}`
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error('Recherche de lieux indisponible')
  const data = (await response.json()) as NominatimItem[]
  return data.map(toResult).filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
}

export async function reversePlace(lat: number, lng: number): Promise<Place | null> {
  const url = `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&accept-language=fr&lat=${lat}&lon=${lng}`
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) return null
  const item = (await response.json()) as NominatimItem
  if (!item?.display_name) return null
  const result = toResult(item)
  return { name: result.name, lat, lng, country: result.country, region: result.region }
}

function tileUrl(z: number, x: number, y: number): string {
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`
}

function loadTile(z: number, x: number, y: number): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = tileUrl(z, x, y)
  })
}

function project(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = 256 * 2 ** zoom
  const latRad = (lat * Math.PI) / 180
  return {
    x: ((lng + 180) / 360) * scale,
    y: ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale,
  }
}

export async function createMapSnapshot(
  place: Place,
  zoom = 12,
  width = 1000,
  height = 700,
): Promise<Asset> {
  const { x: centerX, y: centerY } = project(place.lat, place.lng, zoom)
  const left = centerX - width / 2
  const top = centerY - height / 2
  const tileZoom = zoom
  const count = 2 ** tileZoom
  const minTileX = Math.floor(left / 256)
  const maxTileX = Math.floor((left + width) / 256)
  const minTileY = Math.floor(top / 256)
  const maxTileY = Math.floor((top + height) / 256)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas indisponible')
  context.fillStyle = '#efe7d8'
  context.fillRect(0, 0, width, height)

  context.filter = 'saturate(0.62) sepia(0.16) contrast(0.96)'
  const jobs: Promise<void>[] = []
  for (let tx = minTileX; tx <= maxTileX; tx += 1) {
    for (let ty = minTileY; ty <= maxTileY; ty += 1) {
      const wrappedX = ((tx % count) + count) % count
      if (ty < 0 || ty >= count) continue
      jobs.push(
        loadTile(tileZoom, wrappedX, ty).then((image) => {
          if (!image) return
          context.drawImage(image, tx * 256 - left, ty * 256 - top, 256, 256)
        }),
      )
    }
  }
  await Promise.all(jobs)
  context.filter = 'none'

  // Warm paper tint to match the notebook.
  context.globalCompositeOperation = 'multiply'
  context.fillStyle = 'rgba(244, 234, 216, 0.55)'
  context.fillRect(0, 0, width, height)
  context.globalCompositeOperation = 'source-over'
  context.fillStyle = 'rgba(247, 240, 226, 0.16)'
  context.fillRect(0, 0, width, height)

  const markerX = width / 2
  const markerY = height / 2
  context.beginPath()
  context.arc(markerX, markerY + 6, 20, 0, Math.PI * 2)
  context.fillStyle = 'rgba(46, 42, 36, 0.18)'
  context.fill()
  context.beginPath()
  context.arc(markerX, markerY, 17, 0, Math.PI * 2)
  context.fillStyle = '#9c5741'
  context.fill()
  context.lineWidth = 4
  context.strokeStyle = '#fbf5e9'
  context.stroke()
  context.beginPath()
  context.arc(markerX, markerY, 5.5, 0, Math.PI * 2)
  context.fillStyle = '#fbf5e9'
  context.fill()

  const label = place.name
  context.font = '500 24px Georgia, serif'
  const textWidth = context.measureText(label).width
  const pillWidth = Math.min(width - 40, textWidth + 44)
  const pillX = (width - pillWidth) / 2
  const pillY = height - 62
  context.fillStyle = 'rgba(250, 245, 234, 0.94)'
  context.beginPath()
  context.roundRect(pillX, pillY, pillWidth, 38, 19)
  context.fill()
  context.fillStyle = '#3b332a'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(label, width / 2, pillY + 20, pillWidth - 26)

  context.font = '12px Inter, Arial, sans-serif'
  context.fillStyle = 'rgba(58, 50, 40, 0.72)'
  context.textAlign = 'right'
  context.fillText('© OpenStreetMap', width - 12, height - 9)

  return {
    id: uid('asset'),
    dataUrl: canvas.toDataURL('image/jpeg', 0.85),
    width,
    height,
    name: `Carte — ${place.name}`,
    createdAt: new Date().toISOString(),
  }
}
