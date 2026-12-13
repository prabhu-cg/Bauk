import { Link } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { SelectField, TextArea, TextField } from '@/components/ui/fields'
import { completeness, FRAMEWORKS } from '@/schema/component'
import { FRAMEWORK_LABELS, PLATFORMS, PLATFORM_LABELS, PROJECT_STATUSES, type Project } from '@/schema/project'
import { Panel, Stat } from './shared'
import type { Edit } from './useProjectDraft'

export function Overview({ project, edit }: { project: Project; edit: Edit }) {
  const { components } = useLibrary()
  const documented = components.filter((c) => completeness(c).provided > 0).length
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Components" value={components.length} hint={`${documented} documented`} />
        <Stat label="Principles" value={project.principles.length} />
        <Stat label="Instructions" value={project.instructions.length} hint={`${project.instructions.filter((i) => i.include).length} included in packages`} />
        <Stat label="Tokens listed" value={project.tokens.entries.length} />
        <Stat label="Status" value={<span className="capitalize">{project.status}</span>} hint={project.version ? `Version ${project.version}` : undefined} />
      </div>

      <Panel title="Design system" description="The basics. These appear in every generated package.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Name" value={project.name} onChange={(e) => edit((p) => { p.name = e.target.value })} required />
          <TextField label="Version" value={project.version} onChange={(e) => edit((p) => { p.version = e.target.value })} hint="Your own scheme, for example 2.4.0." />
          <div className="sm:col-span-2"><TextArea label="Description" rows={3} value={project.description} onChange={(e) => edit((p) => { p.description = e.target.value })} hint="What this design system is for. Written by you; Bauk does not summarise." /></div>
          <SelectField label="Status" value={project.status} onChange={(e) => edit((p) => { p.status = e.target.value as Project['status'] })}>
            {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </SelectField>
          <SelectField label="Platform" value={project.platform} onChange={(e) => edit((p) => { p.platform = e.target.value as Project['platform'] })}>
            {PLATFORMS.map((s) => <option key={s} value={s}>{PLATFORM_LABELS[s]}</option>)}
          </SelectField>
          <SelectField label="Framework" value={project.framework} onChange={(e) => edit((p) => { p.framework = e.target.value as Project['framework'] })}>
            {FRAMEWORKS.map((s) => <option key={s} value={s}>{FRAMEWORK_LABELS[s]}</option>)}
          </SelectField>
        </div>
      </Panel>

      <Panel title="Brand" description="Optional. Included in the overview and AGENTS.md when filled in.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Brand name" value={project.brand.name} onChange={(e) => edit((p) => { p.brand.name = e.target.value })} />
          <TextField label="Website" type="url" value={project.brand.website} onChange={(e) => edit((p) => { p.brand.website = e.target.value })} placeholder="https://" />
          <div className="sm:col-span-2"><TextArea label="Brand notes" rows={3} value={project.brand.description} onChange={(e) => edit((p) => { p.brand.description = e.target.value })} hint="Voice, positioning, anything an implementer should know." /></div>
        </div>
      </Panel>

      <Panel title="Documentation conventions" description="How this team writes component documentation: terms, tense, what “stable” means.">
        <TextArea label="Conventions" hideLabel rows={5} value={project.documentationConventions} onChange={(e) => edit((p) => { p.documentationConventions = e.target.value })} />
      </Panel>

      <p className="hint !mt-0">Ready to share it? <Link to="/app/design-system/export">Preview and export a package</Link>.</p>
    </div>
  )
}
