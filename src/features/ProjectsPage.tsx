import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { Icon } from '@/components/ui/icons'
import { SelectField, TextArea, TextField } from '@/components/ui/fields'
import { ConfirmDialog, Drawer, Menu } from '@/components/ui/overlays'
import { PROJECT_STATUSES, type Project } from '@/schema/project'
import * as db from '@/storage/db'

type Mode = { kind: 'create' } | { kind: 'rename'; project: Project } | null

export function ProjectsPage() {
  const { projects, project: active, switchProject, createProject, updateProjectById, duplicateProject, archiveProject, deleteProject, toast } = useLibrary()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [mode, setMode] = useState<Mode>(null)
  // “New project…” in the sidebar switcher arrives here with ?new=1
  useEffect(() => { if (params.get('new')) { setMode({ kind: 'create' }); setParams({}, { replace: true }) } }, [params, setParams])
  const [del, setDel] = useState<Project | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [showArchived, setShowArchived] = useState(false)
  useEffect(() => { void Promise.all(projects.map(async (p) => [p.id, (await db.listComponents(p.id)).length] as const)).then((e) => setCounts(Object.fromEntries(e))) }, [projects])

  const live = projects.filter((p) => !p.archived), archived = projects.filter((p) => p.archived)
  const guard = async (fn: () => Promise<unknown>, ok?: string) => { try { await fn(); if (ok) toast(ok) } catch (e) { toast((e as Error).message, 'error') } }

  return (
    <>
      <PageHeader title="Manage projects" lead="Each project is a separate design system with its own components, principles and instructions. All of them stay in this browser."
        actions={<button type="button" className="btn btn-primary" onClick={() => setMode({ kind: 'create' })}><Icon name="plus" size={16} />New project</button>} />

      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 xl:grid-cols-3" aria-label="Projects">
        {live.map((p) => <ProjectCard key={p.id} p={p} active={p.id === active.id} count={counts[p.id]} onOpen={() => { switchProject(p.id); nav('/app/design-system/overview') }}
          onSwitch={() => { switchProject(p.id); nav('/app'); toast(`Switched to “${p.name}”.`) }} onRename={() => setMode({ kind: 'rename', project: p })}
          onDuplicate={() => guard(async () => { const c = await duplicateProject(p.id); switchProject(c.id); nav('/app') }, 'Project duplicated.')}
          onArchive={() => guard(() => archiveProject(p.id, true), `Archived “${p.name}”.`)} onDelete={() => setDel(p)} />)}
      </ul>

      {archived.length > 0 && (
        <section className="mt-10" aria-label="Archived projects">
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={showArchived} onClick={() => setShowArchived((s) => !s)}>
            <Icon name="chevron" size={14} className={showArchived ? 'rotate-90' : ''} />Archived ({archived.length})
          </button>
          {showArchived && (
            <ul className="m-0 mt-3 grid list-none gap-4 p-0 md:grid-cols-2 xl:grid-cols-3">
              {archived.map((p) => <ProjectCard key={p.id} p={p} active={false} count={counts[p.id]} onRename={() => setMode({ kind: 'rename', project: p })}
                onDuplicate={() => guard(async () => { const c = await duplicateProject(p.id); switchProject(c.id) }, 'Project duplicated.')}
                onArchive={() => guard(() => archiveProject(p.id, false), `Restored “${p.name}”.`)} onDelete={() => setDel(p)} />)}
            </ul>
          )}
        </section>
      )}

      <ProjectDrawer mode={mode} onClose={() => setMode(null)}
        onSubmit={async (v) => {
          if (mode?.kind === 'create') { const p = await createProject({ name: v.name, description: v.description, status: v.status }); switchProject(p.id); toast(`Created “${p.name}”.`); nav('/app/design-system/overview') }
          else if (mode?.kind === 'rename') { await updateProjectById(mode.project.id, (p) => { p.name = v.name; p.description = v.description; p.status = v.status }); toast('Project updated.') }
          setMode(null)
        }} />

      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete “${del?.name}”?`}
        description={`This permanently removes the project, its ${del ? counts[del.id] ?? 0 : 0} component${del && counts[del.id] === 1 ? '' : 's'}, principles, instructions and screenshots from this browser. Export a backup first if you might need it. Archiving keeps everything and hides the project.`}
        onConfirm={async () => { if (del) await guard(() => deleteProject(del.id), 'Project deleted.'); setDel(null) }} />
    </>
  )
}

function ProjectCard({ p, active, count, onOpen, onSwitch, onRename, onDuplicate, onArchive, onDelete }: {
  p: Project; active: boolean; count?: number; onOpen?: () => void; onSwitch?: () => void; onRename: () => void; onDuplicate: () => void; onArchive: () => void; onDelete: () => void
}) {
  return (
    <li className="card flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate !text-[20px]">{p.name}</h2>
          <p className="t-caption m-0 mt-1 flex flex-wrap items-center gap-2 text-muted">
            {active && <span className="badge badge-gold"><Icon name="check" size={12} />Active</span>}
            <span className="badge badge-neutral capitalize">{p.status}</span>
            {p.version && <span>v{p.version}</span>}
          </p>
        </div>
        <Menu label={`Actions for ${p.name}`} items={[
          { label: 'Edit details…', icon: 'edit', onSelect: onRename },
          { label: 'Duplicate', icon: 'copy', onSelect: onDuplicate },
          { label: p.archived ? 'Restore from archive' : 'Archive', icon: 'file', onSelect: onArchive },
          'separator',
          { label: 'Delete…', icon: 'trash', danger: true, onSelect: onDelete },
        ]} />
      </div>
      <p className="m-0 flex-1 text-ink">{p.description || <span className="text-muted">No description.</span>}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="t-caption tnum text-muted">{count ?? '…'} component{count === 1 ? '' : 's'} · {p.principles.length} principle{p.principles.length === 1 ? '' : 's'}</span>
        {!p.archived && (active
          ? <Link to="/app/design-system/overview" className="btn btn-outline btn-sm">Open Design System</Link>
          : <button type="button" className="btn btn-outline btn-sm" onClick={onSwitch ?? onOpen}>Switch to this project</button>)}
      </div>
    </li>
  )
}

function ProjectDrawer({ mode, onClose, onSubmit }: { mode: Mode; onClose: () => void; onSubmit: (v: { name: string; description: string; status: Project['status'] }) => Promise<void> }) {
  const [v, setV] = useState({ name: '', description: '', status: 'draft' as Project['status'] })
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (mode?.kind === 'rename') setV({ name: mode.project.name, description: mode.project.description, status: mode.project.status }); else if (mode) setV({ name: '', description: '', status: 'draft' }) }, [mode])
  const bad = !v.name.trim()
  return (
    <Drawer open={!!mode} onClose={onClose} narrow title={mode?.kind === 'rename' ? 'Edit project' : 'New project'}
      description={mode?.kind === 'rename' ? 'Rename it or change its description. Everything else is edited in Design System.' : 'A new, empty design system. You can fill in the rest later in Design System.'}
      footer={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" form="project-form" className="btn btn-primary" disabled={bad || busy}>{mode?.kind === 'rename' ? 'Save' : 'Create project'}</button>
      </>}>
      <form id="project-form" className="flex flex-col gap-4 p-6" onSubmit={async (e) => { e.preventDefault(); if (bad) return; setBusy(true); try { await onSubmit({ ...v, name: v.name.trim() }) } finally { setBusy(false) } }}>
        <TextField label="Project name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required autoFocus />
        <TextArea label="Description" rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
        <SelectField label="Status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as Project['status'] })}>
          {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </SelectField>
      </form>
    </Drawer>
  )
}
