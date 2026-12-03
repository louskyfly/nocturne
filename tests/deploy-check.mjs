import { chromium } from 'playwright'
import path from 'node:path'

const BASE = 'https://louskyfly.github.io/nocturne/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR', acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('title', await page.title())
console.log('tabs', await page.locator('.library-kind-switch button').allInnerTexts())
console.log('folder bar', await page.locator('.folder-bar').count())
await page.screenshot({ path: path.resolve('.openchamber/deploy-library.png') })

// Inspiration + moodboard
await page.getByRole('tab', { name: /Inspiration/ }).click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: /Créer un moodboard/ }).first().click()
await page.waitForSelector('.moodboard-studio')
await page.locator('.moodboard-studio input.input').first().fill('Matières calmes')
await page.locator('.moodboard-studio textarea').fill('Du bois clair, de la pierre, une lumière basse et des blancs cassés.')
const photos = page.locator('.moodboard-photo:not(.moodboard-photo-add)')
console.log('moodboard photos', await photos.count())
if (await photos.count()) await photos.first().click()
await page.getByRole('button', { name: /Générer la planche/ }).click()
await page.waitForTimeout(1200)
console.log('preview', await page.locator('.moodboard-preview .page-surface').count())
await page.screenshot({ path: path.resolve('.openchamber/deploy-moodboard.png') })
await page.getByRole('button', { name: 'Créer la page' }).click()
await page.waitForTimeout(1400)
console.log('notebook opened', page.url())
console.log('pages', await page.locator('.page-indicator').innerText())

// Stylus
await page.getByRole('button', { name: 'Modifier' }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'Stylo' }).click()
await page.waitForSelector('.stylus-canvas')
const canvas = await page.locator('.stylus-canvas').boundingBox()
await page.mouse.move(canvas.x + 100, canvas.y + 200)
await page.mouse.down()
await page.mouse.move(canvas.x + 220, canvas.y + 260, { steps: 10 })
await page.mouse.up()
await page.getByRole('button', { name: 'Poser l’annotation' }).click()
await page.waitForTimeout(900)
console.log('sketch', await page.locator('.page-sketch').count())
await page.screenshot({ path: path.resolve('.openchamber/deploy-stylus.png') })

// PDF
await page.getByRole('button', { name: 'Plus d’actions' }).click()
await page.getByRole('button', { name: 'Exporter en PDF' }).click()
await page.waitForSelector('.export-dialog')
const dl = page.waitForEvent('download', { timeout: 90000 })
await page.locator('.modal-footer').getByRole('button', { name: 'Exporter en PDF' }).click()
const download = await dl
console.log('pdf', download.suggestedFilename(), await download.failure())

// Projects page
await page.goto(`${BASE}#/projets`, { waitUntil: 'networkidle' })
await page.waitForSelector('.project-card')
console.log('projects', await page.locator('.project-card').count(), 'images', await page.locator('.project-cover-image').count())

// Mobile library
await page.setViewportSize({ width: 390, height: 844 })
await page.goto(`${BASE}#/`, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
await page.screenshot({ path: path.resolve('.openchamber/deploy-mobile.png') })
console.log('errors', errors)
await browser.close()
