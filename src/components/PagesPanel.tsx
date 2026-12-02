import { useEffect, useState } from 'react'
import { Calendar, MapPin, Plus } from 'lucide-react'
import type { Asset, Notebook } from '../types'
import { PageCanvas } from './PageCanvas'
import { Modal } from './Ui'
import { clamp, formatDate, plural } from '../lib/utils'

export function PagesPanel({
  open,
  onClose,
  notebook,
  assets,
  activeIndex,
  onSelectPage,
  onAddPage,
}: {
  open: boolean
  onClose: () => void
  notebook: Notebook
  assets: Record<string, Asset>
  activeIndex: number
  onSelectPage: (index: number) => void
  onAddPage: () => void
}) {
  const [jump, setJump] = useState(String(activeIndex + 1))

  useEffect(() => {
    if (open) setJump(String(activeIndex + 1))
  }, [open, activeIndex])

  const goToJump = () => {
    const value = Number(jump)
    if (!Number.isFinite(value)) return
    onSelectPage(clamp(Math.round(value) - 1, 0, notebook.pages.length - 1))
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Navigation rapide"
      title="Toutes les pages"
      width="980px"
    >
      <div className="pages-panel">
        <div className="pages-panel-toolbar">
          <span>{plural(notebook.pages.length, 'page')}</span>
          <form
            className="pages-jump"
            onSubmit={(event) => {
              event.preventDefault()
              goToJump()
            }}
          >
            <label htmlFor="pages-jump-input">Aller à</label>
            <input
              id="pages-jump-input"
              className="input"
              type="number"
              min={1}
              max={notebook.pages.length}
              value={jump}
              onChange={(event) => setJump(event.target.value)}
            />
            <button type="submit" className="btn btn-outline btn-small">
              Ouvrir
            </button>
          </form>
        </div>
        <div className="pages-grid">
          {notebook.pages.map((page, index) => (
            <button
              key={page.id}
              type="button"
              className={`page-thumb ${index === activeIndex ? 'is-active' : ''}`}
              onClick={() => {
                onSelectPage(index)
                onClose()
              }}
            >
              <div className="page-thumb-canvas">
                <PageCanvas page={page} assets={assets} pageNumber={index + 1} fixedWidth={240} />
              </div>
              <div className="page-thumb-meta">
                <strong>{page.title || `Page ${index + 1}`}</strong>
                <span>
                  {page.date ? <Calendar size={12} strokeWidth={1.6} /> : null}
                  {page.date ? formatDate(page.date, 'short') : 'Sans date'}
                  {page.place ? (
                    <>
                      <MapPin size={12} strokeWidth={1.6} />
                      {page.place.name.split(',')[0]}
                    </>
                  ) : null}
                </span>
              </div>
            </button>
          ))}
          <button type="button" className="page-thumb page-thumb-add" onClick={onAddPage}>
            <span className="page-thumb-add-inner">
              <Plus size={26} strokeWidth={1.4} />
              <span>Nouvelle page</span>
            </span>
          </button>
        </div>
      </div>
    </Modal>
  )
}
