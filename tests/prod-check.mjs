import { chromium } from 'playwright'
import path from 'node:path'

const BASE = 'http://127.0.0.1:4173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('manifest', await page.locator('link[rel=manifest]').getAttribute('href'))
const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return 'unsupported'
  const registration = await navigator.serviceWorker.ready
  return registration.active ? 'active' : 'pending'
})
console.log('sw', sw)
await page.waitForTimeout(1500)
await context.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForSelector('.library', { timeout: 20000 })
console.log('offline library loaded', await page.locator('.notebook-card').count())
await page.screenshot({ path: path.resolve('.openchamber/prod-offline.png') })
await context.setOffline(false)

// export PDF in production with lazy chunk
await page.locator('.notebook-cover-button').first().click()
await page.waitForSelector('.notebook-screen')
await page.waitForTimeout(900)
await page.getByRole('button', { name: 'Plus d’actions' }).click()
await page.getByRole('button', { name: 'Exporter en PDF' }).click()
await page.waitForSelector('.export-dialog')
const downloadPromise = page.waitForEvent('download', { timeout: 90000 })
await page.locator('.modal-footer').getByRole('button', { name: 'Exporter en PDF' }).click()
const download = await downloadPromise
console.log('pdf', download.suggestedFilename())
console.log('errors', errors)
await browser.close()
