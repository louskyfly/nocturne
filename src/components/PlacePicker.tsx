import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Loader2, MapPin, Search } from 'lucide-react'
import type { Place } from '../types'
import { reversePlace, searchPlaces, type GeoResult } from '../lib/geo'
import { Field, Modal } from './Ui'

export function PlacePicker({
  open,
  initial,
  onClose,
  onSelect,
  title = 'Choisir un lieu',
}: {
  open: boolean
  initial?: Place
  onClose: () => void
  onSelect: (place: Place) => void
  title?: string
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeoResult[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [name, setName] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [locating, setLocating] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const autoNameRef = useRef(true)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setResults([])
    setSearchError('')
    setName(initial?.name ?? '')
    setLat(initial ? String(initial.lat) : '')
    setLng(initial ? String(initial.lng) : '')
    autoNameRef.current = true
  }, [open, initial])

  useEffect(() => {
    if (!open) return
    const element = containerRef.current
    if (!element) return
    if (mapRef.current) return
    const startLat = initial?.lat ?? 46.2
    const startLng = initial?.lng ?? 2.2
    const map = L.map(element, {
      center: [startLat, startLng],
      zoom: initial ? 12 : 5,
      zoomControl: true,
      attributionControl: true,
    })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)
    const icon = L.divIcon({
      className: 'picker-marker-wrap',
      html: '<span class="picker-marker"></span>',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    })
    if (initial) {
      markerRef.current = L.marker([initial.lat, initial.lng], { icon, draggable: true }).addTo(map)
      markerRef.current.on('dragend', () => {
        const position = markerRef.current?.getLatLng()
        if (position) updateFromMap(position.lat, position.lng)
      })
    }
    map.on('click', (event: L.LeafletMouseEvent) => {
      updateFromMap(event.latlng.lat, event.latlng.lng)
    })
    mapRef.current = map
    window.setTimeout(() => map.invalidateSize(), 120)

    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const setMarker = (nextLat: number, nextLng: number, zoom?: number) => {
    const map = mapRef.current
    if (!map) return
    if (!markerRef.current) {
      const icon = L.divIcon({
        className: 'picker-marker-wrap',
        html: '<span class="picker-marker"></span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      })
      markerRef.current = L.marker([nextLat, nextLng], { icon, draggable: true }).addTo(map)
      markerRef.current.on('dragend', () => {
        const position = markerRef.current?.getLatLng()
        if (position) updateFromMap(position.lat, position.lng)
      })
    } else {
      markerRef.current.setLatLng([nextLat, nextLng])
    }
    map.setView([nextLat, nextLng], zoom ?? Math.max(map.getZoom(), 10))
  }

  const updateFromMap = (nextLat: number, nextLng: number) => {
    setLat(nextLat.toFixed(5))
    setLng(nextLng.toFixed(5))
    setMarker(nextLat, nextLng)
    if (!name.trim() || autoNameRef.current) {
      setLocating(true)
      void reversePlace(nextLat, nextLng)
        .then((place) => {
          if (place && (!name.trim() || autoNameRef.current)) {
            setName(place.name)
            autoNameRef.current = true
          }
        })
        .catch(() => undefined)
        .finally(() => setLocating(false))
    }
  }

  useEffect(() => {
    if (!open) return
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setSearchError('')
      setSearching(false)
      return
    }
    const controller = new AbortController()
    setSearching(true)
    const timer = window.setTimeout(() => {
      searchPlaces(trimmed, controller.signal)
        .then((places) => {
          setResults(places)
          setSearchError(places.length ? '' : 'Aucun lieu trouvé.')
        })
        .catch((error: unknown) => {
          if ((error as Error).name !== 'AbortError') {
            setSearchError('Recherche indisponible hors connexion. Vous pouvez saisir les coordonnées.')
          }
        })
        .finally(() => setSearching(false))
    }, 450)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query, open])

  const chooseResult = (result: GeoResult) => {
    setName(result.name)
    autoNameRef.current = false
    setLat(String(result.lat))
    setLng(String(result.lng))
    setMarker(result.lat, result.lng, 13)
    setResults([])
    setQuery('')
    setTimeout(() => {
      mapRef.current?.invalidateSize()
    }, 50)
  }

  const numericLat = Number(lat)
  const numericLng = Number(lng)
  const valid =
    name.trim().length > 0 &&
    Number.isFinite(numericLat) &&
    Number.isFinite(numericLng) &&
    Math.abs(numericLat) <= 90 &&
    Math.abs(numericLng) <= 180

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      eyebrow="Carte des souvenirs"
      width="760px"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!valid}
            onClick={() => {
              if (!valid) return
              onSelect({
                name: name.trim(),
                lat: numericLat,
                lng: numericLng,
              })
              onClose()
            }}
          >
            Utiliser ce lieu
          </button>
        </>
      }
    >
      <div className="place-picker">
        <div className="place-search">
          <Search size={17} strokeWidth={1.7} className="search-icon" />
          <input
            className="input place-search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher une ville, un lieu, une adresse…"
            autoComplete="off"
          />
          {searching ? <Loader2 size={16} className="spin" /> : null}
        </div>
        <p className="place-hint">
          La recherche fonctionne sans autorisation de localisation. Vous pouvez aussi toucher la carte
          ou saisir les coordonnées.
        </p>
        {results.length ? (
          <div className="place-results">
            {results.map((result) => (
              <button
                key={`${result.lat}-${result.lng}-${result.displayName}`}
                type="button"
                className="place-result"
                onClick={() => chooseResult(result)}
              >
                <MapPin size={16} strokeWidth={1.7} />
                <span>
                  <strong>{result.name}</strong>
                  <small>{result.displayName}</small>
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {searchError ? <p className="place-error">{searchError}</p> : null}
        <div className="place-map" ref={containerRef} />
        {locating ? <div className="place-locating">Identification du lieu…</div> : null}
        <div className="place-fields">
          <Field label="Nom du lieu">
            <input
              className="input"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                autoNameRef.current = false
              }}
              placeholder="Ex. Sienne, Toscane"
            />
          </Field>
          <Field label="Latitude">
            <input
              className="input"
              inputMode="decimal"
              value={lat}
              onChange={(event) => setLat(event.target.value)}
              placeholder="43.3188"
            />
          </Field>
          <Field label="Longitude">
            <input
              className="input"
              inputMode="decimal"
              value={lng}
              onChange={(event) => setLng(event.target.value)}
              placeholder="11.3308"
            />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
