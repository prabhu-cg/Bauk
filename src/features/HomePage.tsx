import { Link } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { Progress } from '@/components/Progress'
import { DocStatusBadge } from '@/components/ui/badges'
import { Icon } from '@/components/ui/icons'
import { templates } from '@/schema/templates'
import { completeness } from '@/schema/component'
import { validate } from '@/schema/validate'
import { nextUp } from './nextUp'

export function HomePage() {
  const { components, ready } = useLibrary()
  const drafts = components.filter((c) => c.docStatus === 'draft').length
  const latest = components[0]
  const rest = components.slice(1, 6)
  const lc = latest ? completeness(latest) : null
  const lnext = latest ? nextUp(latest) : null
  const lerrors = latest ? validate(latest).filter((i) => i.level === 'error').length : 0

  if (ready && components.length === 0) {
    return (
      <>
        <PageHeader title="Document your first component" lead="Pick a starting point. You fill in what is true about the component; Bauk keeps track of what is still missing and exports the result." />
        <ul className="m-0 mb-10 grid list-none gap-4 p-0 md:grid-cols-3">
          <li className="sheet flex flex-col gap-3 p-6">
            <Icon name="layers" className="text-ochre" />
            <h2 className="!text-[20px]">Start from a template</h2>
            <p className="m-0 flex-1 text-muted">Button, Text Input, Tabs and 12 more. Templates suggest part and state names only. You write the rest.</p>
            <Link to="/app/create" className="btn btn-primary self-start">Choose a template</Link>
          </li>
          <li className="sheet flex flex-col gap-3 p-6">
            <Icon name="file" className="text-ochre" />
            <h2 className="!text-[20px]">Start blank</h2>
            <p className="m-0 flex-1 text-muted">An empty component. Add only the parts, variants and states it really has.</p>
            <Link to="/app/create?template=blank" className="btn btn-outline self-start">Blank component</Link>
          </li>
          <li className="sheet flex flex-col gap-3 p-6">
            <Icon name="upload" className="text-ochre" />
            <h2 className="!text-[20px]">Import what you have</h2>
            <p className="m-0 flex-1 text-muted">Markdown, JSON or YAML. You preview what Bauk understood before anything is saved.</p>
            <Link to="/app/import" className="btn btn-outline self-start">Import documentation</Link>
          </li>
        </ul>
        <h2 className="mb-3 !text-[18px]">How it works</h2>
        <ol className="m-0 grid list-none gap-4 p-0 text-muted sm:grid-cols-3">
          <li><strong className="text-foreground">Document.</strong> Work through the guided sections in any order. Skip what does not apply.</li>
          <li><strong className="text-foreground">Check.</strong> See errors, warnings and gaps. Mark things unknown or not applicable instead of guessing.</li>
          <li><strong className="text-foreground">Export.</strong> Copy or download Markdown, JSON or YAML for developers and agents.</li>
        </ol>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Welcome back" lead="Pick up where you left off, or start something new."
        actions={<><Link to="/app/import" className="btn btn-ghost"><Icon name="upload" size={16} />Import</Link><Link to="/app/create" className="btn btn-outline"><Icon name="plus" size={16} />Create component</Link></>} />

      {latest && lc && (
        <section aria-labelledby="continue-h" className="sheet mb-8 p-6 sm:p-8">
          <h2 id="continue-h" className="sr-only">Continue where you left off</h2>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="!text-[28px] !leading-[35px]">{latest.name || 'Untitled component'}</h2>
              <p className="t-caption tnum m-0 mt-1 text-muted">Edited {new Date(latest.updatedAt).toLocaleString()} · <DocStatusBadge status={latest.docStatus} /></p>
            </div>
            <Link to={lnext ? `/app/components/${latest.id}/edit/${lnext.key}` : `/app/components/${latest.id}/preview`} className="btn btn-primary">
              {lnext ? `Continue with ${lnext.label}` : 'Open document'}<Icon name="chevron" size={16} />
            </Link>
          </div>
          <div className="mt-5 max-w-xl">
            <Progress value={lc.provided} max={lc.total} label={`${latest.name} sections provided`} />
            <p className="t-caption tnum mt-2 mb-0 text-muted">
              {lc.provided} of {lc.total} sections provided{lerrors ? ` · ${lerrors} error${lerrors > 1 ? 's' : ''} to fix` : ''}
              {lnext ? ` · next: ${lnext.label}` : ' · every section accounted for'}
            </p>
          </div>
        </section>
      )}

      <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="recent-h">
          <div className="mb-3 flex items-baseline justify-between"><h2 id="recent-h" className="!text-[20px]">Recent components</h2><Link to="/app/components" className="t-caption">All {components.length}</Link></div>
          {rest.length === 0 ? <p className="text-muted">This is your only component so far.</p> : (
            <ul className="sheet m-0 list-none divide-y divide-[var(--border)] !p-0">
              {rest.map((c) => {
                const comp = completeness(c)
                return (
                  <li key={c.id}>
                    <Link to={`/app/components/${c.id}/preview`} className="flex items-center gap-4 px-5 no-underline hover:bg-secondary row-pad first:rounded-t-[20px] last:rounded-b-[20px]">
                      <div className="min-w-0 flex-1">
                        <p className="t-title m-0 truncate">{c.name || 'Untitled component'}</p>
                        <p className="t-caption tnum m-0 text-muted">{comp.provided} of {comp.total} sections</p>
                      </div>
                      <div className="hidden w-24 sm:block"><Progress value={comp.provided} max={comp.total} label={`${c.name} progress`} /></div>
                      <DocStatusBadge status={c.docStatus} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="t-caption tnum mt-4 mb-0 text-muted"><span data-testid="count-components">{ready ? components.length : '–'}</span> component{components.length === 1 ? '' : 's'} · <span data-testid="count-drafts">{ready ? drafts : '–'}</span> draft{drafts === 1 ? '' : 's'}</p>
        </section>

        <section aria-labelledby="tpl-h">
          <div className="mb-3 flex items-baseline justify-between"><h2 id="tpl-h" className="!text-[20px]">Start from a template</h2><Link to="/app/templates" className="t-caption">Browse all</Link></div>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {templates.slice(0, 8).map((t) => (<li key={t.id}><Link to={`/app/create?template=${t.id}`} className="btn btn-outline btn-sm">{t.name}</Link></li>))}
            <li><Link to="/app/create?template=blank" className="btn btn-ghost btn-sm">Blank…</Link></li>
          </ul>
          <p className="hint mt-3">Templates only suggest names. You decide what each component actually does.</p>
        </section>
      </div>
    </>
  )
}
