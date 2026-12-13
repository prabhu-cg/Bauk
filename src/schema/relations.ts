import type { Component } from './component'

/** One link between two components, as written on the source component. */
export interface Edge { from: string; to: string; type: string; note: string; relId: string }

const has = (s: string) => s.trim() !== ''

export function edgesOf(components: Component[]): Edge[] {
  return components.flatMap((c) => c.relationships.filter((r) => has(r.target)).map((r) => ({ from: c.id, to: r.target, type: r.type.trim(), note: r.note.trim(), relId: r.id })))
}

/** Links whose target is not a component in this project. */
export function brokenEdges(components: Component[]): Edge[] {
  const ids = new Set(components.map((c) => c.id))
  return edgesOf(components).filter((e) => !ids.has(e.to))
}

export interface DependencyRow {
  id: string
  /** Components this one needs (it `uses` them, or they are used within it). */
  dependsOn: string[]
  /** Components that need this one. */
  usedBy: string[]
  /** Groups it belongs to, and members of the group it represents. */
  belongsTo: string[]
  members: string[]
  /** Symmetric links: related to, pairs with, and any free-text type. */
  related: string[]
}

/**
 * A plain dependency list, not a graph. Reads each link in both directions:
 *   A uses B          → A depends on B,  B is used by A
 *   A used-within B   → B depends on A,  A is used by B
 *   A belongs-to B    → A belongs to B,  B has member A
 *   anything else     → related, both ways
 * Links to components that do not exist are ignored here (see brokenEdges).
 */
export function dependencyList(components: Component[]): DependencyRow[] {
  const ids = new Set(components.map((c) => c.id))
  const rows = new Map<string, DependencyRow>(components.map((c) => [c.id, { id: c.id, dependsOn: [], usedBy: [], belongsTo: [], members: [], related: [] }]))
  const add = (id: string, key: keyof Omit<DependencyRow, 'id'>, other: string) => { const r = rows.get(id)!; if (!r[key].includes(other)) r[key].push(other) }
  for (const e of edgesOf(components)) {
    if (!ids.has(e.to) || e.to === e.from) continue
    switch (e.type) {
      case 'uses': add(e.from, 'dependsOn', e.to); add(e.to, 'usedBy', e.from); break
      case 'used-within': add(e.to, 'dependsOn', e.from); add(e.from, 'usedBy', e.to); break
      case 'belongs-to': add(e.from, 'belongsTo', e.to); add(e.to, 'members', e.from); break
      default: add(e.from, 'related', e.to); add(e.to, 'related', e.from)
    }
  }
  return [...rows.values()]
}

/** Return the components that change when `oldId` is renamed or removed (`newId` undefined = removed). */
export function rewriteReferences(components: Component[], oldId: string, newId?: string): Component[] {
  const out: Component[] = []
  for (const c of components) {
    if (c.id === oldId || !c.relationships.some((r) => r.target === oldId)) continue
    const next = structuredClone(c)
    next.relationships = newId ? next.relationships.map((r) => (r.target === oldId ? { ...r, target: newId } : r)) : next.relationships.filter((r) => r.target !== oldId)
    out.push(next)
  }
  return out
}

/** Distinct, sorted categories in use. */
export const categoriesOf = (components: Component[]) => [...new Set(components.map((c) => c.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))
export const tagsOf = (components: Component[]) => [...new Set(components.flatMap((c) => c.tags.map((t) => t.trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b))
