import { useEffect, useState } from 'react'
import { FileDown, Loader2 } from 'lucide-react'
import type { Asset, Notebook } from '../types'
import { Modal, useToast } from './Ui'
import { plural } from '../lib/utils'

export function ExportDialog({
  open,
  onClose,
  notebook,
  assets,
}: {
  open: boolean
  onClose: () => void
  notebook: Notebook
  assets: Record<string, Asset>
}) {
  const { toast } = useToast()
  const [includeCover, setIncludeCover] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [total, setTotal] = useState(notebook.pages.length + 1)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setProgress(0)
      setError('')
      setTotal(notebook.pages.length + (includeCover ? 1 : 0))
    }
  }, [open, includeCover, notebook.pages.length])

  const run = async () => {
    setExporting(true)
    setError('')
    setProgress(0)
    try {
      const { exportNotebookPdf } = await import('../lib/pdf')
      await exportNotebookPdf(notebook, assets, {
        includeCover,
        onProgress: (done, count) => {
          setProgress(done)
          setTotal(count)
        },
      })
      toast('Votre carnet a été exporté en PDF.')
      onClose()
    } catch (caught) {
      console.error(caught)
      setError(
        'L’export a été interrompu. Fermez quelques applications pour libérer de la mémoire, puis réessayez.',
      )
    } finally {
      setExporting(false)
    }
  }

  const percent = total > 0 ? Math.round((progress / total) * 100) : 0

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!exporting) onClose()
      }}
      eyebrow="Conservation"
      title="Exporter le carnet en PDF"
      width="540px"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={exporting}>
            Fermer
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void run()} disabled={exporting}>
            {exporting ? <Loader2 size={17} className="spin" /> : <FileDown size={17} strokeWidth={1.7} />}
            {exporting ? 'Export en cours…' : 'Exporter en PDF'}
          </button>
        </>
      }
    >
      <div className="export-dialog">
        <div className="export-summary">
          <div>
            <span className="export-summary-label">Carnet</span>
            <strong>{notebook.title}</strong>
          </div>
          <div>
            <span className="export-summary-label">Contenu</span>
            <strong>{plural(notebook.pages.length, 'page')}</strong>
          </div>
          <div>
            <span className="export-summary-label">Format</span>
            <strong>A4 portrait</strong>
          </div>
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            checked={includeCover}
            onChange={(event) => setIncludeCover(event.target.checked)}
            disabled={exporting}
          />
          <span>
            <strong>Inclure la couverture</strong>
            <small>La première page du PDF reprend la couverture du carnet.</small>
          </span>
        </label>
        <p className="export-note">
          Chaque page est rendue à l’identique, photos et annotations comprises. Le fichier est créé
          directement sur votre appareil : aucune donnée ne quitte le carnet.
        </p>
        {exporting ? (
          <div className="export-progress">
            <div className="export-progress-head">
              <span>Composition du PDF…</span>
              <span>
                {progress} / {total}
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${percent}%` }} />
            </div>
            <small>
              Laissez cette fenêtre ouverte. Cette étape peut prendre quelques instants sur un grand carnet.
            </small>
          </div>
        ) : null}
        {error ? <p className="inline-error">{error}</p> : null}
      </div>
    </Modal>
  )
}
