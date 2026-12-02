import { createRoot } from 'react-dom/client'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import type { Asset, Notebook } from '../types'
import { Cover } from '../components/Cover'
import { ExportPage } from '../components/ExportPage'
import { downloadBlob, slugify } from './utils'

export interface ExportOptions {
  includeCover?: boolean
  quality?: number
  onProgress?: (done: number, total: number) => void
}

function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'))
  return Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve) => {
          if (image.complete && image.naturalWidth > 0) {
            resolve()
            return
          }
          image.onload = () => resolve()
          image.onerror = () => resolve()
          window.setTimeout(resolve, 2500)
        }),
    ),
  ).then(() => undefined)
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
  })
}

async function capture(element: HTMLElement): Promise<string> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#fbf7ee',
    logging: false,
    width: 1000,
    height: 1414,
    windowWidth: 1000,
    windowHeight: 1414,
  })
  return canvas.toDataURL('image/jpeg', 0.92)
}

export async function exportNotebookPdf(
  notebook: Notebook,
  assets: Record<string, Asset>,
  options: ExportOptions = {},
): Promise<void> {
  const includeCover = options.includeCover !== false
  const total = notebook.pages.length + (includeCover ? 1 : 0)
  let done = 0
  const container = document.createElement('div')
  container.className = 'pdf-render-root'
  container.style.position = 'fixed'
  container.style.left = '-12000px'
  container.style.top = '0'
  container.style.width = '1000px'
  container.style.background = '#fbf7ee'
  container.style.zIndex = '-1000'
  document.body.appendChild(container)

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  let coverRendered = false

  try {
    await document.fonts?.ready

    if (includeCover) {
      const host = document.createElement('div')
      host.className = 'export-cover'
      host.style.width = '1000px'
      host.style.height = '1414px'
      container.appendChild(host)
      const root = createRoot(host)
      root.render(<Cover notebook={notebook} assets={assets} fixedWidth={1000} variant="flat" />)
      await waitForImages(host)
      await document.fonts?.ready
      await nextFrame()
      const data = await capture(host)
      pdf.addImage(data, 'JPEG', 0, 0, 210, 297, undefined, 'FAST')
      coverRendered = true
      done += 1
      options.onProgress?.(done, total)
      root.unmount()
      host.remove()
      await nextFrame()
    }

    for (let index = 0; index < notebook.pages.length; index += 1) {
      const page = notebook.pages[index]
      const host = document.createElement('div')
      host.style.width = '1000px'
      host.style.height = '1414px'
      container.appendChild(host)
      const root = createRoot(host)
      root.render(<ExportPage page={page} assets={assets} pageNumber={index + 1} />)
      await waitForImages(host)
      await document.fonts?.ready
      await nextFrame()
      const data = await capture(host)
      if (coverRendered || index > 0) pdf.addPage()
      pdf.addImage(data, 'JPEG', 0, 0, 210, 297, undefined, 'FAST')
      done += 1
      options.onProgress?.(done, total)
      root.unmount()
      host.remove()
      await nextFrame()
    }

    const blob = pdf.output('blob')
    downloadBlob(blob, `${slugify(notebook.title)}.pdf`)
  } finally {
    container.remove()
  }
}
