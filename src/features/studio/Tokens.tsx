import { useMemo } from 'react'
import { useLibrary } from '@/app/store'
import { Icon } from '@/components/ui/icons'
import { TextArea, TextField } from '@/components/ui/fields'
import { uid } from '@/schema/component'
import { TOKEN_GROUPS, type Project } from '@/schema/project'
import { tokenNamesOf } from '@/package/build'
import { Panel } from './shared'
import type { Edit } from './useProjectDraft'

export function Tokens({ project, edit }: { project: Project; edit: Edit }) {
  const { components } = useLibrary()
  const listed = new Set(project.tokens.entries.map((e) => e.name.trim()))
  const unlisted = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const c of components) for (const n of tokenNamesOf(c)) if (!listed.has(n)) m.set(n, [...(m.get(n) ?? []), c.name || c.id])
    return [...m]
  }, [components, project.tokens.entries]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (id: string, fn: (e: Project['tokens']['entries'][number]) => void) => edit((p) => { const e = p.tokens.entries.find((x) => x.id === id); if (e) fn(e) })

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Usage guidance" description="How tokens should be used. Goes into AGENTS.md, the skill and the token page.">
        <TextArea label="Guidance" hideLabel rows={5} value={project.tokens.guidance} onChange={(e) => edit((p) => { p.tokens.guidance = e.target.value })}
          hint="For example: always reference tokens, never raw hex values; semantic tokens over primitives." />
      </Panel>

      <Panel title="Token catalogue" description="A plain list of token names. Bauk does not store values or resolve aliases; that arrives in V2. With a catalogue, package checks can flag components that reference a token you have not listed."
        actions={<button type="button" className="btn btn-outline btn-sm" onClick={() => edit((p) => { p.tokens.entries.push({ id: uid('tk'), group: 'color', name: '', description: '' }) })}><Icon name="plus" size={14} />Add token</button>}>
        {project.tokens.entries.length === 0 ? <p className="hint !mt-0">No tokens listed yet.</p> : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {project.tokens.entries.map((t) => (
              <li key={t.id} className="grid items-end gap-3 border-b hair pb-3 sm:grid-cols-[9rem_1fr_1.4fr_auto]">
                <div>
                  <label className="label" htmlFor={`g-${t.id}`}>Group</label>
                  <select id={`g-${t.id}`} className="field" value={t.group} onChange={(e) => set(t.id, (x) => { x.group = e.target.value })}>
                    {[...TOKEN_GROUPS, ...(TOKEN_GROUPS.includes(t.group as never) ? [] : [t.group])].map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <TextField label="Name" value={t.name} placeholder="color.action.primary" spellCheck={false} onChange={(e) => set(t.id, (x) => { x.name = e.target.value })} />
                <TextField label="Description" value={t.description} onChange={(e) => set(t.id, (x) => { x.description = e.target.value })} />
                <button type="button" className="btn btn-ghost btn-icon" aria-label={`Remove token ${t.name || ''}`} onClick={() => edit((p) => { p.tokens.entries = p.tokens.entries.filter((x) => x.id !== t.id) })}><Icon name="trash" size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {unlisted.length > 0 && (
        <Panel title="Used by components, not in the catalogue" description={project.tokens.entries.length ? 'These are reported as warnings when you export.' : 'Add the ones you want to track. Until the catalogue has entries, nothing is checked.'}>
          <ul className="m-0 flex list-none flex-col p-0">
            {unlisted.map(([name, by]) => (
              <li key={name} className="flex flex-wrap items-center justify-between gap-3 border-b hair py-2">
                <div className="min-w-0"><code>{name}</code><span className="t-caption ml-2 text-muted">{by.join(', ')}</span></div>
                <button type="button" className="btn btn-outline btn-xs" onClick={() => edit((p) => { p.tokens.entries.push({ id: uid('tk'), group: name.split('.')[0] && (TOKEN_GROUPS as readonly string[]).includes(name.split('.')[0]) ? name.split('.')[0] : 'color', name, description: '' }) })}>Add to catalogue</button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
