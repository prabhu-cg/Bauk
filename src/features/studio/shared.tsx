import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/icons'
import { TextArea, TextField, SelectField } from '@/components/ui/fields'
import { INSTRUCTION_KINDS, instructionKindLabel, type Instruction, type InstructionKind, type Project } from '@/schema/project'
import { uid } from '@/schema/component'
import type { Edit } from './useProjectDraft'

export function Panel({ title, description, actions, children }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="sheet min-w-0 p-6 sm:p-8" aria-label={title}>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="!text-[22px]">{title}</h2>
          {description && <p className="mt-1 mb-0 max-w-2xl text-muted">{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  )
}

export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <div className="card !p-4">
    <p className="t-label m-0 text-muted">{label}</p>
    <p className="m-0 mt-1 font-display text-[28px] leading-none tnum text-foreground">{value}</p>
    {hint && <p className="t-caption m-0 mt-1 text-muted">{hint}</p>}
  </div>
)

/**
 * Editable instruction blocks for the given kinds. Each block can be left out of generated packages
 * with its “Include” switch, without deleting it.
 */
export function InstructionEditor({ project, edit, kinds, emptyNote }: { project: Project; edit: Edit; kinds: InstructionKind[]; emptyNote?: string }) {
  return (
    <div className="flex flex-col gap-8">
      {kinds.map((kind) => {
        const items = project.instructions.filter((i) => i.kind === kind)
        const label = instructionKindLabel(kind)
        return (
          <div key={kind} role="group" aria-label={label}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 className="!text-[16px]">{label} <span className="tnum text-muted">({items.length})</span></h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => edit((p) => { p.instructions.push({ id: uid('in'), kind, title: '', body: '', include: true }) })}>
                <Icon name="plus" size={14} />Add {label.toLowerCase()}
              </button>
            </div>
            {items.length === 0 && <p className="hint !mt-0">{emptyNote ?? 'Nothing written yet. Packages leave this section out rather than filling it with placeholder text.'}</p>}
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {items.map((it) => <InstructionCard key={it.id} it={it} edit={edit} />)}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

function InstructionCard({ it, edit }: { it: Instruction; edit: Edit }) {
  const set = (fn: (i: Instruction) => void) => edit((p) => { const i = p.instructions.find((x) => x.id === it.id); if (i) fn(i) })
  return (
    <li className="card !p-4">
      <div className="flex flex-col gap-3">
        <TextField label="Title" value={it.title} onChange={(e) => set((i) => { i.title = e.target.value })} placeholder="Short name for this rule" />
        <TextArea label="Instruction" rows={4} value={it.body} onChange={(e) => set((i) => { i.body = e.target.value })} hint="Written for people and agents alike. Markdown is kept as written." />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-foreground"><input type="checkbox" checked={it.include} onChange={(e) => set((i) => { i.include = e.target.checked })} />Include in generated packages</label>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`k-${it.id}`}>Type of instruction</label>
            <select id={`k-${it.id}`} className="field !w-auto" value={it.kind} onChange={(e) => set((i) => { i.kind = e.target.value })}>
              {INSTRUCTION_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => edit((p) => { p.instructions = p.instructions.filter((x) => x.id !== it.id) })} aria-label={`Delete ${it.title || 'instruction'}`}><Icon name="trash" size={15} />Delete</button>
          </div>
        </div>
      </div>
    </li>
  )
}

export { SelectField }
