import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { ArrowRight, Layers, MapPin, Search, X } from 'lucide-react'
import type { Asset, Page } from '../types'
import { useStore } from '../lib/store'
import { formatDate, plural } from '../lib/utils'
import { EmptyState } from './Ui'

interface Moment {
  notebookId: string
  notebookTitle: string
  coverColor: string
  pageIndex: number
  page: Page
  photo?: Asset
}

interface PlaceGroup {
  key: string
  name: string
  lat: number
  lng: number
  country?: string
  moments: Moment[]
}

export function MapView({
  onOpenNotebook,
  initialNotebookId,
}: {
  onOpenNotebook: (id: string, page?: number) => void
  initialNotebookId?: string
}) {
  const store = useStore()
  const mapRef = useRef<L.Map | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const markersRef = useRef<Map<string, L.Marker>>(new Map())
  const [notebookFilter, setNotebookFilter] = useState(initialNotebookId ?? 'all')
  const [query, setQuery] = useState('')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(false)

  const groups = useMemo(() => {
    const map = new Map<string, PlaceGroup>()
    for (const notebook of store.notebooks) {
      if (notebookFilter !== 'all' && notebook.id !== notebookFilter) continue
      notebook.pages.forEach((page, pageIndex) => {
        if (!page.place) return
        const place = page.place
        const key = `${place.name}|${place.lat.toFixed(2)}|${place.lng.toFixed(2)}`
        let group = map.get(key)
        if (!group) {
          group = {
            key,
            name: place.name,
            lat: place.lat,
            lng: place.lng,
            country: place.country,
            moments: [],
          }
          map.set(key, group)
        }
        const photoElement = page.elements.find((element) => element.type === 'photo' && element.assetId)
        group.moments.push({
          notebookId: notebook.id,
          notebookTitle: notebook.title,
          coverColor: notebook.cover.color,
          pageIndex,
          page,
          photo: photoElement?.assetId ? store.assets[photoElement.assetId] : undefined,
        })
      })
    }
    const result = [...map.values()]
    result.forEach((group) =>
      group.moments.sort((a, b) => (b.page.date ?? '').localeCompare(a.page.date ?? '')),
    )
    return result.sort((a, b) => b.moments.length - a.moments.length)
  }, [store.notebooks, store.assets, notebookFilter])

  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('fr-FR')
    if (!normalized) return groups
    return groups.filter((group) => group.name.toLocaleLowerCase('fr-FR').includes(normalized))
  }, [groups, query])

  const selected = groups.find((group) => group.key === selectedKey) ?? null
  const totalMoments = groups.reduce((sum, group) => sum + group.moments.length, 0)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: [45.6, 4.5],
      zoom: 5,
      zoomControl: true,
      attributionControl: true,
    })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)
    mapRef.current = map
    const onResize = () => map.invalidateSize()
    window.addEventListener('resize', onResize)
    const timer = window.setTimeout(() => map.invalidateSize(), 300)
    return () => {
      window.removeEventListener('resize', onResize)
      window.clearTimeout(timer)
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current.clear()
    if (!filteredGroups.length) return
    const bounds = L.latLngBounds([])
    for (const group of filteredGroups) {
      const icon = L.divIcon({
        className: 'memory-marker-wrap',
        html: `<span class="memory-marker" style="--marker:${group.moments[0].coverColor}"><span class="memory-marker-count">${group.moments.length}</span></span>`,
        iconSize: [38, 46],
        iconAnchor: [19, 44],
      })
      const marker = L.marker([group.lat, group.lng], { icon, title: group.name })
      marker.on('click', () => setSelectedKey(group.key))
      marker.addTo(map)
      markersRef.current.set(group.key, marker)
      bounds.extend([group.lat, group.lng])
    }
    if (filteredGroups.length === 1) {
      map.setView([filteredGroups[0].lat, filteredGroups[0].lng], 11)
    } else {
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 10 })
    }
  }, [filteredGroups])

  useEffect(() => {
    markersRef.current.forEach((marker, key) => {
      marker.getElement()?.classList.toggle('is-active', key === selectedKey)
    })
    if (selected) {
      mapRef.current?.flyTo([selected.lat, selected.lng], Math.max(mapRef.current.getZoom(), 10), {
        duration: 0.8,
      })
    }
  }, [selectedKey, selected])

  return (
    <div className="map-screen">
      <header className="map-header">
        <div>
          <div className="eyebrow">Géographie des souvenirs</div>
          <h1>La carte des souvenirs</h1>
          <p>
            {plural(groups.length, 'lieu')} · {plural(totalMoments, 'souvenir')}
          </p>
        </div>
        <div className="map-header-controls">
          <label className="map-field">
            <Search size={15} strokeWidth={1.7} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filtrer les lieux…"
              aria-label="Filtrer les lieux"
            />
          </label>
          <select
            className="select"
            value={notebookFilter}
            onChange={(event) => {
              setNotebookFilter(event.target.value)
              setSelectedKey(null)
            }}
            aria-label="Filtrer par carnet"
          >
            <option value="all">Tous les carnets</option>
            {store.notebooks.map((notebook) => (
              <option key={notebook.id} value={notebook.id}>
                {notebook.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-outline btn-small map-list-toggle"
            onClick={() => setListOpen((open) => !open)}
          >
            <Layers size={15} strokeWidth={1.7} />
            Lieux ({filteredGroups.length})
          </button>
        </div>
      </header>

      <div className="map-layout">
        <aside className={`map-places ${listOpen ? 'is-open' : ''}`}>
          <div className="map-places-inner">
            <div className="map-places-heading">
              <span>Lieux du carnet</span>
              <button type="button" className="icon-button icon-button-small map-places-close" onClick={() => setListOpen(false)} aria-label="Fermer">
                <X size={16} strokeWidth={1.6} />
              </button>
            </div>
            {filteredGroups.length ? (
              <div className="map-place-list">
                {filteredGroups.map((group) => (
                  <button
                    key={group.key}
                    type="button"
                    className={`map-place-item ${selectedKey === group.key ? 'is-active' : ''}`}
                    onClick={() => {
                      setSelectedKey(group.key)
                      setListOpen(false)
                    }}
                  >
                    <span className="map-place-dot" style={{ background: group.moments[0].coverColor }} />
                    <span className="map-place-text">
                      <strong>{group.name}</strong>
                      <small>
                        {plural(group.moments.length, 'souvenir')} ·{' '}
                        {group.moments[0]?.page.date ? formatDate(group.moments[0].page.date, 'short') : 'sans date'}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="map-empty-list">
                <MapPin size={20} strokeWidth={1.5} />
                <p>Aucun lieu pour ce filtre.</p>
              </div>
            )}
            {!groups.length ? (
              <EmptyState
                title="La carte attend vos souvenirs"
                description="Associez un lieu à une page depuis le carnet, puis retrouvez-la ici, avec ses photos."
              />
            ) : null}
          </div>
        </aside>

        <div className="map-canvas-wrap">
          <div ref={containerRef} className="map-canvas" />
          <div className="map-attribution-note">Recherche et lieux sans géolocalisation automatique</div>

          {selected ? (
            <div className="map-detail">
              <button
                type="button"
                className="icon-button icon-button-small map-detail-close"
                onClick={() => setSelectedKey(null)}
                aria-label="Fermer le lieu"
              >
                <X size={16} strokeWidth={1.6} />
              </button>
              <div className="map-detail-head">
                <MapPin size={18} strokeWidth={1.6} />
                <div>
                  <h3>{selected.name}</h3>
                  <span>
                    {selected.country ? `${selected.country} · ` : ''}
                    {plural(selected.moments.length, 'souvenir')}
                  </span>
                </div>
              </div>
              <div className="map-detail-list">
                {selected.moments.map((moment) => (
                  <button
                    key={`${moment.notebookId}-${moment.pageIndex}`}
                    type="button"
                    className="map-moment"
                    onClick={() => onOpenNotebook(moment.notebookId, moment.pageIndex)}
                  >
                    <span className="map-moment-thumb" style={{ background: moment.coverColor }}>
                      {moment.photo ? <img src={moment.photo.dataUrl} alt="" /> : <MapPin size={14} strokeWidth={1.6} />}
                    </span>
                    <span className="map-moment-text">
                      <strong>{moment.page.title || `Page ${moment.pageIndex + 1}`}</strong>
                      <small>
                        {moment.notebookTitle}
                        {moment.page.date ? ` · ${formatDate(moment.page.date, 'short')}` : ''}
                      </small>
                    </span>
                    <ArrowRight size={15} strokeWidth={1.6} />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {!filteredGroups.length ? (
            <div className="map-empty-overlay">
              <MapPin size={26} strokeWidth={1.4} />
              <h3>Aucun souvenir sur la carte</h3>
              <p>Ajoutez un lieu à une page pour commencer à dessiner votre géographie personnelle.</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
