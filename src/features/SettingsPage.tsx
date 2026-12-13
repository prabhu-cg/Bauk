import { useEffect, useRef, useState } from 'react'
import { useLibrary } from '@/app/store'
import { PageHeader } from '@/components/PageHeader'
import { CheckField, SelectField } from '@/components/ui/fields'
import { ConfirmDialog } from '@/components/ui/overlays'
import { createBackup, createPackage, restoreBackup } from '@/io/backup'
import { download } from '@/io/export'
import * as db from '@/storage/db'
import type { ExportFormat } from '@/io/export'
import { BAUK_VERSION } from '@/lib/version'
import { SCHEMA_VERSION } from '@/schema/component'

const Block = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section aria-labelledby={id} className="card"><h2 id={id} className="mb-4 !text-[20px]">{title}</h2>{children}</section>
)

export function SettingsPage() {
  const { prefs, setPrefs, components, project, refresh, toast } = useLibrary()
  const [clear, setClear] = useState(false)
  const [restoreFile, setRestoreFile] = useState<File | null>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [usage, setUsage] = useState<{ usage?: number; quota?: number }>({})
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => { void db.estimateUsage().then(setUsage) }, [components.length])
  const stamp = new Date().toISOString().slice(0, 10)

  async function doBackup() {
    try { download(`bauk-backup-${stamp}.zip`, await createBackup(), 'application/zip'); toast('Backup downloaded.') } catch (e) { toast((e as Error).message, 'error') }
  }
  async function doRestore() {
    if (!restoreFile) return
    try {
      const s = await restoreBackup(restoreFile, mode)
      await refresh()
      toast(`Restored ${s.components} component${s.components === 1 ? '' : 's'} and ${s.attachments} image${s.attachments === 1 ? '' : 's'}${s.skipped.length ? `. ${s.skipped.length} item(s) skipped.` : '.'}`, s.skipped.length ? 'info' : 'success')
    } catch (e) { toast((e as Error).message, 'error') }
    setRestoreFile(null)
  }
  async function doClear() {
    try { await db.clearAll(); await db.ensureDefaultProject(); await refresh(); toast('All local data cleared.') } catch (e) { toast((e as Error).message, 'error') }
    setClear(false)
  }
  const mb = (n?: number) => (n == null ? '—' : `${(n / 1024 / 1024).toFixed(1)} MB`)

  return (
    <>
      <PageHeader title="Settings" lead="Preferences are stored in this browser only." />
      <div className="flex max-w-3xl flex-col gap-6">
        <Block id="appearance" title="Appearance">
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField label="Theme" value={prefs.theme} onChange={(e) => setPrefs({ ...prefs, theme: e.target.value as 'light' | 'dark' })} hint="Bauk does not follow your operating system. Print is always light.">
              <option value="light">Light</option><option value="dark">Dark</option>
            </SelectField>
            <SelectField label="Density" value={prefs.density} onChange={(e) => setPrefs({ ...prefs, density: e.target.value as 'comfortable' | 'compact' })} hint="Compact tightens padding in lists and cards.">
              <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
            </SelectField>
          </div>
        </Block>

        <Block id="export" title="Export preferences">
          <div className="flex flex-col gap-4">
            <SelectField label="Default export format" value={prefs.export.defaultFormat} onChange={(e) => setPrefs({ ...prefs, export: { ...prefs.export, defaultFormat: e.target.value as ExportFormat } })}>
              <option value="markdown">Markdown</option><option value="json">JSON</option><option value="yaml">YAML</option>
            </SelectField>
            <CheckField label="Show gaps in Markdown" hint="Lists sections as “Not provided”, “Unknown” or “Not applicable” instead of omitting them. Recommended: it keeps missing information visible to readers and agents."
              checked={prefs.export.showGaps} onChange={(e) => setPrefs({ ...prefs, export: { ...prefs.export, showGaps: e.target.checked } })} />
            <CheckField label="Include completeness summary in Markdown" hint="A factual count of documented sections and check results."
              checked={prefs.export.includeCompleteness} onChange={(e) => setPrefs({ ...prefs, export: { ...prefs.export, includeCompleteness: e.target.checked } })} />
          </div>
        </Block>

        <Block id="backup" title="Backup and restore">
          <p className="mt-0 text-muted">A backup is a plain ZIP containing every project, every component as JSON and your original screenshots. No account needed, no proprietary format.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={doBackup} disabled={components.length === 0}>Export backup</button>
            <button type="button" className="btn btn-outline" disabled={components.length === 0}
              onClick={async () => { download(`bauk-docs-${stamp}.zip`, await createPackage(components, ['markdown', 'json', 'yaml'], prefs.export, project.id), 'application/zip') }}>Export all documentation</button>
            <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()}>Restore from backup…</button>
            <input ref={fileRef} type="file" accept=".zip,application/zip" className="sr-only" tabIndex={-1} aria-label="Choose Bauk backup file"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) setRestoreFile(f); e.target.value = '' }} />
          </div>
          {restoreFile && (
            <div className="mt-5 rounded-xl border hair bg-surface p-4" role="group" aria-label="Restore options">
              <p className="t-title m-0">Restore “{restoreFile.name}”</p>
              <fieldset className="mt-3 border-0 p-0">
                <legend className="label">How should it be applied?</legend>
                <label className="mb-1 flex items-center gap-2"><input type="radio" name="mode" checked={mode === 'merge'} onChange={() => setMode('merge')} /> Merge: add components; same IDs are overwritten</label>
                <label className="flex items-center gap-2"><input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} /> Replace: delete everything here first</label>
              </fieldset>
              <div className="mt-4 flex gap-2">
                <button type="button" className={`btn ${mode === 'replace' ? 'btn-danger' : 'btn-primary'}`} onClick={doRestore}>Restore</button>
                <button type="button" className="btn btn-ghost" onClick={() => setRestoreFile(null)}>Cancel</button>
              </div>
            </div>
          )}
        </Block>

        <Block id="data" title="Local data">
          <p className="mt-0 tnum text-muted">{components.length} component{components.length === 1 ? '' : 's'} · browser storage used {mb(usage.usage)}{usage.quota ? ` of about ${mb(usage.quota)}` : ''}.</p>
          <button type="button" className="btn btn-danger mt-3" onClick={() => setClear(true)}>Clear local data…</button>
        </Block>

        <Block id="about" title="About Bauk">
          <p className="mt-0">Bauk is a deterministic design-system documentation tool. It turns what you write into structured Markdown, JSON and YAML that developers and AI coding agents can rely on.</p>
          <ul className="m-0 pl-5 text-muted">
            <li>Version {BAUK_VERSION} · schema {SCHEMA_VERSION}</li>
            <li>No account, no backend, no analytics. Everything runs and is stored in this browser.</li>
            <li>No AI or LLM is used, and screenshots are never analysed.</li>
            <li>Fonts: Newsreader and DM Sans, bundled locally.</li>
          </ul>
        </Block>
      </div>

      <ConfirmDialog open={clear} onClose={() => setClear(false)} onConfirm={doClear} confirmLabel="Delete everything" title="Clear all local data?"
        description={`This permanently deletes ${components.length} component${components.length === 1 ? '' : 's'} and all screenshots from this browser. Preferences are kept. Export a backup first if you might need them.`} />
    </>
  )
}
