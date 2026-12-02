import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const data = JSON.parse(fs.readFileSync('.openchamber/deployed.json', 'utf8'))
const outDir = path.resolve('.openchamber/shots')
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  ignoreHTTPSErrors: true,
  locale: 'fr-FR',
})

for (const project of data) {
  const url = project.homepage || project.pages || project.url
  if (!url) continue
  const target = path.join(outDir, `${project.name}.jpg`)
  if (fs.existsSync(target)) {
    console.log('skip', project.name)
    continue
  }
  const page = await context.newPage()
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(3200)
    await page.screenshot({ path: target, type: 'jpeg', quality: 82 })
    console.log('shot', project.name, url)
  } catch (error) {
    console.log('fail', project.name, String(error).slice(0, 120))
  } finally {
    await page.close()
  }
}

await browser.close()
