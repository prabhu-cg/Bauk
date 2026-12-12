import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { Icon } from '@/components/ui/icons'
import { SelectField, TextArea } from '@/components/ui/fields'
import { detectFormat, parseImport, type ImportFormat, type ImportItem, type ImportResult } from '@/io/import'

const MAX = 5 * 1024 * 1024
type Action = 'new' | 'replace'

export function ImportPage() {
  const { components, save, toast } = useLibrary()
  const nav = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [res, setRes] = useState<ImportResult | null>(null)
  const [override, setOverride] = useState<'' | ImportFormat>('')
  const [paste, setPaste] = useState('')
  const [selected, setSelected] = useState<Record<number, boolean>>({})
  const [actions, setActions] = useState<Record<number, Action>>({})
  const [busy, setBusy] = useState(false)

  function run(name: string, text: string, forced?: ImportFormat) {
    const r = parseImport(name, text, forced)
    setRes(r)
    setSelected(Object.fromEntries(r.items.map((_, i) => [i, true])))
    setActions({})
  }
  async function onFile(f: File) {
    if (f.size > MAX) return toast('That file is larger than 5 MB. Split it and try again.', 'error')
    const text = await f.text()
    setOverride('')
    run(f.name, text)
  }

  const taken = new Set(components.map((c) => c.id))
  const uniqueId = (id: string, used: Set<string>) => { let n = id, i = 2; while (taken.has(n) || used.has(n)) n = `${id}-${i++}`; return n }

  async function confirm() {
    if (!res) return
    setBusy(true)
    const used = new Set<string>()
    let done = 0
    let lastId = ''
    try {
      for (const [i, it] of res.items.entries()) {
        if (!selected[i]) continue
        const c = structuredClone(it.component)
        const clash = taken.has(c.id) || used.has(c.id)
        if (clash && actions[i] !== 'replace') c.id = uniqueId(c.id, used)
        used.add(c.id)
        await save(c)
        lastId = c.id; done++
      }
      toast(`Imported ${done} component${done === 1 ? '' : 's'}. Review any imported notes in the editor.`)
      setRes(null)
      nav(done === 1 ? `/app/components/${lastId}/preview` : '/app/components')
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }

  const importable = res ? res.items.filter((_, i) => selected[i]).length : 0

  return (
    <>
      <PageHeader title="Import documentation" lead="Bring in Markdown, JSON or YAML. Bauk shows what it understood, what it did not, and keeps everything. Nothing is imported until you confirm." />

      {!res ? (
        <>
          <div className="dropzone p-10 text-center" data-over={over}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) void onFile(f) }}>
            <Icon name="upload" size={28} className="mx-auto text-muted" />
            <p className="mt-3 mb-0 text-[15px] font-semibold text-foreground">Drop a .md, .json or .yaml file here</p>
            <p className="hint !mt-1">Parsed locally in your browser. Nothing is uploaded.</p>
            <button type="button" className="btn btn-primary mt-4" onClick={() => input.current?.click()}>Choose file</button>
            <input ref={input} type="file" accept=".md,.markdown,.json,.yaml,.yml,.txt,text/markdown,application/json" className="sr-only" tabIndex={-1} aria-label="Choose documentation file"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); e.target.value = '' }} />
          </div>

          <div className="card mt-8">
            <h2 className="mb-3 !text-[18px]">Or paste content</h2>
            <TextArea label="Documentation text" rows={8} value={paste} onChange={(e) => setPaste(e.target.value)} spellCheck={false} placeholder="Paste Markdown, JSON or YAML" />
            <div className="mt-3 flex justify-end">
              <button type="button" className="btn btn-outline" disabled={!paste.trim()} onClick={() => run('pasted-content.' + (detectFormat('', paste) === 'markdown' ? 'md' : detectFormat('', paste)), paste)}>Preview import</button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="card flex flex-wrap items-end justify-between gap-4 !p-5">
            <div>
              <p className="t-label m-0 text-muted">File</p>
              <p className="t-title m-0">{res.fileName}</p>
              <p className="t-caption m-0 text-muted">Detected as <strong>{res.format.toUpperCase()}</strong>{res.format === 'markdown' ? '' : ''} · {res.items.length} component{res.items.length === 1 ? '' : 's'} found</p>
            </div>
            <div className="w-52">
              <SelectField label="Treat file as" value={override || res.format} onChange={(e) => { const v = e.target.value as ImportFormat; setOverride(v); run(res.fileName, res.original, v) }}>
                <option value="markdown">Markdown</option><option value="json">JSON</option><option value="yaml">YAML</option>
              </SelectField>
            </div>
          </div>

          {res.errors.length > 0 && (
            <div className="alert alert-danger" role="alert"><Icon name="alert" className="mt-0.5 shrink-0" /><div><strong>Cannot import this file.</strong><ul className="m-0 mt-1 pl-5">{res.errors.map((e, i) => <li key={i}>{e}</li>)}</ul></div></div>
          )}

          {res.items.map((it, i) => (
            <ItemPreview key={i} it={it} index={i} count={res.items.length} selected={!!selected[i]} onSelect={(v) => setSelected((s) => ({ ...s, [i]: v }))}
              conflict={taken.has(it.component.id)} action={actions[i] ?? 'new'} onAction={(a) => setActions((x) => ({ ...x, [i]: a }))} />
          ))}

          <details className="card !p-5">
            <summary className="cursor-pointer font-semibold text-foreground">Original file content</summary>
            <pre className="code mt-3 max-h-96 whitespace-pre-wrap" tabIndex={0}>{res.original}</pre>
          </details>

          <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t hair bg-surface/95 px-4 py-3 backdrop-blur-sm sm:-mx-8 sm:px-8">
            <button type="button" className="btn btn-ghost" onClick={() => setRes(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy || importable === 0} onClick={confirm}>Import {importable} component{importable === 1 ? '' : 's'}</button>
          </div>
        </div>
      )}
    </>
  )
}

function ItemPreview({ it, index, count, selected, onSelect, conflict, action, onAction }: {
  it: ImportItem; index: number; count: number; selected: boolean; onSelect: (v: boolean) => void
  conflict: boolean; action: Action; onAction: (a: Action) => void
}) {
  const c = it.component
  return (
    <section className="card" aria-label={`Preview: ${c.name || c.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {count > 1 && <input type="checkbox" className="mt-1.5" checked={selected} onChange={(e) => onSelect(e.target.checked)} aria-label={`Import ${c.name || c.id}`} />}
          <div>
            <h2>{c.name || <span className="text-muted">Unnamed component</span>}</h2>
            <p className="t-caption m-0 text-muted">ID <code>{c.id}</code></p>
          </div>
        </div>
        {conflict && (
          <div className="w-64">
            <SelectField label={`ID “${c.id}” already exists`} value={action} onChange={(e) => onAction(e.target.value as Action)}>
              <option value="new">Import as a new copy</option><option value="replace">Replace the existing component</option>
            </SelectField>
          </div>
        )}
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
      <span className="sr-only">Item {index + 1} of {count}</span>
    </section>
  )
}
