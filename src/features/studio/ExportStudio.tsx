import { useMemo, useState } from 'react'
import { useLibrary } from '@/app/store'
import { Icon } from '@/components/ui/icons'
import { download } from '@/io/export'
import { buildPackage } from '@/package/build'
import { createPackageZip, packageFileName } from '@/package/zip'
import type { PackageFile, PackageIssue } from '@/package/types'
import { EXPORT_PROFILES, type ExportProfile, type Project } from '@/schema/project'
import { Panel } from './shared'
import type { Edit } from './useProjectDraft'

interface Node { name: string; path?: string; file?: PackageFile; children: Map<string, Node> }

function tree(files: PackageFile[]): Node {
  const root: Node = { name: '', children: new Map() }
  for (const f of files) {
    let n = root
    f.path.split('/').forEach((seg, i, a) => {
      if (!n.children.has(seg)) n.children.set(seg, { name: seg, children: new Map() })
      n = n.children.get(seg)!
      if (i === a.length - 1) { n.file = f; n.path = f.path }
    })
  }
  return root
}

function Tree({ node, selected, onSelect, depth = 0 }: { node: Node; selected: string; onSelect: (p: string) => void; depth?: number }) {
  const kids = [...node.children.values()].sort((a, b) => Number(!!a.file) - Number(!!b.file) || a.name.localeCompare(b.name))
  return (
    <ul className="m-0 list-none p-0" role={depth === 0 ? 'tree' : 'group'} aria-label={depth === 0 ? 'Package structure' : undefined}>
      {kids.map((k) => (
        <li key={k.name} role="treeitem" aria-selected={k.path === selected} aria-expanded={k.file ? undefined : true}>
          {k.file ? (
            <button type="button" onClick={() => onSelect(k.path!)} aria-current={k.path === selected ? 'true' : undefined}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left ${k.path === selected ? 'bg-soft text-foreground font-semibold' : 'text-ink hover:bg-secondary'}`} style={{ paddingLeft: depth * 14 + 8 }}>
              <Icon name="file" size={14} className="shrink-0 text-muted" /><span className="truncate">{k.name}</span>
            </button>
          ) : (
            <>
              <p className="m-0 flex items-center gap-2 px-2 py-1 font-semibold text-foreground" style={{ paddingLeft: depth * 14 + 8 }}><Icon name="layers" size={14} className="shrink-0 text-muted" />{k.name}/</p>
              <Tree node={k} selected={selected} onSelect={onSelect} depth={depth + 1} />
            </>
          )}
        </li>
      ))}
    </ul>
  )
}

const LEVEL = { error: ['badge-danger', 'x', 'Error'], warning: ['badge-warning', 'alert', 'Warning'], info: ['badge-info', 'info', 'Info'] } as const
const IssueRow = ({ i }: { i: PackageIssue }) => (
  <li className="flex flex-wrap items-start gap-3 border-b hair py-2.5">
    <span className={`badge ${LEVEL[i.level][0]}`}><Icon name={LEVEL[i.level][1]} size={12} />{LEVEL[i.level][2]}</span>
    <span className="min-w-0 flex-1">{i.message}</span>
    <code className="t-caption text-muted">{i.code}</code>
  </li>
)

export function ExportStudio({ project, edit }: { project: Project; edit: Edit }) {
  const { components, toast } = useLibrary()
  const profile = project.exportSettings.profile
  const pkg = useMemo(() => buildPackage({ project, components, profile, now: new Date() }), [project, components, profile])
  const [selected, setSelected] = useState('')
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const file = pkg.files.find((f) => f.path === selected) ?? pkg.files.find((f) => f.path === 'README.md') ?? pkg.files[0]
  const errors = pkg.issues.filter((i) => i.level === 'error'), warnings = pkg.issues.filter((i) => i.level === 'warning'), info = pkg.issues.filter((i) => i.level === 'info')
  const blocked = pkg.files.length === 0 || (errors.length > 0 && !ack)

  async function run() {
    setBusy(true)
    try { download(packageFileName(project.id, profile), await createPackageZip(pkg), 'application/zip'); toast(errors.length ? 'Package downloaded with errors recorded in manifest.json.' : 'Package downloaded.', errors.length ? 'info' : 'success') }
    catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Export profile" description="Choose who the package is for. The preview below updates as you edit.">
        <div role="radiogroup" aria-label="Export profile" className="grid gap-3 md:grid-cols-2">
          {EXPORT_PROFILES.map((p) => (
            <label key={p.id} className={`card flex cursor-pointer items-start gap-3 !p-4 ${profile === p.id ? '!border-[var(--ring)] bg-soft' : ''}`}>
              <input type="radio" name="profile" className="mt-1" checked={profile === p.id} onChange={() => { setAck(false); edit((x) => { x.exportSettings.profile = p.id as ExportProfile }) }} />
              <span><span className="block font-semibold text-foreground">{p.label}</span><span className="t-caption block text-muted">{p.summary}</span></span>
            </label>
          ))}
        </div>
      </Panel>

      <Panel title="Package validation" description="Checked before export: references, documentation, IDs, schema, tokens, paths, required files and links.">
        <div role="status" aria-live="polite" className="mb-4 flex flex-wrap gap-2">
          <span className={`badge ${errors.length ? 'badge-danger' : 'badge-success'}`}><Icon name={errors.length ? 'x' : 'check'} size={12} />{errors.length} error{errors.length === 1 ? '' : 's'}</span>
          <span className={`badge ${warnings.length ? 'badge-warning' : 'badge-neutral'}`}><Icon name="alert" size={12} />{warnings.length} warning{warnings.length === 1 ? '' : 's'}</span>
          <span className="badge badge-info"><Icon name="info" size={12} />{info.length} note{info.length === 1 ? '' : 's'}</span>
          {errors.length === 0 && <span className="t-caption self-center text-muted">{warnings.length ? 'Valid, with warnings. Review them before sharing.' : 'The package is valid.'}</span>}
        </div>
        {errors.length > 0 && <div className="alert alert-danger mb-4" role="alert"><Icon name="alert" className="mt-0.5 shrink-0" /><span>This package is not valid. Fix the errors below, or export anyway. The errors are recorded in <code>manifest.json</code>.</span></div>}
        {pkg.issues.length > 0 && (
          <>
            <ul className="m-0 list-none border-t hair p-0">{[...errors, ...warnings].map((i, k) => <IssueRow key={k} i={i} />)}</ul>
            {info.length > 0 && <details className="mt-3"><summary className="cursor-pointer font-semibold text-foreground">{info.length} note{info.length === 1 ? '' : 's'} about documentation gaps</summary><ul className="m-0 mt-2 list-none border-t hair p-0">{info.map((i, k) => <IssueRow key={k} i={i} />)}</ul></details>}
          </>
        )}
      </Panel>

      <Panel title="Package preview" description={`${pkg.files.length} file${pkg.files.length === 1 ? '' : 's'} in ${pkg.rootFolder}/. Pick a file to read exactly what will be written.`}>
        {pkg.files.length === 0 ? <p className="hint !mt-0">Nothing would be generated yet. Document at least one component.</p> : (
          <div className="grid min-w-0 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
            <div className="min-w-0 rounded-xl border hair p-2"><p className="t-label m-0 px-2 py-1 text-muted">{pkg.rootFolder}/</p><Tree node={tree(pkg.files)} selected={file?.path ?? ''} onSelect={setSelected} /></div>
            <div className="min-w-0">
              {file && <>
                <p className="t-caption m-0 mb-2 text-muted"><code>{file.path}</code> · {file.description}</p>
                <pre className="code max-h-[32rem] whitespace-pre-wrap break-words" tabIndex={0} aria-label={`Preview of ${file.path}`}>{file.content}</pre>
              </>}
            </div>
          </div>
        )}
        {pkg.excluded.length > 0 && <p className="hint">Left out because nothing is documented: {pkg.excluded.join(', ')}.</p>}
      </Panel>

      <div className="flex flex-wrap items-center justify-between gap-4">
        {errors.length > 0 ? <label className="flex items-center gap-2 text-foreground"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />Export anyway, with {errors.length} error{errors.length === 1 ? '' : 's'}</label> : <span />}
        <button type="button" className="btn btn-primary btn-lg" onClick={run} disabled={blocked || busy}><Icon name="download" size={16} />Download ZIP</button>
      </div>
    </div>
  )
}
