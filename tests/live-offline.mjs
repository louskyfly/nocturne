import { chromium } from 'playwright'
import path from 'node:path'

const BASE = 'https://louskyfly.github.io/feuillets/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR', deviceScaleFactor: 2, hasTouch: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(`${BASE}#/projets`, { waitUntil: 'networkidle' })
await page.waitForSelector('.project-card')
console.log('mobile project cards', await page.locator('.project-card').count())
await page.screenshot({ path: path.resolve('.openchamber/live-projects-mobile.png') })
await page.evaluate(() => window.scrollTo(0, 760))
await page.waitForTimeout(300)
await page.screenshot({ path: path.resolve('.openchamber/live-projects-mobile-cards.png') })

// Offline check
await page.waitForTimeout(1600)
await context.setOffline(true)
await page.goto(`${BASE}#/projets`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.project-card', { timeout: 25000 })
console.log('offline cards', await page.locator('.project-card').count())
await page.goto(`${BASE}#/`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.library', { timeout: 25000 })
console.log('offline notebooks', await page.locator('.notebook-card').count())
console.log('errors', errors)
await browser.close()
