import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { SAMPLE_COMPONENTS } from '@/samples/samples'
import { toJSON, toMarkdown, toYAML } from './export'
import { newProject } from '@/schema/project'
import { buildPackage } from '@/package/build'
import { createPackageZip } from '@/package/zip'
import { findConflicts, planBulkImport, resolveBulkImport, summarize } from './bulk'

const [button, input, tabs] = SAMPLE_COMPONENTS
const file = (name: string, content: string | Blob) => new File([content], name)
const zipOf = async (files: Record<string, string>) => { const z = new JSZip(); for (const [k, v] of Object.entries(files)) z.file(k, v); return z.generateAsync({ type: 'blob' }) }
const ids = (p: Awaited<ReturnType<typeof planBulkImport>>) => p.entries.filter((e) => e.status === 'ready').map((e) => e.item!.component.id)

describe('bulk import: files', () => {
  it('reads JSON, YAML and Markdown files together', async () => {
    const plan = await planBulkImport([file('button.json', toJSON(button)), file('text-input.yaml', toYAML(input)), file('tabs.md', toMarkdown(tabs))])
    expect(plan.entries).toHaveLength(3)
    expect(plan.entries.every((e) => e.status === 'ready')).toBe(true)
    expect(ids(plan)).toEqual(expect.arrayContaining(['button', 'text-input']))
    expect(plan.entries[2].item!.component.name).toBe('Tabs')
  })

  it('reports invalid records without stopping the rest', async () => {
    const plan = await planBulkImport([file('ok.json', toJSON(button)), file('broken.json', '{ nope'), file('empty.md', ''), file('image.png', 'x'), file('newer.json', JSON.stringify({ ...JSON.parse(toJSON(input)), schemaVersion: '9.0.0' }))])
    expect(plan.entries.filter((e) => e.status === 'ready')).toHaveLength(1)
    const bad = plan.entries.filter((e) => e.status === 'invalid')
    expect(bad.length).toBe(3)
    expect(bad.find((e) => e.source === 'newer.json')!.error).toMatch(/newer/)
    expect(plan.notes.join(' ')).toMatch(/image\.png/)
    expect(summarize(plan, []).invalid).toBe(3)
  })

  it('flags records that need review and lists unsupported information', async () => {
    const md = '# Gizmo\n\nSome intro.\n\n## Wibble\n\nSomething Bauk has no field for.\n\n## Purpose\n\nProblem: it gizmos.\n'
    const plan = await planBulkImport([file('gizmo.md', md), file('button.json', toJSON(button))])
    const g = plan.entries[0]
    expect(g.review.length + g.unsupported.length).toBeGreaterThan(0)
    expect(summarize(plan, []).needsReview + summarize(plan, []).withUnsupported).toBeGreaterThan(0)
  })
})

describe('bulk import: ZIP packages', () => {
  it('reads a v1.0-style backup (components/<id>.json)', async () => {
    const z = await zipOf({ 'manifest.json': JSON.stringify({ format: 'bauk-backup', backupVersion: 1 }), 'components/button.json': toJSON({ ...button, schemaVersion: '1.0.0' } as never), 'components/tabs.json': toJSON(tabs), 'attachments/x__y.png': 'bin' })
    const plan = await planBulkImport([file('backup.zip', z)])
    expect(ids(plan).sort()).toEqual(['button', 'tabs'])
    expect(plan.entries.find((e) => e.item!.component.id === 'button')!.item!.component.schemaVersion).toBe('1.1.0')
  })

  it('reads a v1.1 multi-project backup', async () => {
    const z = await zipOf({ 'manifest.json': JSON.stringify({ format: 'bauk-backup', backupVersion: 2 }), 'projects/a/project.json': '{}', 'projects/a/components/button.json': toJSON(button), 'projects/b/components/tabs.json': toJSON(tabs) })
    expect(ids(await planBulkImport([file('b.zip', z)])).sort()).toEqual(['button', 'tabs'])
  })

  it('reads an older per-component package, one format per component', async () => {
    const z = await zipOf({ 'button/button.json': toJSON(button), 'button/button.md': toMarkdown(button), 'button/button.yaml': toYAML(button), 'tabs/tabs.md': toMarkdown(tabs), 'tabs/screenshots/a.png': 'bin' })
    const plan = await planBulkImport([file('docs.zip', z)])
    expect(plan.entries).toHaveLength(2)
    expect(plan.entries.find((e) => e.source.includes('button'))!.source).toContain('button.json')
  })

  it('reads a v1.1 design-system package (Markdown, or canonical JSON for the Complete profile)', async () => {
    const project = newProject({ id: 'm', name: 'Meadow' })
    const general = buildPackage({ project, components: SAMPLE_COMPONENTS, profile: 'general-ai', now: new Date(0) })
    const p1 = await planBulkImport([file('ds.zip', await createPackageZip(general))])
    expect(ids(p1).sort()).toEqual(['button', 'tabs', 'text-input'])
    expect(p1.entries.every((e) => e.source.endsWith('.md'))).toBe(true)
    expect(p1.notes.join(' ')).not.toMatch(/skipped/)
    const complete = buildPackage({ project, components: SAMPLE_COMPONENTS, profile: 'complete', now: new Date(0) })
    const p2 = await planBulkImport([file('ds.zip', await createPackageZip(complete))])
    expect(p2.entries.every((e) => e.source.endsWith('.json'))).toBe(true)
    const back = p2.entries.find((e) => e.item!.component.id === 'text-input')!.item!.component
    expect(back.properties.map((p) => p.name)).toEqual(button.id ? input.properties.map((p) => p.name) : [])
    expect(back.accessibility.semanticElement).toBe(input.accessibility.semanticElement)
  })

  it('skips package files in an unknown ZIP and reports unreadable archives', async () => {
    const z = await zipOf({ 'README.md': '# hi', 'AGENTS.md': '# a', 'stuff/button.json': toJSON(button) })
    const plan = await planBulkImport([file('x.zip', z), file('bad.zip', 'not a zip')])
    expect(ids(plan)).toEqual(['button'])
    expect(plan.notes.join('\n')).toMatch(/README\.md/)
    expect(plan.notes.join('\n')).toMatch(/bad\.zip: could not be read/)
  })
})

describe('bulk import: resolving duplicates', () => {
  it('detects duplicates against the project and within the batch', async () => {
    const plan = await planBulkImport([file('a.json', toJSON(button)), file('b.json', toJSON(button)), file('c.json', toJSON(tabs))])
    const c = findConflicts(plan.entries, ['tabs'])
    expect([...c.values()].sort()).toEqual(['batch', 'existing'])
    expect(summarize(plan, ['tabs']).duplicates).toBe(2)
  })

  it('skip, replace and keep-both do what they say, and never overwrite silently', async () => {
    const plan = await planBulkImport([file('a.json', toJSON(button)), file('b.json', toJSON(button)), file('c.json', toJSON(tabs))])
    const all = new Set(plan.entries.map((e) => e.key))
    // default: keep both
    const d = resolveBulkImport(plan.entries, all, {}, ['tabs'])
    expect(d.components.map((c) => c.id)).toEqual(['button', 'button-2', 'tabs-2'])
    expect(d.replaced).toEqual([])
    // skip + replace
    const r = resolveBulkImport(plan.entries, all, { [plan.entries[1].key]: 'skip', [plan.entries[2].key]: 'replace' }, ['tabs'])
    expect(r.components.map((c) => c.id)).toEqual(['button', 'tabs'])
    expect(r.replaced).toEqual(['tabs'])
    expect(r.skipped).toBe(1)
    // unselected entries are not imported
    expect(resolveBulkImport(plan.entries, new Set([plan.entries[0].key]), {}, []).components).toHaveLength(1)
  })

  it('numbers renamed copies past IDs that are already taken', async () => {
    const plan = await planBulkImport([file('a.json', toJSON(button))])
    const r = resolveBulkImport(plan.entries, new Set([plan.entries[0].key]), {}, ['button', 'button-2'])
    expect(r.components[0].id).toBe('button-3')
    expect(r.renamed).toEqual([{ from: 'button', to: 'button-3' }])
  })
})
