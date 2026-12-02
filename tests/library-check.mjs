import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'http://127.0.0.1:5173'
const OUT = path.resolve('.openchamber')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('initial cards', await page.locator('.notebook-card').count())

// duplicate existing via menu
await page.locator('.notebook-card').first().getByRole('button', { name: 'Actions du carnet' }).click()
await page.locator('.menu').getByRole('button', { name: 'Dupliquer' }).click()
await page.waitForTimeout(1000)
console.log('cards after duplicate', await page.locator('.notebook-card').count())
console.log('titles', await page.locator('.notebook-card-heading h3').allInnerTexts())

// backup download
const dl = page.waitForEvent('download')
await page.getByRole('button', { name: 'Sauvegarder une copie' }).click()
const download = await dl
const backupPath = path.join(OUT, 'backup-roundtrip.json')
await download.saveAs(backupPath)
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
console.log('backup notebooks', backup.notebooks.length, 'titles', backup.notebooks.map((n) => n.title))

// import and verify collision naming
await page.locator('.library input[type=file]').first().setInputFiles(backupPath)
await page.waitForTimeout(1500)
console.log('cards after import', await page.locator('.notebook-card').count())
console.log('titles after import', await page.locator('.notebook-card-heading h3').allInnerTexts())

// delete every notebook
let count = await page.locator('.notebook-card').count()
while (count > 0) {
  await page.locator('.notebook-card').first().getByRole('button', { name: 'Actions du carnet' }).click()
  await page.locator('.menu').getByRole('button', { name: 'Supprimer' }).click()
  await page.waitForSelector('.modal')
  await page.locator('.modal-footer').getByRole('button', { name: 'Supprimer le carnet' }).click()
  await page.waitForTimeout(900)
  const next = await page.locator('.notebook-card').count()
  if (next === count) break
  count = next
}
console.log('cards after deleting all', await page.locator('.notebook-card').count())
console.log('empty state', await page.locator('.empty-state').count())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
console.log('cards after reload', await page.locator('.notebook-card').count())
console.log('empty after reload', await page.locator('.empty-state').count())
await page.screenshot({ path: path.join(OUT, 'empty-library.png') })
console.log('errors', errors)
await browser.close()
