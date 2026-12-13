import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { DocStatusBadge } from '@/components/ui/badges'
import { ConfirmDialog, Menu } from '@/components/ui/overlays'
import { Icon } from '@/components/ui/icons'
import { Progress } from '@/components/Progress'
import { SelectField, TextField } from '@/components/ui/fields'
import { completeness, DOC_STATUSES, type Component } from '@/schema/component'
import { categoriesOf, tagsOf } from '@/schema/relations'
import { RenameDrawer } from './RenameDrawer'
import { downloadComponent } from './exportActions'

export function ComponentsPage() {
  const { components, ready, remove, duplicate, toast, prefs, project } = useLibrary()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [tag, setTag] = useState('')
  const [del, setDel] = useState<Component | null>(null)
  const [ren, setRen] = useState<Component | null>(null)

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return components.filter((c) =>
      (!status || c.docStatus === status) &&
      (!category || (category === '__none' ? !c.category.trim() : c.category.trim() === category)) &&
      (!tag || c.tags.map((t) => t.trim()).includes(tag)) &&
      (!needle || [c.name, c.id, c.category, ...c.tags].join(' ').toLowerCase().includes(needle)))
  }, [components, q, status, category, tag])
  const categories = useMemo(() => categoriesOf(components), [components])
  const tags = useMemo(() => tagsOf(components), [components])

  async function doDelete() {
    if (!del) return
    try { await remove(del.id); toast(`Deleted “${del.name || del.id}”.`) } catch (e) { toast((e as Error).message, 'error') }
    setDel(null)
  }

  return (
    <>
      <PageHeader title="Components" lead={`${components.length} component${components.length === 1 ? '' : 's'} in ${project.name}, stored in this browser.`}
        actions={<Link to="/app/create" className="btn btn-primary"><Icon name="plus" size={16} />Create component</Link>} />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[14rem] flex-1 sm:max-w-sm"><TextField label="Search" type="search" placeholder="Name, ID, category or tag" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="w-44">
          <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {DOC_STATUSES.map((s) => <option key={s} value={s}>{s.replace('-', ' ')}</option>)}
          </SelectField>
        </div>
        <div className="w-44">
          <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            {components.some((c) => !c.category.trim()) && <option value="__none">No category</option>}
          </SelectField>
        </div>
        {tags.length > 0 && (
          <div className="w-44">
            <SelectField label="Tag" value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">All tags</option>
              {tags.map((t) => <option key={t} value={t}>{t}</option>)}
            </SelectField>
          </div>
        )}
        {(q || status || category || tag) && <button type="button" className="btn btn-ghost btn-sm mb-0.5" onClick={() => { setQ(''); setStatus(''); setCategory(''); setTag('') }}>Clear filters</button>}
      </div>

      {ready && components.length === 0 ? (
        <div className="sheet p-10 text-center">
          <p className="t-title m-0">Nothing here yet</p>
          <p className="mt-1 text-muted">Create your first component or import existing documentation.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Link to="/app/create" className="btn btn-primary btn-sm">Create component</Link>
            <Link to="/app/import" className="btn btn-outline btn-sm">Import</Link>
          </div>
        </div>
      ) : (
        <div className="sheet overflow-x-auto !p-0">
          <table className="data">
            <caption className="sr-only">Components</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Sections</th><th scope="col">Updated</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((c) => {
                const comp = completeness(c)
                return (
                  <tr key={c.id}>
                    <td>
                      <Link to={`/app/components/${c.id}/preview`} className="t-title no-underline hover:underline">{c.name || 'Untitled component'}</Link>
                      <div className="t-caption text-muted"><code>{c.id}</code>{c.tags.filter(Boolean).length > 0 && <span className="ml-2">{c.tags.filter(Boolean).slice(0, 3).join(' · ')}</span>}</div>
                    </td>
                    <td>{c.category || <span className="text-muted">—</span>}</td>
                    <td><DocStatusBadge status={c.docStatus} /></td>
                    <td className="tnum whitespace-nowrap"><div className="flex items-center gap-2"><div className="w-16"><Progress value={comp.provided} max={comp.total} label={`${c.name || c.id} sections provided`} /></div><span>{comp.provided}/{comp.total}</span></div></td>
                    <td className="tnum t-caption whitespace-nowrap text-muted">{new Date(c.updatedAt).toLocaleDateString()}</td>
                    <td className="text-right">
                      <Menu label={`Actions for ${c.name || c.id}`} items={[
                        { label: 'Open', icon: 'file', onSelect: () => nav(`/app/components/${c.id}/preview`) },
                        { label: 'Edit', icon: 'edit', onSelect: () => nav(`/app/components/${c.id}/edit/identity`) },
                        { label: 'Rename…', icon: 'edit', onSelect: () => setRen(c) },
                        { label: 'Duplicate', icon: 'copy', onSelect: async () => { try { const d = await duplicate(c.id); if (d) toast(`Duplicated as “${d.name}”.`) } catch (e) { toast((e as Error).message, 'error') } } },
                        { label: `Download ${prefs.export.defaultFormat === 'markdown' ? 'Markdown' : prefs.export.defaultFormat.toUpperCase()}`, icon: 'download', onSelect: () => downloadComponent(c, prefs.export.defaultFormat, prefs.export) },
                        'separator',
                        { label: 'Delete…', icon: 'trash', danger: true, onSelect: () => setDel(c) },
                      ]} />
                    </td>
                  </tr>
                )
              })}
              {ready && rows.length === 0 && <tr><td colSpan={6} className="text-center text-muted">No components match your filters.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={doDelete} title={`Delete “${del?.name || del?.id}”?`}
        description="This permanently removes the component and its screenshots from this browser. Export a backup first if you might need it." />
      <RenameDrawer component={ren} onClose={() => setRen(null)} />
    </>
  )
}
