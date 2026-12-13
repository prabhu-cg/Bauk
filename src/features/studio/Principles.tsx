import { useState } from 'react'
import { useLibrary } from '@/app/store'
import { Icon } from '@/components/ui/icons'
import { SelectField, TextArea, TextField } from '@/components/ui/fields'
import { ConfirmDialog } from '@/components/ui/overlays'
import { uid } from '@/schema/component'
import { PRINCIPLE_CATEGORIES, principleCategoryLabel, type Principle, type Project } from '@/schema/project'
import { Panel } from './shared'
import type { Edit } from './useProjectDraft'

export function Principles({ project, edit }: { project: Project; edit: Edit }) {
  const { components, save, toast } = useLibrary()
  const [del, setDel] = useState<Principle | null>(null)
  const usedBy = (id: string) => components.filter((c) => c.principleIds.includes(id))
  const add = (category: string) => edit((p) => { p.principles.push({ id: uid('pr'), category, title: '', statement: '', rationale: '' }) })
  const set = (id: string, fn: (p: Principle) => void) => edit((p) => { const x = p.principles.find((y) => y.id === id); if (x) fn(x) })

  async function remove() {
    if (!del) return
    // Unlink first so no component is left pointing at a principle that no longer exists.
    for (const c of usedBy(del.id)) await save({ ...c, principleIds: c.principleIds.filter((i) => i !== del.id) })
    edit((p) => { p.principles = p.principles.filter((x) => x.id !== del.id) })
    toast('Principle deleted.')
    setDel(null)
  }

  const extra = [...new Set(project.principles.map((p) => p.category).filter((c) => !PRINCIPLE_CATEGORIES.some((x) => x.id === c)))]
  return (
    <div className="flex flex-col gap-6">
      <p className="m-0 max-w-2xl text-muted">Shared principles are written once and reused. Open a component’s Identity section to choose the ones it follows; they then appear in its exported documentation.</p>
      {[...PRINCIPLE_CATEGORIES.map((c) => ({ id: c.id as string, label: c.label })), ...extra.map((c) => ({ id: c, label: principleCategoryLabel(c) }))].map((cat) => {
        const items = project.principles.filter((p) => p.category === cat.id)
        return (
          <Panel key={cat.id} title={cat.label} actions={<button type="button" className="btn btn-outline btn-sm" onClick={() => add(cat.id)}><Icon name="plus" size={14} />Add principle</button>}>
            {items.length === 0 ? <p className="hint !mt-0">No {cat.label.toLowerCase()} principles yet.</p> : (
              <ul className="m-0 flex list-none flex-col gap-4 p-0">
                {items.map((p) => {
                  const n = usedBy(p.id).length
                  return (
                    <li key={p.id} className="border-b hair pb-4 last:border-0 last:pb-0">
                      <div className="grid gap-3">
                        <TextField label="Principle" value={p.title} onChange={(e) => set(p.id, (x) => { x.title = e.target.value })} placeholder="A short name, e.g. Flat surfaces" />
                        <TextArea label="Statement" rows={2} value={p.statement} onChange={(e) => set(p.id, (x) => { x.statement = e.target.value })} hint="What to do, in one or two sentences." />
                        <TextArea label="Why (optional)" rows={2} value={p.rationale} onChange={(e) => set(p.id, (x) => { x.rationale = e.target.value })} />
                        <div className="flex flex-wrap items-end justify-between gap-3">
                          <div className="w-56"><SelectField label="Category" value={p.category} onChange={(e) => set(p.id, (x) => { x.category = e.target.value })}>
                            {PRINCIPLE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                            {extra.map((c) => <option key={c} value={c}>{c}</option>)}
                          </SelectField></div>
                          <div className="flex items-center gap-3">
                            <span className="t-caption text-muted">{n === 0 ? 'Not used by any component yet' : `Used by ${n} component${n === 1 ? '' : 's'}`}</span>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDel(p)} aria-label={`Delete principle ${p.title || ''}`}><Icon name="trash" size={15} />Delete</button>
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
        )
      })}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} title={`Delete “${del?.title || 'this principle'}”?`}
        description={del && usedBy(del.id).length ? `${usedBy(del.id).length} component${usedBy(del.id).length === 1 ? '' : 's'} follow it and will be unlinked from it.` : 'No component follows it.'} />
    </div>
  )
}
