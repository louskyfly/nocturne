import { chromium } from 'playwright'

const BASE = 'https://louskyfly.github.io/nocturne/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('site', await page.title(), 'brand', await page.locator('.brand-text strong').innerText())
console.log('tabs', (await page.locator('.library-kind-switch button').allInnerTexts()).join(' | '))
console.log('folders ui', await page.locator('.folder-bar').count())
await page.getByRole('tab', { name: /Inspiration/ }).click()
await page.waitForTimeout(300)
console.log('moodboard cta', await page.getByRole('button', { name: /Créer un moodboard/ }).count())
await page.goto(`${BASE}#/projets`, { waitUntil: 'networkidle' })
await page.waitForSelector('.project-card')
await page.waitForTimeout(800)
console.log('projects', await page.locator('.project-card').count(), 'images', await page.locator('.project-cover-image').count())
console.log('self card', await page.locator('.project-card', { hasText: 'Nocturne' }).count())
console.log('pwa', await page.locator('link[rel=manifest]').getAttribute('href'))
console.log('errors', errors)
await browser.close()
