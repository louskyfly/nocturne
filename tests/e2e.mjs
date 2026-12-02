import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173'
const OUT = path.resolve('.openchamber')
const photoPath = path.resolve('.openchamber/test-photo.svg')

const log = (...args) => console.log('[test]', ...args)

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
  locale: 'fr-FR',
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`)
})

try {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForSelector('.library')
  log('library loaded')

  await page.getByRole('button', { name: 'Nouveau carnet' }).click()
  await page.waitForSelector('.notebook-dialog')
  await page.locator('.input-title').fill('Test atelier')
  await page.locator('.notebook-dialog-form .field').nth(1).locator('input').fill('Carnet de vérification')
  await page.getByRole('button', { name: 'Créer le carnet' }).click()
  await page.waitForSelector('.notebook-screen')
  log('notebook created', page.url())

  await page.locator('button.btn-edit').click()
  await page.waitForSelector('.toolbar')
  await page.locator('.nav-add-page').click()
  await page.waitForTimeout(700)
  await page.locator('.nav-add-page').click()
  await page.waitForTimeout(900)
  log('pages added')

  const indicator = await page.locator('.page-indicator').innerText()
  log('indicator', indicator.replaceAll('\n', ' '))

  await page.locator('.page-indicator').click()
  await page.waitForSelector('.pages-panel')
  const thumbs = page.locator('.page-thumb:not(.page-thumb-add)')
  log('thumbnails', await thumbs.count())
  await thumbs.nth(1).click()
  await page.waitForTimeout(1300)

  const photoBefore = await page.locator('.page-el-photo').count()
  await page.locator('.notebook-screen > input[type=file]').first().setInputFiles(photoPath)
  await page.waitForFunction(() => document.querySelectorAll('.page-el-photo').length > 0, null, { timeout: 15000 })
  await page.waitForTimeout(1500)
  const photoCount = await page.locator('.page-el-photo').count()
  log('photo imported', photoBefore, '->', photoCount)
  await page.screenshot({ path: path.join(OUT, 'test-photo-imported.png'), fullPage: false })

  const photo = page.locator('.page-el-photo').last()
  const box = await photo.boundingBox()
  const styleBefore = await photo.getAttribute('style')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 55, box.y + box.height / 2 + 38, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(900)
  const styleAfterMove = await photo.getAttribute('style')
  log('drag style', styleBefore, '->', styleAfterMove)

  const handle = page.locator('.page-el-photo.is-selected .handle-se')
  const handleBox = await handle.boundingBox()
  const sizeBefore = await photo.boundingBox()
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(handleBox.x + 70, handleBox.y + 55, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(900)
  const sizeAfter = await photo.boundingBox()
  log('resize', sizeBefore?.width, sizeBefore?.height, '->', sizeAfter?.width, sizeAfter?.height)

  const captionInput = page.locator('.inspector input[placeholder="Un mot sur cette photo…"]')
  if (await captionInput.count()) {
    await captionInput.fill('Légende de vérification')
    log('caption set')
  } else {
    log('caption input missing')
  }

  await page.getByRole('button', { name: 'Texte', exact: true }).click()
  await page.waitForTimeout(500)
  const textarea = page.locator('.inspector textarea')
  if (await textarea.count()) {
    await textarea.fill('Un souvenir ajouté pendant le test.\nDeuxième ligne pour vérifier le rendu.')
    log('text set')
  }

  await page.waitForTimeout(1500)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.notebook-screen')
  await page.waitForTimeout(1200)
  const persistedPhotos = await page.locator('.page-el-photo').count()
  const persistedText = await page.locator('.page-el-text').count()
  log('after reload photos/text', persistedPhotos, persistedText, 'url', page.url())
  await page.screenshot({ path: path.join(OUT, 'test-persisted.png') })

  // Page turning + animation
  await page.locator('button.btn-edit').count()
  const editableNow = await page.locator('.toolbar').count()
  if (!editableNow) {
    await page.locator('button.btn-edit').click()
    await page.waitForSelector('.toolbar')
  }
  await page.locator('button.btn-edit').click() // back to reading
  await page.waitForTimeout(400)
  const nextButton = page.getByRole('button', { name: 'Page suivante' })
  if (await nextButton.isEnabled()) {
    await nextButton.click()
    await page.waitForTimeout(260)
    const flipping = await page.locator('.book.is-flipping').count()
    await page.screenshot({ path: path.join(OUT, 'test-flip-mid.png') })
    log('flipping class', flipping)
    await page.waitForTimeout(1200)
    log('indicator after flip', (await page.locator('.page-indicator').innerText()).replaceAll('\n', ' '))
  }

  // PDF export
  await page.getByRole('button', { name: 'Plus d’actions' }).click()
  await page.getByRole('button', { name: 'Exporter en PDF' }).click()
  await page.waitForSelector('.export-dialog')
  const downloadPromise = page.waitForEvent('download', { timeout: 90000 })
  await page.locator('.modal-footer').getByRole('button', { name: 'Exporter en PDF' }).click()
  const download = await downloadPromise
  const pdfPath = path.join(OUT, 'test-export.pdf')
  await download.saveAs(pdfPath)
  const stat = fs.statSync(pdfPath)
  log('pdf downloaded', download.suggestedFilename(), stat.size)
  await page.waitForTimeout(800)

  await page.getByRole('button', { name: 'Bibliothèque' }).click()
  await page.waitForSelector('.library')
  log('back to library')

  // Delete test notebook
  const cards = page.locator('.notebook-card')
  const countCards = await cards.count()
  const testCard = page.locator('.notebook-card', { hasText: 'Test atelier' })
  await testCard.getByRole('button', { name: 'Actions du carnet' }).click()
  await page.locator('.menu').getByRole('button', { name: 'Supprimer' }).click()
  await page.waitForSelector('.modal')
  await page.locator('.modal-footer').getByRole('button', { name: 'Supprimer le carnet' }).click()
  await page.waitForTimeout(1200)
  log('cards', countCards, '->', await page.locator('.notebook-card').count())

  log('errors', errors)
} catch (error) {
  console.error('[test] FAILED', error)
  await page.screenshot({ path: path.join(OUT, 'test-failure.png') })
  console.log('[test] errors', errors)
  process.exitCode = 1
} finally {
  await browser.close()
}
