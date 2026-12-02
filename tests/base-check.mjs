import { chromium } from 'playwright'
import path from 'node:path'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto('http://127.0.0.1:4174/feuillets/', { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('url', page.url())
console.log('manifest', await page.locator('link[rel=manifest]').getAttribute('href'))
console.log('sw', await page.evaluate(async () => {
  const registration = await navigator.serviceWorker.ready
  return registration.scope
}))
await page.goto('http://127.0.0.1:4174/feuillets/#/projets', { waitUntil: 'networkidle' })
await page.waitForSelector('.project-card')
console.log('project cards', await page.locator('.project-card').count())
await page.screenshot({ path: path.resolve('.openchamber/prod-projects.png') })

await page.waitForTimeout(1500)
await context.setOffline(true)
await page.goto('http://127.0.0.1:4174/feuillets/#/projets', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('.project-card', { timeout: 20000 })
console.log('offline project cards', await page.locator('.project-card').count())
console.log('errors', errors)
await browser.close()
