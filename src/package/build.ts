import * as yaml from 'js-yaml'
import { z } from 'zod'
import { completeness, componentSchema, SCHEMA_VERSION, TOKEN_GROUPS, type Component } from '@/schema/component'
import {
  EXPORT_PROFILES, FRAMEWORK_LABELS, PLATFORM_LABELS, PRINCIPLE_CATEGORIES, principleCategoryLabel,
  type ExportProfile, type Instruction, type Principle, type Project,
} from '@/schema/project'
import { toJSON, toMarkdown, defaultExportPrefs } from '@/io/export'
import { BAUK_VERSION } from '@/lib/version'
import { fileSlug, relLink, ROOT_FOLDER } from './paths'
import { validatePackage } from './validate'
import type { BuiltPackage, PackageFile, PackageInput } from './types'

/** Files each profile contains. `agents` and `skill` are the only agent-facing files. */
export const PROFILE_FILES: Record<ExportProfile, { agents: boolean; skill: boolean; implementation: boolean; tokens: boolean; schema: boolean; data: boolean }> = {
  'general-ai': { agents: false, skill: false, implementation: false, tokens: false, schema: false, data: false },
  'coding-agent': { agents: true, skill: true, implementation: true, tokens: true, schema: false, data: false },
  'developer-docs': { agents: false, skill: false, implementation: true, tokens: true, schema: true, data: false },
  complete: { agents: true, skill: true, implementation: true, tokens: true, schema: true, data: true },
}

export const PATHS = {
  readme: 'README.md',
  manifest: 'manifest.json',
  agents: 'AGENTS.md',
  skill: '.agents/skills/design-system/SKILL.md',
  overview: 'design-system/overview.md',
  principles: 'design-system/principles.md',
  accessibility: 'design-system/accessibility.md',
  implementation: 'design-system/implementation.md',
  tokens: 'design-system/tokens/README.md',
  schema: 'design-system/schemas/component.schema.json',
}

const has = (s: string | undefined | null) => !!s && s.trim() !== ''
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n+/g, ' ').trim()
const clip = (s: string, n = 140) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t }
const nz = (s: string) => (has(s) ? s.trim() : '')

interface Ctx {
  project: Project
  profile: ExportProfile
  included: Component[]
  path: Map<string, string>          // component id -> package path
  principles: Principle[]
  instr: (kind: string) => Instruction[]
  has: (path: string) => boolean
  now: Date
}

const link = (from: string, to: string, label: string) => `[${label}](${relLink(from, to)})`
const compLink = (ctx: Ctx, from: string, id: string, label?: string) => {
  const p = ctx.path.get(id)
  const c = ctx.included.find((x) => x.id === id)
  const text = label ?? c?.name ?? id
  return p ? link(from, p, text) : text
}

function principleLines(list: Principle[]): string {
  return list.filter((p) => has(p.title) || has(p.statement)).map((p) => {
    const head = has(p.title) ? `**${p.title.trim()}**` : ''
    const body = nz(p.statement)
    return `- ${head}${head && body ? '. ' : ''}${body}${has(p.rationale) ? ` _Why: ${p.rationale.trim().replace(/\s+/g, ' ')}_` : ''}`
  }).join('\n')
}

function instructionBlocks(list: Instruction[], level = 3): string {
  return list.map((i) => `${has(i.title) ? `${'#'.repeat(level)} ${i.title.trim()}\n\n` : ''}${i.body.trim()}`).join('\n\n')
}

/** Titles the project actually uses, in a stable order. */
function categorised(principles: Principle[]) {
  const ids = [...PRINCIPLE_CATEGORIES.map((c) => c.id as string), ...new Set(principles.map((p) => p.category).filter((c) => !PRINCIPLE_CATEGORIES.some((x) => x.id === c)))]
  return ids.map((id) => ({ id, label: principleCategoryLabel(id), items: principles.filter((p) => p.category === id && (has(p.title) || has(p.statement))) })).filter((g) => g.items.length)
}

const purposeOf = (c: Component) => clip(has(c.purpose.primaryPurpose) ? c.purpose.primaryPurpose : c.description)

function componentTable(ctx: Ctx, from: string): string {
  const rows = ctx.included.map((c) =>
    `| ${compLink(ctx, from, c.id, cell(c.name || c.id))} | ${cell(c.category) || '—'} | ${c.docStatus.replace('-', ' ')} | ${cell(purposeOf(c)) || '—'} |`)
  return ['| Component | Category | Status | Purpose |', '| --- | --- | --- | --- |', ...rows].join('\n')
}

const REL_PHRASE: Record<string, (a: string, b: string) => string> = {
  'belongs-to': (a, b) => `${a} belongs to ${b}`,
  'related-to': (a, b) => `${a} is related to ${b}`,
  uses: (a, b) => `${a} uses ${b}`,
  'used-within': (a, b) => `${a} is used within ${b}`,
  'pairs-with': (a, b) => `${a} pairs with ${b}`,
}

/** Relationship edges whose target is a documented component in the package. */
export function edgesOf(ctx: Pick<Ctx, 'included'>) {
  const ids = new Set(ctx.included.map((c) => c.id))
  const out: Array<{ from: Component; to: string; type: string; note: string }> = []
  for (const c of ctx.included) for (const r of c.relationships) if (has(r.target) && ids.has(r.target) && r.target !== c.id) out.push({ from: c, to: r.target, type: r.type.trim(), note: r.note.trim() })
  return out
}

// ───────────────────────────── generators ─────────────────────────────

function overview(ctx: Ctx): string | null {
  const p = ctx.project
  const at = PATHS.overview
  const out: string[] = [`# ${p.name}`]
  if (has(p.description)) out.push(p.description.trim())
  const meta = [
    has(p.version) && `- **Version:** ${p.version.trim()}`,
    `- **Status:** ${p.status}`,
    p.platform !== 'unspecified' && `- **Platform:** ${PLATFORM_LABELS[p.platform]}`,
    p.framework !== 'unspecified' && `- **Framework:** ${FRAMEWORK_LABELS[p.framework]}`,
    has(p.brand.name) && `- **Brand:** ${p.brand.name.trim()}`,
    has(p.brand.website) && `- **Website:** ${p.brand.website.trim()}`,
  ].filter(Boolean)
  out.push(meta.join('\n'))
  if (has(p.brand.description)) out.push(`## Brand\n\n${p.brand.description.trim()}`)
  if (has(p.documentationConventions)) out.push(`## Documentation conventions\n\n${p.documentationConventions.trim()}`)
  const general = ctx.instr('general')
  if (general.length) out.push(`## General rules\n\n${instructionBlocks(general)}`)
  out.push(`## Components\n\n${componentTable(ctx, at)}`)
  const edges = edgesOf(ctx)
  if (edges.length) {
    const phrase = (e: (typeof edges)[number]) => {
      const a = compLink(ctx, at, e.from.id), b = compLink(ctx, at, e.to)
      const f = REL_PHRASE[e.type]
      return `- ${f ? f(a, b) : has(e.type) ? `${a} — ${e.type} — ${b}` : `${a} — ${b}`}${has(e.note) ? `: ${e.note}` : ''}`
    }
    out.push(`## Relationships\n\n${edges.map(phrase).join('\n')}`)
  }
  return out.join('\n\n') + '\n'
}

function principlesDoc(ctx: Ctx): string | null {
  const groups = categorised(ctx.principles)
  if (!groups.length) return null
  return [`# Design principles`, `Shared principles for ${ctx.project.name}. Components list the principles they follow.`,
    ...groups.map((g) => `## ${g.label}\n\n${principleLines(g.items)}`)].join('\n\n') + '\n'
}

function accessibilityDoc(ctx: Ctx): string | null {
  const at = PATHS.accessibility
  const pr = ctx.principles.filter((p) => p.category === 'accessibility' && (has(p.title) || has(p.statement)))
  const ins = ctx.instr('accessibility')
  const rows = ctx.included.map((c) => ({ c, a: c.accessibility })).filter(({ a }) => has(a.semanticElement) || has(a.accessibleName) || has(a.keyboardNavigation))
  if (!pr.length && !ins.length && !rows.length) return null
  const out = ['# Accessibility', `Accessibility conventions for ${ctx.project.name}. These describe documented intent; they do not certify that any component is accessible. Test with real assistive technology.`]
  if (pr.length) out.push(`## Principles\n\n${principleLines(pr)}`)
  if (ins.length) out.push(`## Conventions\n\n${instructionBlocks(ins)}`)
  if (rows.length) {
    const table = ['| Component | Semantic element | Accessible name | Keyboard |', '| --- | --- | --- | --- |',
      ...rows.map(({ c, a }) => `| ${compLink(ctx, at, c.id, cell(c.name || c.id))} | ${cell(a.semanticElement) || '—'} | ${cell(clip(a.accessibleName, 90)) || '—'} | ${cell(clip(a.keyboardNavigation, 90)) || '—'} |`)].join('\n')
    out.push(`## Per-component documentation\n\n${table}`)
  }
  return out.join('\n\n') + '\n'
}

function implementationDoc(ctx: Ctx): string | null {
  const p = ctx.project
  const naming = ctx.instr('naming'), framework = ctx.instr('framework'), coding = ctx.instr('coding'), responsive = ctx.instr('responsive'), prohibited = ctx.instr('prohibited')
  const rp = ctx.principles.filter((x) => x.category === 'responsive' && (has(x.title) || has(x.statement)))
  const np = ctx.principles.filter((x) => x.category === 'naming' && (has(x.title) || has(x.statement)))
  const target = [p.platform !== 'unspecified' && `- **Platform:** ${PLATFORM_LABELS[p.platform]}`, p.framework !== 'unspecified' && `- **Framework:** ${FRAMEWORK_LABELS[p.framework]}`].filter(Boolean)
  if (!target.length && !naming.length && !framework.length && !coding.length && !responsive.length && !prohibited.length && !rp.length && !np.length) return null
  const out = ['# Implementation']
  if (target.length) out.push(`## Target\n\n${target.join('\n')}`)
  if (np.length || naming.length) out.push(`## Naming\n\n${[np.length ? principleLines(np) : '', naming.length ? instructionBlocks(naming, 3) : ''].filter(Boolean).join('\n\n')}`)
  if (framework.length) out.push(`## Framework conventions\n\n${instructionBlocks(framework)}`)
  if (coding.length) out.push(`## Coding conventions\n\n${instructionBlocks(coding)}`)
  if (rp.length || responsive.length) out.push(`## Responsive conventions\n\n${[rp.length ? principleLines(rp) : '', responsive.length ? instructionBlocks(responsive) : ''].filter(Boolean).join('\n\n')}`)
  if (prohibited.length) out.push(`## Prohibited patterns\n\n${instructionBlocks(prohibited)}`)
  return out.join('\n\n') + '\n'
}

export function tokenNamesOf(c: Component): string[] {
  const names: string[] = []
  for (const g of TOKEN_GROUPS) names.push(...c.tokens[g])
  names.push(...c.tokens.custom.map((t) => t.name))
  for (const v of c.variants) names.push(...v.tokens)
  for (const s of c.states) names.push(...s.tokens)
  return [...new Set(names.map((n) => n.trim()).filter(Boolean))]
}

function tokensDoc(ctx: Ctx): string | null {
  const t = ctx.project.tokens
  const entries = t.entries.filter((e) => has(e.name))
  if (!has(t.guidance) && !entries.length) return null
  const at = PATHS.tokens
  const out = ['# Tokens', 'A catalogue of token names and usage guidance. Bauk does not store token values or resolve them.']
  if (has(t.guidance)) out.push(`## Usage guidance\n\n${t.guidance.trim()}`)
  if (entries.length) {
    const users = new Map<string, Component[]>()
    for (const c of ctx.included) for (const n of tokenNamesOf(c)) users.set(n, [...(users.get(n) ?? []), c])
    const groups = [...new Set(entries.map((e) => e.group))]
    for (const g of groups) {
      const rows = entries.filter((e) => e.group === g).map((e) => {
        const u = users.get(e.name.trim()) ?? []
        return `| \`${e.name.trim()}\` | ${cell(e.description) || '—'} | ${u.length ? u.map((c) => compLink(ctx, at, c.id, c.name || c.id)).join(', ') : '—'} |`
      })
      out.push(`## ${g.charAt(0).toUpperCase()}${g.slice(1)}\n\n| Token | Description | Used by |\n| --- | --- | --- |\n${rows.join('\n')}`)
    }
  }
  return out.join('\n\n') + '\n'
}

function componentDoc(ctx: Ctx, c: Component): string {
  const at = ctx.path.get(c.id)!
  let md = toMarkdown(c, defaultExportPrefs)
  // Turn "- **target**" entries under Related components into links to the documented component.
  for (const r of c.relationships) {
    const to = ctx.path.get(r.target)
    if (to && has(r.target)) md = md.split(`\n- **${r.target}**`).join(`\n- [**${r.target}**](${relLink(at, to)})`)
  }
  const applied = c.principleIds.map((id) => ctx.principles.find((p) => p.id === id)).filter((p): p is Principle => !!p && (has(p.title) || has(p.statement)))
  if (applied.length) md = md.trimEnd() + `\n\n## Design principles applied\n\n${principleLines(applied)}\n`
  return md.endsWith('\n') ? md : md + '\n'
}

function selectionList(ctx: Ctx): string {
  return ctx.included.filter((c) => c.purpose.whenToUse.some(has) || c.purpose.whenNotToUse.some(has)).map((c) => {
    const use = c.purpose.whenToUse.filter(has).map((s) => s.trim().replace(/[.;]$/, '')).join('; ')
    const not = c.purpose.whenNotToUse.filter(has).map((s) => s.trim().replace(/[.;]$/, '')).join('; ')
    return `- **${c.name || c.id}**${use ? ` — use when: ${use}.` : ''}${not ? ` Do not use when: ${not}.` : ''}`
  }).join('\n')
}

function agentsDoc(ctx: Ctx): string {
  const p = ctx.project, at = PATHS.agents
  const out: string[] = [`# ${p.name}: agent instructions`]
  out.push(has(p.description) ? p.description.trim() : '')
  out.push('_Generated by Bauk from human-written documentation. Nothing here was produced by an AI model._')

  const meta = [has(p.version) && `- Version: ${p.version.trim()}`, p.platform !== 'unspecified' && `- Platform: ${PLATFORM_LABELS[p.platform]}`, p.framework !== 'unspecified' && `- Framework: ${FRAMEWORK_LABELS[p.framework]}`, has(p.brand.name) && `- Brand: ${p.brand.name.trim()}`].filter(Boolean)
  const ov = [meta.join('\n'), has(p.brand.description) ? p.brand.description.trim() : '', has(p.documentationConventions) ? `**Documentation conventions.** ${p.documentationConventions.trim()}` : ''].filter(Boolean)
  if (ov.length) out.push(`## Design-system overview\n\n${ov.join('\n\n')}`)

  const general = ctx.instr('general')
  if (general.length) out.push(`## General rules\n\n${instructionBlocks(general)}`)

  const groups = categorised(ctx.principles.filter((x) => x.category !== 'accessibility' && x.category !== 'responsive'))
  if (groups.length) out.push(`## Design principles\n\n${groups.map((g) => `### ${g.label}\n\n${principleLines(g.items)}`).join('\n\n')}`)

  out.push([
    '## Component discovery',
    `Component documentation lives in \`design-system/components/\`, one file per component.`,
    '1. Before building or changing UI, find the matching component in the index below.\n2. Read its file before using it. Anything marked _Not provided_ or _Unknown_ is undocumented: ask rather than assume.\n3. If no listed component fits, say so and ask before creating a new one.',
    componentTable(ctx, at),
  ].join('\n\n'))

  const sel = selectionList(ctx), usage = ctx.instr('component-usage')
  if (sel || usage.length) out.push(`## Component selection rules\n\n${[usage.length ? instructionBlocks(usage) : '', sel ? `### Choosing a component\n\n${sel}` : ''].filter(Boolean).join('\n\n')}`)

  const impl = [...ctx.principles.filter((x) => x.category === 'naming').length ? [`### Naming principles\n\n${principleLines(ctx.principles.filter((x) => x.category === 'naming'))}`] : [], ctx.instr('naming').length ? [`### Naming conventions\n\n${instructionBlocks(ctx.instr('naming'), 4)}`] : [], ctx.instr('framework').length ? [`### Framework\n\n${instructionBlocks(ctx.instr('framework'), 4)}`] : [], ctx.instr('coding').length ? [`### Coding\n\n${instructionBlocks(ctx.instr('coding'), 4)}`] : []].flat()
  if (impl.length) out.push(`## Implementation conventions\n\n${impl.join('\n\n')}`)

  const ap = ctx.principles.filter((x) => x.category === 'accessibility'), ai = ctx.instr('accessibility')
  if (ap.length || ai.length || ctx.has(PATHS.accessibility)) out.push(`## Accessibility requirements\n\n${[ap.length ? principleLines(ap) : '', ai.length ? instructionBlocks(ai) : '', ctx.has(PATHS.accessibility) ? `Per-component details: ${link(at, PATHS.accessibility, 'accessibility.md')}.` : ''].filter(Boolean).join('\n\n')}`)

  const rp = ctx.principles.filter((x) => x.category === 'responsive'), ri = ctx.instr('responsive')
  if (rp.length || ri.length) out.push(`## Responsive requirements\n\n${[rp.length ? principleLines(rp) : '', ri.length ? instructionBlocks(ri) : ''].filter(Boolean).join('\n\n')}`)

  if (ctx.has(PATHS.tokens)) {
    const t = ctx.project.tokens
    out.push(`## Token usage rules\n\n${[has(t.guidance) ? t.guidance.trim() : '', t.entries.some((e) => has(e.name)) ? `Use tokens from the catalogue instead of raw values: ${link(at, PATHS.tokens, 'design-system/tokens/README.md')}.` : `Details: ${link(at, PATHS.tokens, 'design-system/tokens/README.md')}.`].filter(Boolean).join('\n\n')}`)
  }

  const pro = ctx.instr('prohibited')
  if (pro.length) out.push(`## Prohibited implementation patterns\n\n${instructionBlocks(pro)}`)

  const refs = [
    `- ${link(at, PATHS.overview, 'Design-system overview')}`,
    ctx.has(PATHS.principles) && `- ${link(at, PATHS.principles, 'Design principles')}`,
    ctx.has(PATHS.accessibility) && `- ${link(at, PATHS.accessibility, 'Accessibility')}`,
    ctx.has(PATHS.implementation) && `- ${link(at, PATHS.implementation, 'Implementation')}`,
    ctx.has(PATHS.tokens) && `- ${link(at, PATHS.tokens, 'Tokens')}`,
    ctx.has(PATHS.skill) && `- ${link(at, PATHS.skill, 'Design-system skill')}`,
    `- ${link(at, PATHS.readme, 'Package README')}`,
  ].filter(Boolean)
  out.push(`## Documentation references\n\n${refs.join('\n')}`)
  return out.filter((s) => s !== '').join('\n\n') + '\n'
}

function skillDoc(ctx: Ctx): string {
  const p = ctx.project, at = PATHS.skill
  const name = p.name.trim()
  const description = clip(`Build, review or change UI using the ${name} design system. Use when a task adds or edits a screen, component, form or layout, chooses a component, or applies this system's tokens, accessibility or responsive rules.`, 1000)
  const front = `---\n${yaml.dump({ name: 'design-system', description }, { lineWidth: -1 }).trimEnd()}\n---`
  const out: string[] = [front, `# ${name} design system`]

  out.push(`## Purpose\n\n${has(p.description) ? p.description.trim() : `Documentation and conventions for ${name}.`} This skill points to the documented components, rules and tokens. It contains no generated guidance beyond what the team wrote.`)
  out.push(`## When to use this skill\n\n- A task creates or changes user interface that should follow ${name}.\n- A task asks which component to use, or how a component behaves.\n- A review checks UI against ${name}.`)
  out.push(`## Component discovery workflow\n\n1. Read the component index in ${link(at, PATHS.overview, 'overview.md')}.\n2. Open the file of each component you plan to use. They are in \`design-system/components/\`.\n3. Treat _Not provided_ and _Unknown_ as undocumented. Ask rather than assume.\n4. If no component fits, say so and ask before creating a new one.\n\n${componentTable(ctx, at)}`)

  const frame = [ctx.project.framework !== 'unspecified' && `Framework: ${FRAMEWORK_LABELS[ctx.project.framework]}.`, ctx.project.platform !== 'unspecified' && `Platform: ${PLATFORM_LABELS[ctx.project.platform]}.`].filter(Boolean).join(' ')
  const implBlocks = [...ctx.instr('framework'), ...ctx.instr('coding'), ...ctx.instr('naming')]
  out.push(`## Component implementation guidance\n\n${[frame, 'Implement properties exactly as documented: names, types, allowed values and defaults. Implement every documented state.', implBlocks.length ? instructionBlocks(implBlocks) : '', ctx.has(PATHS.implementation) ? `More: ${link(at, PATHS.implementation, 'implementation.md')}.` : ''].filter(Boolean).join('\n\n')}`)

  if (ctx.has(PATHS.tokens)) out.push(`## Token usage guidance\n\n${[has(ctx.project.tokens.guidance) ? ctx.project.tokens.guidance.trim() : '', `Token catalogue: ${link(at, PATHS.tokens, 'tokens/README.md')}.`].filter(Boolean).join('\n\n')}`)

  const ap = ctx.principles.filter((x) => x.category === 'accessibility'), ai = ctx.instr('accessibility')
  if (ap.length || ai.length || ctx.has(PATHS.accessibility)) out.push(`## Accessibility guidance\n\n${[ap.length ? principleLines(ap) : '', ai.length ? instructionBlocks(ai) : '', ctx.has(PATHS.accessibility) ? `Details: ${link(at, PATHS.accessibility, 'accessibility.md')}.` : ''].filter(Boolean).join('\n\n')}`)

  const rp = ctx.principles.filter((x) => x.category === 'responsive'), ri = ctx.instr('responsive')
  if (rp.length || ri.length) out.push(`## Responsive guidance\n\n${[rp.length ? principleLines(rp) : '', ri.length ? instructionBlocks(ri) : ''].filter(Boolean).join('\n\n')}`)

  const pro = ctx.instr('prohibited')
  const check = [
    '- [ ] Every UI element maps to a documented component, or the gap was raised.',
    '- [ ] Property names, types, allowed values and defaults match the component file.',
    ctx.included.some((c) => c.states.some((s) => has(s.name))) && '- [ ] Every documented state of each component used is implemented.',
    (ap.length || ai.length || ctx.included.some((c) => completeness(c).bySection.accessibility === 'provided')) && '- [ ] Semantic element, accessible name and keyboard behaviour follow the component files and accessibility guidance.',
    ctx.has(PATHS.tokens) && '- [ ] Colours, spacing and type use catalogue tokens, not raw values.',
    (rp.length || ri.length) && '- [ ] Responsive requirements are met.',
    pro.length && '- [ ] None of the prohibited implementation patterns are used.',
  ].filter(Boolean)
  out.push(`## Validation checklist\n\n${check.join('\n')}`)

  const refs = [
    `- ${link(at, PATHS.overview, 'Overview and component index')}`,
    ctx.has(PATHS.principles) && `- ${link(at, PATHS.principles, 'Design principles')}`,
    ctx.has(PATHS.accessibility) && `- ${link(at, PATHS.accessibility, 'Accessibility')}`,
    ctx.has(PATHS.implementation) && `- ${link(at, PATHS.implementation, 'Implementation')}`,
    ctx.has(PATHS.tokens) && `- ${link(at, PATHS.tokens, 'Tokens')}`,
    ctx.has(PATHS.agents) && `- ${link(at, PATHS.agents, 'AGENTS.md')}`,
  ].filter(Boolean)
  out.push(`## References\n\n${refs.join('\n')}`)
  return out.join('\n\n') + '\n'
}

function readmeDoc(ctx: Ctx, files: PackageFile[]): string {
  const p = ctx.project, at = PATHS.readme
  const profile = EXPORT_PROFILES.find((x) => x.id === ctx.profile)!
  const out = [`# ${p.name}`, has(p.description) ? p.description.trim() : '']
  out.push([
    `- **Export profile:** ${profile.label}`,
    has(p.version) && `- **Design-system version:** ${p.version.trim()}`,
    `- **Status:** ${p.status}`,
    `- **Components:** ${ctx.included.length}`,
    `- **Generated:** ${ctx.now.toISOString().slice(0, 10)} by Bauk ${BAUK_VERSION} (schema ${SCHEMA_VERSION})`,
  ].filter(Boolean).join('\n'))
  const idx = files.filter((f) => f.path !== at && f.kind !== 'component' && f.kind !== 'data')
  const comps = files.filter((f) => f.kind === 'component')
  out.push(`## Contents\n\n${idx.map((f) => `- ${link(at, f.path, `\`${f.path}\``)}: ${f.description}`).join('\n')}${comps.length ? `\n- \`design-system/components/\`: ${comps.length} component file${comps.length === 1 ? '' : 's'}, listed below` : ''}`)
  if (comps.length) out.push(`## Components\n\n${componentTable(ctx, at)}`)
  const agentFiles = ctx.has(PATHS.agents) || ctx.has(PATHS.skill)
  if (agentFiles) out.push(`## Using this package with a coding agent\n\nCopy ${[ctx.has(PATHS.agents) && '`AGENTS.md`', ctx.has(PATHS.skill) && '`.agents/`', '`design-system/`'].filter(Boolean).join(', ')} to the root of the repository the agent works in.\n\n${ctx.has(PATHS.skill) ? '`SKILL.md` uses the `name` and `description` front matter of the Agent Skills format. Agents differ in where they look for skills and in what they support, so check your agent\'s documentation and move the skill folder if it expects another location. Bauk has not verified this package with any specific agent.' : ''}`.trim())
  out.push('_Generated deterministically from the documentation in Bauk. No AI was used and nothing was added beyond what the team wrote._')
  return out.filter((s) => s !== '').join('\n\n') + '\n'
}

function componentJsonSchema(): string | null {
  try { return JSON.stringify(z.toJSONSchema(componentSchema, { io: 'input', unrepresentable: 'any' }), null, 2) + '\n' } catch { return null }
}

// ───────────────────────────── build ─────────────────────────────

/** Stable, case-insensitive, collision-free path for each component. */
function assignPaths(comps: Component[], dir: string, ext: string): Map<string, string> {
  const used = new Set<string>(), out = new Map<string, string>()
  for (const c of comps) {
    const base = fileSlug(c.id)
    let name = base
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}-${n}`
    used.add(name.toLowerCase())
    out.set(c.id, `${dir}/${name}.${ext}`)
  }
  return out
}

export function buildPackage(input: PackageInput): BuiltPackage {
  const { project, profile } = input
  const now = input.now ?? new Date()
  const flags = PROFILE_FILES[profile]
  const sorted = [...input.components].sort((a, b) => (a.category || '~').localeCompare(b.category || '~') || (a.name || a.id).localeCompare(b.name || b.id))
  const included = sorted.filter((c) => completeness(c).provided > 0)
  const excluded = sorted.filter((c) => completeness(c).provided === 0).map((c) => c.id)

  const path = assignPaths(included, 'design-system/components', 'md')
  const files: PackageFile[] = []
  const add = (f: PackageFile | null) => { if (f && f.content.trim()) files.push(f) }
  const ctx: Ctx = {
    project, profile, included, path, now,
    principles: project.principles,
    instr: (kind) => project.instructions.filter((i) => i.kind === kind && i.include && has(i.body)),
    has: () => false,
  }
  const make = (p: string, kind: PackageFile['kind'], description: string, content: string | null): PackageFile | null => (content ? { path: p, kind, description, content } : null)

  // Documents first, so later files can reference only what exists.
  add(make(PATHS.overview, 'doc', 'Design-system overview and component index', included.length ? overview(ctx) : null))
  add(make(PATHS.principles, 'doc', 'Shared design principles', principlesDoc(ctx)))
  add(make(PATHS.accessibility, 'doc', 'Accessibility conventions', accessibilityDoc(ctx)))
  if (flags.implementation) add(make(PATHS.implementation, 'doc', 'Implementation conventions', implementationDoc(ctx)))
  if (flags.tokens) add(make(PATHS.tokens, 'tokens', 'Token catalogue and usage guidance', tokensDoc(ctx)))
  for (const c of included) add({ path: path.get(c.id)!, kind: 'component', description: `${c.name || c.id}`, content: componentDoc(ctx, c) })
  if (flags.data) {
    const dp = assignPaths(included, 'data/components', 'json')
    for (const c of included) add({ path: dp.get(c.id)!, kind: 'data', description: `${c.name || c.id} (canonical JSON)`, content: toJSON(c) })
  }
  if (flags.schema) add(make(PATHS.schema, 'schema', 'JSON Schema of the component record', componentJsonSchema()))

  // Agent files reference the documents above.
  const present = new Set(files.map((f) => f.path))
  ctx.has = (p) => present.has(p)
  if (flags.skill && included.length) { add(make(PATHS.skill, 'skill', 'Design-system skill for coding agents', skillDoc(ctx))); present.add(PATHS.skill) }
  if (flags.agents && included.length) { add(make(PATHS.agents, 'agents', 'Repository-level instructions for coding agents', agentsDoc(ctx))); present.add(PATHS.agents) }
  add(make(PATHS.readme, 'readme', 'Overview and index of this package', readmeDoc(ctx, files)))

  const order = (f: PackageFile) => ({ readme: 0, manifest: 1, agents: 2, skill: 3, doc: 4, tokens: 5, component: 6, data: 7, schema: 8 }[f.kind])
  files.sort((a, b) => order(a) - order(b) || a.path.localeCompare(b.path))

  // Validate the content files, then record the result in the manifest.
  const issues = validatePackage({ project, components: input.components, included, excluded, profile, files })
  const counts = { errors: issues.filter((i) => i.level === 'error').length, warnings: issues.filter((i) => i.level === 'warning').length, info: issues.filter((i) => i.level === 'info').length }
  const dataPath = flags.data ? assignPaths(included, 'data/components', 'json') : null
  const manifest = {
    format: 'bauk-design-system-package',
    baukVersion: BAUK_VERSION,
    schemaVersion: SCHEMA_VERSION,
    designSystem: { id: project.id, name: project.name, version: project.version, status: project.status },
    generatedAt: now.toISOString(),
    profile: { id: profile, label: EXPORT_PROFILES.find((p) => p.id === profile)!.label },
    components: included.map((c) => ({ id: c.id, name: c.name, category: c.category, status: c.docStatus, path: path.get(c.id)!, ...(dataPath ? { data: dataPath.get(c.id)! } : {}) })),
    excludedComponents: excluded,
    instructionFiles: files.filter((f) => f.kind === 'agents' || f.kind === 'skill' || f.kind === 'doc' || f.kind === 'tokens').map((f) => f.path),
    files: [...files.map((f) => f.path), PATHS.manifest].sort(),
    validation: { status: counts.errors ? 'has-errors' : counts.warnings ? 'has-warnings' : 'valid', ...counts },
  }
  files.splice(1, 0, { path: PATHS.manifest, kind: 'manifest', description: 'Package metadata: versions, components, files, validation result', content: JSON.stringify(manifest, null, 2) + '\n' })

  return { profile, files, issues, counts, excluded, rootFolder: ROOT_FOLDER }
}
