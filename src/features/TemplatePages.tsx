import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { blankTemplate, customTemplate, templates } from '@/schema/templates'
import { NewComponentDrawer } from './NewComponentDrawer'

function useTemplateParam() {
  const [sp, setSp] = useSearchParams()
  const t = sp.get('template')
  return [t, (v: string | null) => setSp(v ? { template: v } : {}, { replace: true })] as const
}

export function CreatePage() {
  const [tpl, setTpl] = useTemplateParam()
  return (
    <>
      <PageHeader title="Create component" lead="Choose a starting point. Templates suggest names for parts, states and properties; they are not specifications." />
      <h2 className="mb-3">Blank</h2>
      <ul className="m-0 mb-10 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
        {[blankTemplate, customTemplate].map((t) => (
          <li key={t.id}>
            <button type="button" className="card flex h-full w-full cursor-pointer flex-col items-start gap-1 text-left transition-colors hover:bg-secondary" onClick={() => setTpl(t.id)}>
              <span className="t-title">{t.name}</span><span className="text-muted">{t.summary}</span>
            </button>
          </li>
        ))}
      </ul>
      <h2 className="mb-3">Templates</h2>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => (
          <li key={t.id}>
            <button type="button" className="card flex h-full w-full cursor-pointer flex-col items-start gap-1 text-left transition-colors hover:bg-secondary" onClick={() => setTpl(t.id)}>
              <span className="t-title">{t.name}</span>
              <span className="text-muted">{t.summary}</span>
              <span className="t-caption tnum mt-1 text-muted">{t.anatomy.length} parts · {t.states.length} states · {t.properties.length} properties</span>
            </button>
          </li>
        ))}
      </ul>
      <NewComponentDrawer templateId={tpl} onClose={() => setTpl(null)} />
    </>
  )
}

export function TemplatesPage() {
  const [tpl, setTpl] = useTemplateParam()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      <PageHeader title="Templates" lead="Starting structures only. Each suggested name can be renamed, removed or extended, and no descriptions or behaviours are pre-filled." />
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {templates.map((t) => {
          const expanded = open === t.id
          return (
            <li key={t.id} className="card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3>{t.name}</h3>
                  <p className="t-caption m-0 text-muted">{t.category} · {t.summary}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-ghost btn-sm" aria-expanded={expanded} aria-controls={`tpl-${t.id}`} onClick={() => setOpen(expanded ? null : t.id)}>
                    {expanded ? 'Hide' : 'Preview'} structure
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setTpl(t.id)}>Use template</button>
                </div>
              </div>
              {expanded && (
                <dl id={`tpl-${t.id}`} className="mt-4 grid gap-4 border-t hair pt-4 sm:grid-cols-2">
                  {([['Anatomy', t.anatomy], ['Variants', t.variants], ['States', t.states], ['Properties', t.properties.map(([n, ty]) => `${n} (${ty})`)]] as const).map(([k, v]) => (
                    <div key={k}>
                      <dt className="t-label text-muted">{k}</dt>
                      <dd className="m-0 mt-1">{v.length ? v.join(', ') : <span className="text-muted">None suggested</span>}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          )
        })}
      </ul>
      <NewComponentDrawer templateId={tpl} onClose={() => setTpl(null)} />
    </>
  )
}
