import { chromium } from 'playwright'
import fs from 'node:fs'

const dataText = fs.readFileSync('src/data/projects.ts', 'utf8')
const entries = [...dataText.matchAll(/"id": "([^"]+)",[\s\S]*?"url": "([^"]+)",[\s\S]*?"private": (true|false)/g)].map(
  (match) => ({ id: match[1], url: match[2], private: match[3] === 'true' }),
)

const baseRepos = entries
  .filter((entry) => !entry.private)
  .map((entry) => ({
    name: entry.id,
    description: 'Projet existant',
    homepage: entry.url,
    html_url: `https://github.com/louskyfly/${entry.id}`,
    language: 'JavaScript',
    topics: [],
    updated_at: '2026-12-01T10:00:00Z',
    created_at: '2026-01-01T10:00:00Z',
    private: false,
    archived: false,
    fork: false,
  }))

const addedRepos = [
  {
    name: 'nouveau-jeu',
    description: 'Un nouveau jeu de plateforme nerveux pour iPad.',
    homepage: 'https://louskyfly.github.io/nouveau-jeu/',
    html_url: 'https://github.com/louskyfly/nouveau-jeu',
    language: 'TypeScript',
    topics: ['game', 'plateforme'],
    updated_at: '2026-12-02T19:00:00Z',
    created_at: '2026-12-02T18:00:00Z',
    private: false,
    archived: false,
    fork: false,
  },
  {
    name: 'nouveau-site',
    description: 'Une nouvelle exploration cartographique.',
    homepage: null,
    html_url: 'https://github.com/louskyfly/nouveau-site',
    language: 'JavaScript',
    topics: ['map'],
    updated_at: '2026-12-02T18:30:00Z',
    created_at: '2026-12-02T18:00:00Z',
    private: false,
    archived: false,
    fork: false,
  },
  {
    name: 'sans-deploiement',
    description: 'Dépôt sans version en ligne.',
    homepage: null,
    html_url: 'https://github.com/louskyfly/sans-deploiement',
    language: 'HTML',
    topics: [],
    updated_at: '2026-12-02T18:20:00Z',
    created_at: '2026-12-02T18:00:00Z',
    private: false,
    archived: false,
    fork: false,
  },
]

let repos = [...baseRepos, ...addedRepos]

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.route('https://api.github.com/users/louskyfly/repos**', async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*', 'x-ratelimit-remaining': '42' },
    body: JSON.stringify(repos),
  })
})

await page.route('https://api.github.com/repos/louskyfly/*/pages', async (route) => {
  const url = route.request().url()
  if (url.includes('nouveau-site')) {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ html_url: 'https://louskyfly.github.io/nouveau-site/' }),
    })
  } else {
    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ message: 'Not Found' }),
    })
  }
})

await page.goto('http://127.0.0.1:5173/#/projets', { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForFunction(() => document.querySelectorAll('.project-card').length >= 40, null, { timeout: 30000 }).catch(() => {})
await page.waitForTimeout(1500)

const count = await page.locator('.project-card').count()
console.log('project count', count, '(expected 35)')
console.log('has new game', await page.locator('.project-card', { hasText: 'Nouveau Jeu' }).count())
console.log('has new site', await page.locator('.project-card', { hasText: 'Nouveau Site' }).count())
console.log('has undeployed', await page.locator('.project-card', { hasText: 'Sans Deploiement' }).count())
const newGame = page.locator('.project-card', { hasText: 'Nouveau Jeu' })
if (await newGame.count()) {
  console.log('auto category', await newGame.locator('.project-card-meta span').first().innerText())
  console.log('new game image fallback', await newGame.locator('.project-cover-image').count())
}

// Manual override
await page.getByRole('button', { name: /Ranger/ }).click()
await page.waitForSelector('.organizer')
const row = page.locator('.organizer-row', { hasText: 'Nouveau Jeu' })
await row.locator('select').selectOption('Outils')
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'Terminer' }).click()
await page.waitForTimeout(400)
console.log('manual category', await newGame.locator('.project-card-meta span').first().innerText())
console.log('override stored', await page.evaluate(() => localStorage.getItem('nocturne.projectCategories.v1')))

// Add a newer project and sync manually
repos = [
  ...repos,
  {
    name: 'encore-plus-recent',
    description: 'Le tout dernier projet publié sur GitHub.',
    homepage: 'https://louskyfly.github.io/encore-plus-recent/',
    html_url: 'https://github.com/louskyfly/encore-plus-recent',
    language: 'HTML',
    topics: ['jeu'],
    updated_at: '2026-12-02T20:00:00Z',
    created_at: '2026-12-02T20:00:00Z',
    private: false,
    archived: false,
    fork: false,
  },
]
await page.getByRole('button', { name: 'Synchroniser' }).click()
await page.waitForTimeout(1200)
console.log('after manual sync', await page.locator('.project-card').count(), 'has newest', await page.locator('.project-card', { hasText: 'Encore Plus Recent' }).count())
console.log('errors', errors)
await page.screenshot({ path: '.openchamber/projects-sync-test.png' })
await browser.close()
