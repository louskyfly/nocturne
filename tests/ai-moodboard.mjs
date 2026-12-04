// Test de bout en bout de l'atelier moodboard IA (CLIP sur l'appareil).
// Usage : npm run build && npx vite preview --port 4176, puis node tests/ai-moodboard.mjs <image>
import { chromium } from 'playwright'
import path from 'node:path'

const reference = process.argv[2]
const base = process.env.BASE_URL ?? 'http://localhost:4176/nocturne/'
const proxyEnv = process.env.HTTPS_PROXY || process.env.HTTP_PROXY
let proxy
if (proxyEnv) {
  const u = new URL(proxyEnv)
  proxy = { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password), bypass: 'localhost,127.0.0.1' }
}
const browser = await chromium.launch({ headless: true, proxy, args: ['--ignore-certificate-errors'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()))
page.on('worker', (w) => w.on('console', (m) => errors.push('worker: ' + m.text())))

await page.goto(`${base}#/`, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
await page.getByRole('tab', { name: /Inspiration/ }).click()
await page.getByRole('button', { name: /moodboard/i }).first().click()
await page.waitForSelector('.moodboard-studio')
await page.locator('.moodboard-studio input[type=file]').setInputFiles(reference)
await page.waitForTimeout(1500)
await page.getByRole('button', { name: /Trouver/ }).click()
const t0 = Date.now()
let last = ''
while (Date.now() - t0 < 300000) {
  const note = await page.locator('.moodboard-search-note').innerText().catch(() => '')
  if (note !== last) {
    console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`, note)
    last = note
  }
  const toast = await page.locator('.toast').allInnerTexts().catch(() => [])
  if (toast.length) console.log('toast', toast)
  if (await page.getByRole('button', { name: /Trouver/ }).isEnabled()) break
  await page.waitForTimeout(500)
}
await page.waitForTimeout(800)
console.log('toasts end', await page.locator('.toast').allInnerTexts())
console.log('credits', await page.locator('.moodboard-credits').innerText().catch(() => ''))
await page.screenshot({ path: path.resolve('.openchamber/ai-moodboard.png') })
console.log('errors', errors.slice(0, 5))
await browser.close()
