import { chromium } from 'playwright'
import path from 'node:path'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('kinds', await page.locator('.library-kind-switch button').allInnerTexts())
console.log('folders', await page.locator('.folder-chip').allInnerTexts())
await page.screenshot({ path: path.resolve('.openchamber/folders-library.png') })

// Create a folder
await page.getByRole('button', { name: /Nouveau dossier/ }).click()
await page.waitForSelector('.modal')
await page.locator('.modal input').fill('Voyages')
await page.getByRole('button', { name: 'Créer le dossier' }).click()
await page.waitForTimeout(600)
console.log('folder chips after create', await page.locator('.folder-chip').allInnerTexts())
await page.screenshot({ path: path.resolve('.openchamber/folders-created.png') })

// Switch to inspiration
await page.getByRole('tab', { name: /Inspiration/ }).click()
await page.waitForTimeout(500)
console.log('inspiration empty', await page.locator('.empty-state').count())
await page.screenshot({ path: path.resolve('.openchamber/inspiration-library.png') })

// Moodboard studio
await page.getByRole('button', { name: /Créer un moodboard/ }).first().click()
await page.waitForSelector('.moodboard-studio')
await page.locator('.moodboard-studio input.input').first().fill('Lumière du soir')
await page.locator('.moodboard-studio textarea').fill('Une lumière chaude sur les murs, des matières naturelles, le silence de la fin du jour.')
const photos = page.locator('.moodboard-photo:not(.moodboard-photo-add)')
console.log('available photos', await photos.count())
for (const index of [0, 1, 2]) {
  if (await photos.nth(index).count()) await photos.nth(index).click()
}
await page.getByRole('button', { name: /Générer la planche/ }).click()
await page.waitForTimeout(1500)
console.log('generated preview', await page.locator('.moodboard-preview .page-surface').count())
await page.screenshot({ path: path.resolve('.openchamber/moodboard-studio.png') })
await page.getByRole('button', { name: 'Créer la page' }).click()
await page.waitForTimeout(1600)
console.log('notebook url', page.url())
await page.screenshot({ path: path.resolve('.openchamber/moodboard-notebook.png') })

// Stylus
await page.getByRole('button', { name: 'Modifier' }).click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'Stylo' }).click()
await page.waitForSelector('.stylus-canvas')
const canvas = await page.locator('.stylus-canvas').boundingBox()
await page.mouse.move(canvas.x + 100, canvas.y + 180)
await page.mouse.down()
await page.mouse.move(canvas.x + 240, canvas.y + 260, { steps: 12 })
await page.mouse.up()
await page.waitForTimeout(300)
await page.screenshot({ path: path.resolve('.openchamber/stylus-pad.png') })
await page.getByRole('button', { name: 'Poser l’annotation' }).click()
await page.waitForTimeout(1200)
console.log('sketches', await page.locator('.page-sketch').count())
console.log('errors', errors)
await browser.close()
