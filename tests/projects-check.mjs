import { chromium } from 'playwright'
import path from 'node:path'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto('http://127.0.0.1:5173/#/projets', { waitUntil: 'networkidle' })
await page.waitForSelector('.projects-screen')
console.log('cards', await page.locator('.project-card').count())
console.log('header count', await page.locator('.app-header-count').innerText())
console.log('title', await page.title())

await page.locator('.projects-filter input').fill('pédagogie')
await page.waitForTimeout(200)
console.log('search cards', await page.locator('.project-card').count())
await page.locator('.projects-filter input').fill('')

await page.getByRole('button', { name: /Jeux/ }).click()
await page.waitForTimeout(200)
console.log('jeux cards', await page.locator('.project-card').count())

await page.getByRole('button', { name: 'Vue liste' }).click()
await page.waitForTimeout(200)
console.log('rows', await page.locator('.project-row').count())
await page.screenshot({ path: path.resolve('.openchamber/projects-list.png') })

await page.getByRole('button', { name: 'Vue grille' }).click()
await page.locator('.projects-filter input').fill('zzzz')
await page.waitForTimeout(200)
console.log('empty', await page.locator('.projects-empty').count())
await page.getByRole('button', { name: 'Tout afficher' }).click()
await page.waitForTimeout(200)
console.log('reset cards', await page.locator('.project-card').count())

// open a project link and verify target URL
const first = page.locator('.project-card-link').first()
console.log('first href', await first.getAttribute('href'))
console.log('first target', await first.getAttribute('target'))
console.log('errors', errors)
await browser.close()
