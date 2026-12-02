import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import type { Asset, Notebook, Page, PageElement } from '../types'
import { PageCanvas } from './PageCanvas'
import { clamp, cx } from '../lib/utils'

const PAGE_RATIO = 1000 / 1414

type FlipDirection = 'next' | 'prev'

interface Flip {
  dir: FlipDirection
  from: number
  to: number
}

interface ViewState {
  zoom: number
  x: number
  y: number
}

interface BookGesture {
  mode: 'swipe' | 'pan' | 'pinch'
  startX: number
  startY: number
  panX: number
  panY: number
  startZoom: number
  startDistance: number
  moved: boolean
}

interface BookProps {
  notebook: Notebook
  assets: Record<string, Asset>
  index: number
  spread: boolean
  editable: boolean
  selectedId: string | null
  onIndexChange: (index: number) => void
  onSelectPage: (index: number) => void
  onSelectElement: (pageIndex: number, elementId: string | null) => void
  onChangeElement: (pageIndex: number, elementId: string, patch: Partial<PageElement>) => void
  onBeforePageTurn?: () => void
}

function useStageSize(ratio: number) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const update = () => {
      const rect = stage.getBoundingClientRect()
      const maxWidth = Math.max(220, rect.width - 34)
      const maxHeight = Math.max(240, rect.height - 20)
      const width = Math.min(maxWidth, maxHeight * ratio)
      setSize({ width, height: width / ratio })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [ratio])

  return { stageRef, size }
}

export function Book({
  notebook,
  assets,
  index,
  spread,
  editable,
  selectedId,
  onIndexChange,
  onSelectPage,
  onSelectElement,
  onChangeElement,
  onBeforePageTurn,
}: BookProps) {
  const ratio = spread ? PAGE_RATIO * 2 : PAGE_RATIO
  const { stageRef, size } = useStageSize(ratio)
  const step = spread ? 2 : 1
  const align = (value: number) => (spread ? Math.max(0, value - (value % 2)) : Math.max(0, value))
  const [display, setDisplay] = useState(() => align(index))
  const [flip, setFlip] = useState<Flip | null>(null)
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 })
  const viewRef = useRef(view)
  const pointersRef = useRef(new Map<number, { x: number; y: number }>())
  const gestureRef = useRef<BookGesture | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null)
  const [gesturing, setGesturing] = useState(false)

  const updateView = (next: ViewState) => {
    viewRef.current = next
    setView(next)
  }

  const clampView = (zoom: number, x: number, y: number): ViewState => {
    const safeZoom = clamp(zoom, 1, 3)
    const maxX = Math.max(0, (size.width * (safeZoom - 1)) / 2) + 24
    const maxY = Math.max(0, (size.height * (safeZoom - 1)) / 2) + 18
    return {
      zoom: safeZoom,
      x: safeZoom <= 1.01 ? 0 : clamp(x, -maxX, maxX),
      y: safeZoom <= 1.01 ? 0 : clamp(y, -maxY, maxY),
    }
  }

  useEffect(() => {
    setDisplay((current) => (flip ? current : align(index)))
  }, [spread]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    updateView({ zoom: 1, x: 0, y: 0 })
  }, [index, spread, editable, display]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (flip) return
    const target = align(index)
    if (target === display) return
    if (Math.abs(target - display) === step) {
      setFlip({ dir: target > display ? 'next' : 'prev', from: display, to: target })
    } else {
      setDisplay(target)
    }
  }, [index, display, flip, step, spread]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!flip) return
    const timer = window.setTimeout(() => {
      setDisplay(flip.to)
      setFlip(null)
    }, 1050)
    return () => window.clearTimeout(timer)
  }, [flip])

  const finishFlip = () => {
    if (!flip) return
    setDisplay(flip.to)
    setFlip(null)
  }

  const pageAt = (pageIndex: number): Page | undefined => {
    if (pageIndex < 0) return undefined
    return notebook.pages[pageIndex]
  }

  const go = (dir: FlipDirection) => {
    if (flip) return
    onBeforePageTurn?.()
    const target = dir === 'next' ? Math.min(notebook.pages.length - 1, display + step) : Math.max(0, display - step)
    if (target === display) return
    onIndexChange(target)
  }

  const renderPage = (pageIndex: number, side: 'left' | 'right' | 'single', interactive: boolean) => {
    const page = pageAt(pageIndex)
    if (!page) {
      return (
        <div className="page-surface page-blank paper-plain">
          <div className="paper-grain" />
          <div className="page-folio">{pageIndex + 1}</div>
        </div>
      )
    }
    return (
      <div
        className="page-holder"
        onPointerDown={() => onSelectPage(pageIndex)}
        data-side={side}
      >
        <PageCanvas
          page={page}
          assets={assets}
          pageNumber={pageIndex + 1}
          editable={editable && interactive}
          selectedId={selectedId}
          onSelect={(elementId) => onSelectElement(pageIndex, elementId)}
          onChange={(elementId, patch) => onChangeElement(pageIndex, elementId, patch)}
        />
      </div>
    )
  }

  const canTurnNext = display + step < notebook.pages.length
  const canTurnPrev = display > 0

  const onPointerDown = (event: ReactPointerEvent) => {
    if (editable || flip) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const current = viewRef.current
    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        mode: current.zoom > 1 ? 'pan' : 'swipe',
        startX: event.clientX,
        startY: event.clientY,
        panX: current.x,
        panY: current.y,
        startZoom: current.zoom,
        startDistance: 0,
        moved: false,
      }
    } else if (pointersRef.current.size === 2) {
      const points = [...pointersRef.current.values()]
      const distance = Math.max(
        1,
        Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
      )
      gestureRef.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        panX: current.x,
        panY: current.y,
        startZoom: current.zoom,
        startDistance: distance,
        moved: true,
      }
      setGesturing(true)
    }
  }

  const onPointerMove = (event: ReactPointerEvent) => {
    if (!pointersRef.current.has(event.pointerId)) return
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const gesture = gestureRef.current
    if (!gesture) return
    if (gesture.mode === 'pinch' && pointersRef.current.size >= 2) {
      event.preventDefault()
      const points = [...pointersRef.current.values()]
      const distance = Math.max(
        1,
        Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
      )
      const nextZoom = clamp(
        gesture.startZoom * (distance / gesture.startDistance),
        1,
        3,
      )
      const current = viewRef.current
      updateView(clampView(nextZoom, current.x, current.y))
    } else if (gesture.mode === 'pan') {
      event.preventDefault()
      const dx = event.clientX - gesture.startX
      const dy = event.clientY - gesture.startY
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) gesture.moved = true
      updateView(
        clampView(viewRef.current.zoom, gesture.panX + dx, gesture.panY + dy),
      )
    } else {
      const dx = event.clientX - gesture.startX
      const dy = event.clientY - gesture.startY
      if (Math.abs(dx) > 12 || Math.abs(dy) > 12) gesture.moved = true
    }
  }

  const onPointerUp = (event: ReactPointerEvent) => {
    if (!pointersRef.current.has(event.pointerId)) return
    pointersRef.current.delete(event.pointerId)
    const gesture = gestureRef.current
    if (!gesture) return

    if (gesture.mode === 'swipe' && pointersRef.current.size === 0) {
      const dx = event.clientX - gesture.startX
      const dy = event.clientY - gesture.startY
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
        const now = Date.now()
        const lastTap = lastTapRef.current
        if (lastTap && now - lastTap.time < 330 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 32) {
          updateView(clampView(viewRef.current.zoom > 1 ? 1 : 2, 0, 0))
          lastTapRef.current = null
          gestureRef.current = null
          return
        }
        lastTapRef.current = { time: now, x: event.clientX, y: event.clientY }
        gestureRef.current = null
        return
      }
      if (!flip && Math.abs(dx) >= 46 && Math.abs(dx) >= Math.abs(dy) * 1.2) {
        if (dx < 0 && canTurnNext) go('next')
        if (dx > 0 && canTurnPrev) go('prev')
      }
      gestureRef.current = null
      return
    }

    if (gesture.mode === 'pinch' && pointersRef.current.size === 1) {
      const remaining = [...pointersRef.current.values()][0]
      gestureRef.current = {
        mode: 'pan',
        startX: remaining.x,
        startY: remaining.y,
        panX: viewRef.current.x,
        panY: viewRef.current.y,
        startZoom: viewRef.current.zoom,
        startDistance: 0,
        moved: true,
      }
      setGesturing(false)
      return
    }

    if (pointersRef.current.size === 0) {
      gestureRef.current = null
      setGesturing(false)
    }
  }

  const onPointerCancel = (event: ReactPointerEvent) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size === 0) {
      gestureRef.current = null
      setGesturing(false)
    }
  }

  const zoomBy = (delta: number) => {
    updateView(clampView(viewRef.current.zoom + delta, 0, 0))
    lastTapRef.current = null
  }

  const bookStyle: CSSProperties = {
    width: size.width || undefined,
    height: size.height || undefined,
    transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})`,
    ['--turn-color' as string]: notebook.cover.color,
  }

  const baseLeft = flip?.dir === 'next' ? flip.from : flip?.dir === 'prev' ? flip.from - 2 : display
  const baseRight =
    flip?.dir === 'next' ? flip.from + 3 : flip?.dir === 'prev' ? flip.from + 1 : display + 1
  const singlePage = flip ? (flip.dir === 'next' ? flip.to : flip.from) : display

  return (
    <div
      className={cx('book-stage', view.zoom > 1 && 'is-zoomed', gesturing && 'is-gesturing')}
      ref={stageRef}
    >
      <div
        className={cx(
          'book',
          spread ? 'is-spread' : 'is-single',
          flip && `is-flipping flip-${flip?.dir}`,
          gesturing && 'is-gesturing',
        )}
        style={bookStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        aria-label={`${notebook.title}, page ${index + 1}`}
      >
        <div className="book-underlay" aria-hidden="true" />
        {spread ? (
          <>
            <div className="book-side book-side-left">{renderPage(baseLeft, 'left', !flip)}</div>
            <div className="book-side book-side-right">{renderPage(baseRight, 'right', !flip)}</div>
            <div className="book-spine" aria-hidden="true" />
            <div className="book-gutter book-gutter-left" aria-hidden="true" />
            <div className="book-gutter book-gutter-right" aria-hidden="true" />
            {flip ? (
              <div
                className={cx('flip-leaf', `flip-leaf-${flip.dir}`, spread && 'flip-leaf-spread')}
                onAnimationEnd={finishFlip}
              >
                <div className="flip-face flip-face-front">
                  {renderPage(flip.dir === 'next' ? flip.from + 1 : flip.from, 'right', false)}
                  <span className="flip-shade" aria-hidden="true" />
                </div>
                <div className="flip-face flip-face-back">
                  {renderPage(flip.dir === 'next' ? flip.from + 2 : flip.from - 1, 'left', false)}
                  <span className="flip-shade flip-shade-back" aria-hidden="true" />
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div className="book-side book-side-single">{renderPage(singlePage, 'single', true)}</div>
            <div className="book-gutter book-gutter-single" aria-hidden="true" />
            {flip ? (
              <div
                className={cx('flip-leaf', `flip-leaf-single-${flip.dir}`)}
                onAnimationEnd={finishFlip}
              >
                <div className="flip-face flip-face-front">
                  {renderPage(flip.dir === 'next' ? flip.from : flip.to, 'single', false)}
                  <span className="flip-shade" aria-hidden="true" />
                </div>
                <div className="flip-face flip-face-back">
                  <div className="page-surface paper-plain">
                    <div className="paper-grain" />
                  </div>
                  <span className="flip-shade flip-shade-back" aria-hidden="true" />
                </div>
              </div>
            ) : null}
          </>
        )}
        <div className="book-edges" aria-hidden="true" />
      </div>
      {!editable && (!spread || view.zoom > 1) ? (
        <div
          className="book-zoom"
          onPointerDown={(event) => event.stopPropagation()}
          onPointerUp={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => zoomBy(-0.5)}
            disabled={view.zoom <= 1.01}
            aria-label="Réduire la page"
          >
            −
          </button>
          <button
            type="button"
            className="book-zoom-level"
            onClick={() => updateView(clampView(1, 0, 0))}
            title="Réinitialiser le zoom"
          >
            {Math.round(view.zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => zoomBy(0.5)}
            disabled={view.zoom >= 2.99}
            aria-label="Agrandir la page"
          >
            +
          </button>
        </div>
      ) : null}
    </div>
  )
}
