import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { Progress } from '@/components/Progress'
import { DocStatusBadge, LevelBadge } from '@/components/ui/badges'
import { ConfirmDialog, Menu } from '@/components/ui/overlays'
import { Icon } from '@/components/ui/icons'
import { useDraft } from '@/components/editor/useDraft'
import {
  AccessibilitySection, AnatomySection, BehaviourSection, IdentitySection, ImplementationSection, NotesSection, PropertiesSection,
  PurposeSection, ResponsiveSection, StatesSection, TokensSection, UsageSection, VariantsSection, type SectionProps,
} from '@/components/editor/sections'
import { ScreenshotsSection } from '@/components/editor/Screenshots'
import { completeness, sectionStatus, SECTION_LABELS, type Component, type EffectiveStatus, type SectionKey } from '@/schema/component'
import { validate } from '@/schema/validate'
import { copyText, download, exportAs, fileNameFor, FORMAT_META, type ExportFormat } from '@/io/export'
import { createPackage } from '@/io/backup'
import { DocView } from './DocView'
import { RenameDrawer } from './RenameDrawer'
import { NotFound } from './NotFound'
import { nextUp } from './nextUp'

export type EditSection = SectionKey | 'identity' | 'screenshots' | 'notes'

const GROUPS: Array<{ title: string; items: EditSection[] }> = [
  { title: 'Basics', items: ['identity', 'purpose'] },
  { title: 'Structure', items: ['anatomy', 'variants', 'properties', 'states'] },
  { title: 'Behaviour', items: ['behaviour', 'accessibility', 'usage', 'responsive'] },
  { title: 'Build', items: ['tokens', 'implementation', 'screenshots'] },
]
const LABELS: Record<EditSection, string> = { ...SECTION_LABELS, notes: 'Imported notes' }
const ALL_SECTIONS = GROUPS.flatMap((g) => g.items)

const STATUS_ICON: Record<EffectiveStatus | 'none', { glyph: string; text: string; cls: string }> = {
  provided: { glyph: '✓', text: 'provided', cls: 'text-success' },
  'not-provided': { glyph: '○', text: 'not provided', cls: 'text-muted' },
  unknown: { glyph: '?', text: 'unknown', cls: 'text-info' },
  'not-applicable': { glyph: '–', text: 'not applicable', cls: 'text-muted' },
  none: { glyph: '', text: '', cls: '' },
}

export function ComponentWorkspace() {
  const { id = '' } = useParams()
  const { components, ready } = useLibrary()
  const c = components.find((x) => x.id === id)
  if (!ready) return <p className="text-muted" role="status">Loading…</p>
  if (!c) return <NotFound />
  return <Workspace key={c.id} component={c} />
}

type View = 'edit' | 'preview' | 'checks' | 'export'

function Workspace({ component }: { component: Component }) {
  const params = useParams()
  const nav = useNavigate()
  const { components, save, rename, remove, duplicate, toast } = useLibrary()
  const persistedId = useRef(component.id)
  const [del, setDel] = useState(false)
  const [renaming, setRenaming] = useState(false)

  const [seg1, seg2] = (params['*'] ?? '').split('/')
  const view = (['edit', 'preview', 'checks', 'export'] as string[]).includes(seg1) ? (seg1 as View) : null
  const section: EditSection = (ALL_SECTIONS as string[]).includes(seg2) || seg2 === 'notes' ? (seg2 as EditSection) : 'identity'

  const base = `/app/components/${component.id}`
  const persist = async (c: Component) => {
    if (c.id !== persistedId.current) {
      await rename(persistedId.current, c)
      persistedId.current = c.id
      nav(`/app/components/${c.id}/${seg1 || 'edit'}${seg2 ? `/${seg2}` : ''}`, { replace: true })
      return c
    }
    return save(c)
  }
  const { draft, update, flush, state, savedAt, error } = useDraft(component, persist)

  const allIds = components.map((c) => c.id)
  const issues = useMemo(() => validate(draft, { knownIds: allIds }), [draft, components]) // eslint-disable-line react-hooks/exhaustive-deps
  const comp = useMemo(() => completeness(draft), [draft])
  const counts = { error: issues.filter((i) => i.level === 'error').length, warning: issues.filter((i) => i.level === 'warning').length, suggestion: issues.filter((i) => i.level === 'suggestion').length }

  useEffect(() => { document.title = `${draft.name || 'Untitled component'} — Bauk` }, [draft.name])

  if (!view) return <Navigate to={comp.provided > 0 ? `${base}/preview` : `${base}/edit/identity`} replace />

  const saveLabel = state === 'saving' ? 'Saving…' : state === 'dirty' ? 'Unsaved changes' : state === 'error' ? 'Not saved' : savedAt ? `Saved ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'All changes saved'
  const tabCls = ({ isActive }: { isActive: boolean }) => `ws-tab ${isActive ? 'is-active' : ''}`

  return (
    <>
      <nav aria-label="Breadcrumb" className="t-caption mb-2"><Link to="/app/components" className="text-muted no-underline hover:text-foreground">← Components</Link></nav>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate">{draft.name || 'Untitled component'}</h1>
          <p className="t-caption m-0 mt-1 flex flex-wrap items-center gap-2 text-muted"><DocStatusBadge status={draft.docStatus} /><code>{draft.id}</code>{draft.category && <span>· {draft.category}</span>}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 pr-1" role="status" aria-live="polite">
            <Icon name={state === 'error' ? 'alert' : state === 'saved' ? 'check' : 'save'} size={14} className={state === 'error' ? 'text-danger' : 'text-muted'} />
            <span className={`t-caption tnum ${state === 'error' ? 'text-danger' : 'text-muted'}`}>{saveLabel}</span>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { void flush().then(() => toast('Saved to this browser.')) }} disabled={state === 'saving'}>Save now</button>
          <Menu label="More actions" items={[
            { label: 'Rename…', icon: 'edit', onSelect: () => setRenaming(true) },
            { label: 'Duplicate', icon: 'copy', onSelect: async () => { try { await flush(); const d = await duplicate(draft.id); if (d) { toast('Duplicated.'); nav(`/app/components/${d.id}/edit/identity`) } } catch (e) { toast((e as Error).message, 'error') } } },
            { label: 'Print document', icon: 'file', onSelect: () => { nav(`${base}/preview`); setTimeout(() => window.print(), 150) } },
            'separator',
            { label: 'Delete…', icon: 'trash', danger: true, onSelect: () => setDel(true) },
          ]} />
        </div>
      </header>
      {state === 'error' && error && <div className="alert alert-danger mb-4" role="alert"><Icon name="alert" className="mt-0.5 shrink-0" /><span><strong>Changes are not being saved.</strong> {error}</span></div>}

      <nav aria-label="Component views" className="relative mb-6 flex gap-1 overflow-x-auto border-b hair no-print">
        <NavLink to={`${base}/edit/${section}`} className={tabCls}>Edit</NavLink>
        <NavLink to={`${base}/preview`} className={tabCls}>Preview</NavLink>
        <NavLink to={`${base}/checks`} className={tabCls}>Checks {counts.error > 0 ? <span className="badge badge-danger ml-1" aria-label={`${counts.error} error${counts.error > 1 ? 's' : ''}`}>{counts.error}</span> : <span className="tnum t-label ml-1 rounded-full bg-secondary px-1.5">{issues.length}</span>}</NavLink>
        <NavLink to={`${base}/export`} className={tabCls}>Export</NavLink>
      </nav>

      {view === 'edit' && <EditView c={draft} update={update} section={section} issues={issues} comp={comp} base={base} allIds={allIds} onIdCommit={(idv) => update((d) => { d.id = idv })} />}
      {view === 'preview' && <DocView c={draft} />}
      {view === 'checks' && <ChecksView c={draft} issues={issues} counts={counts} base={base} />}
      {view === 'export' && <ExportPanel c={draft} onBeforeExport={flush} />}

      <ConfirmDialog open={del} onClose={() => setDel(false)} title={`Delete “${draft.name || draft.id}”?`} description="This permanently removes the component and its screenshots from this browser."
        onConfirm={async () => { try { await remove(persistedId.current); toast('Component deleted.'); nav('/app/components') } catch (e) { toast((e as Error).message, 'error') } }} />
      <RenameDrawer component={renaming ? draft : null} onClose={() => setRenaming(false)} />
    </>
  )
}

function EditView({ c, update, section, issues, comp, base, allIds, onIdCommit }: {
  c: Component; update: SectionProps['update']; section: EditSection; issues: ReturnType<typeof validate>
  comp: ReturnType<typeof completeness>; base: string; allIds: string[]; onIdCommit: (id: string) => void
}) {
  const { toast } = useLibrary()
  const nav = useNavigate()
  const main = useRef<HTMLDivElement>(null)
  const groups = c.importedNotes.length ? [...GROUPS, { title: 'Review', items: ['notes' as EditSection] }] : GROUPS
  const order = groups.flatMap((g) => g.items)
  const idx = order.indexOf(section)
  const upcoming = nextUp(c, section === 'identity' || section === 'screenshots' || section === 'notes' ? undefined : section)

  useEffect(() => { main.current?.querySelector<HTMLElement>('#sec-title')?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }) }, [section])

  const sIssues = issues.filter((i) => i.section === section)
  const props: SectionProps = { c, update, issues: sIssues, knownIds: allIds }
  const statusOf = (s: EditSection): EffectiveStatus | 'none' => (s === 'identity' || s === 'screenshots' || s === 'notes' ? 'none' : sectionStatus(c, s))
  const errorsOf = (s: EditSection) => issues.filter((i) => i.section === s && i.level === 'error').length

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside aria-label="Document progress" className="min-w-0 lg:sticky lg:top-16 lg:self-start">
        <div className="mb-3 px-1">
          <p className="t-caption tnum m-0 mb-1.5 text-muted"><strong className="text-foreground">{comp.provided} of {comp.total}</strong> sections provided</p>
          <Progress value={comp.provided} max={comp.total} label="Sections provided" />
        </div>
        <div className="mb-1 lg:hidden">
          <label htmlFor="section-picker" className="label">Section</label>
          <select id="section-picker" className="field" value={section} onChange={(e) => nav(`${base}/edit/${e.target.value}`)}>
            {groups.map((g) => (
              <optgroup key={g.title} label={g.title}>
                {g.items.map((s) => <option key={s} value={s}>{LABELS[s]}{statusOf(s) === 'provided' ? ' ✓' : ''}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <nav aria-label="Sections" className="relative hidden lg:block">
          <div className="flex gap-4 lg:flex-col lg:gap-4">
            {groups.map((g) => (
              <div key={g.title} className="shrink-0">
                <p className="t-label m-0 mb-1 px-3 text-muted">{g.title}</p>
                <ul className="m-0 flex list-none gap-1 p-0 lg:flex-col">
                  {g.items.map((s) => {
                    const st = STATUS_ICON[statusOf(s)]
                    const e = errorsOf(s)
                    return (
                      <li key={s}>
                        <NavLink to={`${base}/edit/${s}`} className="rail-link" aria-current={s === section ? 'page' : undefined}>
                          <span className="flex-1">{LABELS[s]}</span>
                          {e > 0 && <span className="badge badge-danger" aria-label={`${e} error${e > 1 ? 's' : ''}`}>{e}</span>}
                          {st.glyph && <><span aria-hidden="true" className={`w-4 text-center font-semibold ${st.cls}`}>{st.glyph}</span><span className="sr-only">{st.text}</span></>}
                        </NavLink>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>
      </aside>

      <div ref={main} className="sheet min-w-0 p-6 sm:p-8">
        {section === 'identity' && <IdentitySection {...props} onIdCommit={onIdCommit} />}
        {section === 'purpose' && <PurposeSection {...props} />}
        {section === 'anatomy' && <AnatomySection {...props} />}
        {section === 'variants' && <VariantsSection {...props} />}
        {section === 'properties' && <PropertiesSection {...props} />}
        {section === 'states' && <StatesSection {...props} />}
        {section === 'behaviour' && <BehaviourSection {...props} />}
        {section === 'accessibility' && <AccessibilitySection {...props} />}
        {section === 'usage' && <UsageSection {...props} />}
        {section === 'responsive' && <ResponsiveSection {...props} />}
        {section === 'tokens' && <TokensSection {...props} />}
        {section === 'implementation' && <ImplementationSection {...props} />}
        {section === 'screenshots' && <ScreenshotsSection {...props} toast={toast} />}
        {section === 'notes' && <NotesSection {...props} />}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t hair pt-5">
          {idx > 0 ? <Link to={`${base}/edit/${order[idx - 1]}`} className="btn btn-ghost btn-sm">← {LABELS[order[idx - 1]]}</Link> : <span />}
          {idx < order.length - 1
            ? <Link to={`${base}/edit/${order[idx + 1]}`} className="btn btn-primary btn-sm">{LABELS[order[idx + 1]]} →</Link>
            : <Link to={`${base}/preview`} className="btn btn-primary btn-sm">Preview document →</Link>}
        </div>
        {upcoming && upcoming.key !== order[idx + 1] && (
          <p className="t-caption mt-3 mb-0 text-right text-muted">Still empty: <Link to={`${base}/edit/${upcoming.key}`}>{upcoming.label}</Link></p>
        )}
      </div>
    </div>
  )
}

export function ChecksView({ c, issues, counts, base, readOnly }: { readOnly?: boolean; c: Component; issues: ReturnType<typeof validate>; counts: Record<string, number>; base: string }) {
  void c
  return (
    <div className="max-w-3xl">
      <p className="mt-0 mb-5 text-muted tnum" role="status">{counts.error} errors · {counts.warning} warnings · {counts.suggestion} suggestions. These are deterministic checks of what is written. They cannot judge correctness or certify accessibility.</p>
      {issues.length === 0 ? <div className="alert alert-success"><Icon name="check" className="mt-0.5" />No issues found by Bauk's checks.</div> : (
        (['error', 'warning', 'suggestion'] as const).map((lvl) => {
          const list = issues.filter((i) => i.level === lvl)
          if (!list.length) return null
          return (
            <section key={lvl} className="mb-6" aria-label={`${lvl}s`}>
              <ul className="sheet m-0 list-none divide-y divide-[var(--border)] !p-0">
                {list.map((i, k) => (
                  <li key={k} className="flex flex-wrap items-start gap-3 px-5 row-pad">
                    <LevelBadge level={i.level} />
                    <span className="min-w-0 flex-1">{i.message}</span>
                    {readOnly ? <span className="t-caption text-muted">{SECTION_LABELS[i.section]}</span> : <Link to={`${base}/edit/${i.section}`} className="btn btn-ghost btn-xs">Fix in {SECTION_LABELS[i.section]}</Link>}
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}
    </div>
  )
}

export function ExportPanel({ c, onBeforeExport }: { c: Component; onBeforeExport: () => Promise<void> }) {
  const { prefs, toast, project } = useLibrary()
  const [fmt, setFmt] = useState<ExportFormat>(prefs.export.defaultFormat)
  const text = useMemo(() => exportAs(c, fmt, prefs.export), [fmt, c, prefs.export])
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Export format" className="flex gap-1 rounded-full border border-[var(--border-strong)] bg-card p-1">
          {(Object.keys(FORMAT_META) as ExportFormat[]).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={fmt === f} onClick={() => setFmt(f)}
              className={`btn btn-sm border-0 ${fmt === f ? 'btn-primary' : 'btn-ghost'}`}>{FORMAT_META[f].label}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={async () => toast((await copyText(text)) ? `${FORMAT_META[fmt].label} copied to clipboard.` : 'Could not copy. Select the text and copy manually.', 'info')}><Icon name="copy" size={15} />Copy</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await onBeforeExport(); download(fileNameFor(c, fmt), text, FORMAT_META[fmt].mime) }}><Icon name="download" size={15} />Download {fileNameFor(c, fmt)}</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={async () => download(`${c.id}-package.zip`, await createPackage([c], ['markdown', 'json', 'yaml'], prefs.export, project.id), 'application/zip')}>Package (.zip)</button>
        </div>
      </div>
      <pre className="code max-h-[60vh]" tabIndex={0} aria-label={`${FORMAT_META[fmt].label} preview`}><code style={{ background: 'none', padding: 0 }}>{text}</code></pre>
      <p className="hint">All formats are generated from the same canonical schema (v{c.schemaVersion}). The package includes Markdown, JSON, YAML and your screenshots.</p>
    </div>
  )
}
