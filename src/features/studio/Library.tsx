import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { Icon } from '@/components/ui/icons'
import { SelectField, TextField } from '@/components/ui/fields'
import { RELATIONSHIP_TYPES, uid } from '@/schema/component'
import { brokenEdges, categoriesOf, dependencyList, edgesOf } from '@/schema/relations'
import { Panel } from './shared'

const typeLabel = (t: string) => RELATIONSHIP_TYPES.find((r) => r.id === t)?.label ?? (t || 'Related')

export function Library() {
  const { components, save, renameCategory, toast } = useLibrary()
  const name = (id: string) => components.find((c) => c.id === id)?.name || id
  const categories = categoriesOf(components)
  const uncategorised = components.filter((c) => !c.category.trim()).length
  const edges = useMemo(() => edgesOf(components), [components])
  const broken = useMemo(() => brokenEdges(components), [components])
  const deps = useMemo(() => dependencyList(components).filter((r) => r.dependsOn.length || r.usedBy.length || r.belongsTo.length || r.members.length || r.related.length), [components])
  const [catEdit, setCatEdit] = useState<Record<string, string>>({})
  const [form, setForm] = useState({ from: '', type: 'related-to', to: '', note: '' })

  async function link() {
    const src = components.find((c) => c.id === form.from)
    if (!src || !form.to || form.from === form.to) return
    if (src.relationships.some((r) => r.target === form.to && r.type === form.type)) return toast('That link already exists.', 'info')
    try { await save({ ...src, relationships: [...src.relationships, { id: uid('re'), type: form.type, target: form.to, note: form.note.trim() }] }); setForm({ ...form, to: '', note: '' }); toast('Components linked.') } catch (e) { toast((e as Error).message, 'error') }
  }
  async function unlink(from: string, relId: string) {
    const src = components.find((c) => c.id === from)
    if (src) try { await save({ ...src, relationships: src.relationships.filter((r) => r.id !== relId) }) } catch (e) { toast((e as Error).message, 'error') }
  }

  if (components.length === 0) return (
    <Panel title="Component library"><p className="m-0 text-muted">This project has no components yet. <Link to="/app/create">Create one</Link> or <Link to="/app/import">import documentation</Link>, then organise them here.</p></Panel>
  )

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Categories" description="A category is set on each component (Identity section). Renaming one here moves all of its components.">
        <ul className="m-0 flex list-none flex-col p-0">
          {categories.map((cat) => (
            <li key={cat} className="flex flex-wrap items-end gap-3 border-b hair py-3">
              <div className="min-w-[10rem] flex-1">
                <TextField label={`${components.filter((c) => c.category.trim() === cat).length} component${components.filter((c) => c.category.trim() === cat).length === 1 ? '' : 's'}`}
                  value={catEdit[cat] ?? cat} onChange={(e) => setCatEdit({ ...catEdit, [cat]: e.target.value })} />
              </div>
              <button type="button" className="btn btn-outline btn-sm" disabled={(catEdit[cat] ?? cat).trim() === cat}
                onClick={async () => { await renameCategory(cat, catEdit[cat]); setCatEdit((s) => { const n = { ...s }; delete n[cat]; return n }); toast('Category renamed.') }}>Rename</button>
            </li>
          ))}
          {categories.length === 0 && <li className="hint !mt-0">No categories yet. Set one in a component’s Identity section.</li>}
        </ul>
        {uncategorised > 0 && <p className="hint">{uncategorised} component{uncategorised === 1 ? ' has' : 's have'} no category.</p>}
      </Panel>

      <Panel title="Link components" description="Record how components relate. Only components in this project can be chosen, so a link can never point at nothing.">
        <form className="grid items-end gap-3 md:grid-cols-[1fr_11rem_1fr]" onSubmit={(e) => { e.preventDefault(); void link() }}>
          <SelectField label="Component" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })}>
            <option value="">Choose…</option>{components.map((c) => <option key={c.id} value={c.id}>{c.name || c.id}</option>)}
          </SelectField>
          <SelectField label="Relationship" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {RELATIONSHIP_TYPES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </SelectField>
          <SelectField label="Other component" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })}>
            <option value="">Choose…</option>{components.filter((c) => c.id !== form.from).map((c) => <option key={c.id} value={c.id}>{c.name || c.id}</option>)}
          </SelectField>
          <div className="md:col-span-2"><TextField label="Note (optional)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
          <button type="submit" className="btn btn-primary" disabled={!form.from || !form.to}>Link components</button>
        </form>
        <p className="hint">{RELATIONSHIP_TYPES.find((r) => r.id === form.type)?.hint}</p>
      </Panel>

      {broken.length > 0 && (
        <div className="alert alert-danger" role="alert"><Icon name="alert" className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1"><strong>{broken.length} broken link{broken.length === 1 ? '' : 's'}.</strong> These point at components that are not in this project and will block a clean export.
            <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
              {broken.map((b) => (
                <li key={b.relId} className="flex flex-wrap items-center gap-2"><span>{name(b.from)} → <code>{b.to}</code></span>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => void unlink(b.from, b.relId)}>Remove link</button></li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <Panel title="Dependency list" description="Each component with what it depends on, what depends on it, and what it is grouped with.">
        {deps.length === 0 ? <p className="hint !mt-0">No components are linked yet.</p> : (
          <div className="overflow-x-auto"><table className="data">
            <caption className="sr-only">Component relationships</caption>
            <thead><tr><th scope="col">Component</th><th scope="col">Depends on</th><th scope="col">Used by</th><th scope="col">Group</th><th scope="col">Related</th></tr></thead>
            <tbody>
              {deps.map((r) => {
                const cell = (ids: string[]) => ids.length ? ids.map((i, k) => <span key={i}>{k > 0 && ', '}<Link to={`/app/components/${i}/preview`}>{name(i)}</Link></span>) : <span className="text-muted">—</span>
                return (<tr key={r.id}>
                  <td><Link to={`/app/components/${r.id}/preview`} className="t-title no-underline hover:underline">{name(r.id)}</Link></td>
                  <td>{cell(r.dependsOn)}</td><td>{cell(r.usedBy)}</td>
                  <td>{r.belongsTo.length ? <>Belongs to {cell(r.belongsTo)}</> : r.members.length ? <>Contains {cell(r.members)}</> : <span className="text-muted">—</span>}</td>
                  <td>{cell(r.related)}</td>
                </tr>)
              })}
            </tbody>
          </table></div>
        )}
      </Panel>

      <Panel title="All links" description={`${edges.length} link${edges.length === 1 ? '' : 's'}.`}>
        {edges.length === 0 ? <p className="hint !mt-0">None yet.</p> : (
          <ul className="m-0 flex list-none flex-col p-0">
            {edges.map((e) => (
              <li key={e.relId} className="flex flex-wrap items-center gap-2 border-b hair py-2">
                <span className="min-w-0 flex-1"><strong className="text-foreground">{name(e.from)}</strong> <span className="badge badge-neutral mx-1">{typeLabel(e.type)}</span> <strong className="text-foreground">{name(e.to)}</strong>{e.note && <span className="t-caption ml-2 text-muted">{e.note}</span>}</span>
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => void unlink(e.from, e.relId)} aria-label={`Remove link from ${name(e.from)} to ${name(e.to)}`}><Icon name="trash" size={14} />Remove</button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
