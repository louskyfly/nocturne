import { chromium } from 'playwright'
import path from 'node:path'

const BASE = 'https://louskyfly.github.io/nocturne/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const page = await context.newPage()
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('library', await page.locator('.brand-text strong').innerText(), await page.locator('.notebook-card').count())
await page.goto(`${BASE}#/projets`, { waitUntil: 'networkidle' })
await page.waitForSelector('.project-card')
await page.waitForTimeout(900)
console.log('projects', await page.locator('.project-card').count(), 'images', await page.locator('.project-cover-image').count())
console.log('sync', await page.locator('.projects-live-status span').nth(1).innerText())
await page.evaluate(() => window.scrollTo(0, 680))
await page.waitForTimeout(500)
await page.screenshot({ path: path.resolve('.openchamber/final-projects.png') })
await page.setViewportSize({ width: 390, height: 844 })
await page.goto(`${BASE}#/`, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
await page.screenshot({ path: path.resolve('.openchamber/final-mobile.png') })
await browser.close()
