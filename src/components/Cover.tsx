import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Asset, Notebook } from '../types'
import { formatDate } from '../lib/utils'

function isLight(hex: string): boolean {
  const clean = hex.replace('#', '')
  const value = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const r = parseInt(value.slice(0, 2), 16) || 0
  const g = parseInt(value.slice(2, 4), 16) || 0
  const b = parseInt(value.slice(4, 6), 16) || 0
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.66
}

export function Cover({
  notebook,
  assets,
  fixedWidth,
  className,
  variant = 'closed',
}: {
  notebook: Notebook
  assets: Record<string, Asset>
  fixedWidth?: number
  className?: string
  variant?: 'closed' | 'flat'
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const update = () => setWidth(element.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const coverImage = notebook.cover.imageId ? assets[notebook.cover.imageId]?.dataUrl : undefined
  const light = isLight(notebook.cover.color)
  const ink = coverImage ? '#f7efe0' : light ? '#3a3026' : '#f4e8d4'
  const style = {
    ['--cover' as string]: notebook.cover.color,
    ['--cover-ink' as string]: ink,
    ['--cover-ribbon' as string]: notebook.cover.ribbon,
    ['--cw' as string]: `${fixedWidth ?? width ?? 320}px`,
  } as CSSProperties

  return (
    <div
      ref={ref}
      className={[
        'cover',
        `cover-${notebook.cover.style}`,
        variant === 'flat' && 'cover-flat',
        coverImage && 'cover-has-image',
        light && 'cover-light',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={style}
    >
      {coverImage ? <img className="cover-image" src={coverImage} alt="" draggable={false} /> : null}
      <div className="cover-texture" aria-hidden="true" />
      <div className="cover-shade" aria-hidden="true" />
      <div className="cover-spine" aria-hidden="true" />
      <div className="cover-foil" aria-hidden="true" />
      <div className="cover-pages" aria-hidden="true" />
      <div className="cover-content">
        <span className="cover-kicker">Carnet</span>
        <span className="cover-ornament" aria-hidden="true">
          ✦
        </span>
        <h3 className="cover-title">{notebook.title}</h3>
        {notebook.subtitle ? <p className="cover-subtitle">{notebook.subtitle}</p> : null}
        <span className="cover-rule" aria-hidden="true" />
      </div>
      <div className="cover-footer">
        <span>{formatDate(notebook.createdAt, 'month')}</span>
        <span className="cover-footer-mark">Feuillets</span>
      </div>
      <div className="cover-ribbon" aria-hidden="true" />
    </div>
  )
}
