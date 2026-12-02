import { chromium } from 'playwright'
import path from 'node:path'

const BASE = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
await page.locator('.notebook-cover-button').first().click()
await page.waitForSelector('.notebook-screen')
await page.waitForTimeout(900)
await page.locator('.page-indicator').click()
await page.waitForSelector('.pages-panel')
await page.locator('.page-thumb').nth(2).click()
await page.waitForTimeout(1400)
await page.locator('button.btn-edit').click()
await page.waitForSelector('.toolbar')
await page.getByRole('button', { name: 'Insérer un extrait de carte' }).click()
let ok = false
try {
  await page.waitForSelector('.page-el-map', { timeout: 30000 })
  ok = true
} catch {
  ok = false
}
console.log('map element added', ok)
await page.screenshot({ path: path.resolve('.openchamber/map-element.png') })
console.log('toast', await page.locator('.toast').allInnerTexts())

// Place picker via toolbar Carte
await page.getByRole('button', { name: 'Carte', exact: true }).click()
await page.waitForSelector('.place-picker')
await page.locator('.place-search-input').fill('Lyon')
await page.waitForTimeout(3500)
const results = await page.locator('.place-result').count()
console.log('place results', results)
if (results) {
  await page.locator('.place-result').first().click()
  await page.waitForTimeout(800)
  console.log('fields', await page.locator('.place-fields input').evaluateAll((els) => els.map((e) => e.value)))
  await page.getByRole('button', { name: 'Utiliser ce lieu' }).click()
  await page.waitForTimeout(1200)
  await page.screenshot({ path: path.resolve('.openchamber/map-picker.png') })
}
console.log('errors', errors)
await browser.close()
