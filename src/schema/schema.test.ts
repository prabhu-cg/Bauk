import { describe, expect, it } from 'vitest'
import { completeness, newComponent, sectionStatus, SCHEMA_VERSION } from './component'
import { migrateComponent, SchemaVersionError } from './migrate'
import { createFromTemplate, templates } from './templates'
import { validate } from './validate'

describe('canonical schema', () => {
  it('a new component has no assumed content', () => {
    const c = newComponent({ id: 'x' })
    expect(c.schemaVersion).toBe(SCHEMA_VERSION)
    expect(completeness(c).provided).toBe(0)
    expect(c.docStatus).toBe('draft')
  })

  it('distinguishes provided / not-provided / unknown / not-applicable', () => {
    const c = newComponent({ id: 'x' })
    expect(sectionStatus(c, 'states')).toBe('not-provided')
    c.sectionStatus.states = 'unknown'
    expect(sectionStatus(c, 'states')).toBe('unknown')
    c.sectionStatus.states = 'not-applicable'
    expect(sectionStatus(c, 'states')).toBe('not-applicable')
    c.states.push({ id: 's', name: 'Hover', trigger: '', visual: '', interaction: '', accessibility: '', tokens: [] })
    expect(sectionStatus(c, 'states')).toBe('provided')
  })

  it('preserves unknown custom keys (passthrough)', () => {
    const c = migrateComponent({ id: 'x', createdAt: 'a', updatedAt: 'a', futureField: { a: 1 } }) as Record<string, unknown>
    expect(c.futureField).toEqual({ a: 1 })
  })

  it('rejects records from a newer schema instead of corrupting them', () => {
    expect(() => migrateComponent({ id: 'x', schemaVersion: '9.0.0' })).toThrow(SchemaVersionError)
  })
})

describe('templates', () => {
  it('only suggest names; never descriptions or behaviours', () => {
    for (const t of templates) {
      const c = createFromTemplate(t.id)
      expect(c.anatomy.every((a) => a.description === '')).toBe(true)
      expect(c.states.every((s) => !s.trigger && !s.visual && !s.interaction && !s.accessibility)).toBe(true)
      expect(c.properties.every((p) => !p.description && !p.defaultValue && p.allowedValues.length === 0)).toBe(true)
      expect(c.accessibility.semanticElement).toBe('')
    }
  })
  it('provides all 15 required templates', () => { expect(templates).toHaveLength(15) })
  it('blank template is empty and ids stay unique', () => {
    const c = createFromTemplate('blank', ['untitled-component'])
    expect(c.anatomy).toHaveLength(0)
    expect(c.id).toBe('untitled-component-2')
  })
})

describe('validation', () => {
  const base = () => newComponent({ id: 'btn', name: 'Btn' })
  const codes = (c = base()) => validate(c).map((i) => i.code)

  it('flags missing name as error', () => {
    expect(validate(newComponent({ id: 'x' })).some((i) => i.code === 'name.missing' && i.level === 'error')).toBe(true)
  })
  it('flags duplicate property names and invalid enums', () => {
    const c = base()
    const p = { id: '1', name: 'size', type: 'enum' as const, customType: '', description: '', required: 'unknown' as const, defaultValue: 'xl', allowedValues: ['s', 'm', 's'], validation: '', example: '' }
    c.properties.push(p, { ...p, id: '2' })
    const k = codes(c)
    expect(k).toContain('property.duplicate')
    expect(k).toContain('enum.duplicate')
    expect(k).toContain('enum.default')
  })
  it('flags enum with no allowed values and bad boolean/number defaults', () => {
    const c = base()
    const p = { id: '1', name: 'a', type: 'enum' as const, customType: '', description: 'd', required: 'optional' as const, defaultValue: '', allowedValues: [], validation: '', example: '' }
    c.properties.push(p, { ...p, id: '2', name: 'b', type: 'boolean', defaultValue: 'yes' }, { ...p, id: '3', name: 'c', type: 'number', defaultValue: 'abc' })
    const k = codes(c)
    expect(k).toContain('enum.empty'); expect(k).toContain('boolean.value'); expect(k).toContain('number.value')
  })
  it('flags invalid screenshot references and unknown related components', () => {
    const c = base()
    c.description = 'See [[screenshot:nope]]'
    c.relationships.push({ id: 'r', type: '', target: 'ghost', note: '' })
    const k = validate(c, { knownIds: ['btn'] }).map((i) => i.code)
    expect(k).toContain('ref.screenshot'); expect(k).toContain('relationship.unresolved')
  })
  it('flags unresolved TODO placeholders', () => { const c = base(); c.implementation.notes = 'TODO: write'; expect(codes(c)).toContain('placeholder') })
  it('reports accessibility documentation gaps without claiming compliance', () => {
    const c = base(); c.accessibility.contrast = 'ok'
    const k = codes(c)
    expect(k).toContain('a11y.semantic'); expect(k).toContain('a11y.keyboard')
    expect(JSON.stringify(validate(c)).toLowerCase()).not.toMatch(/certified|compliant|production-ready/)
  })
  it('never treats a fully filled form as certified', () => {
    expect(validate(base()).every((i) => ['error', 'warning', 'suggestion'].includes(i.level))).toBe(true)
  })
})
