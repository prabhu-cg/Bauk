import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icons'
import { LevelBadge, StatusBadge } from '@/components/ui/badges'
import { TextField } from '@/components/ui/fields'
import { sectionHasContent, sectionStatus, SECTION_LABELS, uid, type Component, type KeyValue, type SectionKey } from '@/schema/component'
import type { Issue } from '@/schema/validate'

export function SectionShell({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section aria-labelledby="sec-title" className="flex flex-col gap-6">
      <div>
        <h2 id="sec-title" className="!text-[24px] !leading-[30px]" tabIndex={-1}>{title}</h2>
        {description && <p className="hint !mt-1">{description}</p>}
      </div>
      {children}
    </section>
  )
}

/** Provenance line. Empty sections can be declared unknown / not applicable; filled ones just show their status. */
export function StatusControl({ c, section, update }: { c: Component; section: SectionKey; update: (fn: (d: Component) => void) => void }) {
  const has = sectionHasContent(c, section)
  const cur = c.sectionStatus[section] ?? ''
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="section-status">
      <StatusBadge status={sectionStatus(c, section)} />
      {has ? (
        <span className="t-caption text-muted">Has content, so it is exported as provided.</span>
      ) : (
        <div className="flex items-center gap-2">
          <label htmlFor={`st-${section}`} className="t-caption text-muted">If there is nothing to write, mark it:</label>
          <select id={`st-${section}`} className="field !min-h-0 !w-auto !py-1 !text-[13px]" value={cur}
            onChange={(e) => update((d) => { if (e.target.value) d.sectionStatus[section] = e.target.value as 'unknown'; else delete d.sectionStatus[section] })}>
            <option value="">Not provided yet</option>
            <option value="unknown">Unknown</option>
            <option value="not-applicable">Not applicable</option>
          </select>
        </div>
      )}
    </div>
  )
}

export function SectionIssues({ issues }: { issues: Issue[] }) {
  if (!issues.length) return null
  const n = (l: Issue['level']) => issues.filter((i) => i.level === l).length
  const errors = n('error')
  return (
    <details className="group border-y hair">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-2.5 [&::-webkit-details-marker]:hidden">
        <Icon name="chevron" size={14} className="shrink-0 text-muted transition-transform group-open:rotate-90" />
        <span className="t-caption tnum font-semibold text-foreground">Checks</span>
        <span className="t-caption tnum text-muted">{errors} error{errors === 1 ? '' : 's'} · {n('warning')} warning{n('warning') === 1 ? '' : 's'} · {n('suggestion')} suggestion{n('suggestion') === 1 ? '' : 's'}</span>
      </summary>
      <ul className="m-0 flex list-none flex-col gap-1.5 pb-3 pl-6">
        {issues.map((i, k) => (
          <li key={k} className="flex items-start gap-2"><LevelBadge level={i.level} /><span className="t-caption pt-px">{i.message}</span></li>
        ))}
      </ul>
    </details>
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
      <ul className="m-0 flex list-none flex-col border-t hair p-0">
        {items.map((it, idx) => (
          <li key={it.id} className="border-b hair">
            <details className="group" open={justAdded === it.id || undefined}>
              <summary className="flex cursor-pointer list-none items-center gap-2 px-1 py-3 [&::-webkit-details-marker]:hidden">
                <Icon name="chevron" size={14} className="shrink-0 text-muted transition-transform group-open:rotate-90" />
                <span className="t-title min-w-0 flex-1 truncate">{title(it, idx) || <span className="text-muted">Untitled {noun}</span>}</span>
                <span className="flex shrink-0 items-center" onClick={(e) => e.preventDefault()}>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move ${noun} up`} disabled={idx === 0} onClick={() => onMove(idx, idx - 1)}><span aria-hidden="true">↑</span></button>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move ${noun} down`} disabled={idx === items.length - 1} onClick={() => onMove(idx, idx + 1)}><span aria-hidden="true">↓</span></button>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Remove ${noun} ${title(it, idx) || idx + 1}`} onClick={() => onRemove(idx)}><Icon name="trash" size={14} /></button>
                </span>
              </summary>
              <div className="flex flex-col gap-4 pb-5 pl-6 pr-1">{render(it, idx)}</div>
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
