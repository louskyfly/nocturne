import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'http://127.0.0.1:5173'
const OUT = path.resolve('.openchamber')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')

// backup download
const backupPromise = page.waitForEvent('download')
await page.getByRole('button', { name: 'Sauvegarder une copie' }).click()
const backupDownload = await backupPromise
const backupPath = path.join(OUT, 'backup-test.json')
await backupDownload.saveAs(backupPath)
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
console.log('backup', backup.notebooks.length, 'notebooks', backup.assets.length, 'assets')

// import backup
const libraryInput = page.locator('.library input[type=file]').first()
await libraryInput.setInputFiles(backupPath)
await page.waitForTimeout(1500)
console.log('notebooks after import', await page.locator('.notebook-card').count())

// open welcome
await page.locator('.notebook-cover-button').first().click()
await page.waitForSelector('.notebook-screen')
await page.waitForTimeout(1000)
await page.locator('button.btn-edit').click()
await page.waitForTimeout(300)
await page.locator('.page-indicator').click()
await page.waitForSelector('.pages-panel')
await page.locator('.page-thumb').nth(1).click()
await page.waitForTimeout(1300)

// select photo on the spread
const photo = page.locator('.book-side-left .page-el-photo, .book-side-right .page-el-photo').first()
await photo.click()
await page.waitForTimeout(400)
const rotBefore = await photo.getAttribute('style')
const rotHandle = page.locator('.page-el-photo.is-selected .handle-rotate')
const rh = await rotHandle.boundingBox()
await page.mouse.move(rh.x + rh.width / 2, rh.y + rh.height / 2)
await page.mouse.down()
await page.mouse.move(rh.x + 60, rh.y + 25, { steps: 8 })
await page.mouse.up()
await page.waitForTimeout(700)
const rotAfter = await photo.getAttribute('style')
console.log('rotation', rotBefore, '->', rotAfter)

// sticker
await page.getByRole('button', { name: 'Autocollant' }).click()
await page.waitForTimeout(500)
console.log('stickers', await page.locator('.page-el-sticker').count())
await page.screenshot({ path: path.join(OUT, 'sticker-added.png') })

// drawing
await page.getByRole('button', { name: 'Dessin' }).click()
await page.waitForSelector('.drawing-canvas')
const canvasBox = await page.locator('.drawing-canvas').boundingBox()
await page.mouse.move(canvasBox.x + 100, canvasBox.y + 100)
await page.mouse.down()
await page.mouse.move(canvasBox.x + 260, canvasBox.y + 160, { steps: 15 })
await page.mouse.move(canvasBox.x + 340, canvasBox.y + 120, { steps: 10 })
await page.mouse.up()
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'Ajouter le dessin' }).click()
await page.waitForTimeout(1200)
console.log('drawings', await page.locator('.page-el-drawing').count())
await page.screenshot({ path: path.join(OUT, 'drawing-added.png') })

// persistence after reload
await page.waitForTimeout(1200)
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.notebook-screen')
await page.waitForTimeout(1200)
console.log('after reload drawings', await page.locator('.page-el-drawing').count())
console.log('after reload stickers', await page.locator('.page-el-sticker').count())

// deselect and delete page
await page.locator('button.btn-edit').click()
await page.waitForTimeout(300)
const pageNumberBefore = await page.locator('.page-indicator').innerText()
await page.locator('.reader-book .book').click({ position: { x: 10, y: 10 } })
await page.waitForTimeout(400)
const deleteButton = page.locator('.inspector').getByRole('button', { name: 'Supprimer' })
if (await deleteButton.count()) {
  await deleteButton.click()
  await page.waitForTimeout(200)
  await page.getByRole('button', { name: 'Confirmer' }).click()
  await page.waitForTimeout(900)
  console.log('page deleted, before', pageNumberBefore.replaceAll('\n', ' '), 'after', (await page.locator('.page-indicator').innerText()).replaceAll('\n', ' '))
}

console.log('errors', errors)
await browser.close()
