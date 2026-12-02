import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
const firstNotebook = await page.evaluate(async () => {
  const request = indexedDB.open('feuillets')
  const db = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const tx = db.transaction('notebooks', 'readonly')
  const all = await new Promise((resolve, reject) => {
    const req = tx.objectStore('notebooks').getAll()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return all.find((n) => n.title === 'Carnet de bienvenue')
})
console.log('welcome id', firstNotebook.id, firstNotebook.pages.length)

await page.goto(`${BASE}/#/carnet/${firstNotebook.id}/2`, { waitUntil: 'networkidle' })
await page.waitForSelector('.notebook-screen')
await page.waitForTimeout(1200)
console.log('deep indicator', (await page.locator('.page-indicator').innerText()).replaceAll('\n', ' '))
console.log('deep url', page.url())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
console.log('after reload indicator', (await page.locator('.page-indicator').innerText()).replaceAll('\n', ' '))
console.log('after reload url', page.url())

await page.setViewportSize({ width: 390, height: 844 })
await page.waitForTimeout(900)
console.log('zoom controls', await page.locator('.book-zoom').count())
await page.getByRole('button', { name: 'Agrandir la page' }).click()
await page.waitForTimeout(500)
console.log('zoom level', await page.locator('.book-zoom-level').innerText())
console.log('book transform', await page.locator('.book').evaluate((el) => getComputedStyle(el).transform))
await page.screenshot({ path: path.resolve('.openchamber/mobile-zoom.png') })
await page.locator('.book-zoom-level').click()
await page.waitForTimeout(400)
console.log('reset level', await page.locator('.book-zoom-level').innerText())

// Swipe with mouse from right to left over the page at zoom 1
const box = await page.locator('.book').boundingBox()
await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5)
await page.mouse.down()
await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5, { steps: 10 })
await page.mouse.up()
await page.waitForTimeout(1400)
console.log('after swipe indicator', (await page.locator('.page-indicator').innerText()).replaceAll('\n', ' '))
await page.screenshot({ path: path.resolve('.openchamber/mobile-swipe.png') })

// Desktop export welcome
await page.setViewportSize({ width: 1440, height: 900 })
await page.waitForTimeout(700)
await page.getByRole('button', { name: 'Plus d’actions' }).click()
await page.getByRole('button', { name: 'Exporter en PDF' }).click()
await page.waitForSelector('.export-dialog')
const downloadPromise = page.waitForEvent('download', { timeout: 90000 })
await page.locator('.modal-footer').getByRole('button', { name: 'Exporter en PDF' }).click()
const download = await downloadPromise
const pdfPath = path.resolve('.openchamber/welcome-export.pdf')
await download.saveAs(pdfPath)
console.log('pdf size', fs.statSync(pdfPath).size)
console.log('errors', errors)
await browser.close()
