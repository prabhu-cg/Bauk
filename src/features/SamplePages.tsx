import { useMemo } from 'react'
import { Link, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { Progress } from '@/components/Progress'
import { DocStatusBadge } from '@/components/ui/badges'
import { Icon } from '@/components/ui/icons'
import { completeness } from '@/schema/component'
import { validate } from '@/schema/validate'
import { getSample, SAMPLE_COMPONENTS, SAMPLE_PROJECT } from '@/samples/samples'
import * as db from '@/storage/db'
import { DocView } from './DocView'
import { ChecksView, ExportPanel } from './ComponentWorkspace'
import { NotFound } from './NotFound'

const ReadOnlyBadge = () => <span className="badge badge-neutral"><Icon name="file" size={12} />Read-only sample</span>

export function SamplesPage() {
  return (
    <>
      <PageHeader title={SAMPLE_PROJECT.name} lead={SAMPLE_PROJECT.summary} actions={<ReadOnlyBadge />} />
      <div className="grid gap-4 md:grid-cols-3">
        {SAMPLE_COMPONENTS.map((c) => {
          const comp = completeness(c)
          return (
            <Link key={c.id} to={`/app/samples/${c.id}/preview`} className="card flex flex-col gap-3 no-underline hover:bg-secondary">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-display">{c.name}</h2><DocStatusBadge status={c.docStatus} />
              </div>
              <p className="m-0 text-ink">{c.description}</p>
              <div className="mt-auto">
                <p className="t-caption tnum m-0 mb-1.5 text-muted">{c.category} · {comp.provided} of {comp.total} sections provided</p>
                <Progress value={comp.provided} max={comp.total} label={`${c.name} sections provided`} />
              </div>
            </Link>
          )
        })}
      </div>
      <p className="hint mt-6 max-w-2xl">These components are written by hand for a fictional design system. They are not stored in your browser and cannot be edited. Open one, then copy it into your own components to experiment.</p>
    </>
  )
}

export function SampleWorkspace() {
  const { id = '', '*': rest = '' } = useParams()
  const nav = useNavigate()
  const { components, refresh, toast, project } = useLibrary()
  const c = getSample(id)
  const issues = useMemo(() => (c ? validate(c, { knownIds: SAMPLE_COMPONENTS.map((x) => x.id) }) : []), [c])
  if (!c) return <NotFound />
  const view = rest.split('/')[0]
  const base = `/app/samples/${c.id}`
  if (!['preview', 'checks', 'export'].includes(view)) return <Navigate to={`${base}/preview`} replace />
  const counts = { error: issues.filter((i) => i.level === 'error').length, warning: issues.filter((i) => i.level === 'warning').length, suggestion: issues.filter((i) => i.level === 'suggestion').length }
  const tabCls = ({ isActive }: { isActive: boolean }) => `ws-tab ${isActive ? 'is-active' : ''}`

  async function copy() {
    try {
      const { copy: dup } = db.duplicateOf(c!, components.map((x) => x.id))
      dup.name = c!.name
      if (!components.some((x) => x.id === c!.id)) dup.id = c!.id // keep the sample's own ID when it is free
      dup.source = { ...dup.source, kind: 'template', template: `sample:${c!.id}` }
      await db.putComponent(dup, project.id)
      await refresh()
      toast(`Copied “${c!.name}” to your components.`)
      nav(`/app/components/${dup.id}/preview`)
    } catch (e) { toast((e as Error).message, 'error') }
  }

  return (
    <>
      <nav aria-label="Breadcrumb" className="t-caption mb-2"><Link to="/app/samples" className="text-muted no-underline hover:text-foreground">← {SAMPLE_PROJECT.name}</Link></nav>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate">{c.name}</h1>
          <p className="t-caption m-0 mt-1 flex flex-wrap items-center gap-2 text-muted"><ReadOnlyBadge /><DocStatusBadge status={c.docStatus} /><code>{c.id}</code><span>· {c.category}</span></p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={copy}><Icon name="copy" size={15} />Copy to my components</button>
      </header>
      <nav aria-label="Sample views" className="relative mb-6 flex gap-1 overflow-x-auto border-b hair no-print">
        <NavLink to={`${base}/preview`} className={tabCls}>Preview</NavLink>
        <NavLink to={`${base}/checks`} className={tabCls}>Checks <span className="tnum t-label ml-1 rounded-full bg-secondary px-1.5">{issues.length}</span></NavLink>
        <NavLink to={`${base}/export`} className={tabCls}>Export</NavLink>
      </nav>
      {view === 'preview' && <DocView c={c} />}
      {view === 'checks' && <ChecksView readOnly c={c} issues={issues} counts={counts} base={base} />}
      {view === 'export' && <ExportPanel c={c} onBeforeExport={async () => {}} />}
    </>
  )
}
