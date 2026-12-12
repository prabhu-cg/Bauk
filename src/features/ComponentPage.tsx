import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { DocStatusBadge, LevelBadge, StatusBadge } from '@/components/ui/badges'
import { ConfirmDialog, Menu } from '@/components/ui/overlays'
import { Icon } from '@/components/ui/icons'
import { EditorDrawer, EDITOR_ORDER, type EditorSection } from '@/components/editor/EditorDrawer'
import { completeness, SECTION_KEYS, SECTION_LABELS, type Component } from '@/schema/component'
import { validate } from '@/schema/validate'
import { copyText, download, exportAs, fileNameFor, FORMAT_META, type ExportFormat } from '@/io/export'
import { createPackage } from '@/io/backup'
import { DocView } from './DocView'
import { RenameDrawer } from './RenameDrawer'
import { NotFound } from './NotFound'

type Tab = 'document' | 'checks' | 'export'

export function ComponentPage() {
  const { id = '' } = useParams()
  const { components, ready, remove, duplicate, toast } = useLibrary()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<Tab>('document')
  const [del, setDel] = useState(false)
  const [renaming, setRenaming] = useState(false)

  const c = components.find((x) => x.id === id)
  const issues = useMemo(() => (c ? validate(c, { knownIds: components.map((x) => x.id) }) : []), [c, components])
  const comp = useMemo(() => (c ? completeness(c) : null), [c])

  if (!ready) return <p className="text-muted" role="status">Loading…</p>
  if (!c || !comp) return <NotFound />

  const editParam = sp.get('edit')
  const editing: EditorSection | null = editParam && ([...EDITOR_ORDER, 'notes'] as string[]).includes(editParam) ? (editParam as EditorSection) : editParam ? 'identity' : null
  const setEdit = (s: EditorSection | null) => setSp(s ? { edit: s } : {}, { replace: true })
  const counts = { error: issues.filter((i) => i.level === 'error').length, warning: issues.filter((i) => i.level === 'warning').length, suggestion: issues.filter((i) => i.level === 'suggestion').length }

  return (
    <>
      <p className="t-caption mb-3"><Link to="/components">← Components</Link></p>
      <PageHeader title={c.name || 'Untitled component'}
        lead={<span className="flex flex-wrap items-center gap-2"><DocStatusBadge status={c.docStatus} /><code>{c.id}</code>{c.category && <span>· {c.category}</span>}</span>}
        actions={<>
          <button type="button" className="btn btn-outline btn-sm no-print" onClick={() => window.print()}>Print</button>
          <button type="button" className="btn btn-primary" onClick={() => setEdit('identity')}><Icon name="edit" size={16} />Edit</button>
          <Menu label="More actions" items={[
            { label: 'Rename…', icon: 'edit', onSelect: () => setRenaming(true) },
            { label: 'Duplicate', icon: 'copy', onSelect: async () => { try { const d = await duplicate(c.id); if (d) { toast('Duplicated.'); nav(`/components/${d.id}`) } } catch (e) { toast((e as Error).message, 'error') } } },
            'separator',
            { label: 'Delete…', icon: 'trash', danger: true, onSelect: () => setDel(true) },
          ]} />
        </>} />

      <section aria-label="Documentation completeness" className="card mb-8 !p-5 no-print">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="!text-[16px] font-sans !font-semibold" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0 }}>Documentation completeness</h2>
          <p className="t-caption tnum m-0 text-muted">{comp.provided} of {comp.total} sections provided · {comp.unknown} unknown · {comp.notApplicable} not applicable · {comp.notProvided} not provided</p>
        </div>
        <div className="progress mt-3" role="progressbar" aria-label="Sections provided" aria-valuemin={0} aria-valuemax={comp.total} aria-valuenow={comp.provided}><span style={{ width: '100%', transform: `scaleX(${comp.provided / comp.total})` }} /></div>
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0">
          {SECTION_KEYS.map((k) => (
            <li key={k}><button type="button" className="badge badge-neutral cursor-pointer" onClick={() => setEdit(k)} aria-label={`${SECTION_LABELS[k]}: ${comp.bySection[k].replace('-', ' ')}. Edit.`}>
              <StatusDot s={comp.bySection[k]} />{SECTION_LABELS[k]}
            </button></li>
          ))}
        </ul>
        <p className="hint !mb-0">A count of documented sections, not a quality score. It does not mean the component is accessible, correct or production-ready.</p>
      </section>

      <Tabs label="Component views" value={tab} onChange={setTab} tabs={[
        { id: 'document', label: 'Document' },
        { id: 'checks', label: 'Checks', badge: <span className="tnum t-label rounded-full bg-secondary px-1.5">{issues.length}</span> },
        { id: 'export', label: 'Export' },
      ]}>
        {tab === 'document' && <DocView c={c} />}
        {tab === 'checks' && (
          <div>
            <p className="mb-4 text-muted tnum" role="status">{counts.error} errors · {counts.warning} warnings · {counts.suggestion} suggestions. Deterministic checks of what is written. They cannot judge correctness or certify accessibility.</p>
            {issues.length === 0 ? <div className="alert alert-success"><Icon name="check" className="mt-0.5" />No issues found by Bauk's checks.</div> : (
              <ul className="card m-0 list-none divide-y divide-[var(--border)] !p-0">
                {issues.map((i, k) => (
                  <li key={k} className="flex flex-wrap items-start gap-3 px-5 row-pad">
                    <LevelBadge level={i.level} />
                    <span className="min-w-0 flex-1">{i.message}</span>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEdit((i.section === 'identity' || i.section === 'screenshots' ? i.section : i.section) as EditorSection)}>Fix in {SECTION_LABELS[i.section]}</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {tab === 'export' && <ExportPanel c={c} />}
      </Tabs>

      {editing && (
        <EditorDrawer key={c.id} component={c} section={editing} onSection={setEdit} onClose={() => setEdit(null)}
          onIdChange={(newId) => nav(`/components/${newId}?edit=${editing}`, { replace: true })} />
      )}
      <ConfirmDialog open={del} onClose={() => setDel(false)} title={`Delete “${c.name || c.id}”?`} description="This permanently removes the component and its screenshots from this browser."
        onConfirm={async () => { try { await remove(c.id); toast('Component deleted.'); nav('/components') } catch (e) { toast((e as Error).message, 'error') } }} />
      <RenameDrawer component={renaming ? c : null} onClose={() => setRenaming(false)} />
    </>
  )
}

function ExportPanel({ c }: { c: Component }) {
  const { prefs, toast } = useLibrary()
    const [fmt, setFmt] = useState<ExportFormat>(prefs.export.defaultFormat)
    const text = useMemo(() => exportAs(c, fmt, prefs.export), [fmt, c, prefs.export])
    return (
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Export format" className="flex gap-1 rounded-full border border-[var(--border-strong)] p-1">
            {(Object.keys(FORMAT_META) as ExportFormat[]).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={fmt === f} onClick={() => setFmt(f)}
                className={`btn btn-sm border-0 ${fmt === f ? 'btn-primary' : 'btn-ghost'}`}>{FORMAT_META[f].label}</button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline btn-sm" onClick={async () => toast((await copyText(text)) ? `${FORMAT_META[fmt].label} copied to clipboard.` : 'Could not copy. Select the text and copy manually.', 'info')}><Icon name="copy" size={15} />Copy</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => download(fileNameFor(c, fmt), text, FORMAT_META[fmt].mime)}><Icon name="download" size={15} />Download {fileNameFor(c, fmt)}</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={async () => download(`${c.id}-package.zip`, await createPackage([c], ['markdown', 'json', 'yaml'], prefs.export), 'application/zip')}>Package (.zip)</button>
          </div>
        </div>
        <pre className="code max-h-[60vh]" tabIndex={0} aria-label={`${FORMAT_META[fmt].label} preview`}><code style={{ background: 'none', padding: 0 }}>{text}</code></pre>
        <p className="hint">All formats are generated from the same canonical schema (v{c.schemaVersion}). The package includes Markdown, JSON, YAML and your screenshots.</p>
      </div>
    )
}

function StatusDot({ s }: { s: string }) {
  return <StatusBadgeInline s={s} />
}
function StatusBadgeInline({ s }: { s: string }) {
  // compact icon + sr text; the visible label follows in the parent
  if (s === 'provided') return <><Icon name="check" size={12} className="text-success" /><span className="sr-only">provided</span></>
  if (s === 'unknown') return <><span aria-hidden="true" className="text-info">?</span></>
  if (s === 'not-applicable') return <><span aria-hidden="true" className="text-muted">n/a</span></>
  return <><span aria-hidden="true" className="text-muted">○</span></>
}
void StatusBadge
