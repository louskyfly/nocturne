import { chromium } from 'playwright'
import path from 'node:path'

const BASE = 'https://louskyfly.github.io/nocturne/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR', acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const response = await page.goto(BASE, { waitUntil: 'networkidle' })
console.log('status', response?.status(), 'url', page.url(), 'title', await page.title())
await page.waitForSelector('.library')
console.log('notebooks', await page.locator('.notebook-card').count(), 'brand', await page.locator('.brand-text strong').innerText())
await page.screenshot({ path: path.resolve('.openchamber/live-nocturne-library.png') })

await page.goto(`${BASE}#/projets`, { waitUntil: 'networkidle' })
await page.waitForSelector('.project-card')
console.log('projects', await page.locator('.project-card').count())
console.log('images', await page.locator('.project-cover-image').count())
console.log('heading', await page.locator('.projects-hero-copy h1').innerText())
await page.screenshot({ path: path.resolve('.openchamber/live-nocturne-projects.png') })
await page.evaluate(() => window.scrollTo(0, 700))
await page.waitForTimeout(300)
await page.screenshot({ path: path.resolve('.openchamber/live-nocturne-cards.png') })

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.notebook-cover-button')
await page.locator('.notebook-cover-button').first().click()
await page.waitForSelector('.notebook-screen')
await page.waitForTimeout(900)
await page.screenshot({ path: path.resolve('.openchamber/live-nocturne-notebook.png') })
await page.getByRole('button', { name: 'Plus d’actions' }).click()
await page.getByRole('button', { name: 'Exporter en PDF' }).click()
await page.waitForSelector('.export-dialog')
const dl = page.waitForEvent('download', { timeout: 90000 })
await page.locator('.modal-footer').getByRole('button', { name: 'Exporter en PDF' }).click()
const download = await dl
console.log('pdf', download.suggestedFilename(), 'failure', await download.failure())

await page.setViewportSize({ width: 390, height: 844 })
await page.goto(`${BASE}#/`, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
await page.screenshot({ path: path.resolve('.openchamber/live-nocturne-mobile.png') })
console.log('errors', errors)
await browser.close()
