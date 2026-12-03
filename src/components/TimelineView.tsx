import { useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, Image as ImageIcon, MapPin } from 'lucide-react'
import type { Asset, Notebook, Page } from '../types'
import { CATEGORIES, INSPIRATION_CATEGORIES } from '../types'
import { useStore } from '../lib/store'
import { formatDate, parseISODate, plural } from '../lib/utils'
import { EmptyState } from './Ui'

interface TimelineEntry {
  notebook: Notebook
  page: Page
  pageIndex: number
  date: string
  photo?: Asset
}

export function TimelineView({
  onOpenNotebook,
}: {
  onOpenNotebook: (id: string, page?: number) => void
}) {
  const store = useStore()
  const [notebookFilter, setNotebookFilter] = useState('all')
  const [category, setCategory] = useState('all')

  const entries = useMemo(() => {
    const list: TimelineEntry[] = []
    for (const notebook of store.notebooks) {
      if (notebookFilter !== 'all' && notebook.id !== notebookFilter) continue
      notebook.pages.forEach((page, pageIndex) => {
        if (category !== 'all' && page.category !== category) return
        if (!page.date && !page.title && page.elements.length === 0) return
        const photoElement = page.elements.find((element) => element.type === 'photo' && element.assetId)
        list.push({
          notebook,
          page,
          pageIndex,
          date: page.date ?? '',
          photo: photoElement?.assetId ? store.assets[photoElement.assetId] : undefined,
        })
      })
    }
    return list.sort((a, b) => {
      if (!a.date && !b.date) return 0
      if (!a.date) return 1
      if (!b.date) return -1
      return b.date.localeCompare(a.date)
    })
  }, [store.notebooks, store.assets, notebookFilter, category])

  const years = useMemo(() => {
    const grouped = new Map<string, TimelineEntry[]>()
    for (const entry of entries) {
      const date = parseISODate(entry.date)
      const key = date ? String(date.getFullYear()) : 'Sans date'
      const list = grouped.get(key) ?? []
      list.push(entry)
      grouped.set(key, list)
    }
    return [...grouped.entries()]
  }, [entries])

  const totalMoments = entries.length

  return (
    <div className="timeline-screen">
      <header className="timeline-header">
        <div>
          <div className="eyebrow">Le fil des jours</div>
          <h1>Chronologie des souvenirs</h1>
          <p>
            {plural(totalMoments, 'page datée', 'pages datées')} dans{' '}
            {plural(store.notebooks.length, 'carnet')}
          </p>
        </div>
        <div className="timeline-controls">
          <select
            className="select"
            value={notebookFilter}
            onChange={(event) => setNotebookFilter(event.target.value)}
            aria-label="Filtrer par carnet"
          >
            <option value="all">Tous les carnets</option>
            {store.notebooks.map((notebook) => (
              <option key={notebook.id} value={notebook.id}>
                {notebook.title}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filtrer par catégorie"
          >
            <option value="all">Toutes les catégories</option>
            {[...CATEGORIES, ...INSPIRATION_CATEGORIES].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </header>

      {entries.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={26} strokeWidth={1.4} />}
          title="Aucun souvenir dans ce fil"
          description="Ajoutez une date à vos pages pour les voir apparaître ici, dans l’ordre du temps."
        />
      ) : (
        <div className="timeline">
          {years.map(([year, yearEntries]) => (
            <section key={year} className="timeline-year">
              <header className="timeline-year-heading">
                <span>{year}</span>
                <div className="timeline-year-rule" />
                <small>{plural(yearEntries.length, 'souvenir')}</small>
              </header>
              <div className="timeline-entries">
                {yearEntries.map((entry) => (
                  <button
                    key={`${entry.notebook.id}-${entry.pageIndex}`}
                    type="button"
                    className="timeline-entry"
                    onClick={() => onOpenNotebook(entry.notebook.id, entry.pageIndex)}
                  >
                    <div className="timeline-date">
                      {entry.date ? (
                        <>
                          <strong>{entry.date.slice(8, 10)}</strong>
                          <span>
                            {formatDate(entry.date, 'short').replace(/^\d+\s/, '')}
                          </span>
                        </>
                      ) : (
                        <span>—</span>
                      )}
                    </div>
                    <div className="timeline-marker" style={{ background: entry.notebook.cover.color }} />
                    <div className="timeline-content">
                      <div className="timeline-content-head">
                        <span className="timeline-notebook">{entry.notebook.title}</span>
                        {entry.page.category ? <span className="tag">{entry.page.category}</span> : null}
                      </div>
                      <h3>{entry.page.title || `Page ${entry.pageIndex + 1}`}</h3>
                      <div className="timeline-meta">
                        {entry.page.place ? (
                          <span>
                            <MapPin size={13} strokeWidth={1.7} /> {entry.page.place.name}
                          </span>
                        ) : null}
                        {entry.photo ? (
                          <span>
                            <ImageIcon size={13} strokeWidth={1.7} /> photo
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {entry.photo ? (
                      <div className="timeline-thumb">
                        <img src={entry.photo.dataUrl} alt="" />
                      </div>
                    ) : null}
                    <ArrowRight size={16} strokeWidth={1.6} className="timeline-arrow" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
