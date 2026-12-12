import { Link } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { DocStatusBadge } from '@/components/ui/badges'
import { Icon } from '@/components/ui/icons'
import { templates } from '@/schema/templates'
import { completeness } from '@/schema/component'

export function HomePage() {
  const { components, ready } = useLibrary()
  const drafts = components.filter((c) => c.docStatus === 'draft').length
  const recent = components.slice(0, 5)

  return (
    <>
      <PageHeader
        title="Welcome to Bauk"
        lead="Document your components once, then export structured instructions that developers and AI coding agents can rely on. Everything stays in this browser."
        actions={<>
          <Link to="/import" className="btn btn-outline"><Icon name="upload" size={16} />Import documentation</Link>
          <Link to="/create" className="btn btn-primary"><Icon name="plus" size={16} />Create component</Link>
        </>}
      />

      <section aria-label="Summary" className="mb-10 grid grid-cols-2 gap-4 sm:max-w-md">
        <div className="card !p-5"><p className="t-label m-0 text-muted">Components</p><p className="tnum m-0 font-display text-[28px] leading-[35px] text-foreground" data-testid="count-components">{ready ? components.length : '–'}</p></div>
        <div className="card !p-5"><p className="t-label m-0 text-muted">Drafts</p><p className="tnum m-0 font-display text-[28px] leading-[35px] text-foreground" data-testid="count-drafts">{ready ? drafts : '–'}</p></div>
      </section>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="recent-h">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="recent-h">Recently edited</h2>
            {components.length > 5 && <Link to="/components" className="t-caption">View all</Link>}
          </div>
          {ready && recent.length === 0 ? (
            <div className="card text-center">
              <p className="t-title m-0">No components yet</p>
              <p className="mx-auto mt-1 max-w-sm text-muted">Start from a template, create a blank component, or import Markdown, JSON or YAML you already have.</p>
              <div className="mt-4 flex justify-center gap-2">
                <Link to="/create" className="btn btn-primary btn-sm">Create component</Link>
                <Link to="/import" className="btn btn-outline btn-sm">Import</Link>
              </div>
            </div>
          ) : (
            <ul className="card m-0 list-none divide-y divide-[var(--border)] !p-0">
              {recent.map((c) => {
                const comp = completeness(c)
                return (
                  <li key={c.id}>
                    <Link to={`/components/${c.id}`} className="flex items-center gap-3 px-5 no-underline hover:bg-secondary row-pad first:rounded-t-[20px] last:rounded-b-[20px]">
                      <div className="min-w-0 flex-1">
                        <p className="t-title m-0 truncate">{c.name || 'Untitled component'}</p>
                        <p className="t-caption m-0 text-muted tnum">Edited {new Date(c.updatedAt).toLocaleString()} · {comp.provided} of {comp.total} sections</p>
                      </div>
                      <DocStatusBadge status={c.docStatus} />
                      <Icon name="chevron" size={16} className="text-muted" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="tpl-h">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="tpl-h">Start from a template</h2>
            <Link to="/templates" className="t-caption">Browse all</Link>
          </div>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {templates.slice(0, 8).map((t) => (
              <li key={t.id}><Link to={`/create?template=${t.id}`} className="btn btn-outline btn-sm">{t.name}</Link></li>
            ))}
            <li><Link to="/create?template=blank" className="btn btn-ghost btn-sm">Blank…</Link></li>
          </ul>
          <p className="hint mt-3">Templates only suggest names. You decide what each component actually does.</p>
        </section>
      </div>
    </>
  )
}
