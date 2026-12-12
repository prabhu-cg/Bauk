import * as yaml from 'js-yaml'
import {
  completeness, sectionStatus, SECTION_LABELS, TOKEN_GROUPS,
  type Component, type SectionKey,
} from '@/schema/component'
import { validate } from '@/schema/validate'
import type { ExportPrefs } from '@/storage/prefs'

export type ExportFormat = 'markdown' | 'json' | 'yaml'
export const FORMAT_META: Record<ExportFormat, { label: string; ext: string; mime: string }> = {
  markdown: { label: 'Markdown', ext: 'md', mime: 'text/markdown' },
  json: { label: 'JSON', ext: 'json', mime: 'application/json' },
  yaml: { label: 'YAML', ext: 'yaml', mime: 'application/yaml' },
}

export const defaultExportPrefs: ExportPrefs = { showGaps: true, includeCompleteness: true, defaultFormat: 'markdown' }

/** Canonical record plus a derived (read-only) completeness summary. */
export function toCanonical(c: Component) {
  const comp = completeness(c)
  return {
    ...c,
    completeness: {
      note: 'Derived by Bauk from the content above. A count of documented sections, not a quality score or a compliance claim.',
      sections: comp.bySection,
      provided: comp.provided,
      notProvided: comp.notProvided,
      unknown: comp.unknown,
      notApplicable: comp.notApplicable,
      total: comp.total,
    },
  }
}

export const toJSON = (c: Component) => JSON.stringify(toCanonical(c), null, 2) + '\n'
export const toYAML = (c: Component) => yaml.dump(toCanonical(c), { lineWidth: 100, noRefs: true, sortKeys: false }) 

const GAP: Record<string, string> = {
  'not-provided': '_Not provided._',
  unknown: '_Unknown._',
  'not-applicable': '_Not applicable._',
}

const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
const has = (s: string) => s.trim() !== ''
/** Paragraph-safe: keeps user markdown intact. */
const field = (label: string, v: string) => (has(v) ? `**${label}:** ${v.trim()}\n\n` : '')
const list = (items: string[]) => items.filter(has).map((i) => `- ${i.trim()}`).join('\n')

export function toMarkdown(c: Component, prefs: ExportPrefs = defaultExportPrefs): string {
  const out: string[] = []
  // Inside a documented section, an empty field is stated, not silently omitted.
  const gfield = (label: string, v: string) => (has(v) ? field(label, v) : prefs.showGaps ? `**${label}:** _Not provided._\n\n` : '')
  const push = (s: string) => out.push(s.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n')

  push(`# ${c.name || 'Untitled component'}`)
  if (has(c.description)) push(`> ${c.description.trim().replace(/\n/g, '\n> ')}`)

  push(
    [
      `- **ID:** \`${c.id}\``,
      has(c.category) && `- **Category:** ${c.category}`,
      `- **Documentation status:** ${c.docStatus}`,
      has(c.version) && `- **Version:** ${c.version}`,
      c.tags.some(has) && `- **Tags:** ${c.tags.filter(has).join(', ')}`,
      `- **Schema version:** ${c.schemaVersion}`,
      `- **Updated:** ${c.updatedAt}`,
    ].filter(Boolean).join('\n'),
  )

  if (prefs.includeCompleteness) {
    const comp = completeness(c)
    const issues = validate(c)
    const n = (l: string) => issues.filter((i) => i.level === l).length
    push(
      `## Documentation completeness\n\n${comp.provided} of ${comp.total} sections provided · ${comp.notProvided} not provided · ${comp.unknown} unknown · ${comp.notApplicable} not applicable.\n\n` +
        `Checks: ${n('error')} errors · ${n('warning')} warnings · ${n('suggestion')} suggestions. ` +
        `_This is a count of documented sections. It does not indicate accessibility compliance or production readiness._`,
    )
  }

  const section = (key: SectionKey, title: string, body: () => string) => {
    const status = sectionStatus(c, key)
    if (status !== 'provided') {
      if (prefs.showGaps) push(`## ${title}\n\n${GAP[status]}`)
      return
    }
    push(`## ${title}\n\n${body()}`)
  }

  section('purpose', 'Purpose', () => {
    const p = c.purpose
    let s = gfield('Problem', p.problem) + gfield('Primary purpose', p.primaryPurpose) + gfield('Intended users', p.intendedUsers)
    if (p.whenToUse.some(has)) s += `### When to use\n\n${list(p.whenToUse)}\n\n`
    if (p.whenNotToUse.some(has)) s += `### When not to use\n\n${list(p.whenNotToUse)}\n\n`
    return s
  })

  section('anatomy', 'Anatomy', () =>
    c.anatomy.filter((a) => has(a.name)).map((a) =>
      `- **${a.name}**${a.optional !== 'unknown' ? ` _(${a.optional})_` : ''}${has(a.description) ? ` — ${a.description.trim().replace(/\n+/g, ' ')}` : ''}`,
    ).join('\n'))

  section('variants', 'Variants', () =>
    c.variants.filter((v) => has(v.name)).map((v) => {
      let s = `### ${v.name}\n\n`
      s += has(v.description) ? `${v.description.trim()}\n\n` : ''
      s += field('Intended usage', v.intendedUsage)
      if (v.tokens.some(has)) s += `**Tokens:** ${v.tokens.filter(has).map((t) => `\`${t}\``).join(', ')}\n\n`
      for (const kv of v.customProperties.filter((k) => has(k.key))) s += `- **${kv.key}:** ${kv.value}\n`
      return s
    }).join('\n'))

  section('properties', 'Properties', () => {
    const rows = c.properties.filter((p) => has(p.name))
    const head = '| Name | Type | Required | Default | Allowed values | Description | Validation | Example |\n| --- | --- | --- | --- | --- | --- | --- | --- |'
    const body = rows.map((p) =>
      `| \`${esc(p.name)}\` | ${esc(p.type === 'custom' && has(p.customType) ? p.customType : p.type)} | ${p.required === 'unknown' ? '—' : p.required} | ${has(p.defaultValue) ? `\`${esc(p.defaultValue)}\`` : '—'} | ${p.allowedValues.some(has) ? p.allowedValues.filter(has).map((v) => `\`${esc(v)}\``).join(', ') : '—'} | ${esc(p.description) || '—'} | ${esc(p.validation) || '—'} | ${has(p.example) ? `\`${esc(p.example)}\`` : '—'} |`,
    ).join('\n')
    return `${head}\n${body}`
  })

  section('states', 'States', () =>
    c.states.filter((s) => has(s.name)).map((s) => {
      let t = `### ${s.name}\n\n`
      t += field('Trigger', s.trigger) + field('Visual behaviour', s.visual) + field('Interaction behaviour', s.interaction) + field('Accessibility', s.accessibility)
      if (s.tokens.some(has)) t += `**Tokens:** ${s.tokens.filter(has).map((x) => `\`${x}\``).join(', ')}\n\n`
      return t
    }).join('\n'))

  section('behaviour', 'Behaviour', () => {
    const b = c.behaviour
    return gfield('User interactions', b.userInteractions) + gfield('Keyboard interactions', b.keyboard) + gfield('Mouse interactions', b.mouse) +
      gfield('Touch interactions', b.touch) + gfield('Events', b.events) + gfield('Validation', b.validation) + gfield('Loading behaviour', b.loading) +
      gfield('Error handling', b.errorHandling) + gfield('Empty behaviour', b.empty) + gfield('Form integration', b.formIntegration) + gfield('Other', b.other)
  })

  section('accessibility', 'Accessibility', () => {
    const a = c.accessibility
    return gfield('Semantic element', a.semanticElement) + gfield('Accessible name', a.accessibleName) + gfield('Accessible description', a.accessibleDescription) +
      gfield('Keyboard navigation', a.keyboardNavigation) + gfield('Focus management', a.focusManagement) + gfield('Screen-reader behaviour', a.screenReader) +
      gfield('ARIA attributes', a.aria) + gfield('Contrast considerations', a.contrast) + gfield('Reduced motion', a.reducedMotion) + gfield('Error announcements', a.errorAnnouncements) +
      '_Documented by the author. Completing these fields does not certify WCAG conformance._\n'
  })

  section('usage', 'Usage guidelines', () => {
    const u = c.usage
    let s = gfield('Recommended usage', u.recommended) + gfield('Incorrect usage', u.incorrect)
    if (u.dos.some(has)) s += `### Do\n\n${list(u.dos)}\n\n`
    if (u.donts.some(has)) s += `### Don't\n\n${list(u.donts)}\n\n`
    return s + gfield('Content guidelines', u.content) + gfield('Design consistency rules', u.consistency)
  })

  section('responsive', 'Responsive behaviour', () => {
    const r = c.responsive
    let s = gfield('Desktop', r.desktop) + gfield('Tablet', r.tablet) + gfield('Mobile', r.mobile)
    const bps = r.breakpoints.filter((b) => has(b.name) || has(b.value))
    if (bps.length) s += `### Breakpoints\n\n${bps.map((b) => `- **${b.name || 'Unnamed'}**${has(b.value) ? ` (${b.value})` : ''}${has(b.changes) ? ` — ${b.changes.trim().replace(/\n+/g, ' ')}` : ''}`).join('\n')}\n\n`
    return s + gfield('Layout changes', r.layoutChanges) + gfield('Visibility changes', r.visibilityChanges) + gfield('Touch considerations', r.touch)
  })

  section('tokens', 'Design tokens', () => {
    let s = ''
    for (const g of TOKEN_GROUPS) if (c.tokens[g].some(has)) s += `### ${g[0].toUpperCase() + g.slice(1)}\n\n${c.tokens[g].filter(has).map((t) => `- \`${t}\``).join('\n')}\n\n`
    const custom = c.tokens.custom.filter((t) => has(t.name))
    if (custom.length) s += `### Other\n\n${custom.map((t) => `- \`${t.name}\`${has(t.group) ? ` (${t.group})` : ''}`).join('\n')}\n\n`
    return s
  })

  section('implementation', 'Implementation notes', () => {
    const i = c.implementation
    let s = i.framework !== 'unspecified' ? field('Framework', i.framework) : ''
    s += field('Component implementation notes', i.notes)
    if (i.apiReferences.some(has)) s += `### API references\n\n${list(i.apiReferences)}\n\n`
    if (i.dependencies.some(has)) s += `### Dependencies\n\n${list(i.dependencies)}\n\n`
    s += field('Developer notes', i.developerNotes)
    const rel = c.relationships.filter((r) => has(r.target))
    if (rel.length) s += `### Related components\n\n${rel.map((r) => `- **${r.target}**${has(r.type) ? ` (${r.type})` : ''}${has(r.note) ? ` — ${r.note}` : ''}`).join('\n')}\n\n`
    return s
  })

  const examples = c.codeExamples.filter((e) => has(e.code))
  if (examples.length) {
    push('## Examples\n\n' + examples.map((e) => {
      const fence = e.code.includes('```') ? '~~~~' : '```'
      return `### ${e.title || 'Example'}\n\n${has(e.description) ? e.description.trim() + '\n\n' : ''}${fence}${e.language}\n${e.code.replace(/\n+$/, '')}\n${fence}\n`
    }).join('\n'))
  }

  if (c.attachments.length) {
    push('## Screenshots\n\n' + c.attachments.map((a) =>
      `- \`${a.id}\` — **${a.caption || a.fileName}**${has(a.description) ? `: ${a.description.trim().replace(/\n+/g, ' ')}` : ''} _(${a.mimeType}; visual reference only, image not embedded)_`,
    ).join('\n'))
  }

  const notes = c.importedNotes.filter((n) => !n.resolved)
  if (notes.length) {
    push('## Imported notes (unresolved)\n\n' + notes.map((n) => `### ${n.title || 'Note'}\n\n_Origin: ${n.origin || 'import'}_\n\n${n.content}\n`).join('\n'))
  }

  const custom = c.custom.filter((k) => has(k.key))
  if (custom.length) push('## Custom properties\n\n' + custom.map((k) => `- **${k.key}:** ${k.value}`).join('\n'))

  return out.join('\n')
}

export function exportAs(c: Component, format: ExportFormat, prefs: ExportPrefs = defaultExportPrefs): string {
  return format === 'json' ? toJSON(c) : format === 'yaml' ? toYAML(c) : toMarkdown(c, prefs)
}

export function fileNameFor(c: Component, format: ExportFormat): string {
  return `${c.id || 'component'}.${FORMAT_META[format].ext}`
}

export function download(fileName: string, content: string | Blob, mime = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback for non-secure contexts
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand?.('copy') ?? false
    ta.remove()
    return ok
  }
}

export const sectionTitle = (k: SectionKey) => SECTION_LABELS[k]
