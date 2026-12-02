import { chromium } from 'playwright'

const BASE = 'https://louskyfly.github.io/feuillets/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true, locale: 'fr-FR' })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
await page.locator('.notebook-cover-button').first().click()
await page.waitForSelector('.notebook-screen')
await page.waitForTimeout(900)
await page.getByRole('button', { name: 'Plus d’actions' }).click()
await page.getByRole('button', { name: 'Exporter en PDF' }).click()
await page.waitForSelector('.export-dialog')
const downloadPromise = page.waitForEvent('download', { timeout: 90000 })
await page.locator('.modal-footer').getByRole('button', { name: 'Exporter en PDF' }).click()
const download = await downloadPromise
console.log('download', download.suggestedFilename())
const failure = await download.failure()
console.log('failure', failure)
console.log('errors', errors)
await browser.close()
