import { completeness, SCHEMA_VERSION, SECTION_KEYS, SECTION_LABELS, type Component } from '@/schema/component'
import { PROJECT_SCHEMA_VERSION, type ExportProfile, type Project } from '@/schema/project'
import { pathProblem, resolveLink } from './paths'
import type { PackageFile, PackageIssue } from './types'

export interface ValidateInput {
  project: Project
  /** Every component of the project, documented or not. */
  components: Component[]
  /** Components that made it into the package. */
  included: Component[]
  excluded: string[]
  profile: ExportProfile
  files: PackageFile[]
}

const has = (s: string | undefined) => !!s && s.trim() !== ''
const norm = (s: string) => s.trim().toLowerCase()

function cmp(a: string, b: string): number {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d }
  return 0
}

/** Names of tokens a component refers to, from every place a token can be listed. */
function tokenRefs(c: Component): string[] {
  const names: string[] = []
  for (const g of ['color', 'typography', 'spacing', 'radius', 'border', 'shadow', 'elevation', 'motion'] as const) names.push(...c.tokens[g])
  names.push(...c.tokens.custom.map((t) => t.name))
  for (const v of c.variants) names.push(...v.tokens)
  for (const s of c.states) names.push(...s.tokens)
  return [...new Set(names.map((n) => n.trim()).filter(Boolean))]
}

const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

/** Deterministic checks of the package that would be written. Errors make the package invalid. */
export function validatePackage(input: ValidateInput): PackageIssue[] {
  const { project, components, included, excluded, files, profile } = input
  const out: PackageIssue[] = []
  const add = (level: PackageIssue['level'], code: string, message: string, path?: string) => out.push({ level, code, message, path })

  // Nothing to export
  if (!included.length) add('error', 'package.empty', components.length ? 'No component has any documented section, so there is nothing to export. Document at least one component.' : 'This project has no components. Add and document at least one before exporting.')

  // Duplicate IDs
  const seen = new Map<string, string>()
  for (const c of components) {
    const k = norm(c.id)
    if (seen.has(k)) add('error', 'id.duplicate', `Component ID “${c.id}” duplicates “${seen.get(k)}” (IDs are compared without regard to case).`)
    else seen.set(k, c.id)
  }
  const dupIn = (label: string, ids: string[]) => { const s = new Set<string>(); for (const i of ids) { if (s.has(i)) add('error', 'id.duplicate', `Two ${label} share the ID “${i}”.`); s.add(i) } }
  dupIn('principles', project.principles.map((p) => p.id))
  dupIn('instructions', project.instructions.map((p) => p.id))

  // Component references
  const known = new Set(components.map((c) => norm(c.id)))
  const excl = new Set(excluded.map(norm))
  for (const c of components) {
    for (const r of c.relationships) {
      if (!has(r.target)) continue
      const t = norm(r.target)
      if (t === norm(c.id)) add('warning', 'ref.self', `${c.name || c.id} lists itself as a related component.`)
      else if (!known.has(t)) add('error', 'ref.broken', `${c.name || c.id} refers to “${r.target}”, which is not a component in this project.`)
      else if (excl.has(t)) add('warning', 'ref.excluded', `${c.name || c.id} refers to “${r.target}”, which has no documentation and is left out of the package.`)
    }
    for (const id of c.principleIds) if (!project.principles.some((p) => p.id === id)) add('error', 'ref.principle', `${c.name || c.id} follows a principle (“${id}”) that no longer exists in this project.`)
  }

  // Missing documentation
  for (const id of excluded) { const c = components.find((x) => x.id === id); add('warning', 'doc.empty', `${c?.name || id} has no documented sections and is left out of the package.`) }
  for (const c of included) {
    const comp = completeness(c)
    const missing = SECTION_KEYS.filter((k) => comp.bySection[k] === 'not-provided')
    if (missing.length) add('info', 'doc.gaps', `${c.name || c.id}: ${missing.length} of ${comp.total} sections not provided (${missing.map((k) => SECTION_LABELS[k]).join(', ')}). The exported file says so.`)
    if (!has(c.description)) add('info', 'doc.description', `${c.name || c.id} has no short description.`)
  }
  if (!has(project.description)) add('info', 'doc.project', 'The design system has no description.')
  if (project.principles.length === 0 && project.instructions.every((i) => !i.include || !has(i.body)) && (profile === 'coding-agent' || profile === 'complete')) {
    add('warning', 'agent.thin', 'No shared principles or instructions are defined, so AGENTS.md and SKILL.md contain only component discovery.')
  }

  // Schema compatibility
  for (const c of components) {
    const v = c.schemaVersion
    if (cmp(v, SCHEMA_VERSION) > 0) add('error', 'schema.newer', `${c.name || c.id} uses schema ${v}, newer than this version of Bauk (${SCHEMA_VERSION}).`)
    else if (cmp(v, SCHEMA_VERSION) < 0) add('warning', 'schema.older', `${c.name || c.id} uses schema ${v} and is exported as ${SCHEMA_VERSION}.`)
  }
  if (cmp(project.schemaVersion, PROJECT_SCHEMA_VERSION) > 0) add('error', 'schema.newer', `The project uses schema ${project.schemaVersion}, newer than this version of Bauk (${PROJECT_SCHEMA_VERSION}).`)

  // Token references
  const catalogue = new Set(project.tokens.entries.map((e) => e.name.trim()).filter(Boolean))
  const refs = included.flatMap((c) => tokenRefs(c).map((t) => ({ c, t })))
  if (catalogue.size) {
    for (const { c, t } of refs) if (!catalogue.has(t)) add('warning', 'token.unresolved', `${c.name || c.id} references token “${t}”, which is not in the token catalogue.`)
    const names = project.tokens.entries.map((e) => e.name.trim()).filter(Boolean)
    for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i))) add('warning', 'token.duplicate', `The token “${n}” is listed more than once in the catalogue.`)
  } else if (refs.length) {
    add('info', 'token.nocatalog', `${new Set(refs.map((r) => r.t)).size} token name${new Set(refs.map((r) => r.t)).size === 1 ? ' is' : 's are'} referenced by components, but the project has no token catalogue to check them against.`)
  }

  // Package paths
  const lower = new Map<string, string>()
  for (const f of files) {
    const prob = pathProblem(f.path)
    if (prob) add('error', 'path.invalid', `The path “${f.path}” ${prob}.`, f.path)
    const k = f.path.toLowerCase()
    if (lower.has(k)) add('error', 'path.duplicate', `Two files would be written to “${f.path}” (paths are compared without regard to case).`, f.path)
    else lower.set(k, f.path)
    if (!f.content.trim()) add('error', 'file.empty', `“${f.path}” would be empty.`, f.path)
  }

  // Required instruction files for the profile
  const need = ['README.md']
  if (profile === 'coding-agent' || profile === 'complete') need.push('AGENTS.md', '.agents/skills/design-system/SKILL.md')
  const have = new Set(files.map((f) => f.path))
  for (const n of need) if (!have.has(n)) add('error', 'file.required', `The ${profile} profile requires “${n}”, but it could not be generated.`, n)
  if (included.length && !have.has('design-system/overview.md')) add('error', 'file.required', 'The overview “design-system/overview.md” could not be generated.', 'design-system/overview.md')

  // Internal links
  for (const f of files) {
    if (!/\.md$/i.test(f.path)) continue
    let m: RegExpExecArray | null
    LINK.lastIndex = 0
    const body = f.content.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, '')
    while ((m = LINK.exec(body))) {
      const href = m[1]
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('//')) continue
      const clean = href.split('#')[0].split('?')[0]
      if (!clean) continue
      let target: string | null
      try { target = resolveLink(f.path, decodeURI(clean)) } catch { target = null }
      if (target === null) add('error', 'link.broken', `“${f.path}” links to “${href}”, which leaves the package.`, f.path)
      else if (!have.has(target) && !files.some((x) => x.path.toLowerCase() === target!.toLowerCase())) add('error', 'link.broken', `“${f.path}” links to “${href}”, but no such file is in the package.`, f.path)
    }
  }

  const rank = { error: 0, warning: 1, info: 2 } as const
  return out.sort((a, b) => rank[a.level] - rank[b.level])
}
