import { z } from 'zod'

/**
 * Bauk canonical component schema — the single source of truth.
 * Every export (Markdown / JSON / YAML) derives from this shape.
 *
 * Provenance model: a section is "provided" or "not-provided" by derivation
 * (does it contain any user content?). Users can explicitly override a section
 * as "unknown" or "not-applicable" via `sectionStatus`. Nothing is ever filled
 * with an assumed default.
 */
export const SCHEMA_VERSION = '1.1.0'

export const SECTION_KEYS = [
  'purpose',
  'anatomy',
  'variants',
  'properties',
  'states',
  'behaviour',
  'accessibility',
  'usage',
  'responsive',
  'tokens',
  'implementation',
] as const
export type SectionKey = (typeof SECTION_KEYS)[number]

export const SECTION_LABELS: Record<SectionKey | 'identity' | 'screenshots', string> = {
  identity: 'Identity',
  purpose: 'Purpose',
  anatomy: 'Anatomy',
  variants: 'Variants',
  properties: 'Properties',
  states: 'States',
  behaviour: 'Behaviour',
  accessibility: 'Accessibility',
  usage: 'Usage guidelines',
  responsive: 'Responsive behaviour',
  tokens: 'Design tokens',
  implementation: 'Implementation notes',
  screenshots: 'Screenshots',
}

const str = z.string().default('')
const strList = z.array(z.string()).default([])
const id = z.string().min(1)

export const DOC_STATUSES = ['draft', 'in-review', 'stable', 'deprecated'] as const
export const PROPERTY_TYPES = ['string', 'number', 'boolean', 'enum', 'object', 'array', 'custom'] as const
export const REQUIRED_VALUES = ['unknown', 'required', 'optional'] as const
export const FRAMEWORKS = ['unspecified', 'react', 'vue', 'angular', 'web-components', 'framework-agnostic'] as const
/** Suggested relationship vocabulary. `type` stays free text so v1.0 records keep their wording. */
export const RELATIONSHIP_TYPES = [
  { id: 'belongs-to', label: 'Belongs to', hint: 'Part of a group, e.g. Text Input belongs to Form Controls.' },
  { id: 'related-to', label: 'Related to', hint: 'Often considered together, e.g. Select and Text Input.' },
  { id: 'uses', label: 'Uses', hint: 'Depends on the other component to work.' },
  { id: 'used-within', label: 'Used within', hint: 'Appears inside the other component, e.g. Button within Dialog.' },
  { id: 'pairs-with', label: 'Pairs with', hint: 'Can be associated with it, e.g. Tooltip with Icon Button.' },
] as const

export const SECTION_STATUS_OVERRIDES = ['unknown', 'not-applicable'] as const
export const TOKEN_GROUPS = ['color', 'typography', 'spacing', 'radius', 'border', 'shadow', 'elevation', 'motion'] as const
export type TokenGroup = (typeof TOKEN_GROUPS)[number]

export const keyValue = z.object({ id, key: str, value: str }).passthrough()

export const purposeSchema = z
  .object({
    problem: str,
    primaryPurpose: str,
    intendedUsers: str,
    whenToUse: strList,
    whenNotToUse: strList,
  })
  .passthrough()

export const anatomyPartSchema = z
  .object({ id, name: str, description: str, optional: z.enum(['unknown', 'required', 'optional']).default('unknown') })
  .passthrough()

export const variantSchema = z
  .object({
    id,
    name: str,
    description: str,
    intendedUsage: str,
    tokens: strList,
    customProperties: z.array(keyValue).default([]),
  })
  .passthrough()

export const propertySchema = z
  .object({
    id,
    name: str,
    type: z.enum(PROPERTY_TYPES).default('string'),
    customType: str,
    description: str,
    required: z.enum(REQUIRED_VALUES).default('unknown'),
    defaultValue: str,
    allowedValues: strList,
    validation: str,
    example: str,
  })
  .passthrough()

export const stateSchema = z
  .object({
    id,
    name: str,
    trigger: str,
    visual: str,
    interaction: str,
    accessibility: str,
    tokens: strList,
  })
  .passthrough()

export const behaviourSchema = z
  .object({
    userInteractions: str,
    keyboard: str,
    mouse: str,
    touch: str,
    events: str,
    validation: str,
    loading: str,
    errorHandling: str,
    empty: str,
    formIntegration: str,
    other: str,
  })
  .passthrough()

export const accessibilitySchema = z
  .object({
    semanticElement: str,
    accessibleName: str,
    accessibleDescription: str,
    keyboardNavigation: str,
    focusManagement: str,
    screenReader: str,
    aria: str,
    contrast: str,
    reducedMotion: str,
    errorAnnouncements: str,
  })
  .passthrough()

export const usageSchema = z
  .object({
    recommended: str,
    incorrect: str,
    dos: strList,
    donts: strList,
    content: str,
    consistency: str,
  })
  .passthrough()

export const responsiveSchema = z
  .object({
    desktop: str,
    tablet: str,
    mobile: str,
    breakpoints: z.array(z.object({ id, name: str, value: str, changes: str }).passthrough()).default([]),
    layoutChanges: str,
    visibilityChanges: str,
    touch: str,
  })
  .passthrough()

export const tokensSchema = z
  .object({
    color: strList,
    typography: strList,
    spacing: strList,
    radius: strList,
    border: strList,
    shadow: strList,
    elevation: strList,
    motion: strList,
    custom: z.array(z.object({ id, group: str, name: str }).passthrough()).default([]),
  })
  .passthrough()

export const implementationSchema = z
  .object({
    framework: z.enum(FRAMEWORKS).default('unspecified'),
    notes: str,
    apiReferences: strList,
    dependencies: strList,
    developerNotes: str,
  })
  .passthrough()

export const codeExampleSchema = z
  .object({ id, title: str, language: str, description: str, code: str })
  .passthrough()

export const relationshipSchema = z
  .object({ id, type: str, target: str, note: str })
  .passthrough()

export const attachmentSchema = z
  .object({
    id,
    fileName: str,
    mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
    size: z.number().default(0),
    caption: str,
    description: str,
    addedAt: str,
  })
  .passthrough()

export const importedNoteSchema = z
  .object({
    id,
    title: str,
    content: str,
    origin: str,
    resolved: z.boolean().default(false),
  })
  .passthrough()

export const sourceSchema = z
  .object({
    kind: z.enum(['created', 'template', 'imported']).default('created'),
    template: str,
    format: z.enum(['', 'markdown', 'json', 'yaml']).default(''),
    fileName: str,
    importedAt: str,
  })
  .passthrough()

export const componentSchema = z
  .object({
    schemaVersion: z.string().default(SCHEMA_VERSION),
    id,
    name: str,
    category: str,
    description: str,
    docStatus: z.enum(DOC_STATUSES).default('draft'),
    version: str,
    tags: strList,
    /** IDs of project-level design principles this component follows (v1.1). */
    principleIds: strList,
    purpose: purposeSchema.default(() => purposeSchema.parse({})),
    anatomy: z.array(anatomyPartSchema).default([]),
    variants: z.array(variantSchema).default([]),
    properties: z.array(propertySchema).default([]),
    states: z.array(stateSchema).default([]),
    behaviour: behaviourSchema.default(() => behaviourSchema.parse({})),
    accessibility: accessibilitySchema.default(() => accessibilitySchema.parse({})),
    usage: usageSchema.default(() => usageSchema.parse({})),
    responsive: responsiveSchema.default(() => responsiveSchema.parse({})),
    tokens: tokensSchema.default(() => tokensSchema.parse({})),
    implementation: implementationSchema.default(() => implementationSchema.parse({})),
    codeExamples: z.array(codeExampleSchema).default([]),
    relationships: z.array(relationshipSchema).default([]),
    attachments: z.array(attachmentSchema).default([]),
    source: sourceSchema.default(() => sourceSchema.parse({})),
    importedNotes: z.array(importedNoteSchema).default([]),
    /** Explicit "unknown" / "not-applicable" declarations. Absent => derived from content. */
    sectionStatus: z.record(z.string(), z.enum(SECTION_STATUS_OVERRIDES)).default({}),
    /** User-defined extra properties; preserved verbatim and never validated. */
    custom: z.array(keyValue).default([]),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .passthrough()

export type Component = z.infer<typeof componentSchema>
export type Purpose = z.infer<typeof purposeSchema>
export type AnatomyPart = z.infer<typeof anatomyPartSchema>
export type Variant = z.infer<typeof variantSchema>
export type Property = z.infer<typeof propertySchema>
export type State = z.infer<typeof stateSchema>
export type Attachment = z.infer<typeof attachmentSchema>
export type CodeExample = z.infer<typeof codeExampleSchema>
export type Relationship = z.infer<typeof relationshipSchema>
export type ImportedNote = z.infer<typeof importedNoteSchema>
export type KeyValue = z.infer<typeof keyValue>

export function uid(prefix = 'x'): string {
  const rnd = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
  return `${prefix}_${rnd.replace(/-/g, '').slice(0, 12)}`
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function newComponent(partial: Partial<Component> = {}): Component {
  const now = new Date().toISOString()
  return componentSchema.parse({ id: 'untitled', createdAt: now, updatedAt: now, ...partial })
}

/** Section status after applying derivation rules. */
export type EffectiveStatus = 'provided' | 'not-provided' | 'unknown' | 'not-applicable'

const hasText = (v: unknown) => typeof v === 'string' && v.trim() !== ''
const anyText = (o: Record<string, unknown>, keys: string[]) => keys.some((k) => hasText(o[k]))
const anyList = (o: Record<string, unknown>, keys: string[]) =>
  keys.some((k) => Array.isArray(o[k]) && (o[k] as unknown[]).some(hasText))

export function sectionHasContent(c: Component, key: SectionKey): boolean {
  switch (key) {
    case 'purpose':
      return anyText(c.purpose, ['problem', 'primaryPurpose', 'intendedUsers']) || anyList(c.purpose, ['whenToUse', 'whenNotToUse'])
    case 'anatomy':
      return c.anatomy.some((a) => hasText(a.name))
    case 'variants':
      return c.variants.some((v) => hasText(v.name))
    case 'properties':
      return c.properties.some((p) => hasText(p.name))
    case 'states':
      return c.states.some((s) => hasText(s.name))
    case 'behaviour':
      return anyText(c.behaviour, Object.keys(behaviourSchema.shape))
    case 'accessibility':
      return anyText(c.accessibility, Object.keys(accessibilitySchema.shape))
    case 'usage':
      return anyText(c.usage, ['recommended', 'incorrect', 'content', 'consistency']) || anyList(c.usage, ['dos', 'donts'])
    case 'responsive':
      return (
        anyText(c.responsive, ['desktop', 'tablet', 'mobile', 'layoutChanges', 'visibilityChanges', 'touch']) ||
        c.responsive.breakpoints.some((b) => hasText(b.name) || hasText(b.value))
      )
    case 'tokens':
      return TOKEN_GROUPS.some((g) => c.tokens[g].some(hasText)) || c.tokens.custom.some((t) => hasText(t.name))
    case 'implementation':
      return (
        c.implementation.framework !== 'unspecified' ||
        anyText(c.implementation, ['notes', 'developerNotes']) ||
        anyList(c.implementation, ['apiReferences', 'dependencies']) ||
        c.codeExamples.some((e) => hasText(e.code)) ||
        c.relationships.some((r) => hasText(r.target))
      )
  }
}

export function sectionStatus(c: Component, key: SectionKey): EffectiveStatus {
  if (sectionHasContent(c, key)) return 'provided'
  const o = c.sectionStatus[key]
  if (o === 'unknown' || o === 'not-applicable') return o
  return 'not-provided'
}

export interface Completeness {
  provided: number
  notProvided: number
  unknown: number
  notApplicable: number
  total: number
  /** Sections that are accounted for (provided or explicitly N/A) */
  addressed: number
  bySection: Record<SectionKey, EffectiveStatus>
}

/** Documentation completeness — a factual count, not a quality score. */
export function completeness(c: Component): Completeness {
  const bySection = {} as Record<SectionKey, EffectiveStatus>
  let provided = 0, notProvided = 0, unknown = 0, notApplicable = 0
  for (const k of SECTION_KEYS) {
    const s = sectionStatus(c, k)
    bySection[k] = s
    if (s === 'provided') provided++
    else if (s === 'unknown') unknown++
    else if (s === 'not-applicable') notApplicable++
    else notProvided++
  }
  return { provided, notProvided, unknown, notApplicable, total: SECTION_KEYS.length, addressed: provided + notApplicable, bySection }
}
