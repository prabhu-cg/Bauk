import { describe, expect, it } from 'vitest'
import * as yaml from 'js-yaml'
import { createFromTemplate } from '@/schema/templates'
import { newComponent, uid, type Component } from '@/schema/component'
import { toJSON, toMarkdown, toYAML } from './export'
import { detectFormat, parseImport } from './import'

function rich(): Component {
  const c = createFromTemplate('button')
  c.name = 'Button'; c.description = 'Triggers an action.'; c.version = '1.2.0'; c.tags = ['actions', 'core']
  c.purpose.problem = 'Users need to act.'; c.purpose.whenToUse = ['Primary action']; c.purpose.whenNotToUse = ['Navigation']
  c.anatomy[0].description = 'Outer box'
  c.variants[0].description = 'Main call to action'; c.variants[0].tokens = ['color.action.primary']
  c.properties[1].allowedValues = ['primary', 'secondary']; c.properties[1].description = 'Visual style'
  c.states[1].trigger = 'Pointer over'; c.states[1].visual = 'Darker fill'
  c.behaviour.keyboard = 'Enter and Space activate'
  c.accessibility.semanticElement = '<button>'
  c.usage.dos = ['Use verbs']; c.usage.donts = ['Use vague labels']
  c.responsive.desktop = 'Inline'; c.responsive.breakpoints.push({ id: uid('bp'), name: 'Narrow', value: '< 600px', changes: 'Full width' })
  c.tokens.color = ['color.bg']; c.tokens.custom.push({ id: uid('tk'), group: 'z', name: 'z.modal' })
  c.implementation.framework = 'react'; c.implementation.notes = 'Wraps native button'
  c.codeExamples.push({ id: uid('ex'), title: 'Basic', language: 'tsx', description: '', code: '<Button>Save</Button>' })
  c.sectionStatus.tokens = undefined as never; delete c.sectionStatus.tokens
  c.sectionStatus.usage = undefined as never; delete c.sectionStatus.usage
  return c
}

describe('exports derive from the canonical schema', () => {
  it('JSON and YAML are equivalent and contain the full schema', () => {
    const c = rich()
    const j = JSON.parse(toJSON(c)); const y = yaml.load(toYAML(c)) as Record<string, unknown>
    expect(j.schemaVersion).toBe(c.schemaVersion)
    expect(y).toEqual(j)
    expect(j.completeness.total).toBeGreaterThan(0)
    for (const k of ['purpose', 'anatomy', 'variants', 'properties', 'states', 'behaviour', 'accessibility', 'usage', 'responsive', 'tokens', 'implementation', 'codeExamples', 'relationships', 'attachments', 'source', 'createdAt', 'updatedAt']) expect(j).toHaveProperty(k)
  })
  it('Markdown makes gaps explicit instead of omitting them', () => {
    const md = toMarkdown(newComponent({ id: 'x', name: 'X' }))
    expect(md).toContain('_Not provided._')
    expect(toMarkdown(newComponent({ id: 'x', name: 'X' }), { showGaps: false, includeCompleteness: false, defaultFormat: 'markdown' })).not.toContain('Not provided')
  })
  it('Markdown states empty fields inside a documented section', () => {
    const c = newComponent({ id: 'x', name: 'X' }); c.accessibility.semanticElement = 'button'
    const md = toMarkdown(c)
    expect(md).toContain('**Semantic element:** button')
    expect(md).toContain('**Accessible name:** _Not provided._')
    expect(toMarkdown(c, { showGaps: false, includeCompleteness: false, defaultFormat: 'markdown' })).not.toContain('Accessible name')
  })
  it('Markdown never claims certification', () => {
    expect(toMarkdown(rich()).toLowerCase()).toContain('does not certify')
  })
})

describe('import', () => {
  it('detects formats', () => {
    expect(detectFormat('a.md', '')).toBe('markdown'); expect(detectFormat('a.yml', '')).toBe('yaml'); expect(detectFormat('x', '{"a":1}')).toBe('json')
  })

  it('JSON round trip is lossless', () => {
    const c = rich()
    const r = parseImport('button.json', toJSON(c))
    expect(r.errors).toEqual([])
    const out = r.items[0].component
    expect(out.name).toBe('Button'); expect(out.purpose).toEqual(c.purpose); expect(out.properties).toEqual(c.properties)
    expect(out.states).toEqual(c.states); expect(out.codeExamples).toEqual(c.codeExamples)
    expect(r.items[0].unmapped).toHaveLength(0)
    expect(r.items[0].ignored.join()).toContain('completeness')
  })

  it('YAML round trip is lossless', () => {
    const c = rich()
    const r = parseImport('button.yaml', toYAML(c))
    expect(r.errors).toEqual([])
    expect(r.items[0].component.variants).toEqual(c.variants)
  })

  it('Markdown round trip preserves structured content', () => {
    const c = rich()
    const r = parseImport('button.md', toMarkdown(c))
    expect(r.errors).toEqual([])
    const o = r.items[0].component
    expect(o.name).toBe('Button'); expect(o.id).toBe('button'); expect(o.description).toBe('Triggers an action.')
    expect(o.version).toBe('1.2.0'); expect(o.tags).toEqual(['actions', 'core'])
    expect(o.purpose.problem).toBe('Users need to act.'); expect(o.purpose.whenToUse).toEqual(['Primary action'])
    expect(o.anatomy.map((a) => a.name)).toEqual(c.anatomy.map((a) => a.name)); expect(o.anatomy[0].description).toBe('Outer box')
    expect(o.variants[0]).toMatchObject({ name: 'Primary', description: 'Main call to action', tokens: ['color.action.primary'] })
    expect(o.properties.find((p) => p.name === 'variant')).toMatchObject({ allowedValues: ['primary', 'secondary'], description: 'Visual style' })
    expect(o.states.find((s) => s.name === 'Hover')).toMatchObject({ trigger: 'Pointer over', visual: 'Darker fill' })
    expect(o.behaviour.keyboard).toBe('Enter and Space activate')
    expect(o.accessibility.semanticElement).toBe('<button>')
    expect(o.usage.dos).toEqual(['Use verbs']); expect(o.usage.donts).toEqual(['Use vague labels'])
    expect(o.responsive.breakpoints[0]).toMatchObject({ name: 'Narrow', value: '< 600px', changes: 'Full width' })
    expect(o.tokens.color).toEqual(['color.bg']); expect(o.tokens.custom[0]).toMatchObject({ name: 'z.modal', group: 'z' })
    expect(o.implementation.framework).toBe('react')
    expect(o.codeExamples[0]).toMatchObject({ title: 'Basic', language: 'tsx', code: '<Button>Save</Button>' })
    expect(r.items[0].unmapped).toEqual([])
  })

  it('Markdown round trip keeps explicit unknown / not-applicable', () => {
    const c = newComponent({ id: 'x', name: 'X' }); c.sectionStatus.states = 'unknown'; c.sectionStatus.tokens = 'not-applicable'
    const o = parseImport('x.md', toMarkdown(c)).items[0].component
    expect(o.sectionStatus.states).toBe('unknown'); expect(o.sectionStatus.tokens).toBe('not-applicable')
  })

  it('never silently discards unsupported markdown', () => {
    const md = `# Chip\n\nIntro text.\n\n## Design rationale\n\nWe chose rounded corners.\n\n## Purpose\n\n**Problem:** Filtering.\n\n**Mystery field:** keep me\n\n## Properties\n\n| Name | Type | Notes |\n| --- | --- | --- |\n| size | string | internal only |\n`
    const r = parseImport('chip.md', md).items[0]
    const all = JSON.stringify(r.component.importedNotes)
    expect(all).toContain('We chose rounded corners'); expect(all).toContain('keep me'); expect(all).toContain('internal only')
    expect(r.component.purpose.problem).toBe('Filtering.')
    expect(r.component.properties[0].name).toBe('size')
    expect(r.unmapped.length).toBeGreaterThanOrEqual(3)
  })

  it('preserves unknown JSON keys and maps loose descriptors', () => {
    const r = parseImport('x.json', JSON.stringify({ title: 'Badge', props: { tone: { type: 'string', enum: ['a', 'b'], description: 'Colour' } }, owner: 'team-x', designNotes: { a: 1 } })).items[0]
    expect(r.component.name).toBe('Badge')
    expect(r.component.properties[0]).toMatchObject({ name: 'tone', type: 'enum', allowedValues: ['a', 'b'] })
    const notes = JSON.stringify(r.component.importedNotes)
    expect(notes).toContain('team-x'); expect(notes).toContain('designNotes')
  })

  it('falls back to a note when a known key has the wrong shape', () => {
    const r = parseImport('x.json', JSON.stringify({ name: 'X', states: 'not-a-list-of-objects-but-string' })).items[0]
    expect(r.component.importedNotes.length).toBeGreaterThan(0)
  })

  it('reports parse errors and refuses newer schemas', () => {
    expect(parseImport('x.json', '{bad').errors[0]).toMatch(/parse/i)
    expect(parseImport('x.json', JSON.stringify({ schemaVersion: '9.9.0', name: 'X' })).errors[0]).toMatch(/newer/)
    expect(parseImport('x.md', '  ').errors).toHaveLength(1)
  })

  it('imports multiple components from an array', () => {
    expect(parseImport('x.json', JSON.stringify([{ name: 'A' }, { name: 'B' }])).items).toHaveLength(2)
  })
})
