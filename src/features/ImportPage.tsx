import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { Icon } from '@/components/ui/icons'
import { TextArea } from '@/components/ui/fields'
import { detectFormat, type ImportItem } from '@/io/import'
import { findConflicts, planBulkImport, resolveBulkImport, summarize, type BulkPlan, type Resolution } from '@/io/bulk'

const ACCEPT = '.md,.markdown,.json,.yaml,.yml,.txt,.zip,text/markdown,application/json,application/zip'

export function ImportPage() {
  const { components, save, toast, project } = useLibrary()
  const nav = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [plan, setPlan] = useState<BulkPlan | null>(null)
  const [paste, setPaste] = useState('')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [resolutions, setResolutions] = useState<Record<number, Resolution>>({})
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)

  const existing = components.map((c) => c.id)
  const conflicts = plan ? findConflicts(plan.entries, existing) : new Map()
  const sum = plan ? summarize(plan, existing) : null

  async function read(files: File[]) {
    if (!files.length) return
    setBusy(true)
    try {
      const p = await planBulkImport(files)
      setPlan(p)
      setSelected(new Set(p.entries.filter((e) => e.status === 'ready').map((e) => e.key)))
      setResolutions({}); setOpen(p.entries.length === 1 ? new Set([p.entries[0].key]) : new Set())
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }

  const resolved = plan ? resolveBulkImport(plan.entries, selected, resolutions, existing) : null

  async function confirm() {
    if (!resolved) return
    setBusy(true)
    try {
      for (const c of resolved.components) await save(c)
      const bits = [`Imported ${resolved.components.length - resolved.replaced.length} new`, resolved.replaced.length && `replaced ${resolved.replaced.length}`, resolved.skipped && `skipped ${resolved.skipped}`].filter(Boolean)
      toast(`${bits.join(', ')}. Review any imported notes in the editor.`)
      setPlan(null)
      nav(resolved.components.length === 1 ? `/app/components/${resolved.components[0].id}/preview` : '/app/components')
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }

  const setAll = (r: Resolution) => setResolutions(Object.fromEntries([...conflicts.keys()].map((k) => [k, r])))
  const toggle = (set: Set<number>, k: number) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); return n }

  return (
    <>
      <PageHeader title="Import documentation" lead={`Bring in Markdown, JSON or YAML files, or whole ZIP packages, into ${project.name}. Bauk shows what it understood, what it did not, and keeps everything. Nothing is imported until you confirm.`} />

      {!plan ? (
        <>
          <div className="dropzone p-10 text-center" data-over={over}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void read([...e.dataTransfer.files]) }}>
            <Icon name="upload" size={28} className="mx-auto text-muted" />
            <p className="mt-3 mb-0 text-[15px] font-semibold text-foreground">Drop one or many .md, .json, .yaml or .zip files here</p>
            <p className="hint !mt-1">ZIP packages made by Bauk (backups, documentation packages and design-system packages) work too. Everything is read locally; nothing is uploaded.</p>
            <button type="button" className="btn btn-primary mt-4" disabled={busy} onClick={() => input.current?.click()}>Choose files</button>
            <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Choose documentation files"
              onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void read(f) }} />
          </div>

          <div className="card mt-8">
            <h2 className="mb-3 !text-[18px]">Or paste content</h2>
            <TextArea label="Documentation text" rows={8} value={paste} onChange={(e) => setPaste(e.target.value)} spellCheck={false} placeholder="Paste Markdown, JSON or YAML" />
            <div className="mt-3 flex justify-end">
              <button type="button" className="btn btn-outline" disabled={!paste.trim() || busy}
                onClick={() => { const f = detectFormat('', paste); void read([new File([paste], 'pasted-content.' + (f === 'markdown' ? 'md' : f))]) }}>Preview import</button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-label="Import summary" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ['Ready to import', sum!.ready, 'check', 'text-success'],
              ['Duplicate IDs', sum!.duplicates, 'copy', sum!.duplicates ? 'text-warning' : 'text-muted'],
              ['Invalid records', sum!.invalid, 'x', sum!.invalid ? 'text-danger' : 'text-muted'],
              ['Need manual review', sum!.needsReview, 'alert', sum!.needsReview ? 'text-warning' : 'text-muted'],
              ['With unsupported info', sum!.withUnsupported, 'info', sum!.withUnsupported ? 'text-info' : 'text-muted'],
            ].map(([label, n, icon, cls]) => (
              <div key={label as string} className="card !p-4"><p className="t-label m-0 flex items-center gap-1.5 text-muted"><Icon name={icon as string} size={13} className={cls as string} />{label}</p><p className="m-0 mt-1 font-display text-[28px] leading-none tnum text-foreground">{n}</p></div>
            ))}
          </section>

          {plan.notes.length > 0 && <div className="alert alert-info"><Icon name="info" size={16} className="mt-0.5 shrink-0" /><ul className="m-0 list-none p-0">{plan.notes.map((n, i) => <li key={i}>{n}</li>)}</ul></div>}
          {plan.entries.length > 0 && sum!.ready === 0 && <div className="alert alert-danger" role="alert"><Icon name="alert" className="mt-0.5 shrink-0" /><div><strong>Cannot import {plan.entries.length === 1 ? 'this file' : 'these files'}.</strong> Nothing in {plan.entries.length === 1 ? 'it' : 'them'} could be read as a component. The reasons are listed below.</div></div>}
          {plan.entries.length === 0 && <div className="alert alert-danger" role="alert"><Icon name="alert" className="mt-0.5 shrink-0" />Nothing importable was found in {plan.filesRead} file{plan.filesRead === 1 ? '' : 's'}.</div>}

          {conflicts.size > 0 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Resolve all duplicates">
              <span className="t-caption text-muted">{conflicts.size} duplicate{conflicts.size === 1 ? '' : 's'}. Resolve all:</span>
              <button type="button" className="btn btn-outline btn-xs" onClick={() => setAll('keep-both')}>Keep both</button>
              <button type="button" className="btn btn-outline btn-xs" onClick={() => setAll('skip')}>Skip duplicates</button>
              <button type="button" className="btn btn-outline btn-xs" onClick={() => setAll('replace')}>Replace existing</button>
            </div>
          )}

          <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Records found">
            {plan.entries.map((e) => {
              const c = e.item?.component
              const conflict = conflicts.get(e.key)
              return (
                <li key={e.key} className="card !p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      {e.status === 'ready' && <input type="checkbox" className="mt-1.5" checked={selected.has(e.key)} onChange={() => setSelected((s) => toggle(s, e.key))} aria-label={`Import ${c?.name || c?.id}`} />}
                      <div className="min-w-0">
                        <p className="t-title m-0">{c ? (c.name || <span className="text-muted">Unnamed component</span>) : 'Unreadable record'}{c && <span className="ml-2 font-normal text-muted"><code>{c.id}</code></span>}</p>
                        <p className="t-caption m-0 mt-0.5 break-all text-muted">{e.source}{e.format && <> · Detected as <strong>{e.format.toUpperCase()}</strong></>}</p>
                        <p className="t-caption m-0 mt-2 flex flex-wrap gap-1.5">
                          {e.status === 'invalid' && <span className="badge badge-danger"><Icon name="x" size={12} />Invalid</span>}
                          {conflict && <span className="badge badge-warning"><Icon name="copy" size={12} />{conflict === 'existing' ? 'ID already in this project' : 'ID repeated in this import'}</span>}
                          {e.review.length > 0 && <span className="badge badge-warning"><Icon name="alert" size={12} />Review: {e.review.join('; ')}</span>}
                          {e.unsupported.length > 0 && <span className="badge badge-info"><Icon name="info" size={12} />{e.unsupported.length} unsupported</span>}
                        </p>
                        {e.status === 'invalid' && <p className="err !mt-2">{e.error}</p>}
                      </div>
                    </div>
                    {conflict && selected.has(e.key) && (
                      <div className="w-56">
                        <label className="label" htmlFor={`res-${e.key}`}>If the ID exists</label>
                        <select id={`res-${e.key}`} className="field" value={resolutions[e.key] ?? 'keep-both'} onChange={(ev) => setResolutions((r) => ({ ...r, [e.key]: ev.target.value as Resolution }))}>
                          <option value="keep-both">Keep both (add a number)</option><option value="skip">Skip this one</option><option value="replace">Replace the existing one</option>
                        </select>
                      </div>
                    )}
                  </div>
                  {e.item && (
                    <>
                      <button type="button" className="btn btn-ghost btn-xs mt-3" aria-expanded={open.has(e.key)} onClick={() => setOpen((s) => toggle(s, e.key))}><Icon name="chevron" size={12} className={open.has(e.key) ? 'rotate-90' : ''} />Details</button>
                      {open.has(e.key) && <ItemPreview it={e.item} />}
                    </>
                  )}
                </li>
              )
            })}
          </ul>

          <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-2 border-t hair bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <p className="t-caption m-0 text-muted" role="status">{resolved ? `${resolved.components.length} to save${resolved.replaced.length ? `, ${resolved.replaced.length} replacing existing` : ''}${resolved.skipped ? `, ${resolved.skipped} skipped` : ''}` : ''}</p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setPlan(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={busy || !resolved || resolved.components.length === 0} onClick={confirm}>Import {resolved?.components.length ?? 0} component{resolved?.components.length === 1 ? '' : 's'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function ItemPreview({ it }: { it: ImportItem }) {
  const c = it.component
  return (
    <section className="mt-3 rounded-xl border hair p-4" aria-label={`Preview: ${c.name || c.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div>
            <h2>{c.name || <span className="text-muted">Unnamed component</span>}</h2>
            <p className="t-caption m-0 text-muted">ID <code>{c.id}</code></p>
          </div>
        </div>
      </div>

      {it.warnings.map((w, i) => <div key={i} className="alert alert-warning mt-4"><Icon name="alert" size={16} className="mt-0.5 shrink-0" />{w}</div>)}

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="mb-2">Recognised <span className="tnum text-muted">({it.mapped.length})</span></h3>
          {it.mapped.length === 0 ? <p className="hint !mt-0">Nothing was recognised.</p> : (
            <ul className="m-0 flex max-h-72 list-none flex-col gap-1 overflow-y-auto p-0">
              {it.mapped.map((m, i) => (
                <li key={i} className="flex items-baseline gap-2 border-b hair pb-1">
                  <Icon name="check" size={13} className="shrink-0 translate-y-0.5 text-success" />
                  <code className="shrink-0">{m.target}</code>
                  <span className="t-caption min-w-0 flex-1 truncate text-muted">{m.summary}</span>
                  {m.confidence === 'inferred' && <span className="badge badge-warning" title="Mapped by position or alias. Please verify.">Inferred</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="mb-2">Not mapped — kept as notes <span className="tnum text-muted">({it.unmapped.length})</span></h3>
          {it.unmapped.length === 0 ? <p className="hint !mt-0">Everything was mapped.</p> : (
            <>
              <p className="hint !mt-0 mb-2">Preserved verbatim under “Imported notes” for manual review.</p>
              <ul className="m-0 flex max-h-72 list-none flex-col gap-1 overflow-y-auto p-0">
                {it.unmapped.map((m, i) => (
                  <li key={i} className="flex items-baseline gap-2 border-b hair pb-1">
                    <Icon name="info" size={13} className="shrink-0 translate-y-0.5 text-info" />
                    <strong className="shrink-0 text-foreground">{m.title}</strong>
                    <span className="t-caption min-w-0 flex-1 truncate text-muted">{m.preview}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {it.ignored.length > 0 && (
            <div className="mt-4"><h3 className="mb-1">Not imported (derived by Bauk)</h3>
              <ul className="t-caption m-0 pl-5 text-muted">{it.ignored.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          )}
        </div>
      </div>
    </section>
  )
}
