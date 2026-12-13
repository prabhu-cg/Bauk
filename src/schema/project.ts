import { z } from 'zod'
import { FRAMEWORKS, SCHEMA_VERSION, TOKEN_GROUPS, slugify, uid } from './component'

/**
 * A design-system project (v1.1). A project owns its components and the shared,
 * human-written material that sits above them: principles, instructions, a plain
 * token catalogue and export settings. Nothing here is generated or inferred.
 */
export const PROJECT_SCHEMA_VERSION = SCHEMA_VERSION

const str = z.string().default('')
const id = z.string().min(1)

export const PROJECT_STATUSES = ['draft', 'active', 'deprecated'] as const
export const PLATFORMS = ['unspecified', 'web', 'ios', 'android', 'desktop', 'cross-platform'] as const
export const PLATFORM_LABELS: Record<(typeof PLATFORMS)[number], string> = {
  unspecified: 'Not specified', web: 'Web', ios: 'iOS', android: 'Android', desktop: 'Desktop', 'cross-platform': 'Cross-platform',
}
export const FRAMEWORK_LABELS: Record<(typeof FRAMEWORKS)[number], string> = {
  unspecified: 'Not specified', react: 'React', vue: 'Vue', angular: 'Angular', 'web-components': 'Web Components', 'framework-agnostic': 'Framework-agnostic',
}

export const PRINCIPLE_CATEGORIES = [
  { id: 'visual', label: 'Visual design' },
  { id: 'naming', label: 'Component naming' },
  { id: 'interaction', label: 'Interaction' },
  { id: 'content', label: 'Content' },
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'responsive', label: 'Responsive' },
  { id: 'consistency', label: 'Design consistency' },
] as const
export type PrincipleCategory = (typeof PRINCIPLE_CATEGORIES)[number]['id']

export const INSTRUCTION_KINDS = [
  { id: 'general', label: 'General design-system rules' },
  { id: 'naming', label: 'Naming conventions' },
  { id: 'component-usage', label: 'Component usage rules' },
  { id: 'accessibility', label: 'Accessibility conventions' },
  { id: 'responsive', label: 'Responsive conventions' },
  { id: 'framework', label: 'Framework conventions' },
  { id: 'coding', label: 'Coding conventions' },
  { id: 'prohibited', label: 'Prohibited implementation patterns' },
] as const
export type InstructionKind = (typeof INSTRUCTION_KINDS)[number]['id']

export const EXPORT_PROFILES = [
  { id: 'general-ai', label: 'General AI', summary: 'Plain Markdown for chat assistants and prompts: overview, principles, accessibility and every component. No agent files.' },
  { id: 'coding-agent', label: 'Coding Agent', summary: 'Everything a coding agent reads: AGENTS.md, a design-system skill, conventions, tokens and components.' },
  { id: 'developer-docs', label: 'Developer Documentation', summary: 'Human-facing docs for engineers: conventions, tokens, components and the component JSON schema. No agent files.' },
  { id: 'complete', label: 'Complete Design System', summary: 'All of the above, plus each component as canonical JSON for re-import.' },
] as const
export type ExportProfile = (typeof EXPORT_PROFILES)[number]['id']
const PROFILE_IDS = EXPORT_PROFILES.map((p) => p.id) as [ExportProfile, ...ExportProfile[]]

export const principleSchema = z.object({
  id, category: z.string().default('consistency'), title: str, statement: str, rationale: str,
}).passthrough()

export const instructionSchema = z.object({
  id, kind: z.string().default('general'), title: str, body: str,
  /** Included in generated packages (AGENTS.md, SKILL.md, docs). */
  include: z.boolean().default(true),
}).passthrough()

export const tokenEntrySchema = z.object({ id, group: z.string().default('color'), name: str, description: str }).passthrough()

export const projectSchema = z.object({
  schemaVersion: z.string().default(PROJECT_SCHEMA_VERSION),
  id,
  name: z.string().default('Untitled design system'),
  description: str,
  version: str,
  status: z.enum(PROJECT_STATUSES).default('draft'),
  archived: z.boolean().default(false),
  brand: z.object({ name: str, description: str, website: str }).passthrough().default(() => ({ name: '', description: '', website: '' })),
  platform: z.enum(PLATFORMS).default('unspecified'),
  framework: z.enum(FRAMEWORKS).default('unspecified'),
  documentationConventions: str,
  principles: z.array(principleSchema).default([]),
  instructions: z.array(instructionSchema).default([]),
  /** A plain catalogue of token names plus usage guidance. No values, no resolution engine (that is V2). */
  tokens: z.object({ guidance: str, entries: z.array(tokenEntrySchema).default([]) }).passthrough().default(() => ({ guidance: '', entries: [] })),
  exportSettings: z.object({ profile: z.enum(PROFILE_IDS).default('coding-agent') }).passthrough().default(() => ({ profile: 'coding-agent' as ExportProfile })),
  createdAt: z.string(),
  updatedAt: z.string(),
}).passthrough()

export type Project = z.infer<typeof projectSchema>
export type Principle = z.infer<typeof principleSchema>
export type Instruction = z.infer<typeof instructionSchema>
export type TokenEntry = z.infer<typeof tokenEntrySchema>
export { TOKEN_GROUPS }

export function newProject(partial: Partial<Project> = {}): Project {
  const now = new Date().toISOString()
  const name = partial.name ?? 'Untitled design system'
  return projectSchema.parse({ id: slugify(name) || uid('prj'), createdAt: now, updatedAt: now, ...partial, name })
}

/** Accept any stored record from v1.0 ({ id, name, createdAt, updatedAt }) or v1.1. Unknown keys are kept. */
export function migrateProject(raw: unknown): Project {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Project record must be an object')
  const now = new Date().toISOString()
  const r = { ...(raw as Record<string, unknown>) }
  if (!r.createdAt) r.createdAt = now
  if (!r.updatedAt) r.updatedAt = r.createdAt
  r.schemaVersion = PROJECT_SCHEMA_VERSION
  return projectSchema.parse(r)
}

export const principleCategoryLabel = (id: string) => PRINCIPLE_CATEGORIES.find((c) => c.id === id)?.label ?? id
export const instructionKindLabel = (id: string) => INSTRUCTION_KINDS.find((c) => c.id === id)?.label ?? id
