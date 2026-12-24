import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const DATA_DIR = resolve(ROOT, 'data')
const REPO = 'moonbitlang/core'
const BRANCH = 'main'
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`

const CATEGORY_MAP = [
  { pattern: /^(builtin|prelude|bool|byte|char|int|int16|int64|uint|uint16|uint64|double|float|option|result|unit|tuple|range|error|ref|cmp|strconv)(\/|$)/, name: 'Core Types' },
  { pattern: /^(array|buffer|list|lazy|lazy_list|deque|queue|priority_queue|hashmap|hashset|set|sorted_map|sorted_set|immut)(\/|$)/, name: 'Collections' },
  { pattern: /^(string|bytes|lexbuf|encoding|mime|json|diff)(\/|$)/, name: 'Text, Encoding & Formats' },
  { pattern: /^(math|bigint|random|simd|v128)(\/|$)/, name: 'Math, Random & SIMD' },
  { pattern: /^(async|env|path|net|archive)(\/|$)/, name: 'Async, I/O & System' },
  { pattern: /^(crypto|hash)(\/|$)/, name: 'Cryptography & Hashing' },
  { pattern: /^compress\//, name: 'Compression' },
  { pattern: /^(test|quickcheck|bench|debug|coverage)(\/|$)/, name: 'Testing & Debug' },
  { pattern: /^(argparse|abort)(\/|$)/, name: 'CLI & Application' },
]

function categorize(pkgPath) {
  for (const entry of CATEGORY_MAP) {
    if (entry.pattern.test(pkgPath)) return entry.name
  }
  return 'Other'
}

async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`)
  return res.json()
}

// The mooncakes.io manifest gives the latest published core version, and its
// module_index.json lists exactly the packages that have documentation
// (internal and test-program packages are excluded there).
async function fetchPackageIndex() {
  const manifest = await fetchJson('https://mooncakes.io/api/v0/manifest/moonbitlang/core')
  const fullVersion = manifest.latest_version || manifest.version
  if (!fullVersion) throw new Error('Could not determine the latest MoonBit core version')

  const index = await fetchJson(
    `https://assets.mooncakes.io/assets/moonbitlang/core@${fullVersion}/module_index.json`,
  )

  const paths = []
  const walk = (node) => {
    if (node.package?.path) paths.push(node.package.path)
    for (const child of node.childs ?? []) walk(child)
  }
  walk(index)

  const prefix = 'moonbitlang/core/'
  return {
    version: fullVersion.split('+')[0],
    pkgPaths: paths
      .filter(p => p.startsWith(prefix))
      .map(p => p.slice(prefix.length))
      .sort(),
  }
}

async function fetchText(url) {
  const res = await fetch(url)
  if (!res.ok) return null
  return res.text()
}

function firstParagraph(markdown) {
  const lines = markdown.split('\n')
  const paragraph = []
  let started = false
  for (const line of lines) {
    const trimmed = line.trim()
    if (!started) {
      if (!trimmed || trimmed.startsWith('#')) continue
      started = true
    }
    if (!trimmed) break
    paragraph.push(trimmed)
  }
  const text = paragraph.join(' ').replace(/\s+/g, ' ')
  return text.length > 160 ? `${text.slice(0, 157)}...` : text
}

async function fetchDescription(pkgPath) {
  for (const file of ['README.mbt.md', 'README.md']) {
    const text = await fetchText(`${RAW_BASE}/${pkgPath}/${file}`)
    if (text) {
      const desc = firstParagraph(text)
      if (desc) return desc
    }
  }
  return `Package moonbitlang/core/${pkgPath}`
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

async function fetchMoonBitModules() {
  const { version, pkgPaths } = await fetchPackageIndex()
  if (pkgPaths.length === 0) throw new Error('No MoonBit packages found')

  const modules = await mapWithConcurrency(pkgPaths, 8, async (pkgPath) => ({
    name: pkgPath,
    url: `https://mooncakes.io/docs/moonbitlang/core/${pkgPath}`,
    description: await fetchDescription(pkgPath),
    status: 'stable',
  }))

  const grouped = {}
  for (const mod of modules) {
    const cat = categorize(mod.name)
    if (!grouped[cat]) grouped[cat] = []
    grouped[cat].push(mod)
  }

  const categories = Object.entries(grouped).map(([name, mods]) => ({
    name,
    modules: mods,
  }))

  return {
    language: 'moonbit',
    label: 'MoonBit',
    version,
    updatedAt: new Date().toISOString(),
    categories,
  }
}

async function main() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })

  const data = await fetchMoonBitModules()
  const outPath = resolve(DATA_DIR, 'moonbit.json')
  writeFileSync(outPath, JSON.stringify(data, null, 2))
  console.log(`Wrote ${outPath}`)
  console.log(`Modules: ${data.categories.reduce((a, c) => a + c.modules.length, 0)}`)
}

main().catch(console.error)
