import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as cheerio from 'cheerio'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const DATA_DIR = resolve(ROOT, 'data')
const DOCS_BASE = 'https://docs.ruby-lang.org/en'

// The standard library page groups entries under these top-level headings.
// Bundled gems are not installed by default and are excluded.
const INCLUDED_SECTIONS = ['Ruby Standard Library', 'Default gems']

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

// The docs index links to every released version (e.g. ./4.0/). The newest
// directory is the latest stable documentation; its page URL needs the
// literal directory name.
async function fetchLatestDocsDir() {
  const html = await fetchText(`${DOCS_BASE}/`)
  if (!html) throw new Error(`Failed to fetch ${DOCS_BASE}/`)
  const dirs = [...html.matchAll(/href="\.\/(\d+\.\d+(?:\.\d+)?)\/"/g)].map(m => m[1])
  if (dirs.length === 0) throw new Error('No Ruby documentation versions found')
  const sorted = [...new Set(dirs)].sort(compareVersions)
  return sorted.at(-1)
}

async function fetchVersion(docsDir) {
  try {
    const html = await fetchText('https://www.ruby-lang.org/en/downloads/')
    if (html) {
      const minor = docsDir.split('.').slice(0, 2).join('.')
      const m = html.match(new RegExp(`Ruby ${minor.replace('.', '\\.')}\\.(\\d+)`))
      if (m) return `${minor}.${m[1]}`
    }
  } catch {}
  return docsDir
}

async function fetchStdlibPage(docsDir) {
  for (const file of ['standard_library_md.html', 'standard_library_rdoc.html']) {
    const url = `${DOCS_BASE}/${docsDir}/${file}`
    const html = await fetchText(url)
    if (html) return { url, html }
  }
  throw new Error(`Standard library page not found for Ruby ${docsDir}`)
}

function cleanDescription(text, name) {
  // Items look like "Name : Description", "Name (GitHub): Description" or
  // "Name (GitHub) Description" (credit suffix).
  let desc
  if (text.startsWith(name)) {
    desc = text.slice(name.length)
  } else {
    const sep = text.indexOf(' : ')
    desc = sep >= 0 ? text.slice(sep + 3) : text
  }
  let changed = true
  while (changed) {
    changed = false
    desc = desc.replace(/^\s+/, '').replace(/^:\s*/, '')
    if (/^\(\s*GitHub\s*\)/.test(desc)) {
      desc = desc.replace(/^\(\s*GitHub\s*\)\s*:?\s*/, '')
      changed = true
    }
  }
  desc = desc.replace(/\s*\(\s*GitHub\s*\)\s*$/, '').replace(/\s+/g, ' ').trim()
  if (!desc) return `Ruby library: ${name}`
  return desc.length > 160 ? `${desc.slice(0, 157)}...` : desc
}

function parseStdlibPage(html, pageUrl) {
  const $ = cheerio.load(html)
  const modules = []
  const seen = new Set()
  let section = null
  let subsection = null

  $('h1, h2, li').each((_, el) => {
    const $el = $(el)
    if ($el.is('h1')) {
      const title = $el.text().trim()
      section = INCLUDED_SECTIONS.includes(title) ? title : null
      subsection = null
      return
    }
    if ($el.is('h2')) {
      subsection = section ? $el.text().trim() : null
      return
    }
    if (!section || !subsection) return

    // The first link is the documentation link, unless it is a GitHub
    // credit link: a few entries (e.g. tmpdir, un) have no local docs page,
    // so their name is the plain text before the credit and the credit URL
    // is the best available link. (Links later in the item, e.g. a "Dir"
    // link inside tmpdir's description, are not the entry's own link.)
    const links = $el.find('a[href]')
      .filter((_, a) => !$(a).attr('href').startsWith('#'))
      .toArray()
    if (links.length === 0) return
    const itemText = $el.text().replace(/\s+/g, ' ').trim()
    const firstHref = $(links[0]).attr('href')
    let name, href
    if (!firstHref.includes('github.com')) {
      name = $(links[0]).text().trim()
      href = firstHref
    } else {
      name = itemText.split('(')[0].trim()
      href = firstHref
    }
    if (!href || !name || name === 'GitHub') return

    const url = new URL(href, pageUrl).toString()
    const key = `${name}@${url}`
    if (seen.has(key)) return
    seen.add(key)

    modules.push({
      name,
      url,
      description: cleanDescription($el.text().replace(/\s+/g, ' ').trim(), name),
      category: `${section} / ${subsection}`,
    })
  })

  return modules
}

async function fetchRubyModules() {
  const docsDir = await fetchLatestDocsDir()
  const [{ url: pageUrl, html }, version] = await Promise.all([
    fetchStdlibPage(docsDir),
    fetchVersion(docsDir),
  ])

  const modules = parseStdlibPage(html, pageUrl)
  if (modules.length === 0) throw new Error('No Ruby libraries found')

  const grouped = {}
  for (const mod of modules) {
    if (!grouped[mod.category]) grouped[mod.category] = []
    grouped[mod.category].push({
      name: mod.name,
      url: mod.url,
      description: mod.description,
      status: 'stable',
    })
  }

  const categories = Object.entries(grouped).map(([name, mods]) => ({
    name,
    modules: mods,
  }))

  return {
    language: 'ruby',
    label: 'Ruby',
    version,
    updatedAt: new Date().toISOString(),
    categories,
  }
}

async function main() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })

  const data = await fetchRubyModules()
  const outPath = resolve(DATA_DIR, 'ruby.json')
  writeFileSync(outPath, JSON.stringify(data, null, 2))
  console.log(`Wrote ${outPath}`)
  console.log(`Modules: ${data.categories.reduce((a, c) => a + c.modules.length, 0)}`)
}

main().catch(console.error)
