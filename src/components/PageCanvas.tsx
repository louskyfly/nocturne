import {
  Anchor,
  Bike,
  Camera,
  Coffee,
  Compass,
  Feather,
  Flower2,
  Heart,
  Map as MapIcon,
  Mountain,
  Plane,
  Sailboat,
  Shell,
  Stamp,
  Star,
  Sun,
  Tent,
  Ticket,
  TrainFront,
  TreePalm,
  Utensils,
  Wine,
  type LucideIcon,
} from 'lucide-react'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import type { Asset, Page, PageElement, PhotoStyle } from '../types'
import { FONT_STACKS } from '../lib/notebook'
import { clamp, cx, formatDate } from '../lib/utils'

const STICKER_ICONS: Record<string, LucideIcon> = {
  plane: Plane,
  compass: Compass,
  map: MapIcon,
  mountain: Mountain,
  sun: Sun,
  palm: TreePalm,
  camera: Camera,
  coffee: Coffee,
  wine: Wine,
  tent: Tent,
  bike: Bike,
  boat: Sailboat,
  train: TrainFront,
  utensils: Utensils,
  shell: Shell,
  flower: Flower2,
  heart: Heart,
  star: Star,
  anchor: Anchor,
  ticket: Ticket,
  stamp: Stamp,
  feather: Feather,
}

export function StickerGlyph({
  name,
  className,
}: {
  name: string
  className?: string
}) {
  const Icon = STICKER_ICONS[name] ?? Star
  return <Icon className={className} strokeWidth={1.5} aria-hidden="true" />
}

export function photoFrameStyle(style: PhotoStyle | undefined): PhotoStyle {
  return style ?? 'classic'
}

export function PhotoContent({
  element,
  asset,
}: {
  element: PageElement
  asset?: Asset
}) {
  const style = photoFrameStyle(element.photoStyle)
  const zoom = element.zoom ?? 1
  const offsetX = (element.offsetX ?? 0) * 12
  const offsetY = (element.offsetY ?? 0) * 12
  const hasCaption = Boolean(element.caption?.trim())
  return (
    <div className={cx('photo', `photo-${style}`, hasCaption && 'has-caption')}>
      <div className="photo-media">
        {asset ? (
          <img
            src={asset.dataUrl}
            alt={element.caption || asset.name || 'Photo du carnet'}
            draggable={false}
            style={{
              transform: `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`,
            }}
          />
        ) : (
          <div className="photo-missing">Photo indisponible</div>
        )}
        {hasCaption && style !== 'polaroid' ? (
          <div className="photo-caption-overlay">{element.caption}</div>
        ) : null}
      </div>
      {hasCaption && style === 'polaroid' ? (
        <div className="photo-caption" style={{ fontFamily: FONT_STACKS.hand }}>
          {element.caption}
        </div>
      ) : null}
      {style === 'taped' ? (
        <>
          <span className="photo-tape photo-tape-left" />
          <span className="photo-tape photo-tape-right" />
        </>
      ) : null}
    </div>
  )
}

export function ElementContent({
  element,
  asset,
}: {
  element: PageElement
  asset?: Asset
}) {
  const hasText = Boolean(element.text?.trim())
  const baseStyle: CSSProperties = {
    fontFamily: element.font
      ? FONT_STACKS[element.font]
      : element.type === 'heading' || element.type === 'quote'
        ? FONT_STACKS.serif
        : element.type === 'caption'
          ? FONT_STACKS.hand
          : element.type === 'subheading' || element.type === 'date' || element.type === 'place'
            ? FONT_STACKS.mono
            : element.type === 'text'
              ? FONT_STACKS.sans
              : FONT_STACKS.serif,
    fontSize: `calc(var(--pw) * ${(element.fontSize ?? 2.6) / 100})`,
    color: element.color ?? undefined,
    textAlign: element.align ?? 'left',
    fontWeight: element.bold ? 600 : undefined,
    fontStyle: element.italic ? 'italic' : undefined,
  }

  switch (element.type) {
    case 'photo':
      return <PhotoContent element={element} asset={asset} />
    case 'drawing':
      return asset ? (
        <img className="drawing-image" src={asset.dataUrl} alt="" draggable={false} />
      ) : null
    case 'sticker': {
      const color = element.stickerColor ?? '#9c5741'
      return (
        <div
          className={cx('sticker', `sticker-${element.stickerShape ?? 'plain'}`)}
          style={{ color }}
        >
          <StickerGlyph name={element.sticker ?? 'star'} className="sticker-glyph" />
        </div>
      )
    }
    case 'tape':
      return (
        <div
          className="washi"
          style={{
            background: `repeating-linear-gradient(115deg, ${element.tapeColor ?? '#c9b28d'}55 0 8px, ${element.tapeColor ?? '#c9b28d'}33 8px 16px)`,
            borderColor: `${element.tapeColor ?? '#c9b28d'}22`,
          }}
        />
      )
    case 'line':
      return (
        <div
          className="rule-line"
          style={{
            borderTopWidth: 'calc(var(--pw) * 0.0022)',
            borderTopStyle: element.lineStyle ?? 'solid',
            borderTopColor: element.color ?? '#a08d72',
          }}
        />
      )
    case 'swatch':
      return (
        <div
          className="swatch-block"
          style={{
            background: element.color ?? '#b76548',
            borderRadius: 'calc(var(--pw) * 0.004)',
          }}
        />
      )
    case 'map':
      return (
        <div className="map-card">
          {asset ? <img src={asset.dataUrl} alt={element.mapPlace?.name ?? 'Extrait de carte'} draggable={false} /> : null}
          <div className="map-card-label">
            <MapIcon size={12} strokeWidth={1.8} />
            <span>{element.mapPlace?.name ?? 'Extrait de carte'}</span>
          </div>
        </div>
      )
    case 'date':
      return (
        <div className="text-block el-date" style={baseStyle}>
          {hasText && /^\d{4}-\d{2}-\d{2}$/.test(element.text ?? '')
            ? formatDate(element.text)
            : element.text}
        </div>
      )
    case 'place':
      return (
        <div className="text-block el-place" style={baseStyle}>
          <span className="place-dot" aria-hidden="true" />
          <span>{element.text}</span>
        </div>
      )
    case 'caption':
      return (
        <div className="text-block el-caption" style={baseStyle}>
          {element.text}
        </div>
      )
    case 'quote':
      return (
        <div className="text-block el-quote" style={baseStyle}>
          {element.text}
        </div>
      )
    case 'subheading':
      return (
        <div className="text-block el-subheading" style={baseStyle}>
          {element.text}
        </div>
      )
    case 'heading':
      return (
        <div className="text-block el-heading" style={baseStyle}>
          {element.text}
        </div>
      )
    case 'text':
    default:
      return (
        <div className="text-block el-text" style={baseStyle}>
          {element.text}
        </div>
      )
  }
}

interface PageCanvasProps {
  page: Page
  assets: Record<string, Asset>
  pageNumber: number
  editable?: boolean
  selectedId?: string | null
  fixedWidth?: number
  showSketches?: boolean
  dispatchTarget?: 'export' | 'screen'
  onSelect?: (id: string | null) => void
  onChange?: (id: string, patch: Partial<PageElement>) => void
  onInteractionStart?: () => void
}

interface TransientBox {
  x: number
  y: number
  w: number
  h: number
  rotation: number
}

type GestureKind = 'move' | 'resize' | 'rotate'
type Corner = 'nw' | 'ne' | 'sw' | 'se'

function ElementFrame({
  element,
  asset,
  editable,
  selected,
  pageRef,
  onSelect,
  onChange,
  onInteractionStart,
}: {
  element: PageElement
  asset?: Asset
  editable: boolean
  selected: boolean
  pageRef: React.RefObject<HTMLDivElement | null>
  onSelect?: (id: string | null) => void
  onChange?: (id: string, patch: Partial<PageElement>) => void
  onInteractionStart?: () => void
}) {
  const [transient, setTransient] = useState<TransientBox | null>(null)
  const transientRef = useRef<TransientBox | null>(null)

  const box = transient ?? {
    x: element.x,
    y: element.y,
    w: element.w,
    h: element.h,
    rotation: element.rotation,
  }

  const beginGesture = (
    kind: GestureKind,
    event: ReactPointerEvent,
    corner?: Corner,
  ) => {
    if (!editable) {
      onSelect?.(element.id)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    onSelect?.(element.id)
    onInteractionStart?.()
    const page = pageRef.current
    if (!page) return
    const rect = page.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const start = {
      kind,
      corner,
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.h,
      rotation: element.rotation,
      rect,
    }
    const startCenter = {
      x: (start.x + start.w / 2) * rect.width,
      y: (start.y + start.h / 2) * rect.height,
    }
    const startAngle = Math.atan2(event.clientY - rect.top - startCenter.y, event.clientX - rect.left - startCenter.x)
    let latest: TransientBox = {
      x: start.x,
      y: start.y,
      w: start.w,
      h: start.h,
      rotation: start.rotation,
    }

    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - start.pointerX
      const dy = moveEvent.clientY - start.pointerY
      if (kind === 'move') {
        const nx = clamp(start.x + dx / rect.width, -start.w + 0.04, 0.96)
        const ny = clamp(start.y + dy / rect.height, -start.h + 0.04, 0.96)
        latest = { ...latest, x: nx, y: ny }
      } else if (kind === 'rotate') {
        const angle = Math.atan2(
          moveEvent.clientY - rect.top - startCenter.y,
          moveEvent.clientX - rect.left - startCenter.x,
        )
        let rotation = start.rotation + ((angle - startAngle) * 180) / Math.PI
        if (Math.abs(rotation) < 4) rotation = 0
        if (moveEvent.shiftKey) rotation = Math.round(rotation / 15) * 15
        latest = { ...latest, rotation }
      } else if (kind === 'resize' && corner) {
        const theta = (start.rotation * Math.PI) / 180
        const cos = Math.cos(theta)
        const sin = Math.sin(theta)
        const localDx = dx * cos + dy * sin
        const localDy = -dx * sin + dy * cos
        const sx = corner === 'ne' || corner === 'se' ? 1 : -1
        const sy = corner === 'sw' || corner === 'se' ? 1 : -1
        const startW = start.w * rect.width
        const startH = start.h * rect.height
        const newW = Math.max(34, startW + sx * localDx)
        const newH = Math.max(26, startH + sy * localDy)
        const oppositeX = startCenter.x - (sx * startW) / 2
        const oppositeY = startCenter.y - (sy * startH) / 2
        const offsetX = (sx * newW) / 2
        const offsetY = (sy * newH) / 2
        const newCenterX = oppositeX + offsetX * cos - offsetY * sin
        const newCenterY = oppositeY + offsetX * sin + offsetY * cos
        const nx = (newCenterX - newW / 2) / rect.width
        const ny = (newCenterY - newH / 2) / rect.height
        latest = {
          ...latest,
          x: nx,
          y: ny,
          w: newW / rect.width,
          h: newH / rect.height,
        }
      }
      transientRef.current = latest
      setTransient(latest)
    }

    const finish = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      const committed = transientRef.current
      transientRef.current = null
      setTransient(null)
      if (committed) {
        onChange?.(element.id, committed)
      }
    }

    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }

  const style: CSSProperties = {
    left: `${box.x * 100}%`,
    top: `${box.y * 100}%`,
    width: `${box.w * 100}%`,
    height: `${box.h * 100}%`,
    transform: `rotate(${box.rotation}deg)`,
    zIndex: element.z,
  }

  return (
    <div
      className={cx(
        'page-el',
        `page-el-${element.type}`,
        selected && editable && 'is-selected',
        editable && 'is-editable',
        transient && 'is-moving',
      )}
      style={style}
      onPointerDown={(event) => {
        if (!editable) {
          event.stopPropagation()
          return
        }
        beginGesture('move', event)
      }}
      onClick={(event) => {
        event.stopPropagation()
        if (!editable) onSelect?.(element.id)
      }}
      role={editable ? 'button' : undefined}
      aria-label={editable ? 'Élément de page' : undefined}
    >
      <ElementContent element={element} asset={asset} />
      {selected && editable ? (
        <>
          {(['nw', 'ne', 'sw', 'se'] as Corner[]).map((corner) => (
            <span
              key={corner}
              className={cx('handle', `handle-${corner}`)}
              onPointerDown={(event) => beginGesture('resize', event, corner)}
            />
          ))}
          <span
            className="handle handle-rotate"
            onPointerDown={(event) => beginGesture('rotate', event)}
          >
            <span className="handle-rotate-dot" />
          </span>
        </>
      ) : null}
    </div>
  )
}

export function PageCanvas({
  page,
  assets,
  pageNumber,
  editable = false,
  selectedId,
  fixedWidth,
  showSketches = true,
  onSelect,
  onChange,
  onInteractionStart,
}: PageCanvasProps) {
  const pageRef = useRef<HTMLDivElement | null>(null)
  const [measuredWidth, setMeasuredWidth] = useState(0)

  useLayoutEffect(() => {
    const element = pageRef.current
    if (!element) return
    const update = () => setMeasuredWidth(element.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!editable) return
    const prevent = (event: Event) => event.preventDefault()
    pageRef.current?.addEventListener('dragstart', prevent)
    return () => pageRef.current?.removeEventListener('dragstart', prevent)
  }, [editable])

  const width = fixedWidth ?? measuredWidth ?? 800

  return (
    <div
      ref={pageRef}
      className={cx('page-surface', `paper-${page.background}`, editable && 'is-editable')}
      style={{ ['--pw' as string]: `${width}px` }}
      onPointerDown={() => {
        if (editable) onSelect?.(null)
      }}
    >
      <div className="paper-grain" aria-hidden="true" />
      <div className="page-elements">
        {page.elements.map((element) => (
          <ElementFrame
            key={element.id}
            element={element}
            asset={element.assetId ? assets[element.assetId] : undefined}
            editable={editable}
            selected={selectedId === element.id}
            pageRef={pageRef}
            onSelect={onSelect}
            onChange={onChange}
            onInteractionStart={onInteractionStart}
          />
        ))}
      </div>
      {showSketches
        ? (page.sketches ?? []).map((sketchId) => {
            const sketch = assets[sketchId]
            return sketch ? (
              <img
                key={sketchId}
                className="page-sketch"
                src={sketch.dataUrl}
                alt=""
                draggable={false}
              />
            ) : null
          })
        : null}
      {editable && page.elements.length === 0 ? (
        <div className="empty-page-hint">
          <span>Page vierge</span>
          <span className="empty-page-hint-small">Ajoutez une photo ou un texte depuis la barre d’outils</span>
        </div>
      ) : null}
      <div className="page-folio" aria-hidden="true">
        {pageNumber}
      </div>
    </div>
  )
}
