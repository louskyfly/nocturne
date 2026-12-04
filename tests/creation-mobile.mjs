// Test téléphone de l'espace Création : prompt, idée, moodboard IA.
// Usage : npx vite preview --port 4176, puis node tests/creation-mobile.mjs <image> [--ai]
import { chromium, devices } from 'playwright'
import path from 'node:path'

const reference = process.argv[2]
const withAI = process.argv.includes('--ai')
const wordsArg = process.argv.find((arg) => arg.startsWith('--words='))
const words = wordsArg ? wordsArg.slice(8) : ''
const base = process.env.BASE_URL ?? 'http://localhost:4176/nocturne/'
const proxyEnv = process.env.HTTPS_PROXY || process.env.HTTP_PROXY
let proxy
if (proxyEnv) {
  const u = new URL(proxyEnv)
  proxy = { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password), bypass: 'localhost,127.0.0.1' }
}
const browser = await chromium.launch({ headless: true, proxy, args: ['--ignore-certificate-errors'] })
const context = await browser.newContext({ ...devices['iPhone 13'], locale: 'fr-FR' })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (m) => m.text().startsWith('[moodboard]') && console.log(m.text()))
const shot = (name) => page.screenshot({ path: path.resolve(`.openchamber/${name}.png`) })

await page.goto(`${base}#/`, { waitUntil: 'networkidle' })
await page.waitForSelector('.library')
console.log('inspiration tab present:', await page.getByRole('tab', { name: /Inspiration/ }).count())
await shot('m-library')
await page.locator('.app-nav button', { hasText: 'Création' }).tap()
await page.waitForSelector('.creation')
await shot('m-creation-empty')

await page.locator('.creation-fab').tap()
await page.getByRole('button', { name: 'Prompt', exact: true }).tap()
await page.locator('.card-sheet-title').fill('Portrait néon')
await page.locator('.card-sheet-text').fill('Cinematic portrait of a girl under pink neon rain, 35mm, shallow depth of field, moody, --ar 4:5')
await page.locator('.card-sheet input').nth(1).fill('midjourney, portrait')
await shot('m-prompt-sheet')
await page.getByRole('button', { name: 'Ajouter' }).tap()

await page.locator('.creation-fab').tap()
await page.getByRole('button', { name: 'Idée', exact: true }).tap()
await page.locator('.card-sheet-title').fill('Court-métrage dans le brouillard')
await page.locator('.card-sheet-text').fill('Un garçon suit une lumière dans la forêt au petit matin.')
await page.locator('.card-sheet input[type=file]').setInputFiles(reference)
await page.waitForTimeout(600)
await page.getByRole('button', { name: 'Ajouter' }).tap()

if (withAI) {
  await page.locator('.creation-fab').tap()
  await page.getByRole('button', { name: 'Moodboard IA' }).tap()
  await page.locator('.mbs input[type=file]').setInputFiles(reference)
  await page.waitForTimeout(800)
  if (words) await page.locator('.mbs-fields input').nth(1).fill(words)
  await page.getByRole('button', { name: /Trouver des photos/ }).tap()
  const t0 = Date.now()
  let last = ''
  while (Date.now() - t0 < 300000) {
    const note = await page.locator('.mbs-note').innerText().catch(() => '')
    if (note !== last) { console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`, note); last = note }
    if (await page.locator('.mbs-grid').count()) break
    const toast = await page.locator('.toast').allInnerTexts().catch(() => [])
    if (toast.some((t) => /impossible|Aucune/i.test(t))) { console.log('toast', toast); break }
    await page.waitForTimeout(500)
  }
  await page.waitForTimeout(800)
  console.log('concepts', await page.locator('.mbs-concepts').innerText().catch(() => ''))
  await shot('m-moodboard-results')
  await page.locator('.mbs-grid').scrollIntoViewIfNeeded().catch(() => {})
  await page.locator('.mbs-grid').screenshot({ path: path.resolve('.openchamber/m-moodboard-grid.png') }).catch(() => {})
  await page.locator('.mbs-photo').nth(1).tap()
  await page.getByRole('button', { name: /Créer la carte/ }).tap()
  await page.waitForTimeout(600)
  await shot('m-moodboard-card')
  await page.getByRole('button', { name: 'Terminé' }).tap()
}
await page.waitForTimeout(500)
await shot('m-creation-cards')
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.ccard')
console.log('cards after reload:', await page.locator('.ccard').count())
console.log('errors', errors.slice(0, 5))
await browser.close()
