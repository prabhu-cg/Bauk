import JSZip from 'jszip'
import { parseImport, type ImportItem } from './import'
import type { Component } from '@/schema/component'

/**
 * Bulk import: many files and ZIP packages in one pass. Nothing is saved here.
 * `planBulkImport` reads and classifies; the UI lets the person resolve duplicates;
 * `resolveBulkImport` turns decisions into the exact components to save.
 */

const MAX_FILE = 5 * 1024 * 1024
const MAX_ZIP = 40 * 1024 * 1024
const MAX_ENTRIES = 500
const COMPONENT_EXT = /\.(json|ya?ml|md|markdown)$/i
/** Files that belong to a package or repo, never to a single component. */
const NOT_COMPONENT = /^(readme|agents|skill|manifest|overview|principles|accessibility|implementation|changelog|license)\.(md|json)$/i
const RANK: Record<string, number> = { json: 0, yaml: 1, yml: 1, md: 2, markdown: 2 }

export interface BulkEntry {
  key: number
  /** File name, or “archive.zip › path/inside”. */
  source: string
  status: 'ready' | 'invalid'
  /** Format the file was read as. */
  format?: 'markdown' | 'json' | 'yaml'
  item?: ImportItem
  error?: string
  /** Why this record should be looked at by a person before it is relied on. */
  review: string[]
  /** Information Bauk could not map, or recognised and deliberately skipped. */
  unsupported: string[]
}

export interface BulkPlan {
  entries: BulkEntry[]
  /** Things worth saying that are not tied to one record: skipped files, unreadable archives. */
  notes: string[]
  filesRead: number
}

export type Resolution = 'skip' | 'replace' | 'keep-both'
export type Conflict = 'existing' | 'batch'

async function readText(b: Blob): Promise<string> { return typeof b.text === 'function' ? b.text() : new Response(b).text() }
async function readBuffer(b: Blob): Promise<ArrayBuffer> { return typeof b.arrayBuffer === 'function' ? b.arrayBuffer() : new Response(b).arrayBuffer() }

function toEntry(key: number, source: string, text: string, fileName: string): BulkEntry[] {
  const res = parseImport(fileName, text)
  if (res.errors.length && res.items.length === 0) return [{ key, source, status: 'invalid', format: res.format, error: res.errors.join(' '), review: [], unsupported: [] }]
  const out: BulkEntry[] = res.items.map((item, i) => {
    const review: string[] = []
    if (item.unmapped.length) review.push(`${item.unmapped.length} item${item.unmapped.length === 1 ? '' : 's'} kept as notes`)
    const inferred = item.mapped.filter((m) => m.confidence === 'inferred').length
    if (inferred) review.push(`${inferred} field${inferred === 1 ? '' : 's'} mapped by position or alias`)
    for (const w of item.warnings) review.push(w)
    if (!item.component.name.trim()) review.push('No component name')
    const unsupported = [...item.unmapped.map((u) => u.title), ...item.ignored]
    return { key: key + i, source: res.items.length > 1 ? `${source} (#${i + 1})` : source, status: 'ready' as const, format: res.format, item, review, unsupported }
  })
  // Fatal errors alongside some good items: surface them as an invalid record rather than hiding them.
  for (const [i, e] of res.errors.entries()) if (res.items.length) out.push({ key: key + res.items.length + i, source, status: 'invalid', error: e, review: [], unsupported: [] })
  return out
}

/** Which ZIP members are components, and where they come from. */
async function readZip(name: string, blob: Blob, notes: string[]): Promise<Array<{ source: string; fileName: string; text: string }>> {
  let zip: JSZip
  try { zip = await JSZip.loadAsync(await readBuffer(blob)) } catch { notes.push(`${name}: could not be read as a ZIP file.`); return [] }
  const members = Object.values(zip.files).filter((f) => !f.dir && !f.name.includes('__MACOSX/') && !/(^|\/)\.DS_Store$/.test(f.name))
  if (members.length > MAX_ENTRIES) { notes.push(`${name}: has ${members.length} files; only packages with up to ${MAX_ENTRIES} are read.`); return [] }
  const text = async (path: string) => zip.file(path)!.async('string')
  const out: Array<{ source: string; fileName: string; text: string }> = []
  const push = async (path: string) => out.push({ source: `${name} › ${path}`, fileName: path.split('/').pop()!, text: await text(path) })

  const manifestFile = zip.file('manifest.json') ?? members.find((m) => /(^|\/)manifest\.json$/.test(m.name) && m.name.split('/').length <= 2)
  let manifest: { format?: string; components?: Array<{ path?: string; data?: string }> } | null = null
  if (manifestFile) { try { manifest = JSON.parse(await manifestFile.async('string')) } catch { notes.push(`${name}: manifest.json is not valid JSON; reading the ZIP by file names instead.`) } }

  if (manifest?.format === 'bauk-design-system-package') {
    // Prefer canonical JSON (Complete profile); otherwise the Markdown spec.
    const base = manifestFile!.name.slice(0, -'manifest.json'.length) // the package sits under a root folder
    for (const c of manifest.components ?? []) {
      const p = c.data && zip.file(base + c.data) ? base + c.data : c.path ? base + c.path : ''
      if (p && zip.file(p)) await push(p); else notes.push(`${name}: the manifest lists “${c.data ?? c.path}”, which is not in the package.`)
    }
    return out
  }
  if (manifest?.format === 'bauk-backup') {
    for (const m of members) if (/(^|\/)components\/[^/]+\.json$/.test(m.name)) await push(m.name)
    return out
  }

  // Unknown ZIP, or the older per-component package (<id>/<id>.json|yaml|md): one file per folder+stem, best format wins.
  const groups = new Map<string, string[]>()
  for (const m of members) {
    const base = m.name.split('/').pop()!
    if (!COMPONENT_EXT.test(base)) continue
    if (NOT_COMPONENT.test(base)) { notes.push(`${name}: skipped “${m.name}” (package file, not a component).`); continue }
    if (/(^|\/)(screenshots|attachments)\//.test(m.name)) continue
    const stem = m.name.replace(/\.[^.]+$/, '')
    groups.set(stem, [...(groups.get(stem) ?? []), m.name])
  }
  for (const files of groups.values()) {
    files.sort((a, b) => RANK[a.split('.').pop()!.toLowerCase()] - RANK[b.split('.').pop()!.toLowerCase()])
    await push(files[0])
  }
  if (!out.length) notes.push(`${name}: no component files found.`)
  return out
}

export async function planBulkImport(files: File[]): Promise<BulkPlan> {
  const entries: BulkEntry[] = []
  const notes: string[] = []
  let key = 0
  let filesRead = 0
  const add = (list: BulkEntry[]) => { for (const e of list) { entries.push({ ...e, key: key++ }) } }

  for (const f of files) {
    if (/\.zip$/i.test(f.name)) {
      if (f.size > MAX_ZIP) { notes.push(`${f.name}: larger than ${MAX_ZIP / 1024 / 1024} MB, not read.`); continue }
      filesRead++
      for (const m of await readZip(f.name, f, notes)) add(toEntry(0, m.source, m.text, m.fileName))
      continue
    }
    if (!COMPONENT_EXT.test(f.name) && !/\.txt$/i.test(f.name)) { notes.push(`${f.name}: not a Markdown, JSON, YAML or ZIP file, skipped.`); continue }
    if (f.size > MAX_FILE) { add([{ key: 0, source: f.name, status: 'invalid', error: 'Larger than 5 MB. Split it and try again.', review: [], unsupported: [] }]); continue }
    filesRead++
    add(toEntry(0, f.name, await readText(f), f.name))
  }
  return { entries, notes, filesRead }
}

/** For each importable entry, whether its ID is already taken (in the project) or repeated earlier in this batch. */
export function findConflicts(entries: BulkEntry[], existingIds: Iterable<string>): Map<number, Conflict> {
  const existing = new Set([...existingIds].map((i) => i.toLowerCase()))
  const seen = new Set<string>()
  const out = new Map<number, Conflict>()
  for (const e of entries) {
    if (e.status !== 'ready' || !e.item) continue
    const id = e.item.component.id.toLowerCase()
    if (existing.has(id)) out.set(e.key, 'existing'); else if (seen.has(id)) out.set(e.key, 'batch')
    seen.add(id)
  }
  return out
}

export interface ResolvedImport { components: Component[]; replaced: string[]; skipped: number; renamed: Array<{ from: string; to: string }> }

/**
 * Turn the chosen entries and resolutions into the components to save, in order.
 * `keep-both` gives a repeated ID a numeric suffix; `replace` keeps the ID and overwrites; `skip` drops it.
 */
export function resolveBulkImport(entries: BulkEntry[], selected: Set<number>, resolutions: Record<number, Resolution>, existingIds: Iterable<string>): ResolvedImport {
  const conflicts = findConflicts(entries, existingIds)
  const taken = new Set([...existingIds].map((i) => i.toLowerCase()))
  const byId = new Map<string, number>() // lower id -> index in components
  const components: Component[] = []
  const replaced: string[] = []
  const renamed: ResolvedImport['renamed'] = []
  let skipped = 0
  for (const e of entries) {
    if (e.status !== 'ready' || !e.item || !selected.has(e.key)) continue
    const c = structuredClone(e.item.component)
    const conflict = conflicts.get(e.key)
    const how = conflict ? resolutions[e.key] ?? 'keep-both' : null
    if (how === 'skip') { skipped++; continue }
    if (how === 'keep-both') {
      const from = c.id
      let n = 2, id = `${from}-${n}`
      while (taken.has(id.toLowerCase())) id = `${from}-${++n}`
      c.id = id; renamed.push({ from, to: id })
    }
    const k = c.id.toLowerCase()
    if (how === 'replace') {
      replaced.push(c.id)
      if (byId.has(k)) { components[byId.get(k)!] = c; continue }
    }
    byId.set(k, components.length); components.push(c); taken.add(k)
  }
  return { components, replaced, skipped, renamed }
}

export interface BulkSummary {
  ready: number
  invalid: number
  duplicates: number
  needsReview: number
  withUnsupported: number
}
export function summarize(plan: BulkPlan, existingIds: Iterable<string>): BulkSummary {
  const c = findConflicts(plan.entries, existingIds)
  const ready = plan.entries.filter((e) => e.status === 'ready')
  return { ready: ready.length, invalid: plan.entries.length - ready.length, duplicates: c.size, needsReview: ready.filter((e) => e.review.length).length, withUnsupported: ready.filter((e) => e.unsupported.length).length }
}
