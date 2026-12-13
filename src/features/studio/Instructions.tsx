import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { StatusBadge } from '@/components/ui/badges'
import { completeness } from '@/schema/component'
import { buildPackage } from '@/package/build'
import type { Project } from '@/schema/project'
import { InstructionEditor, Panel } from './shared'
import type { Edit } from './useProjectDraft'

export function AccessibilityStudio({ project, edit }: { project: Project; edit: Edit }) {
  const { components } = useLibrary()
  const principles = project.principles.filter((p) => p.category === 'accessibility')
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Accessibility conventions" description="Rules every component follows. They describe intent; Bauk never certifies accessibility.">
        <InstructionEditor project={project} edit={edit} kinds={['accessibility']} />
        <p className="hint">{principles.length ? `${principles.length} accessibility principle${principles.length === 1 ? '' : 's'} also appear in the packages.` : 'No accessibility principles yet.'} <Link to="/app/design-system/principles">Edit principles</Link>.</p>
      </Panel>
      <Panel title="Component coverage" description="Whether each component documents its accessibility section.">
        {components.length === 0 ? <p className="hint !mt-0">No components yet.</p> : (
          <table className="data"><caption className="sr-only">Accessibility documentation by component</caption>
            <thead><tr><th scope="col">Component</th><th scope="col">Accessibility section</th></tr></thead>
            <tbody>{components.map((c) => (
              <tr key={c.id}><td><Link to={`/app/components/${c.id}/edit/accessibility`}>{c.name || c.id}</Link></td><td><StatusBadge status={completeness(c).bySection.accessibility} /></td></tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
    </div>
  )
}

export function ImplementationStudio({ project, edit }: { project: Project; edit: Edit }) {
  return (
    <Panel title="Implementation conventions" description="How the design system is built and used in code. Platform and framework are set in Overview.">
      <InstructionEditor project={project} edit={edit} kinds={['naming', 'framework', 'coding', 'responsive', 'prohibited']} />
    </Panel>
  )
}

export function AiInstructions({ project, edit }: { project: Project; edit: Edit }) {
  const { components } = useLibrary()
  const agents = useMemo(() => buildPackage({ project, components, profile: 'coding-agent', now: new Date(0) }).files.find((f) => f.path === 'AGENTS.md')?.content ?? '', [project, components])
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Agent rules" description="General rules and component usage rules, read by coding agents through AGENTS.md and the design-system skill.">
        <InstructionEditor project={project} edit={edit} kinds={['general', 'component-usage']} />
      </Panel>
      <Panel title="What goes into packages" description="Every instruction you have written, across the studio. Untick one to keep it out of generated files without deleting it.">
        {project.instructions.length === 0 ? <p className="hint !mt-0">No instructions yet.</p> : (
          <ul className="m-0 flex list-none flex-col p-0">
            {project.instructions.map((i) => (
              <li key={i.id} className="flex items-center gap-3 border-b hair py-2">
                <input id={`inc-${i.id}`} type="checkbox" checked={i.include} onChange={(e) => edit((p) => { const x = p.instructions.find((y) => y.id === i.id); if (x) x.include = e.target.checked })} />
                <label htmlFor={`inc-${i.id}`} className="min-w-0 flex-1 text-foreground">{i.title || <span className="text-muted">Untitled</span>}<span className="t-caption ml-2 text-muted">{i.kind.replace('-', ' ')}</span></label>
                {!i.body.trim() && <span className="badge badge-warning">Empty: left out</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="AGENTS.md preview" description="Generated live from everything above. Sections without content are left out.">
        {components.some((c) => completeness(c).provided > 0) ? <pre className="code max-h-[32rem]" tabIndex={0} aria-label="AGENTS.md preview">{agents}</pre> : <p className="hint !mt-0">Document at least one component to generate AGENTS.md.</p>}
      </Panel>
    </div>
  )
}
