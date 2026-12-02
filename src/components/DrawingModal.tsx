import { useEffect, useRef, useState } from 'react'
import { Eraser, RotateCcw, Trash2 } from 'lucide-react'
import { Modal, Spinner, useToast } from './Ui'
import { useStore } from '../lib/store'
import { cx } from '../lib/utils'

const WIDTH = 1400
const HEIGHT = 1000

const COLORS = ['#2e2a24', '#9c5741', '#5f715b', '#a97c3f', '#66465a', '#3f5e6b']

export function DrawingModal({
  open,
  onClose,
  initialAssetId,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  initialAssetId?: string
  onSaved: (assetId: string) => void
}) {
  const { assets, addAssetDataUrl } = useStore()
  const { toast } = useToast()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const lastRef = useRef<{ x: number; y: number } | null>(null)
  const historyRef = useRef<string[]>([])
  const [color, setColor] = useState(COLORS[0])
  const [size, setSize] = useState(6)
  const [eraser, setEraser] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, WIDTH, HEIGHT)
    context.lineCap = 'round'
    context.lineJoin = 'round'
    historyRef.current = []
    if (initialAssetId && assets[initialAssetId]) {
      const image = new Image()
      image.onload = () => {
        const ratio = Math.min(WIDTH / image.width, HEIGHT / image.height)
        const drawWidth = image.width * ratio
        const drawHeight = image.height * ratio
        context.drawImage(
          image,
          (WIDTH - drawWidth) / 2,
          (HEIGHT - drawHeight) / 2,
          drawWidth,
          drawHeight,
        )
      }
      image.src = assets[initialAssetId].dataUrl
    }
  }, [open, initialAssetId, assets])

  const saveHistory = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    historyRef.current.push(canvas.toDataURL('image/png'))
    if (historyRef.current.length > 10) historyRef.current.shift()
  }

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
    }
  }

  const startStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    canvas.setPointerCapture(event.pointerId)
    saveHistory()
    drawingRef.current = true
    lastRef.current = pointFromEvent(event)
    context.globalCompositeOperation = eraser ? 'destination-out' : 'source-over'
    context.strokeStyle = color
    context.fillStyle = color
    context.lineWidth = eraser ? size * 2.4 : size
    const point = lastRef.current
    context.beginPath()
    context.arc(point.x, point.y, context.lineWidth / 2, 0, Math.PI * 2)
    context.fill()
  }

  const moveStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    event.preventDefault()
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const point = pointFromEvent(event)
    const last = lastRef.current ?? point
    context.globalCompositeOperation = eraser ? 'destination-out' : 'source-over'
    context.strokeStyle = color
    context.lineWidth = eraser ? size * 2.4 : size
    context.beginPath()
    context.moveTo(last.x, last.y)
    context.lineTo(point.x, point.y)
    context.stroke()
    lastRef.current = point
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
    context.clearRect(0, 0, WIDTH, HEIGHT)
    if (!previous) return
    const image = new Image()
    image.onload = () => context.drawImage(image, 0, 0, WIDTH, HEIGHT)
    image.src = previous
  }

  const clear = () => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    saveHistory()
    context.clearRect(0, 0, WIDTH, HEIGHT)
  }

  const save = async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    setSaving(true)
    try {
      const asset = await addAssetDataUrl(canvas.toDataURL('image/png'), 'Dessin')
      onSaved(asset.id)
      onClose()
    } catch (error) {
      toast((error as Error).message || 'Impossible d’enregistrer le dessin.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Annotation"
      title="Dessiner sur la page"
      width="900px"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={saving}>
            {saving ? <Spinner /> : null}
            Ajouter le dessin
          </button>
        </>
      }
    >
      <div className="drawing-toolbar">
        <div className="drawing-colors">
          {COLORS.map((option) => (
            <button
              key={option}
              type="button"
              className={cx('color-swatch color-swatch-small', color === option && !eraser && 'is-active')}
              style={{ background: option }}
              onClick={() => {
                setColor(option)
                setEraser(false)
              }}
              aria-label={`Couleur ${option}`}
            />
          ))}
        </div>
        <label className="drawing-size">
          <span>Épaisseur</span>
          <input
            type="range"
            min={2}
            max={24}
            value={size}
            onChange={(event) => setSize(Number(event.target.value))}
          />
        </label>
        <div className="drawing-actions">
          <button
            type="button"
            className={cx('icon-button', eraser && 'is-active')}
            onClick={() => setEraser((value) => !value)}
            title="Gomme"
          >
            <Eraser size={17} strokeWidth={1.6} />
          </button>
          <button type="button" className="icon-button" onClick={undo} title="Annuler le trait">
            <RotateCcw size={17} strokeWidth={1.6} />
          </button>
          <button type="button" className="icon-button" onClick={clear} title="Tout effacer">
            <Trash2 size={17} strokeWidth={1.6} />
          </button>
        </div>
      </div>
      <div className="drawing-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className={cx('drawing-canvas', eraser && 'is-erasing')}
          onPointerDown={startStroke}
          onPointerMove={moveStroke}
          onPointerUp={endStroke}
          onPointerLeave={endStroke}
          onPointerCancel={endStroke}
        />
      </div>
      <p className="field-hint">
        Dessinez avec le doigt, le stylet ou la souris. Le dessin reste transparent et se pose sur le papier.
      </p>
    </Modal>
  )
}
