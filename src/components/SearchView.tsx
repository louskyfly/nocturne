import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Calendar, Image as ImageIcon, MapPin, Search, X } from 'lucide-react'
import type { Asset, Notebook, Page } from '../types'
import { useStore } from '../lib/store'
import { formatDate, normalize, plural } from '../lib/utils'
import { EmptyState } from './Ui'

interface SearchResult {
  notebook: Notebook
  page: Page
  pageIndex: number
  score: number
  photo?: Asset
  snippet: string
}

function pageSnippet(page: Page): string {
  const parts: string[] = []
  for (const element of page.elements) {
    if (element.text) parts.push(element.text)
    if (element.caption) parts.push(element.caption)
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 180)
}

export function SearchView({
  onOpenNotebook,
  initialQuery = '',
}: {
  onOpenNotebook: (id: string, page?: number) => void
  initialQuery?: string
}) {
  const store = useStore()
  const [query, setQuery] = useState(initialQuery)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const results = useMemo<SearchResult[]>(() => {
    const terms = normalize(query).split(' ').filter((term) => term.length > 0)
    const list: SearchResult[] = []
    for (const notebook of store.notebooks) {
      notebook.pages.forEach((page, pageIndex) => {
        const photoElement = page.elements.find((element) => element.type === 'photo' && element.assetId)
        const textContent = pageSnippet(page)
        const dateLabel = page.date ? `${formatDate(page.date)} ${formatDate(page.date, 'short')} ${formatDate(page.date, 'month')}` : ''
        const haystack = normalize(
          [
            notebook.title,
            notebook.subtitle,
            page.title,
            page.category ?? '',
            page.place?.name ?? '',
            page.place?.country ?? '',
            page.place?.region ?? '',
            page.date ?? '',
            dateLabel,
            textContent,
          ].join(' '),
        )
        if (!terms.length) {
          list.push({
            notebook,
            page,
            pageIndex,
            score: new Date(page.updatedAt).getTime(),
            photo: photoElement?.assetId ? store.assets[photoElement.assetId] : undefined,
            snippet: textContent,
          })
          return
        }
        if (!terms.every((term) => haystack.includes(term))) return
        let score = 0
        const title = normalize(`${page.title} ${notebook.title}`)
        for (const term of terms) {
          if (title.includes(term)) score += 8
          if (normalize(page.place?.name ?? '').includes(term)) score += 4
          if (normalize(page.category ?? '').includes(term)) score += 2
          score += 1
        }
        list.push({
          notebook,
          page,
          pageIndex,
          score,
          photo: photoElement?.assetId ? store.assets[photoElement.assetId] : undefined,
          snippet: textContent,
        })
      })
    }
    list.sort((a, b) => {
      if (!terms.length) return new Date(b.page.updatedAt).getTime() - new Date(a.page.updatedAt).getTime()
      if (b.score !== a.score) return b.score - a.score
      return (b.page.date ?? '').localeCompare(a.page.date ?? '')
    })
    return list
  }, [query, store.notebooks, store.assets])

  const hasQuery = query.trim().length > 0
  const visible = results.slice(0, hasQuery ? 60 : 12)

  return (
    <div className="search-screen">
      <header className="search-header">
        <div className="eyebrow">Retrouver un instant</div>
        <h1>Rechercher dans les carnets</h1>
        <div className="search-bar">
          <Search size={19} strokeWidth={1.7} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Un titre, une date, un lieu, un mot…"
            aria-label="Rechercher un souvenir"
          />
          {query ? (
            <button type="button" className="icon-button icon-button-small" onClick={() => setQuery('')} aria-label="Effacer">
              <X size={16} strokeWidth={1.7} />
            </button>
          ) : null}
        </div>
        <p className="search-hint">
          La recherche parcourt les titres, les dates, les lieux, les légendes et tous les textes de vos pages.
        </p>
      </header>

      <div className="search-results-head">
        <h2>{hasQuery ? 'Résultats' : 'Souvenirs récents'}</h2>
        <span>{hasQuery ? plural(results.length, 'page trouvée') : plural(store.notebooks.length, 'carnet')}</span>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Search size={26} strokeWidth={1.4} />}
          title="Aucun souvenir ne correspond"
          description="Essayez un autre mot, un lieu, une année, ou parcourez la chronologie de vos carnets."
        />
      ) : (
        <div className="search-result-list">
          {visible.map((result) => (
            <button
              key={`${result.notebook.id}-${result.pageIndex}`}
              type="button"
              className="search-result"
              onClick={() => onOpenNotebook(result.notebook.id, result.pageIndex)}
            >
              <span className="search-result-thumb" style={{ background: result.notebook.cover.color }}>
                {result.photo ? <img src={result.photo.dataUrl} alt="" /> : <ImageIcon size={17} strokeWidth={1.5} />}
              </span>
              <span className="search-result-body">
                <span className="search-result-top">
                  <span className="search-result-notebook">{result.notebook.title}</span>
                  {result.page.category ? <span className="tag">{result.page.category}</span> : null}
                </span>
                <strong>{result.page.title || `Page ${result.pageIndex + 1}`}</strong>
                {result.snippet ? <span className="search-result-snippet">{result.snippet}</span> : null}
                <span className="search-result-meta">
                  {result.page.date ? (
                    <span>
                      <Calendar size={12} strokeWidth={1.7} /> {formatDate(result.page.date)}
                    </span>
                  ) : null}
                  {result.page.place ? (
                    <span>
                      <MapPin size={12} strokeWidth={1.7} /> {result.page.place.name}
                    </span>
                  ) : null}
                  <span>Page {result.pageIndex + 1}</span>
                </span>
              </span>
              <ArrowRight size={16} strokeWidth={1.6} className="search-result-arrow" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
