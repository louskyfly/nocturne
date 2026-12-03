import { chromium } from 'playwright'
import path from 'node:path'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.goto('http://127.0.0.1:5173/#/', { waitUntil: 'networkidle' })
await page.waitForSelector('.library')

// create folder
await page.getByRole('button', { name: /Nouveau dossier/ }).click()
await page.locator('.modal input').fill('Voyages')
await page.getByRole('button', { name: 'Créer le dossier' }).click()
await page.waitForTimeout(400)
await page.locator('.folder-chip', { hasText: 'Tous' }).click()
await page.waitForTimeout(300)

// move first notebook into folder
await page.locator('.notebook-card').first().getByRole('button', { name: 'Actions du carnet' }).click()
await page.getByRole('button', { name: 'Déplacer vers un dossier' }).click()
await page.waitForTimeout(300)
await page.locator('.folder-move-choice', { hasText: 'Voyages' }).click()
await page.waitForTimeout(1200)
console.log('folder card footer', await page.locator('.notebook-card-footer').first().innerText())

// reload to verify persistence
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('folder chips after reload', await page.locator('.folder-chip').allInnerTexts())
console.log('folder footer after reload', await page.locator('.notebook-card-footer').first().innerText())

// switch to inspiration and create moodboard
await page.getByRole('tab', { name: /Inspiration/ }).click()
await page.getByRole('button', { name: /Créer un moodboard/ }).first().click()
await page.waitForSelector('.moodboard-studio')
await page.locator('.moodboard-studio input.input').first().fill('Matières calmes')
await page.locator('.moodboard-studio textarea').fill('Du bois clair, de la pierre, une lumière basse et des blancs cassés.')
const photos = page.locator('.moodboard-photo:not(.moodboard-photo-add)')
if (await photos.count()) await photos.first().click()
await page.getByRole('button', { name: /Générer la planche/ }).click()
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Créer la page' }).click()
await page.waitForTimeout(1200)
console.log('inspiration pages', await page.locator('.page-indicator').innerText())
console.log('cover color', await page.locator('.notebook-mini-cover .cover').count())

// open studio from notebook toolbar (inspiration only)
await page.getByRole('button', { name: 'Modifier' }).click()
await page.waitForTimeout(300)
const moodboardTool = page.getByRole('toolbar', { name: 'Outils de composition' }).getByRole('button', { name: 'Moodboard' })
console.log('moodboard tool', await moodboardTool.count())
await moodboardTool.click()
await page.waitForSelector('.moodboard-studio')
await page.locator('.moodboard-studio input.input').first().fill('Deuxième planche')
await page.getByRole('button', { name: /Générer la planche/ }).click()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: 'Créer la page' }).click()
await page.waitForTimeout(1200)
console.log('after target studio', await page.locator('.page-indicator').innerText())

// stylus
await page.getByRole('button', { name: 'Stylo' }).click()
await page.waitForSelector('.stylus-canvas')
const canvas = await page.locator('.stylus-canvas').boundingBox()
await page.mouse.move(canvas.x + 120, canvas.y + 220)
await page.mouse.down()
await page.mouse.move(canvas.x + 260, canvas.y + 300, { steps: 10 })
await page.mouse.up()
await page.getByRole('button', { name: 'Poser l’annotation' }).click()
await page.waitForTimeout(1000)
console.log('sketches', await page.locator('.page-sketch').count())
console.log('url', page.url())
await page.screenshot({ path: path.resolve('.openchamber/inspiration-final.png') })

// reload persistence
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
console.log('after reload sketches', await page.locator('.page-sketch').count(), 'pages', await page.locator('.page-indicator').innerText())
console.log('errors', errors)
await browser.close()
