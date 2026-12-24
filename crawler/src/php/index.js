import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as cheerio from 'cheerio'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const DATA_DIR = resolve(ROOT, 'data')
const MANUAL_BASE = 'https://www.php.net/manual/en'
const MEMBERSHIP_URL = `${MANUAL_BASE}/extensions.membership.php`

// php.net's official categorization. PECL extensions are third-party and
// excluded, like pkg/ for Blood.
const INCLUDED_SECTIONS = ['Core Extensions', 'Bundled Extensions', 'External Extensions']

function compareVersions(a, b) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff !== 0) return diff
  }
  return 0
}

async function fetchText(url) {
  const res = await fetch(url)
  if (!res.ok) return null
  return res.text()
}

async function fetchVersion() {
  try {
    const html = await fetchText('https://www.php.net/downloads.php')
    if (!html) return 'unknown'
    const versions = [...html.matchAll(/PHP (\d+\.\d+\.\d+)/g)].map(m => m[1])
    if (versions.length === 0) return 'unknown'
    return versions.sort(compareVersions).at(-1)
  } catch {
    return 'unknown'
  }
}

function parseMembership(html) {
  const $ = cheerio.load(html)
  const extensions = []
  const seen = new Set()

  for (const sectionName of INCLUDED_SECTIONS) {
    const $heading = $(`h2:contains("${sectionName}")`).first()
    if (!$heading.length) throw new Error(`Could not find "${sectionName}" section`)

    // Links between this heading and the next h2 belong to this section.
    let $el = $heading.next()
    while ($el.length && !$el.is('h2')) {
      $el.find('a[href^="book."]').addBack('a[href^="book."]').each((_, link) => {
        const href = $(link).attr('href')
        const name = $(link).text().trim()
        if (!href || !name || seen.has(href)) return
        seen.add(href)
        extensions.push({ name, href, category: sectionName })
      })
      $el = $el.next()
    }
  }

  return extensions
}

function firstParagraphAfterHeading(html) {
  const $ = cheerio.load(html)
  // The first paragraph following the page's h1 in document order is the
  // extension's introduction (it is not necessarily an h1 sibling).
  let seenHeading = false
  let text = ''
  $('h1, p').each((_, el) => {
    if (text) return false
    if ($(el).is('h1')) {
      seenHeading = true
      return
    }
    if (seenHeading) text = $(el).text().replace(/\s+/g, ' ').trim()
  })
  if (!text) return ''
  return text.length > 160 ? `${text.slice(0, 157)}...` : text
}

async function fetchDescription(ext) {
  try {
    const html = await fetchText(`${MANUAL_BASE}/${ext.href}`)
    if (html) {
      const desc = firstParagraphAfterHeading(html)
      if (desc) return desc
    }
  } catch {}
  return `PHP extension: ${ext.name}`
}

async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

async function fetchPhpModules() {
  const [html, version] = await Promise.all([fetchText(MEMBERSHIP_URL), fetchVersion()])
  if (!html) throw new Error(`Failed to fetch ${MEMBERSHIP_URL}`)

  const extensions = parseMembership(html)
  if (extensions.length === 0) throw new Error('No PHP extensions found')

  const modules = await mapWithConcurrency(extensions, 8, async (ext) => ({
    name: ext.name,
    url: `${MANUAL_BASE}/${ext.href}`,
    description: await fetchDescription(ext),
    status: 'stable',
    category: ext.category,
  }))

  const grouped = {}
  for (const mod of modules) {
    if (!grouped[mod.category]) grouped[mod.category] = []
    grouped[mod.category].push({
      name: mod.name,
      url: mod.url,
      description: mod.description,
      status: mod.status,
    })
  }

  const categories = Object.entries(grouped).map(([name, mods]) => ({
    name,
    modules: mods,
  }))

  return {
    language: 'php',
    label: 'PHP',
    version,
    updatedAt: new Date().toISOString(),
    categories,
  }
}

async function main() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })

  const data = await fetchPhpModules()
  const outPath = resolve(DATA_DIR, 'php.json')
  writeFileSync(outPath, JSON.stringify(data, null, 2))
  console.log(`Wrote ${outPath}`)
  console.log(`Modules: ${data.categories.reduce((a, c) => a + c.modules.length, 0)}`)
}

main().catch(console.error)
