import * as yaml from 'js-yaml'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import { toString } from 'mdast-util-to-string'
import type { Root, RootContent, Heading, Table, List } from 'mdast'
import {
  componentSchema, newComponent, slugify, uid, SCHEMA_VERSION, TOKEN_GROUPS, PROPERTY_TYPES, FRAMEWORKS, DOC_STATUSES,
  type Component, type ImportedNote,
} from '@/schema/component'
import { migrateComponent, SchemaVersionError } from '@/schema/migrate'

export type ImportFormat = 'markdown' | 'json' | 'yaml'

export interface Mapping { target: string; summary: string; confidence: 'exact' | 'inferred' }
export interface ImportItem {
  component: Component
  mapped: Mapping[]
  /** Content that could not be mapped confidently; also stored in component.importedNotes. */
  unmapped: Array<{ title: string; preview: string }>
  /** Recognised but intentionally not imported (derived by Bauk). */
  ignored: string[]
  warnings: string[]
}
export interface ImportResult {
  format: ImportFormat
  fileName: string
  items: ImportItem[]
  /** Fatal problems; nothing can be imported. */
  errors: string[]
  original: string
}

// ───────────────────────────── helpers ─────────────────────────────

export function detectFormat(fileName: string, text: string): ImportFormat {
  const n = fileName.toLowerCase()
  if (/\.(md|markdown|mdx|txt)$/.test(n)) return 'markdown'
  if (/\.json$/.test(n)) return 'json'
  if (/\.(ya?ml)$/.test(n)) return 'yaml'
  const t = text.trimStart()
  if (t.startsWith('{') || t.startsWith('[')) return 'json'
  if (t.startsWith('---')) return 'markdown'
  if (/^[\w"'-]+\s*:\s/m.test(t) && !/^#{1,6}\s/m.test(t)) return 'yaml'
  return 'markdown'
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown): string => (v == null ? '' : typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '')
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : typeof v === 'string' && v.trim() ? [v] : [])
const dump = (v: unknown) => (typeof v === 'string' ? v : yaml.dump(v, { lineWidth: 100, noRefs: true }).trimEnd())
const preview = (s: string) => (s.length > 160 ? s.slice(0, 157) + '…' : s)
const norm = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()

function emptyItem(fileName: string, format: ImportFormat): ImportItem {
  const now = new Date().toISOString()
  const component = newComponent({
    id: slugify(fileName.replace(/\.[^.]+$/, '')) || uid('cmp'),
    source: { kind: 'imported', template: '', format, fileName, importedAt: now },
    createdAt: now, updatedAt: now,
  })
  return { component, mapped: [], unmapped: [], ignored: [], warnings: [] }
}

function addNote(item: ImportItem, title: string, content: string, origin: string) {
  const note: ImportedNote = { id: uid('note'), title, content, origin, resolved: false }
  item.component.importedNotes.push(note)
  item.unmapped.push({ title, preview: preview(content.replace(/\s+/g, ' ')) })
}
const map = (item: ImportItem, target: string, summary: string, confidence: Mapping['confidence'] = 'exact') =>
  item.mapped.push({ target, summary: preview(summary.replace(/\s+/g, ' ')), confidence })

// ───────────────────────── JSON / YAML ─────────────────────────────

const NATIVE_KEYS = new Set(Object.keys(componentSchema.shape))
const DERIVED_KEYS = new Set(['completeness'])
const ARRAY_OF_OBJECTS = ['anatomy', 'variants', 'properties', 'states', 'codeExamples', 'relationships', 'importedNotes', 'custom']

/** Shorthand → schema shape. Adds ids, expands string items. Never invents values. */
function normalizeArray(key: string, v: unknown): unknown {
  if (!Array.isArray(v)) return v
  return v.map((it) => {
    let o: Record<string, unknown> = isObj(it) ? { ...it } : { name: str(it) }
    if (key === 'custom') o = isObj(it) ? { ...it } : { key: str(it) }
    if (key === 'codeExamples' && !isObj(it)) o = { code: str(it) }
    if (key === 'relationships' && !isObj(it)) o = { target: str(it) }
    if (!o.id) o.id = uid(key.slice(0, 2))
    return o
  })
}

function normalizeNested(key: string, v: unknown): unknown {
  if (!isObj(v)) return v
  const o = { ...v }
  if (key === 'responsive' && Array.isArray(o.breakpoints))
    o.breakpoints = (o.breakpoints as unknown[]).map((b) => ({ id: uid('bp'), ...(isObj(b) ? b : { name: str(b) }) }))
  if (key === 'tokens' && Array.isArray(o.custom))
    o.custom = (o.custom as unknown[]).map((b) => ({ id: uid('tk'), ...(isObj(b) ? b : { name: str(b) }) }))
  if (key === 'variants') return v
  return o
}

/** Loose aliases for non-Bauk descriptors. */
const LOOSE: Record<string, string> = {
  title: 'name', component: 'name', componentname: 'name',
  summary: 'description', desc: 'description',
  type: 'category', group: 'category',
  status: 'docStatus', documentationstatus: 'docStatus',
  props: 'properties', attributes: 'properties', api: 'properties', parameters: 'properties',
  variations: 'variants', parts: 'anatomy', structure: 'anatomy',
  a11y: 'accessibility', behavior: 'behaviour',
  examples: 'codeExamples', code: 'codeExamples', related: 'relationships', relatedcomponents: 'relationships',
  labels: 'tags', keywords: 'tags',
}

function looseProperties(v: unknown): unknown[] | null {
  const mk = (name: string, o: unknown) => {
    const d = isObj(o) ? o : { description: str(o) }
    const rawType = str(d.type).toLowerCase()
    const type = (PROPERTY_TYPES as readonly string[]).includes(rawType) ? rawType : rawType ? 'custom' : 'string'
    const allowed = strArr(d.allowedValues ?? d.enum ?? d.values ?? d.options)
    const req = d.required === true || d.required === 'required' ? 'required' : d.required === false || d.required === 'optional' ? 'optional' : 'unknown'
    return {
      id: uid('pr'), name, type: allowed.length && type === 'string' ? 'enum' : type,
      customType: type === 'custom' ? str(d.type) : '', description: str(d.description ?? d.desc),
      required: req, defaultValue: str(d.default ?? d.defaultValue), allowedValues: allowed,
      validation: str(d.validation), example: str(d.example),
    }
  }
  if (Array.isArray(v)) return v.map((p) => (isObj(p) ? mk(str(p.name ?? p.prop ?? p.id), p) : mk(str(p), {})))
  if (isObj(v)) return Object.entries(v).map(([k, p]) => mk(k, p))
  return null
}

export function importStructured(obj: unknown, fileName: string, format: ImportFormat): ImportItem {
  const item = emptyItem(fileName, format)
  const c = item.component
  if (!isObj(obj)) {
    addNote(item, 'Imported value', dump(obj), fileName)
    item.warnings.push('The file does not contain an object; its content was kept as an imported note.')
    return item
  }
  let raw = obj
  if (typeof raw.schemaVersion === 'string') {
    try { migrateComponent({ ...raw, id: str(raw.id) || 'x' }) } catch (e) { if (e instanceof SchemaVersionError) throw e }
  }
  const claimed = new Set<string>()
  const keys = Object.keys(raw)
  // 1) exact schema keys first, so aliases never override them
  const ordered = [...keys.filter((k) => NATIVE_KEYS.has(k)), ...keys.filter((k) => !NATIVE_KEYS.has(k))]
  for (const k of ordered) {
    const v = raw[k]
    if (DERIVED_KEYS.has(k)) { item.ignored.push(`“${k}” is derived by Bauk and is recomputed from content.`); continue }
    if (k === 'schemaVersion') { c.schemaVersion = SCHEMA_VERSION; continue }
    if (k === 'attachments') {
      if (Array.isArray(v) && v.length) {
        addNote(item, 'Screenshot metadata', dump(v), 'attachments')
        item.warnings.push('Screenshot metadata was kept as a note. Image files are not part of JSON/YAML; re-attach them or use a Bauk backup.')
      }
      continue
    }
    if (k === 'createdAt' || k === 'updatedAt') {
      if (typeof v === 'string' && !Number.isNaN(Date.parse(v))) { (c as Record<string, unknown>)[k] = v; map(item, k, v) }
      continue
    }
    if (k === 'source') { item.ignored.push('“source” is replaced by this import record. Original: ' + preview(JSON.stringify(v))); continue }

    const target = NATIVE_KEYS.has(k) ? k : LOOSE[k.toLowerCase().replace(/[^a-z0-9]/g, '')]
    if (!target || claimed.has(target)) { addNote(item, k, dump(v), `key “${k}”`); continue }

    let value: unknown = v
    if (target === 'properties' && !NATIVE_KEYS.has(k)) value = looseProperties(v)
    else if (ARRAY_OF_OBJECTS.includes(target)) value = normalizeArray(target, v)
    else value = normalizeNested(target, v)
    if (target === 'docStatus' && typeof value === 'string') value = value.toLowerCase().replace(/\s+/g, '-')
    if (target === 'tags' && typeof value === 'string') value = value.split(',').map((s) => s.trim()).filter(Boolean)
    if (target === 'category' && !NATIVE_KEYS.has(k) && typeof value !== 'string') value = null
    if (typeof value === 'number') value = String(value)

    const fieldSchema = (componentSchema.shape as Record<string, { safeParse: (x: unknown) => { success: boolean; data?: unknown; error?: { issues: Array<{ path: PropertyKey[]; message: string }> } } }>)[target]
    const parsed = value == null ? { success: false as const, error: { issues: [{ path: [], message: 'unsupported shape' }] } } : fieldSchema.safeParse(value)
    if (parsed.success) {
      ;(c as Record<string, unknown>)[target] = parsed.data
      claimed.add(target)
      map(item, target, summarize(parsed.data), k === target ? 'exact' : 'inferred')
    } else {
      const why = parsed.error?.issues.slice(0, 3).map((i) => `${i.path.join('.') || 'value'}: ${i.message}`).join('; ')
      addNote(item, k, dump(v), `key “${k}” — could not be mapped (${why})`)
    }
  }
  if (!c.id || c.id === slugify(fileName.replace(/\.[^.]+$/, ''))) c.id = slugify(c.name) || c.id
  c.id = slugify(c.id) || c.id
  return item
}

function summarize(v: unknown): string {
  if (Array.isArray(v)) return `${v.length} item${v.length === 1 ? '' : 's'}`
  if (isObj(v)) return `${Object.keys(v).length} fields`
  return str(v)
}

function importJsonLike(text: string, fileName: string, format: 'json' | 'yaml'): ImportResult {
  const res: ImportResult = { format, fileName, items: [], errors: [], original: text }
  let data: unknown
  try { data = format === 'json' ? JSON.parse(text) : yaml.load(text) }
  catch (e) { res.errors.push(`Could not parse ${format.toUpperCase()}: ${(e as Error).message}`); return res }
  if (data == null) { res.errors.push('The file is empty.'); return res }
  // A list of components, or { components: [...] }
  let list: unknown[] | null = null
  if (Array.isArray(data)) list = data
  else if (isObj(data) && Array.isArray(data.components) && !('name' in data)) list = data.components
  try {
    if (list) list.forEach((d, i) => res.items.push(importStructured(d, `${fileName.replace(/\.[^.]+$/, '')}-${i + 1}`, format)))
    else res.items.push(importStructured(data, fileName, format))
  } catch (e) { res.errors.push((e as Error).message) }
  return res
}

// ───────────────────────────── Markdown ─────────────────────────────

const SECTION_ALIASES: Record<string, string[]> = {
  overview: ['component overview', 'overview', 'identity', 'about'],
  purpose: ['purpose'],
  anatomy: ['anatomy', 'parts', 'structure'],
  variants: ['variants', 'variations'],
  properties: ['properties', 'props', 'api', 'attributes', 'parameters'],
  states: ['states', 'state'],
  behaviour: ['behaviour', 'behavior', 'interactions'],
  accessibility: ['accessibility', 'a11y'],
  usage: ['usage guidelines', 'usage', 'guidelines'],
  responsive: ['responsive behaviour', 'responsive behavior', 'responsive'],
  tokens: ['design tokens', 'tokens'],
  implementation: ['implementation notes', 'implementation', 'developer notes'],
  examples: ['examples', 'code examples'],
  relationships: ['related components', 'relationships', 'related'],
  completeness: ['documentation completeness'],
  screenshots: ['screenshots'],
  importedNotes: ['imported notes unresolved', 'imported notes'],
  customProps: ['custom properties'],
}
const sectionOf = (title: string): string | null => {
  const t = norm(title)
  for (const [k, al] of Object.entries(SECTION_ALIASES)) if (al.includes(t)) return k
  return null
}

type FieldDef = { key: string; aliases: string[]; list?: boolean }
const FIELDS: Record<string, FieldDef[]> = {
  purpose: [
    { key: 'problem', aliases: ['problem', 'problem it solves', 'what problem does the component solve'] },
    { key: 'primaryPurpose', aliases: ['primary purpose'] },
    { key: 'intendedUsers', aliases: ['intended users', 'users', 'audience'] },
    { key: 'whenToUse', aliases: ['when to use'], list: true },
    { key: 'whenNotToUse', aliases: ['when not to use'], list: true },
  ],
  behaviour: [
    { key: 'userInteractions', aliases: ['user interactions', 'interactions'] },
    { key: 'keyboard', aliases: ['keyboard', 'keyboard interactions'] },
    { key: 'mouse', aliases: ['mouse', 'mouse interactions'] },
    { key: 'touch', aliases: ['touch', 'touch interactions'] },
    { key: 'events', aliases: ['events'] },
    { key: 'validation', aliases: ['validation'] },
    { key: 'loading', aliases: ['loading', 'loading behaviour', 'loading behavior'] },
    { key: 'errorHandling', aliases: ['error handling', 'errors'] },
    { key: 'empty', aliases: ['empty', 'empty behaviour', 'empty behavior', 'empty state'] },
    { key: 'formIntegration', aliases: ['form integration'] },
    { key: 'other', aliases: ['other', 'other behaviour', 'other behavior'] },
  ],
  accessibility: [
    { key: 'semanticElement', aliases: ['semantic element', 'semantic html', 'role'] },
    { key: 'accessibleName', aliases: ['accessible name'] },
    { key: 'accessibleDescription', aliases: ['accessible description'] },
    { key: 'keyboardNavigation', aliases: ['keyboard navigation', 'keyboard'] },
    { key: 'focusManagement', aliases: ['focus management', 'focus'] },
    { key: 'screenReader', aliases: ['screen reader behaviour', 'screen reader behavior', 'screen reader', 'screen readers'] },
    { key: 'aria', aliases: ['aria attributes', 'aria'] },
    { key: 'contrast', aliases: ['contrast considerations', 'contrast', 'colour contrast', 'color contrast'] },
    { key: 'reducedMotion', aliases: ['reduced motion'] },
    { key: 'errorAnnouncements', aliases: ['error announcements'] },
  ],
  usage: [
    { key: 'recommended', aliases: ['recommended usage', 'recommended'] },
    { key: 'incorrect', aliases: ['incorrect usage', 'incorrect'] },
    { key: 'dos', aliases: ['do', 'dos', "do's", 'do s'], list: true },
    { key: 'donts', aliases: ["don't", 'donts', "don'ts", 'don ts', 'do not'], list: true },
    { key: 'content', aliases: ['content guidelines', 'content'] },
    { key: 'consistency', aliases: ['design consistency rules', 'consistency', 'design consistency'] },
  ],
  responsive: [
    { key: 'desktop', aliases: ['desktop', 'desktop behaviour', 'desktop behavior'] },
    { key: 'tablet', aliases: ['tablet', 'tablet behaviour', 'tablet behavior'] },
    { key: 'mobile', aliases: ['mobile', 'mobile behaviour', 'mobile behavior'] },
    { key: 'layoutChanges', aliases: ['layout changes'] },
    { key: 'visibilityChanges', aliases: ['visibility changes'] },
    { key: 'touch', aliases: ['touch considerations', 'touch'] },
    { key: 'breakpoints', aliases: ['breakpoints', 'breakpoint specific changes'], list: true },
  ],
  implementation: [
    { key: 'framework', aliases: ['framework'] },
    { key: 'notes', aliases: ['component implementation notes', 'implementation notes', 'notes'] },
    { key: 'apiReferences', aliases: ['api references', 'api reference'], list: true },
    { key: 'dependencies', aliases: ['dependencies'], list: true },
    { key: 'developerNotes', aliases: ['developer notes', 'additional developer notes'] },
  ],
}

interface Entry { label: string; md: string; items: string[]; raw: string }
const GAP_MARK = /^_?(not provided|unknown|not applicable)\.?_?$/i

export function importMarkdown(text: string, fileName: string): ImportResult {
  const res: ImportResult = { format: 'markdown', fileName, items: [], errors: [], original: text }
  const item = emptyItem(fileName, 'markdown')
  res.items.push(item)
  const c = item.component

  // Front matter
  let body = text
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (fm) {
    body = text.slice(fm[0].length)
    try {
      const data = yaml.load(fm[1])
      if (isObj(data)) {
        const sub = importStructured(data, fileName, 'markdown')
        // carry header-type fields only; the body defines the rest
        Object.assign(c, { ...sub.component, source: c.source, importedNotes: [], id: sub.component.id })
        c.importedNotes.push(...sub.component.importedNotes)
        item.mapped.push(...sub.mapped.map((m) => ({ ...m, target: `front matter › ${m.target}` })))
        item.unmapped.push(...sub.unmapped)
        item.ignored.push(...sub.ignored)
        item.warnings.push(...sub.warnings)
      }
    } catch { item.warnings.push('Front matter could not be parsed as YAML and was kept as a note.'); addNote(item, 'Front matter', fm[1], 'front matter') }
  }

  const tree = unified().use(remarkParse).use(remarkGfm).parse(body) as Root
  const slice = (n: RootContent | RootContent[]) => {
    const arr = Array.isArray(n) ? n : [n]
    if (!arr.length || !arr[0].position) return ''
    return body.slice(arr[0].position!.start.offset, arr[arr.length - 1].position!.end.offset)
  }
  const nodes = tree.children
  let i = 0
  const isH = (n: RootContent, d: number): n is Heading => n.type === 'heading' && n.depth === d

  // Title + preamble
  let preamble: RootContent[] = []
  while (i < nodes.length && !isH(nodes[i], 2)) {
    const n = nodes[i]
    if (isH(n, 1) && !c.name) { c.name = toString(n).trim(); map(item, 'name', c.name) }
    else preamble.push(n)
    i++
  }
  if (!c.name) { c.name = ''; item.warnings.push('No H1 title found; set the component name in the editor.') }
  const hasH2 = i < nodes.length
  if (!hasH2 && preamble.length) item.warnings.push('No “##” section headings were found, so nothing could be mapped by section. The text was kept as an imported note.')

  // Preamble: blockquote / first paragraph → description (inferred); list of "**Label:** value" → identity
  const identity = (entries: Entry[]) => {
    for (const e of entries) {
      const l = norm(e.label)
      const v = e.md.replace(/^`|`$/g, '').trim()
      if (!v || GAP_MARK.test(v)) continue
      if (l === 'id') { c.id = slugify(v) || c.id; map(item, 'id', v) }
      else if (l === 'category') { c.category = v; map(item, 'category', v) }
      else if (l === 'documentation status' || l === 'status') {
        const s = v.toLowerCase().replace(/\s+/g, '-')
        if ((DOC_STATUSES as readonly string[]).includes(s)) { c.docStatus = s as Component['docStatus']; map(item, 'docStatus', s) }
        else addNote(item, `${e.label}`, e.raw, 'overview')
      }
      else if (l === 'version') { c.version = v; map(item, 'version', v) }
      else if (l === 'tags') { c.tags = v.split(',').map((t) => t.trim()).filter(Boolean); map(item, 'tags', v) }
      else if (l === 'schema version' || l === 'updated' || l === 'created') item.ignored.push(`“${e.label}: ${v}” is metadata managed by Bauk.`)
      else if (l === 'description') { c.description = v; map(item, 'description', v) }
      else addNote(item, e.label, e.raw, 'overview')
    }
  }
  const handleBlock = (blockNodes: RootContent[], origin: string) => {
    const leftovers: RootContent[] = []
    for (const n of blockNodes) {
      if (n.type === 'blockquote' && !c.description) { c.description = toString(n).trim(); map(item, 'description', c.description, 'inferred') }
      else if (n.type === 'list') {
        const es = labelledItems(n as List, slice)
        if (es.length && es.every((e) => e.label)) identity(es)
        else leftovers.push(n)
      } else if (n.type === 'paragraph' && !c.description && !leftovers.length) {
        c.description = toString(n).trim(); map(item, 'description', c.description, 'inferred')
      } else leftovers.push(n)
    }
    if (leftovers.length) addNote(item, origin, slice(leftovers), origin)
  }
  if (hasH2) handleBlock(preamble, 'Introduction')
  else if (preamble.length) addNote(item, 'Document body', slice(preamble), fileName)

  // Sections
  while (i < nodes.length) {
    const h = nodes[i] as Heading
    i++
    const content: RootContent[] = []
    while (i < nodes.length && !isH(nodes[i], 2)) content.push(nodes[i++])
    const title = toString(h).trim()
    const key = sectionOf(title)
    const originalSection = slice([h, ...content])
    if (!key) { addNote(item, title, originalSection.replace(/^##\s+.*\n+/, ''), `section “${title}”`); continue }
    mapSection(item, key, title, content, originalSection, slice, handleBlock, identity)
  }
  return res
}

function labelledItems(list: List, slice: (n: RootContent) => string): Entry[] {
  const out: Entry[] = []
  for (const li of list.children) {
    const raw = slice(li as unknown as RootContent).replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')
    const m = /^\*\*(.+?)\*\*\s*:?\s*(?:[:\-–—]\s*)?([\s\S]*)$/.exec(raw) ?? /^([A-Za-z][\w '’/-]{1,40}):\s+([\s\S]*)$/.exec(raw)
    if (m) out.push({ label: m[1].replace(/[:：]\s*$/, '').trim(), md: m[2].trim(), items: [], raw })
    else out.push({ label: '', md: raw, items: [], raw })
  }
  return out
}

/** Break a section's nodes into labelled entries (H3 subsections or **Label:** paragraphs / list items). */
function entriesOf(content: RootContent[], slice: (n: RootContent | RootContent[]) => string): { entries: Entry[]; loose: RootContent[] } {
  const entries: Entry[] = []
  const loose: RootContent[] = []
  let k = 0
  while (k < content.length) {
    const n = content[k]
    if (n.type === 'heading' && n.depth >= 3) {
      const sub: RootContent[] = []
      k++
      while (k < content.length && !(content[k].type === 'heading' && (content[k] as Heading).depth <= n.depth)) sub.push(content[k++])
      const items = sub.filter((x): x is List => x.type === 'list').flatMap((l) => l.children.map((li) => slice(li as unknown as RootContent).replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')))
      entries.push({ label: toString(n).trim(), md: slice(sub).trim(), items, raw: slice([n, ...sub]) })
      continue
    }
    if (n.type === 'paragraph') {
      const raw = slice(n)
      const m = /^\*\*(.+?)\*\*\s*:\s*([\s\S]*)$/.exec(raw) ?? /^\*\*(.+?):\*\*\s*([\s\S]*)$/.exec(raw)
      if (m) { entries.push({ label: m[1].replace(/:$/, '').trim(), md: m[2].trim(), items: [], raw }); k++; continue }
    }
    loose.push(n)
    k++
  }
  return { entries, loose }
}

const clean = (s: string) => (GAP_MARK.test(s.trim()) ? '' : s.trim())

function mapSection(
  item: ImportItem, key: string, title: string, content: RootContent[], original: string,
  slice: (n: RootContent | RootContent[]) => string,
  handleBlock: (n: RootContent[], origin: string) => void,
  identity: (e: Entry[]) => void,
) {
  const c = item.component
  const bodyMd = slice(content).trim()
  const rec = c as unknown as Record<string, Record<string, unknown>>

  // Explicit gap markers round-trip
  const gap = GAP_MARK.exec(bodyMd)
  if (gap && SECTION_ALIASES[key] && !['overview', 'examples', 'relationships', 'screenshots', 'completeness'].includes(key)) {
    const g = gap[1].toLowerCase()
    if (g === 'unknown' || g === 'not applicable') { c.sectionStatus[key] = g === 'unknown' ? 'unknown' : 'not-applicable'; map(item, `sectionStatus.${key}`, g) }
    return
  }

  switch (key) {
    case 'completeness': item.ignored.push('“Documentation completeness” is derived by Bauk and is recomputed.'); return
    case 'overview': {
      handleBlock(content, title); return
    }
    case 'screenshots':
      addNote(item, 'Screenshots', bodyMd, 'screenshots'); item.warnings.push('Screenshot images cannot be imported from Markdown; re-attach them in the editor.'); return
    case 'importedNotes': {
      const { entries, loose } = entriesOf(content, slice)
      for (const e of entries) addNote(item, e.label, e.md.replace(/^_Origin:.*_\s*/i, ''), 'previous import')
      if (loose.length) addNote(item, title, slice(loose), title)
      return
    }
    case 'customProps': {
      const l = content.find((n): n is List => n.type === 'list')
      if (l) for (const e of labelledItems(l, slice)) if (e.label) { c.custom.push({ id: uid('kv'), key: e.label, value: e.md }); map(item, 'custom', e.label) }
      return
    }
    case 'anatomy': {
      const l = content.find((n): n is List => n.type === 'list')
      const rest = content.filter((n) => n !== l)
      if (l) for (const li of l.children) {
        const raw = slice(li as unknown as RootContent).replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim()
        const m = /^\*\*(.+?)\*\*(?:\s*_\((required|optional)\)_)?\s*(?:[—–:-]\s*([\s\S]*))?$/.exec(raw) ?? /^([^:—–]{1,60}?)\s*(?:[—–:]|\s-\s)\s*([\s\S]+)$/.exec(raw)
        const name = (m?.[1] ?? raw).trim()
        const hasOpt = m && m.length === 4
        c.anatomy.push({ id: uid('an'), name, description: ((hasOpt ? m![3] : m?.[2]) ?? '').trim(), optional: (hasOpt && m![2] ? m![2] : 'unknown') as 'unknown' })
        map(item, 'anatomy', name, m ? 'exact' : 'inferred')
      }
      if (rest.length) addNote(item, `${title} (extra text)`, slice(rest), title)
      return
    }
    case 'variants': case 'states': {
      const { entries, loose } = entriesOf(content, slice)
      for (const e of entries) {
        if (!e.label) continue
        const sub = entriesOf(parseNodes(e.md), (n) => sliceFrom(e.md, n))
        const get = (...al: string[]) => sub.entries.find((s) => al.includes(norm(s.label)))
        const used = new Set<Entry>()
        const take = (...al: string[]) => { const x = get(...al); if (x) used.add(x); return clean(x?.md ?? '') }
        if (key === 'variants') {
          const intended = take('intended usage', 'usage')
          const tk = get('tokens'); if (tk) used.add(tk)
          const lines = sub.loose.map((n) => sliceFrom(e.md, n)).join('\n\n')
          const props: { id: string; key: string; value: string }[] = []
          const lst = parseNodes(e.md).find((n): n is List => n.type === 'list')
          if (lst) for (const x of labelledItems(lst, (n) => sliceFrom(e.md, n))) if (x.label && !['tokens'].includes(norm(x.label))) props.push({ id: uid('kv'), key: x.label, value: x.md })
          const descLines = lines.split('\n\n').filter((p) => !/^\s*[-*]\s/.test(p)).join('\n\n').trim()
          c.variants.push({ id: uid('va'), name: e.label, description: descLines, intendedUsage: intended, tokens: tk ? [...tk.md.matchAll(/`([^`]+)`/g)].map((m) => m[1]) : [], customProperties: props })
          map(item, 'variants', e.label)
        } else {
          c.states.push({
            id: uid('st'), name: e.label, trigger: take('trigger', 'trigger condition'), visual: take('visual behaviour', 'visual behavior', 'visual'),
            interaction: take('interaction behaviour', 'interaction behavior', 'interaction'), accessibility: take('accessibility', 'accessibility considerations'),
            tokens: (() => { const tk = get('tokens'); if (tk) used.add(tk); return tk ? [...tk.md.matchAll(/`([^`]+)`/g)].map((m) => m[1]) : [] })(),
          })
          map(item, 'states', e.label)
          const extra = sub.entries.filter((s) => !used.has(s) && !['tokens'].includes(norm(s.label)))
          for (const x of extra) addNote(item, `${title} › ${e.label} › ${x.label}`, x.raw, title)
        }
      }
      // Simple list form: "- Name — description"
      const l = loose.find((n): n is List => n.type === 'list')
      if (l && !entries.length) for (const li of l.children) {
        const name = toString(li).split(/\s[—–-]\s|:/)[0].trim()
        if (!name) continue
        if (key === 'variants') c.variants.push({ id: uid('va'), name, description: toString(li).slice(name.length).replace(/^\s*[—–:-]\s*/, ''), intendedUsage: '', tokens: [], customProperties: [] })
        else c.states.push({ id: uid('st'), name, trigger: '', visual: toString(li).slice(name.length).replace(/^\s*[—–:-]\s*/, ''), interaction: '', accessibility: '', tokens: [] })
        map(item, key, name, 'inferred')
      }
      const unused = loose.filter((n) => !(n === l && !entries.length))
      if (unused.length) addNote(item, `${title} (extra text)`, slice(unused), title)
      return
    }
    case 'properties': {
      const table = content.find((n): n is Table => n.type === 'table')
      const rest = content.filter((n) => n !== table)
      if (table) {
        const [head, ...rows] = table.children
        const cols = head.children.map((cell) => norm(toString(cell)))
        const idx = (...al: string[]) => cols.findIndex((x) => al.includes(x))
        const ix = { name: idx('name', 'prop', 'property', 'attribute'), type: idx('type'), req: idx('required', 'req'), def: idx('default', 'default value'),
          allowed: idx('allowed values', 'values', 'options', 'enum'), desc: idx('description'), val: idx('validation', 'validation rules'), ex: idx('example', 'example value') }
        const known = new Set(Object.values(ix).filter((n) => n >= 0))
        if (ix.name < 0) { addNote(item, title, slice(table), title); item.warnings.push('Properties table has no “Name” column; kept as a note.') }
        else {
          for (const row of rows) {
            const cell = (n: number) => (n >= 0 ? toString(row.children[n]).replace(/^—$/, '').trim() : '')
            const name = cell(ix.name).replace(/`/g, '')
            if (!name) continue
            const t = cell(ix.type).replace(/`/g, '').toLowerCase()
            const isKnown = (PROPERTY_TYPES as readonly string[]).includes(t)
            const reqText = cell(ix.req).toLowerCase()
            const req = /^(yes|true|required|✓)$/.test(reqText) ? 'required' : /^(no|false|optional)$/.test(reqText) ? 'optional' : 'unknown'
            const allowed = cell(ix.allowed).split(',').map((s) => s.replace(/`/g, '').trim()).filter(Boolean)
            c.properties.push({
              id: uid('pr'), name, type: isKnown ? (t as 'string') : t ? 'custom' : allowed.length ? 'enum' : 'string', customType: t && !isKnown ? cell(ix.type).replace(/`/g, '') : '',
              description: cell(ix.desc), required: req, defaultValue: cell(ix.def).replace(/^`|`$/g, ''), allowedValues: allowed, validation: cell(ix.val), example: cell(ix.ex).replace(/^`|`$/g, ''),
            })
            map(item, 'properties', name)
            // preserve columns we do not recognise
            cols.forEach((col, ci) => {
              if (!known.has(ci) && cell(ci)) addNote(item, `Property “${name}” › ${col}`, cell(ci), title)
            })
          }
        }
      }
      if (rest.length) addNote(item, `${title} (extra text)`, slice(rest), title)
      return
    }
    case 'tokens': {
      const { entries, loose } = entriesOf(content, slice)
      for (const e of entries) {
        const g = norm(e.label).replace('colour', 'color')
        const toks = e.items.map((t) => t.replace(/^`|`$/g, '').replace(/`/g, '').split(/\s\(/)[0].trim()).filter(Boolean)
        if ((TOKEN_GROUPS as readonly string[]).includes(g)) { (c.tokens as Record<string, unknown>)[g] = toks; map(item, `tokens.${g}`, toks.join(', ')) }
        else if (g === 'other' || g === 'custom') {
          for (const li of e.items) { const m = /^`?([^`(]+?)`?(?:\s*\((.+)\))?$/.exec(li.trim()); if (m) c.tokens.custom.push({ id: uid('tk'), group: m[2] ?? '', name: m[1].trim() }) }
          map(item, 'tokens.custom', `${e.items.length} tokens`)
        } else addNote(item, `${title} › ${e.label}`, e.raw, title)
      }
      if (loose.length) addNote(item, `${title} (extra text)`, slice(loose), title)
      return
    }
    case 'examples': {
      let cur: { title: string; desc: string[] } = { title: '', desc: [] }
      const flush = () => { cur = { title: '', desc: [] } }
      for (const n of content) {
        if (n.type === 'heading') { flush(); cur.title = toString(n).trim() }
        else if (n.type === 'code') {
          c.codeExamples.push({ id: uid('ex'), title: cur.title, language: n.lang ?? '', description: cur.desc.join('\n\n'), code: n.value })
          map(item, 'codeExamples', cur.title || n.lang || 'example'); const t = cur.title; flush(); cur.title = t === cur.title ? '' : ''
        } else cur.desc.push(slice(n))
      }
      return
    }
    case 'relationships': {
      const { loose } = entriesOf(content, slice)
      const l = loose.find((n): n is List => n.type === 'list') ?? content.flatMap((n) => (n.type === 'heading' ? [] : [n])).find((n): n is List => n.type === 'list')
      const lists = content.filter((n): n is List => n.type === 'list')
      for (const lst of lists.length ? lists : l ? [l] : []) for (const e of labelledItems(lst, slice)) {
        const raw = e.label || toString({ type: 'paragraph', children: [] } as never) || e.md
        const m = /^\*\*(.+?)\*\*(?:\s*\((.+?)\))?\s*(?:—\s*(.*))?$/.exec(e.raw)
        c.relationships.push({ id: uid('re'), target: (m?.[1] ?? raw).trim(), type: m?.[2] ?? '', note: m?.[3] ?? '' })
        map(item, 'relationships', m?.[1] ?? raw)
      }
      return
    }
    case 'implementation': {
      // Related components can be nested here as an H3
      const { entries, loose } = entriesOf(content, slice)
      const defs = FIELDS.implementation
      for (const e of entries) {
        const label = norm(e.label)
        if (label === 'related components') { mapSection(item, 'relationships', title, parseNodes(e.md), e.raw, (n) => sliceFrom(e.md, n), handleBlock, identity); continue }
        const def = defs.find((d) => d.aliases.includes(label))
        if (!def) { addNote(item, `${title} › ${e.label}`, e.raw, title); continue }
        assignField(item, 'implementation', def, e)
      }
      if (loose.length) addNote(item, `${title} (extra text)`, slice(loose), title)
      void rec
      return
    }
    default: {
      const defs = FIELDS[key]
      if (!defs) { addNote(item, title, original, title); return }
      const { entries, loose } = entriesOf(content, slice)
      for (const e of entries) {
        const def = defs.find((d) => d.aliases.includes(norm(e.label)))
        if (!def) { addNote(item, `${title} › ${e.label}`, e.raw, title); continue }
        assignField(item, key, def, e)
      }
      const DISCLAIMER = /^_?Documented by the author\. Completing these fields does not certify/
      const rest = loose.filter((n) => !DISCLAIMER.test(slice(n).trim()))
      if (rest.length < loose.length) item.ignored.push('Bauk’s standard accessibility disclaimer line was not imported.')
      if (rest.length) addNote(item, `${title} (extra text)`, slice(rest), title)
    }
  }
}

function assignField(item: ImportItem, section: string, def: FieldDef, e: Entry) {
  const c = item.component
  const target = (c as unknown as Record<string, Record<string, unknown>>)[section]
  const value = clean(e.md)
  if (!value) return
  if (section === 'responsive' && def.key === 'breakpoints') {
    const lines = e.items.length ? e.items : value.split('\n').map((l) => l.replace(/^\s*[-*]\s+/, '')).filter(Boolean)
    for (const l of lines) {
      const m = /^\*\*(.+?)\*\*\s*(?:\((.+?)\))?\s*(?:[—–:-]\s*([\s\S]*))?$/.exec(l) ?? /^([^:—–(]+?)\s*(?:\((.+?)\))?\s*[—–:]\s*([\s\S]*)$/.exec(l)
      ;(target.breakpoints as unknown[]).push({ id: uid('bp'), name: (m?.[1] ?? l).trim(), value: m?.[2] ?? '', changes: m?.[3] ?? '' })
    }
    map(item, 'responsive.breakpoints', `${lines.length} items`)
    return
  }
  if (def.list) {
    const items = e.items.length ? e.items : value.split('\n').map((l) => l.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean)
    target[def.key] = items
    map(item, `${section}.${def.key}`, `${items.length} items`)
    return
  }
  if (section === 'implementation' && def.key === 'framework') {
    const f = value.toLowerCase().replace(/\s+/g, '-')
    if ((FRAMEWORKS as readonly string[]).includes(f)) { target.framework = f; map(item, 'implementation.framework', f) }
    else addNote(item, 'Framework', value, 'implementation')
    return
  }
  target[def.key] = value
  map(item, `${section}.${def.key}`, value)
}

// Re-parse a markdown fragment (for nested entries).
function parseNodes(md: string): RootContent[] {
  return (unified().use(remarkParse).use(remarkGfm).parse(md) as Root).children
}
function sliceFrom(md: string, n: RootContent | RootContent[]): string {
  const arr = Array.isArray(n) ? n : [n]
  if (!arr.length || !arr[0].position) return ''
  return md.slice(arr[0].position.start.offset, arr[arr.length - 1].position!.end.offset)
}

// ─────────────────────────── entry point ───────────────────────────

export function parseImport(fileName: string, text: string, forced?: ImportFormat): ImportResult {
  const format = forced ?? detectFormat(fileName, text)
  const t = text.replace(/^﻿/, '')
  if (!t.trim()) return { format, fileName, items: [], errors: ['The file is empty.'], original: text }
  let res: ImportResult
  try { res = format === 'markdown' ? importMarkdown(t, fileName) : importJsonLike(t, fileName, format) }
  catch (e) { return { format, fileName, items: [], errors: [(e as Error).message], original: text } }
  // Final pass: every item must satisfy the canonical schema.
  for (const it of res.items) {
    try { it.component = migrateComponent(it.component) } catch (e) { res.errors.push(`“${it.component.name || it.component.id}” could not be validated: ${(e as Error).message}`) }
    if (!it.component.name) it.warnings.push('No component name found; you will need to name it.')
  }
  return res
}
