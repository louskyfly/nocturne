import { useEffect, useRef, useState } from 'react'
import type { Asset, Page } from '../types'
import { PageCanvas } from './PageCanvas'
import { Modal, Spinner, useToast } from './Ui'
import { useStore } from '../lib/store'
import { cx } from '../lib/utils'

const W = 1200
const H = 1697
const COLORS = ['#2e2a24', '#9d553e', '#5f715b', '#a97c3f', '#663b3a', '#3f4a44']

type StylusTool = 'pen' | 'highlighter' | 'eraser'

export function StylusPad({
  open,
  onClose,
  page,
  assets,
  pageNumber,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  page: Page
  assets: Record<string, Asset>
  pageNumber: number
  onSaved: (assetId: string) => void
}) {
  const { addAssetDataUrl } = useStore()
  const { toast } = useToast()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const lastRef = useRef<{ x: number; y: number; pressure: number } | null>(null)
  const historyRef = useRef<string[]>([])
  const dirtyRef = useRef(false)
  const [tool, setTool] = useState<StylusTool>('pen')
  const [color, setColor] = useState(COLORS[0])
  const [size, setSize] = useState(6)
  const [stylusOnly, setStylusOnly] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    context.clearRect(0, 0, W, H)
    historyRef.current = []
    dirtyRef.current = false
    setDirty(false)
  }, [open])

  const saveHistory = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    historyRef.current.push(canvas.toDataURL('image/png'))
    if (historyRef.current.length > 12) historyRef.current.shift()
  }

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>): {
    x: number
    y: number
    pressure: number
  } => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0, pressure: 0.5 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
      pressure: event.pressure || 0.5,
    }
  }

  const applyBrush = (context: CanvasRenderingContext2D, pressure: number) => {
    const base = tool === 'highlighter' ? size * 3.2 : tool === 'eraser' ? size * 2.2 : size
    context.lineWidth = Math.max(1, base * (0.45 + pressure * 1.1))
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.globalAlpha = tool === 'highlighter' ? 0.28 : 1
    context.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
    context.strokeStyle = color
    context.fillStyle = color
  }

  const startStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (stylusOnly && event.pointerType !== 'pen') return
    event.preventDefault()
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    canvas.setPointerCapture(event.pointerId)
    saveHistory()
    drawingRef.current = true
    dirtyRef.current = true
    setDirty(true)
    lastRef.current = pointFromEvent(event)
    applyBrush(context, lastRef.current.pressure)
    context.beginPath()
    context.arc(lastRef.current.x, lastRef.current.y, context.lineWidth / 2, 0, Math.PI * 2)
    context.fill()
  }

  const moveStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    if (stylusOnly && event.pointerType !== 'pen') return
    event.preventDefault()
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const events =
      typeof event.nativeEvent.getCoalescedEvents === 'function'
        ? event.nativeEvent.getCoalescedEvents()
        : [event.nativeEvent]
    for (const raw of events) {
      const rect = canvas.getBoundingClientRect()
      const point = {
        x: ((raw.clientX - rect.left) / rect.width) * W,
        y: ((raw.clientY - rect.top) / rect.height) * H,
        pressure: raw.pressure || 0.5,
      }
      const last = lastRef.current ?? point
      applyBrush(context, point.pressure)
      context.beginPath()
      context.moveTo(last.x, last.y)
      context.lineTo(point.x, point.y)
      context.stroke()
      lastRef.current = point
    }
  }

  const endStroke = () => {
    drawingRef.current = false
    lastRef.current = null
  }

  const undo = () => {
    const previous = historyRef.current.pop()
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!context) return
    context.globalAlpha = 1
    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, W, H)
    if (!previous) {
      dirtyRef.current = false
      setDirty(false)
      return
    }
    const image = new Image()
    image.onload = () => context.drawImage(image, 0, 0, W, H)
    image.src = previous
  }

  const clear = () => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    saveHistory()
    context.globalAlpha = 1
    context.globalCompositeOperation = 'source-over'
    context.clearRect(0, 0, W, H)
    dirtyRef.current = false
    setDirty(false)
  }

  const save = async () => {
    const canvas = canvasRef.current
    if (!canvas || !dirty) {
      onClose()
      return
    }
    setSaving(true)
    try {
      const dataUrl = canvas.toDataURL('image/png')
      const asset = await addAssetDataUrl(dataUrl, 'Annotation au stylet')
      onSaved(asset.id)
      onClose()
    } catch (error) {
      toast((error as Error).message || 'Impossible d’enregistrer l’annotation.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Annotation libre"
      title="Écrire sur la page"
      width="980px"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={saving}>
            {saving ? <Spinner /> : null}
            Poser l’annotation
          </button>
        </>
      }
    >
      <div className="stylus">
        <div className="stylus-toolbar">
          <div className="drawing-colors">
            {COLORS.map((option) => (
              <button
                key={option}
                type="button"
                className={cx(
                  'color-swatch color-swatch-small',
                  color === option && tool !== 'eraser' && 'is-active',
                )}
                style={{ background: option }}
                onClick={() => {
                  setColor(option)
                  setTool('pen')
                }}
                aria-label={`Couleur ${option}`}
              />
            ))}
          </div>
          <div className="segmented stylus-tools">
            <button
              type="button"
              aria-pressed={tool === 'pen'}
              onClick={() => setTool('pen')}
            >
              Stylo
            </button>
            <button
              type="button"
              aria-pressed={tool === 'highlighter'}
              onClick={() => setTool('highlighter')}
            >
              Surligneur
            </button>
            <button
              type="button"
              aria-pressed={tool === 'eraser'}
              onClick={() => setTool('eraser')}
            >
              Gomme
            </button>
          </div>
          <label className="drawing-size">
            <span>Épaisseur</span>
            <input
              type="range"
              min={2}
              max={22}
              value={size}
              onChange={(event) => setSize(Number(event.target.value))}
            />
          </label>
          <label className="stylus-only">
            <input
              type="checkbox"
              checked={stylusOnly}
              onChange={(event) => setStylusOnly(event.target.checked)}
            />
            <span>Stylet seul</span>
          </label>
          <div className="drawing-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={undo}>
              Annuler
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={clear}>
              Effacer
            </button>
          </div>
        </div>

        <div className="stylus-stage">
          <div className="stylus-paper">
            <PageCanvas
              page={page}
              assets={assets}
              pageNumber={pageNumber}
              showSketches
            />
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              className={cx('stylus-canvas', tool === 'eraser' && 'is-erasing')}
              onPointerDown={startStroke}
              onPointerMove={moveStroke}
              onPointerUp={endStroke}
              onPointerCancel={endStroke}
              onPointerLeave={endStroke}
            />
          </div>
        </div>
        <p className="field-hint stylus-hint">
          Tracez directement sur la page. Les annotations existantes restent visibles en dessous.
          Utilisez « Stylet seul » pour ignorer le toucher de la main sur iPad.
        </p>
      </div>
    </Modal>
  )
}
