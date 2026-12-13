import { describe, expect, it } from 'vitest'
import { newComponent, uid, type Component } from './component'
import { brokenEdges, categoriesOf, dependencyList, rewriteReferences, tagsOf } from './relations'

const comp = (id: string, rel: Array<[string, string]> = [], extra: Partial<Component> = {}) =>
  newComponent({ id, name: id, relationships: rel.map(([type, target]) => ({ id: uid('re'), type, target, note: '' })), ...extra })

describe('relationships', () => {
  const list = [comp('text-input', [['belongs-to', 'form-controls']]), comp('form-controls'), comp('select', [['related-to', 'text-input']]),
    comp('button', [['used-within', 'dialog']]), comp('dialog'), comp('icon-button'), comp('tooltip', [['pairs-with', 'icon-button']]), comp('card', [['uses', 'button'], ['uses', 'ghost']])]
  const row = (id: string) => dependencyList(list).find((r) => r.id === id)!

  it('reads links in both directions', () => {
    expect(row('text-input').belongsTo).toEqual(['form-controls'])
    expect(row('form-controls').members).toEqual(['text-input'])
    expect(row('select').related).toEqual(['text-input'])
    expect(row('text-input').related).toEqual(['select'])
    expect(row('dialog').dependsOn).toEqual(['button'])
    expect(row('tooltip').related).toEqual(['icon-button'])
    expect(row('icon-button').related).toEqual(['tooltip'])
    expect(row('card').dependsOn).toEqual(['button'])
    expect(row('button').usedBy).toEqual(['dialog', 'card'])
  })

  it('finds references to components that do not exist', () => {
    expect(brokenEdges(list).map((e) => `${e.from}->${e.to}`)).toEqual(['card->ghost'])
  })

  it('rewrites or removes references when a component is renamed or deleted', () => {
    const renamed = rewriteReferences(list, 'button', 'btn')
    expect(renamed.map((c) => c.id)).toEqual(['card'])
    expect(renamed[0].relationships.map((r) => r.target)).toEqual(['btn', 'ghost'])
    const removed = rewriteReferences(list, 'button')
    expect(removed[0].relationships.map((r) => r.target)).toEqual(['ghost'])
    expect(rewriteReferences(list, 'select')).toEqual([])
  })

  it('lists categories and tags without duplicates', () => {
    const l = [comp('a', [], { category: 'Forms', tags: ['x', 'y'] }), comp('b', [], { category: ' Forms ', tags: ['y'] }), comp('c', [], { category: '' })]
    expect(categoriesOf(l)).toEqual(['Forms'])
    expect(tagsOf(l)).toEqual(['x', 'y'])
  })
})
