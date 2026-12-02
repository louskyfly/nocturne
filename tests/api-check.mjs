import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()
await page.goto('http://127.0.0.1:5173/#/projets', { waitUntil: 'networkidle' })
const info = await page.evaluate(async () => {
  const response = await fetch('https://api.github.com/users/louskyfly/repos?per_page=100&sort=updated&type=owner', {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  })
  const text = await response.text()
  return {
    status: response.status,
    remaining: response.headers.get('x-ratelimit-remaining'),
    reset: response.headers.get('x-ratelimit-reset'),
    body: text.slice(0, 300),
  }
})
console.log(info)
await browser.close()
