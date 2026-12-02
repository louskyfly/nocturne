import { chromium } from 'playwright'
import path from 'node:path'

const BASE = 'https://louskyfly.github.io/feuillets/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const response = await page.goto(BASE, { waitUntil: 'networkidle' })
console.log('home status', response?.status(), page.url())
await page.waitForSelector('.library')
console.log('notebooks', await page.locator('.notebook-card').count())

await page.goto(`${BASE}#/projets`, { waitUntil: 'networkidle' })
await page.waitForSelector('.project-card')
console.log('projects', await page.locator('.project-card').count())
console.log('title', await page.title())
console.log('manifest', await page.locator('link[rel=manifest]').getAttribute('href'))
await page.screenshot({ path: path.resolve('.openchamber/live-projects.png') })

await page.goto(`${BASE}#/`, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
await page.screenshot({ path: path.resolve('.openchamber/live-library.png') })

const firstHref = await page.locator('.notebook-cover-button').first().getAttribute('aria-label')
console.log('first notebook', firstHref)
console.log('errors', errors)
await browser.close()
