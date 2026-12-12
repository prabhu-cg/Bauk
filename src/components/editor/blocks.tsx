import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icons'
import { LevelBadge, StatusBadge } from '@/components/ui/badges'
import { SelectField, TextField } from '@/components/ui/fields'
import { sectionHasContent, sectionStatus, SECTION_LABELS, uid, type Component, type KeyValue, type SectionKey } from '@/schema/component'
import type { Issue } from '@/schema/validate'

export function SectionShell({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section aria-labelledby="sec-title" className="flex flex-col gap-6">
      <div>
        <h3 id="sec-title" className="font-display !text-[22px] !leading-[28px] !font-medium" tabIndex={-1}>{title}</h3>
        {description && <p className="hint !mt-1">{description}</p>}
      </div>
      {children}
    </section>
  )
}

/** Explicit Unknown / Not applicable declaration. Never auto-filled. */
export function StatusControl({ c, section, update }: { c: Component; section: SectionKey; update: (fn: (d: Component) => void) => void }) {
  const has = sectionHasContent(c, section)
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border hair bg-surface p-3">
      <div className="w-56">
        <SelectField label="Section status" disabled={has} value={has ? '' : c.sectionStatus[section] ?? ''}
          onChange={(e) => update((d) => { if (e.target.value) d.sectionStatus[section] = e.target.value as 'unknown'; else delete d.sectionStatus[section] })}>
          <option value="">{has ? 'Provided' : 'Not provided yet'}</option>
          <option value="unknown">Unknown</option>
          <option value="not-applicable">Not applicable</option>
        </SelectField>
      </div>
      <div className="pb-1.5"><StatusBadge status={sectionStatus(c, section)} /></div>
      <p className="hint !mt-0 min-w-[14rem] flex-1">{has ? 'This section has content, so it is exported as provided.' : 'Leave as “not provided”, or say explicitly that it is unknown or does not apply. Bauk never fills gaps for you.'}</p>
    </div>
  )
}

export function SectionIssues({ issues }: { issues: Issue[] }) {
  if (!issues.length) return null
  return (
    <div className="rounded-xl border hair bg-card p-3" aria-label="Checks for this section">
      <p className="t-label m-0 mb-2 text-muted">Checks for this section</p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {issues.map((i, k) => (
          <li key={k} className="flex items-start gap-2"><LevelBadge level={i.level} /><span className="t-caption pt-px">{i.message}</span></li>
        ))}
      </ul>
    </div>
  )
}

/** Repeating list of collapsible items (native <details>). */
export function ItemList<T extends { id: string }>({ items, label, noun, title, onAdd, onRemove, onMove, render, emptyHint }: {
  items: T[]; label: string; noun: string; title: (i: T, idx: number) => string
  onAdd: () => T; onRemove: (idx: number) => void; onMove: (from: number, to: number) => void
  render: (item: T, idx: number) => ReactNode; emptyHint?: string
  /** called with the new item so the parent can append it */
}) {
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h4 className="t-label text-muted">{label} <span className="tnum">({items.length})</span></h4>
      </div>
      {items.length === 0 && <p className="hint !mt-0 mb-3">{emptyHint ?? `No ${noun}s yet.`}</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((it, idx) => (
          <li key={it.id}>
            <details className="group rounded-xl border hair bg-card" open={justAdded === it.id || undefined}>
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                <Icon name="chevron" size={14} className="shrink-0 text-muted transition-transform group-open:rotate-90" />
                <span className="t-title min-w-0 flex-1 truncate">{title(it, idx) || <span className="text-muted">Untitled {noun}</span>}</span>
                <span className="flex shrink-0 items-center" onClick={(e) => e.preventDefault()}>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move ${noun} up`} disabled={idx === 0} onClick={() => onMove(idx, idx - 1)}><span aria-hidden="true">↑</span></button>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move ${noun} down`} disabled={idx === items.length - 1} onClick={() => onMove(idx, idx + 1)}><span aria-hidden="true">↓</span></button>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Remove ${noun} ${title(it, idx) || idx + 1}`} onClick={() => onRemove(idx)}><Icon name="trash" size={14} /></button>
                </span>
              </summary>
              <div className="flex flex-col gap-4 border-t hair p-4">{render(it, idx)}</div>
            </details>
          </li>
        ))}
      </ul>
      <button ref={addRef} type="button" className="btn btn-outline btn-sm mt-3" onClick={() => { const n = onAdd(); setJustAdded(n.id) }}>
        <Icon name="plus" size={14} />Add {noun}
      </button>
    </div>
  )
}

export function move<T>(arr: T[], from: number, to: number) {
  if (to < 0 || to >= arr.length) return
  const [x] = arr.splice(from, 1)
  arr.splice(to, 0, x)
}

/** Custom key/value pairs (variant custom properties, component-level extensions). */
export function KeyValueEditor({ label, items, onChange, noun = 'property' }: { label: string; items: KeyValue[]; onChange: (fn: (l: KeyValue[]) => void) => void; noun?: string }) {
  return (
    <div>
      <h4 className="t-label mb-2 text-muted">{label}</h4>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((kv, i) => (
          <li key={kv.id} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <TextField label={`${noun} name`} hideLabel placeholder="Name" value={kv.key} onChange={(e) => onChange((l) => { l[i].key = e.target.value })} />
            <TextField label={`${noun} value`} hideLabel placeholder="Value" value={kv.value} onChange={(e) => onChange((l) => { l[i].value = e.target.value })} />
            <button type="button" className="btn btn-ghost btn-icon mb-0.5" aria-label={`Remove ${noun} ${kv.key || i + 1}`} onClick={() => onChange((l) => { l.splice(i, 1) })}><Icon name="trash" size={15} /></button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-outline btn-xs mt-2" onClick={() => onChange((l) => { l.push({ id: uid('kv'), key: '', value: '' }) })}><Icon name="plus" size={13} />Add {noun}</button>
    </div>
  )
}

export { SECTION_LABELS }
