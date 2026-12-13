import { useEffect } from 'react'
import { Link, NavLink, Navigate, useParams } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { Icon } from '@/components/ui/icons'
import { Overview } from './Overview'
import { Principles } from './Principles'
import { Library } from './Library'
import { Tokens } from './Tokens'
import { AccessibilityStudio, AiInstructions, ImplementationStudio } from './Instructions'
import { ExportStudio } from './ExportStudio'
import { useProjectDraft } from './useProjectDraft'

export const STUDIO_SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'principles', label: 'Principles' },
  { id: 'components', label: 'Components' },
  { id: 'tokens', label: 'Tokens' },
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'implementation', label: 'Implementation' },
  { id: 'ai-instructions', label: 'AI Instructions' },
  { id: 'export', label: 'Export' },
] as const

export function StudioPage() {
  const { section } = useParams()
  const { project, ready } = useLibrary()
  const { draft, edit, flush, state, error } = useProjectDraft()
  useEffect(() => { window.scrollTo({ top: 0 }) }, [section])
  if (!ready) return <p className="text-muted" role="status">Loading…</p>
  if (!section || !STUDIO_SECTIONS.some((s) => s.id === section)) return <Navigate to="/app/design-system/overview" replace />
  const label = STUDIO_SECTIONS.find((s) => s.id === section)!.label
  const saveLabel = state === 'saving' ? 'Saving…' : state === 'dirty' ? 'Unsaved changes' : state === 'error' ? 'Not saved' : 'All changes saved'
  const tabCls = ({ isActive }: { isActive: boolean }) => `ws-tab ${isActive ? 'is-active' : ''}`

  return (
    <>
      <PageHeader title="Design System" lead={<>Shared principles, instructions and structure for <strong className="text-foreground">{project.name}</strong>. <Link to="/app/projects">Switch or manage projects</Link>.</>}
        actions={<div className="flex items-center gap-1.5" role="status" aria-live="polite">
          <Icon name={state === 'error' ? 'alert' : state === 'saved' ? 'check' : 'save'} size={14} className={state === 'error' ? 'text-danger' : 'text-muted'} />
          <span className={`t-caption tnum ${state === 'error' ? 'text-danger' : 'text-muted'}`}>{saveLabel}</span>
          {state === 'dirty' && <button type="button" className="btn btn-outline btn-xs" onClick={() => void flush()}>Save now</button>}
        </div>} />
      {state === 'error' && <div className="alert alert-danger mb-4" role="alert"><Icon name="alert" className="mt-0.5 shrink-0" /><span><strong>Changes are not being saved.</strong> {error}</span></div>}
      <nav aria-label="Design System sections" className="relative mb-6 flex gap-1 overflow-x-auto border-b hair no-print">
        {STUDIO_SECTIONS.map((s) => <NavLink key={s.id} to={`/app/design-system/${s.id}`} className={tabCls}>{s.label}</NavLink>)}
      </nav>
      <div id="studio-main" aria-label={label}>
        {section === 'overview' && <Overview project={draft} edit={edit} />}
        {section === 'principles' && <Principles project={draft} edit={edit} />}
        {section === 'components' && <Library />}
        {section === 'tokens' && <Tokens project={draft} edit={edit} />}
        {section === 'accessibility' && <AccessibilityStudio project={draft} edit={edit} />}
        {section === 'implementation' && <ImplementationStudio project={draft} edit={edit} />}
        {section === 'ai-instructions' && <AiInstructions project={draft} edit={edit} />}
        {section === 'export' && <ExportStudio project={draft} edit={edit} />}
      </div>
    </>
  )
}
