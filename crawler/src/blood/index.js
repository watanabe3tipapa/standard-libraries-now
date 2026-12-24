import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const DATA_DIR = resolve(ROOT, 'data')
const REPO = 'anomalyco/blood'
const BRANCH = 'dev'
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`

const CATEGORY_MAP = [
  { pattern: /^(arena|slice|slot_map|soa|worklist|tuple|option|option_ops|result|iter|gen|copy|ord|sort|algebra|btree|heap|map|patch|vec|bytes)$/, name: 'Collections & Data Structures' },
  { pattern: /^(text|enc|json|parse|url|unicode|utf16|mime|uuid)$/, name: 'Text, Encoding & Web' },
  { pattern: /^(math|bigint|num|bits|bit|simd|cpu|rand)$/, name: 'Math & Numerics' },
  { pattern: /^(compress|crypto|hash|hash_fast|bind)$/, name: 'Compression & Crypto' },
  { pattern: /^(os|sys|path|ffi|mem|fs_ops|io|time)$/, name: 'OS, Host & FFI' },
  { pattern: /^(tasks|sync|rt|core|tape|hot|perf|meta)$/, name: 'Concurrency & Runtime' },
  { pattern: /^(cli|test|sim|ws|log|asserts|draw)$/, name: 'Tooling, Testing & Graphics' },
]

function categorize(moduleName) {
  for (const entry of CATEGORY_MAP) {
    if (entry.pattern.test(moduleName)) return entry.name
  }
  return 'Other'
}

function githubHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'standard-libraries-now-crawler',
  }
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: githubHeaders() })
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`)
  return res.json()
}

async function fetchVersion() {
  try {
    const data = await fetchJson(`https://api.github.com/repos/${REPO}/releases/latest`)
    return (data.tag_name || '').replace(/^v/, '') || 'unknown'
  } catch {
    return 'unknown'
  }
}

// A std module is a top-level entry of std/: either a single-file module
// (std/<name>.blood) or a directory (std/<name>/). When both exist they form
// one module (e.g. std.bytes). Test files are not modules.
function listStdModules(paths) {
  const rootFiles = new Set()
  const dirs = new Set()
  const dirFiles = new Map()

  for (const p of paths) {
    if (!p.startsWith('std/')) continue
    const rest = p.slice('std/'.length)
    const segments = rest.split('/')
    if (segments.length === 1) {
      if (segments[0].endsWith('.blood') && !segments[0].endsWith('_tests.blood') && segments[0] !== 'package.blood') {
        rootFiles.add(segments[0].slice(0, -'.blood'.length))
      }
    } else {
      dirs.add(segments[0])
      if (segments.length === 2 && segments[1].endsWith('.blood') && !segments[1].endsWith('_tests.blood') && !segments[1].includes('_test')) {
        if (!dirFiles.has(segments[0])) dirFiles.set(segments[0], [])
        dirFiles.get(segments[0]).push(segments[1])
      }
    }
  }

  const names = [...new Set([...rootFiles, ...dirs])].sort()
  return names.map(name => ({
    name,
    rootFile: rootFiles.has(name) ? `std/${name}.blood` : null,
    dir: dirs.has(name) ? `std/${name}` : null,
    dirFiles: (dirFiles.get(name) ?? []).sort(),
  }))
}

async function fetchText(url) {
  const res = await fetch(url)
  if (!res.ok) return null
  return res.text()
}

function docComment(text) {
  // The first doc comment block may follow blank lines or a `namespace` line.
  const lines = []
  let started = false
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*\/\/\/\s?(.*)$/)
    if (!m) {
      if (started) break
      continue
    }
    started = true
    lines.push(m[1].trim())
  }
  const joined = lines.join(' ').replace(/\s+/g, ' ').trim()
  if (!joined) return ''
  return joined.length > 160 ? `${joined.slice(0, 157)}...` : joined
}

function firstParagraph(markdown) {
  const paragraph = []
  let started = false
  for (const line of markdown.split('\n')) {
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

async function fetchDescription(mod) {
  const candidates = []
  if (mod.rootFile) candidates.push({ url: `${RAW_BASE}/${mod.rootFile}`, kind: 'doc' })
  if (mod.dir) candidates.push({ url: `${RAW_BASE}/${mod.dir}/README.md`, kind: 'md' })
  if (mod.dir && mod.dirFiles.length > 0) {
    candidates.push({ url: `${RAW_BASE}/${mod.dir}/${mod.dirFiles[0]}`, kind: 'doc' })
  }
  for (const candidate of candidates) {
    const text = await fetchText(candidate.url)
    if (!text) continue
    const desc = candidate.kind === 'doc' ? docComment(text) : firstParagraph(text)
    if (desc) return desc
  }
  return `Standard library module std.${mod.name}`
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

async function fetchBloodModules() {
  const [tree, version] = await Promise.all([
    fetchJson(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`),
    fetchVersion(),
  ])
  if (tree.truncated) throw new Error('GitHub tree response was truncated')

  const stdModules = listStdModules((tree.tree ?? []).map(entry => entry.path))
  if (stdModules.length === 0) throw new Error('No Blood std modules found')

  const modules = await mapWithConcurrency(stdModules, 8, async (mod) => ({
    name: mod.name,
    fullName: `std.${mod.name}`,
    url: mod.rootFile
      ? `https://github.com/${REPO}/blob/${BRANCH}/${mod.rootFile}`
      : `https://github.com/${REPO}/tree/${BRANCH}/${mod.dir}`,
    description: await fetchDescription(mod),
  }))

  const grouped = {}
  for (const mod of modules) {
    const cat = categorize(mod.name)
    if (!grouped[cat]) grouped[cat] = []
    grouped[cat].push({
      name: mod.fullName,
      url: mod.url,
      description: mod.description,
      // Blood is early pre-alpha (0.x) with no backward compatibility before 1.0.
      status: 'experimental',
    })
  }

  const categories = Object.entries(grouped).map(([name, mods]) => ({
    name,
    modules: mods,
  }))

  return {
    language: 'blood',
    label: 'Blood',
    version,
    updatedAt: new Date().toISOString(),
    categories,
  }
}

async function main() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })

  const data = await fetchBloodModules()
  const outPath = resolve(DATA_DIR, 'blood.json')
  writeFileSync(outPath, JSON.stringify(data, null, 2))
  console.log(`Wrote ${outPath}`)
  console.log(`Modules: ${data.categories.reduce((a, c) => a + c.modules.length, 0)}`)
}

main().catch(console.error)
