import { chromium } from 'playwright'

const BASE = 'https://louskyfly.github.io/nocturne/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('response', (response) => {
  if (response.status() >= 400) console.log('HTTP', response.status(), response.url())
})
page.on('requestfailed', (request) => console.log('FAILED', request.url(), request.failure()?.errorText))
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)
await page.goto(`${BASE}#/projets`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)
await browser.close()
