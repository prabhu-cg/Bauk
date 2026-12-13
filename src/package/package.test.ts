import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import * as yaml from 'js-yaml'
import { newComponent, uid, type Component } from '@/schema/component'
import { newProject, type Project } from '@/schema/project'
import { SAMPLE_COMPONENTS } from '@/samples/samples'
import { buildPackage } from './build'
import { createPackageZip } from './zip'
import { relLink, resolveLink, pathProblem, fileSlug } from './paths'

const NOW = new Date('2026-02-03T04:05:06.000Z')

function fixture(): { project: Project; components: Component[] } {
  const components = structuredClone(SAMPLE_COMPONENTS)
  const [button, input, tabs] = components
  input.relationships = [{ id: uid('re'), type: 'belongs-to', target: 'tabs', note: 'grouped for the test' }]
  button.relationships = [{ id: uid('re'), type: 'used-within', target: 'text-input', note: '' }]
  const project = newProject({
    id: 'meadow', name: 'Meadow', description: 'A test design system.', version: '2.0.0', status: 'active', platform: 'web', framework: 'react',
    principles: [
      { id: 'p1', category: 'visual', title: 'Flat surfaces', statement: 'No gradients.', rationale: 'Consistency.' },
      { id: 'p2', category: 'accessibility', title: 'Keyboard first', statement: 'Everything works without a pointer.', rationale: '' },
      { id: 'p3', category: 'responsive', title: 'Mobile first', statement: 'Design the smallest layout first.', rationale: '' },
    ],
    instructions: [
      { id: 'i1', kind: 'general', title: 'Scope', body: 'Use the documented components only.', include: true },
      { id: 'i2', kind: 'prohibited', title: 'No div buttons', body: 'Never use a div as a button.', include: true },
      { id: 'i3', kind: 'coding', title: 'Hidden', body: 'Not included.', include: false },
    ],
    tokens: { guidance: 'Use tokens, never raw values.', entries: [{ id: 't1', group: 'color', name: 'color.action.primary', description: 'Primary action fill' }] },
  })
  button.principleIds = ['p1']
  void tabs
  return { project, components }
}

const paths = (p: ReturnType<typeof buildPackage>) => p.files.map((f) => f.path)
const file = (p: ReturnType<typeof buildPackage>, path: string) => p.files.find((f) => f.path === path)?.content ?? ''

describe('path helpers', () => {
  it('slugs, resolves and relates paths', () => {
    expect(fileSlug('Text Input/…')).toBe('text-input')
    expect(fileSlug('???')).toBe('component')
    expect(resolveLink('a/b/c.md', '../d.md')).toBe('a/d.md')
    expect(resolveLink('a.md', '../x.md')).toBeNull()
    expect(relLink('.agents/skills/design-system/SKILL.md', 'design-system/overview.md')).toBe('../../../design-system/overview.md')
    expect(relLink('AGENTS.md', 'design-system/components/b.md')).toBe('design-system/components/b.md')
    expect(pathProblem('../x')).toMatch(/escapes/)
    expect(pathProblem('/abs')).toMatch(/absolute/)
    expect(pathProblem('a/b.md')).toBeNull()
  })
})

describe('package generation', () => {
  it('coding-agent profile has the documented structure and no empty files', () => {
    const { project, components } = fixture()
    const pkg = buildPackage({ project, components, profile: 'coding-agent', now: NOW })
    expect(paths(pkg)).toEqual(expect.arrayContaining([
      'README.md', 'manifest.json', 'AGENTS.md', '.agents/skills/design-system/SKILL.md', 'design-system/overview.md', 'design-system/principles.md',
      'design-system/accessibility.md', 'design-system/implementation.md', 'design-system/tokens/README.md',
      'design-system/components/button.md', 'design-system/components/text-input.md', 'design-system/components/tabs.md',
    ]))
    expect(paths(pkg)).not.toContain('design-system/schemas/component.schema.json')
    for (const f of pkg.files) expect(f.content.trim().length, f.path).toBeGreaterThan(20)
    expect(pkg.counts.errors).toBe(0)
  })

  it('profiles include only the files that fit them', () => {
    const { project, components } = fixture()
    const general = buildPackage({ project, components, profile: 'general-ai', now: NOW })
    expect(paths(general)).not.toContain('AGENTS.md')
    expect(paths(general).some((p) => p.includes('SKILL.md'))).toBe(false)
    expect(paths(general)).not.toContain('design-system/implementation.md')
    const dev = buildPackage({ project, components, profile: 'developer-docs', now: NOW })
    expect(paths(dev)).toContain('design-system/schemas/component.schema.json')
    expect(paths(dev)).not.toContain('AGENTS.md')
    const complete = buildPackage({ project, components, profile: 'complete', now: NOW })
    expect(paths(complete)).toEqual(expect.arrayContaining(['AGENTS.md', 'design-system/schemas/component.schema.json', 'data/components/button.json']))
    expect(JSON.parse(file(complete, 'design-system/schemas/component.schema.json'))).toHaveProperty('properties.id')
    expect(JSON.parse(file(complete, 'data/components/button.json')).id).toBe('button')
  })

  it('AGENTS.md has the required sections, honours include flags, and omits what has no content', () => {
    const { project, components } = fixture()
    const md = file(buildPackage({ project, components, profile: 'coding-agent', now: NOW }), 'AGENTS.md')
    for (const h of ['# Meadow: agent instructions', '## Design-system overview', '## Design principles', '## Component discovery', '## Component selection rules', '## Accessibility requirements', '## Responsive requirements', '## Token usage rules', '## Prohibited implementation patterns', '## Documentation references']) expect(md).toContain(h)
    expect(md).toContain('Use the documented components only.')
    expect(md).toContain('Never use a div as a button.')
    expect(md).not.toContain('Not included.')
    expect(md).toContain('Flat surfaces')
    // accessibility / responsive principles live in their own sections, not duplicated under Design principles
    expect(md.split('## Design principles')[1].split('\n## ')[0]).not.toContain('Keyboard first')
    expect(md).toContain('Keyboard first')

    const bare = buildPackage({ project: newProject({ id: 'x', name: 'Bare' }), components: [SAMPLE_COMPONENTS[0]], profile: 'coding-agent', now: NOW })
    const bareMd = file(bare, 'AGENTS.md')
    for (const h of ['## Design principles', '## Responsive requirements', '## Token usage rules', '## Prohibited implementation patterns', '## Implementation conventions']) expect(bareMd, h).not.toContain(h)
    expect(bareMd).toContain('## Component discovery')
    // accessibility.md exists because the component documents accessibility, so the section only points to it
    expect(bareMd.split('## Accessibility requirements')[1].split('\n## ')[0].trim()).toBe('Per-component details: [accessibility.md](design-system/accessibility.md).')
    expect(bare.issues.some((i) => i.code === 'agent.thin')).toBe(true)
  })

  it('SKILL.md has valid front matter that matches its folder, and the required sections', () => {
    const { project, components } = fixture()
    const md = file(buildPackage({ project, components, profile: 'coding-agent', now: NOW }), '.agents/skills/design-system/SKILL.md')
    const m = /^---\n([\s\S]+?)\n---\n/.exec(md)!
    const fm = yaml.load(m[1]) as { name: string; description: string }
    expect(fm.name).toBe('design-system')
    expect(fm.description.length).toBeGreaterThan(20)
    expect(fm.description.length).toBeLessThanOrEqual(1024)
    for (const h of ['## Purpose', '## When to use this skill', '## Component discovery workflow', '## Component implementation guidance', '## Token usage guidance', '## Accessibility guidance', '## Responsive guidance', '## Validation checklist', '## References']) expect(md).toContain(h)
    expect(md).toContain('../../../design-system/overview.md')
  })

  it('README and manifest describe exactly what is in the package', () => {
    const { project, components } = fixture()
    const pkg = buildPackage({ project, components, profile: 'complete', now: NOW })
    const manifest = JSON.parse(file(pkg, 'manifest.json'))
    expect(manifest).toMatchObject({ format: 'bauk-design-system-package', baukVersion: '1.1.0', schemaVersion: '1.1.0', generatedAt: NOW.toISOString(), profile: { id: 'complete' }, designSystem: { name: 'Meadow', version: '2.0.0' } })
    expect(manifest.components.map((c: { id: string }) => c.id).sort()).toEqual(['button', 'tabs', 'text-input'])
    expect([...manifest.files].sort()).toEqual([...paths(pkg)].sort())
    for (const p of manifest.instructionFiles) expect(paths(pkg)).toContain(p)
    expect(manifest.instructionFiles).toEqual(expect.arrayContaining(['AGENTS.md', '.agents/skills/design-system/SKILL.md']))
    const readme = file(pkg, 'README.md')
    expect(readme).toContain('2026-02-03')
    expect(readme).toContain('Bauk has not verified')
    for (const p of paths(pkg).filter((x) => x.endsWith('.md') && x !== 'README.md' && !x.includes('components/'))) expect(readme).toContain(p)
  })

  it('component docs link to related components, list applied principles and carry their gaps', () => {
    const { project, components } = fixture()
    const pkg = buildPackage({ project, components, profile: 'coding-agent', now: NOW })
    expect(file(pkg, 'design-system/components/button.md')).toContain('[**text-input**](text-input.md)')
    expect(file(pkg, 'design-system/components/button.md')).toContain('## Design principles applied')
    expect(file(pkg, 'design-system/components/tabs.md')).toContain('_Unknown._')
    expect(file(pkg, 'design-system/overview.md')).toContain('is used within')
  })

  it('is deterministic', () => {
    const { project, components } = fixture()
    const a = buildPackage({ project, components, profile: 'complete', now: NOW })
    const b = buildPackage({ project: structuredClone(project), components: structuredClone(components), profile: 'complete', now: NOW })
    expect(a.files).toEqual(b.files)
  })

  it('leaves out components with no documentation instead of writing empty files', () => {
    const { project, components } = fixture()
    const empty = newComponent({ id: 'ghost', name: 'Ghost' })
    const pkg = buildPackage({ project, components: [...components, empty], profile: 'general-ai', now: NOW })
    expect(paths(pkg)).not.toContain('design-system/components/ghost.md')
    expect(pkg.excluded).toEqual(['ghost'])
    expect(pkg.issues.find((i) => i.code === 'doc.empty')?.level).toBe('warning')
  })

  it('zips every file under one root folder', async () => {
    const { project, components } = fixture()
    const pkg = buildPackage({ project, components, profile: 'coding-agent', now: NOW })
    const zip = await JSZip.loadAsync(await createPackageZip(pkg))
    const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir)
    expect(names.every((n) => n.startsWith('bauk-design-system/'))).toBe(true)
    expect(names).toContain('bauk-design-system/AGENTS.md')
    expect(names).toContain('bauk-design-system/.agents/skills/design-system/SKILL.md')
    expect(names.length).toBe(pkg.files.length)
    expect(await zip.file('bauk-design-system/manifest.json')!.async('string')).toContain('"bauk-design-system-package"')
  })
})

describe('package validation', () => {
  const codes = (p: ReturnType<typeof buildPackage>) => p.issues.map((i) => i.code)

  it('flags broken component references as errors', () => {
    const { project, components } = fixture()
    components[0].relationships.push({ id: uid('re'), type: 'uses', target: 'does-not-exist', note: '' })
    const pkg = buildPackage({ project, components, profile: 'coding-agent', now: NOW })
    const e = pkg.issues.find((i) => i.code === 'ref.broken')!
    expect(e.level).toBe('error')
    expect(e.message).toContain('does-not-exist')
    expect(pkg.counts.errors).toBeGreaterThan(0)
    expect(JSON.parse(file(pkg, 'manifest.json')).validation.status).toBe('has-errors')
  })

  it('flags principles that no longer exist', () => {
    const { project, components } = fixture()
    components[1].principleIds = ['gone']
    expect(codes(buildPackage({ project, components, profile: 'general-ai', now: NOW }))).toContain('ref.principle')
  })

  it('flags duplicate IDs regardless of case, and still never overwrites a file', () => {
    const { project, components } = fixture()
    components.push({ ...structuredClone(components[0]), id: 'Button' })
    const pkg = buildPackage({ project, components, profile: 'general-ai', now: NOW })
    expect(codes(pkg)).toContain('id.duplicate')
    expect(new Set(paths(pkg).map((p) => p.toLowerCase())).size).toBe(paths(pkg).length)
  })

  it('checks token references only against a catalogue, and says so when there is none', () => {
    const { project, components } = fixture()
    components[0].tokens.color = ['color.action.primary', 'color.nope']
    const pkg = buildPackage({ project, components, profile: 'coding-agent', now: NOW })
    const un = pkg.issues.filter((i) => i.code === 'token.unresolved')
    expect(un.some((i) => i.message.includes('color.nope'))).toBe(true)
    expect(un.some((i) => i.message.includes('color.action.primary'))).toBe(false)
    project.tokens.entries = []
    expect(codes(buildPackage({ project, components, profile: 'coding-agent', now: NOW }))).toContain('token.nocatalog')
  })

  it('flags newer schema versions and an empty package', () => {
    const { project, components } = fixture()
    components[0].schemaVersion = '9.0.0'
    expect(codes(buildPackage({ project, components, profile: 'general-ai', now: NOW }))).toContain('schema.newer')
    const none = buildPackage({ project, components: [], profile: 'coding-agent', now: NOW })
    expect(codes(none)).toEqual(expect.arrayContaining(['package.empty', 'file.required']))
  })

  it('reports documentation gaps as information, not errors', () => {
    const { project, components } = fixture()
    const pkg = buildPackage({ project, components, profile: 'general-ai', now: NOW })
    expect(pkg.issues.filter((i) => i.code === 'doc.gaps').every((i) => i.level === 'info')).toBe(true)
    expect(pkg.counts.errors).toBe(0)
  })

  it('finds broken internal links in generated files', async () => {
    const { validatePackage } = await import('./validate')
    const { project, components } = fixture()
    const pkg = buildPackage({ project, components, profile: 'general-ai', now: NOW })
    const bad = pkg.files.map((f) => (f.path === 'README.md' ? { ...f, content: f.content + '\n[x](design-system/missing.md) [y](../../out.md)\n' } : f))
    const issues = validatePackage({ project, components, included: components, excluded: [], profile: 'general-ai', files: bad })
    expect(issues.filter((i) => i.code === 'link.broken').length).toBe(2)
    expect(buildPackage({ project, components, profile: 'complete', now: NOW }).issues.some((i) => i.code === 'link.broken')).toBe(false)
  })

  it('rejects unsafe or colliding paths', async () => {
    const { validatePackage } = await import('./validate')
    const { project, components } = fixture()
    const base = { project, components, included: components, excluded: [], profile: 'general-ai' as const }
    const mk = (path: string) => ({ path, content: 'x'.repeat(30), kind: 'doc' as const, description: '' })
    const issues = validatePackage({ ...base, files: [mk('README.md'), mk('../evil.md'), mk('a/B.md'), mk('a/b.md')] })
    expect(issues.map((i) => i.code)).toEqual(expect.arrayContaining(['path.invalid', 'path.duplicate']))
  })
})
