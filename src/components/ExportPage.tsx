import type { Asset, Page } from '../types'
import { PageCanvas } from './PageCanvas'

export function ExportPage({
  page,
  assets,
  pageNumber,
}: {
  page: Page
  assets: Record<string, Asset>
  pageNumber: number
}) {
  return (
    <div className="export-page" style={{ width: 1000, height: 1414 }}>
      <PageCanvas page={page} assets={assets} pageNumber={pageNumber} fixedWidth={1000} />
    </div>
  )
}
