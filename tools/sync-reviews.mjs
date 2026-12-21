import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const widgetCode = readFileSync(join(root, 'reviews.js'), 'utf8')
const sandbox = { URL, Intl, globalThis: {} }
runInNewContext(widgetCode, sandbox)
const { PLATFORMS, dedupeReviews } = sandbox.globalThis.ZdravidarReviews

const inputPath = process.argv[2] ? join(process.cwd(), process.argv[2]) : join(root, 'tools', 'reviews-input.json')
const outputPath = join(root, 'assets', 'reviews.json')

const feedUrls = [
  process.env.REVIEWS_FEED_URL,
  process.env.YANDEX_FEED_URL,
  process.env.TWOGIS_FEED_URL,
  process.env.AVITO_FEED_URL
].filter(Boolean)

const collected = []

if (existsSync(inputPath)) {
  const parsed = JSON.parse(readFileSync(inputPath, 'utf8'))
  const rows = Array.isArray(parsed) ? parsed : (parsed.reviews || [])
  collected.push(...rows)
}

for (const url of feedUrls) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Ошибка загрузки ${url}: HTTP ${res.status}`)
  const data = await res.json()
  const rows = Array.isArray(data) ? data : (data.reviews || [])
  collected.push(...rows)
}

const { items, stats } = dedupeReviews(collected)

const result = {
  updatedAt: new Date().toISOString(),
  platforms: {
    yandex: { label: PLATFORMS.yandex.label, readUrl: PLATFORMS.yandex.readUrl, addUrl: PLATFORMS.yandex.addUrl },
    '2gis': { label: PLATFORMS['2gis'].label, readUrl: PLATFORMS['2gis'].readUrl, addUrl: PLATFORMS['2gis'].addUrl },
    avito: { label: PLATFORMS.avito.label, readUrl: PLATFORMS.avito.readUrl, addUrl: PLATFORMS.avito.addUrl }
  },
  stats,
  reviews: items
}

writeFileSync(outputPath, JSON.stringify(result, null, 2) + '\n', 'utf8')
console.log(`Отзывы обновлены (${outputPath}): получено ${stats.rawCount}, удалено дублей ${stats.duplicatesRemoved}, уникальных ${stats.uniqueCount}.`)
