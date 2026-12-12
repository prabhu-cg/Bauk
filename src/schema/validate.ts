import { sectionStatus, SECTION_KEYS, SECTION_LABELS, type Component, type SectionKey } from './component'

export type Level = 'error' | 'warning' | 'suggestion'
export interface Issue {
  code: string
  level: Level
  section: SectionKey | 'identity' | 'screenshots'
  message: string
  /** Human-readable location, e.g. "Properties › size" */
  where?: string
}

export interface ValidateOptions {
  /** IDs of other components in the library (to check relationship references). */
  knownIds?: string[]
}

export const SCREENSHOT_REF = /\[\[screenshot:([^\]\s]+)\]\]/g
const PLACEHOLDER = /\b(TODO|TBD|FIXME|XXX)\b|\?\?\?/i
const ID_FORMAT = /^[a-z0-9][a-z0-9-_.]*$/

const blank = (v: unknown) => typeof v !== 'string' || v.trim() === ''
const norm = (s: string) => s.trim().toLowerCase()

/** Deterministic checks only. No scoring, no certification. */
export function validate(c: Component, opts: ValidateOptions = {}): Issue[] {
  const out: Issue[] = []
  const add = (level: Level, section: Issue['section'], code: string, message: string, where?: string) =>
    out.push({ level, section, code, message, where })

  // ── Identity ─────────────────────────────────────────────
  if (blank(c.name)) add('error', 'identity', 'name.missing', 'Component name is required.')
  if (blank(c.id)) add('error', 'identity', 'id.missing', 'Component ID is required.')
  else if (!ID_FORMAT.test(c.id)) add('error', 'identity', 'id.format', 'Component ID should use lowercase letters, numbers, hyphens, dots or underscores.')
  if (blank(c.description)) add('warning', 'identity', 'description.missing', 'Short description is missing.')
  if (blank(c.category)) add('suggestion', 'identity', 'category.missing', 'No category set.')
  if (blank(c.version)) add('suggestion', 'identity', 'version.missing', 'No version set.')

  // ── Duplicates ───────────────────────────────────────────
  const dupes = <T,>(items: T[], name: (t: T) => string) => {
    const seen = new Map<string, number>()
    for (const i of items) {
      const n = norm(name(i))
      if (n) seen.set(n, (seen.get(n) ?? 0) + 1)
    }
    return [...seen].filter(([, n]) => n > 1).map(([k]) => k)
  }
  for (const d of dupes(c.properties, (p) => p.name)) add('error', 'properties', 'property.duplicate', `Duplicate property name “${d}”.`, `Properties › ${d}`)
  for (const d of dupes(c.variants, (p) => p.name)) add('warning', 'variants', 'variant.duplicate', `Duplicate variant name “${d}”.`, `Variants › ${d}`)
  for (const d of dupes(c.states, (p) => p.name)) add('warning', 'states', 'state.duplicate', `Duplicate state name “${d}”.`, `States › ${d}`)
  for (const d of dupes(c.anatomy, (p) => p.name)) add('warning', 'anatomy', 'anatomy.duplicate', `Duplicate anatomy part “${d}”.`, `Anatomy › ${d}`)

  // ── Unnamed items ───────────────────────────────────────
  const unnamed: Array<[string, SectionKey, { name: string }[]]> = [
    ['Anatomy part', 'anatomy', c.anatomy], ['Variant', 'variants', c.variants],
    ['Property', 'properties', c.properties], ['State', 'states', c.states],
  ]
  for (const [label, section, list] of unnamed) {
    const n = list.filter((i) => blank(i.name)).length
    if (n) add('error', section, `${section}.unnamed`, `${n} ${label.toLowerCase()}${n > 1 ? 's have' : ' has'} no name.`)
  }

  // ── Properties ──────────────────────────────────────────
  for (const p of c.properties) {
    if (blank(p.name)) continue
    const where = `Properties › ${p.name}`
    if (blank(p.description)) add('warning', 'properties', 'property.description', `Property “${p.name}” has no description.`, where)
    if (p.required === 'unknown') add('suggestion', 'properties', 'property.required', `Property “${p.name}”: required/optional is not stated.`, where)
    if (p.type === 'custom' && blank(p.customType)) add('warning', 'properties', 'property.customType', `Property “${p.name}” uses a custom type without naming it.`, where)
    if (p.type === 'enum') {
      if (p.allowedValues.filter((v) => !blank(v)).length === 0) add('error', 'properties', 'enum.empty', `Enum property “${p.name}” lists no allowed values.`, where)
      const dv = dupes(p.allowedValues, (v) => v)
      if (dv.length) add('error', 'properties', 'enum.duplicate', `Enum property “${p.name}” repeats allowed value(s): ${dv.join(', ')}.`, where)
      if (!blank(p.defaultValue) && p.allowedValues.length && !p.allowedValues.includes(p.defaultValue))
        add('error', 'properties', 'enum.default', `Default “${p.defaultValue}” of “${p.name}” is not in its allowed values.`, where)
      if (!blank(p.example) && p.allowedValues.length && !p.allowedValues.includes(p.example))
        add('error', 'properties', 'enum.example', `Example “${p.example}” of “${p.name}” is not in its allowed values.`, where)
    } else if (p.allowedValues.length && p.type !== 'string' && p.type !== 'number' && p.type !== 'custom') {
      add('suggestion', 'properties', 'allowed.nonenum', `Property “${p.name}” has allowed values but its type is ${p.type}. Consider type “enum”.`, where)
    }
    if (p.type === 'boolean') {
      for (const [lbl, v] of [['Default', p.defaultValue], ['Example', p.example]] as const)
        if (!blank(v) && !/^(true|false)$/i.test(v.trim())) add('error', 'properties', 'boolean.value', `${lbl} value “${v}” of boolean “${p.name}” must be true or false.`, where)
    }
    if (p.type === 'number') {
      for (const [lbl, v] of [['Default', p.defaultValue], ['Example', p.example]] as const)
        if (!blank(v) && Number.isNaN(Number(v))) add('error', 'properties', 'number.value', `${lbl} value “${v}” of number “${p.name}” is not a number.`, where)
    }
  }

  // ── Missing descriptions in lists ───────────────────────
  for (const a of c.anatomy) if (!blank(a.name) && blank(a.description)) add('suggestion', 'anatomy', 'anatomy.description', `Anatomy part “${a.name}” has no description.`, `Anatomy › ${a.name}`)
  for (const v of c.variants) if (!blank(v.name) && blank(v.description)) add('warning', 'variants', 'variant.description', `Variant “${v.name}” has no description.`, `Variants › ${v.name}`)
  for (const s of c.states) {
    if (blank(s.name)) continue
    const where = `States › ${s.name}`
    if (blank(s.trigger) && blank(s.visual) && blank(s.interaction)) add('warning', 'states', 'state.empty', `State “${s.name}” has no trigger, visual or interaction notes.`, where)
  }

  // ── Purpose ─────────────────────────────────────────────
  if (blank(c.purpose.primaryPurpose) && blank(c.purpose.problem)) {
    if (sectionStatus(c, 'purpose') !== 'not-applicable' && sectionStatus(c, 'purpose') !== 'unknown')
      add('warning', 'purpose', 'purpose.missing', 'Purpose is not documented. Agents need to know what this component is for.')
  }
  if (c.purpose.whenToUse.filter((s) => !blank(s)).length && !c.purpose.whenNotToUse.filter((s) => !blank(s)).length)
    add('suggestion', 'purpose', 'purpose.whenNot', '“When to use” is documented but “When not to use” is empty.')

  // ── Invalid references ──────────────────────────────────
  const attachmentIds = new Set(c.attachments.map((a) => a.id))
  const textFields = collectText(c)
  for (const { path, text } of textFields) {
    for (const m of text.matchAll(SCREENSHOT_REF)) {
      if (!attachmentIds.has(m[1])) add('error', 'screenshots', 'ref.screenshot', `Reference [[screenshot:${m[1]}]] in ${path} does not match any attached screenshot.`, path)
    }
    if (PLACEHOLDER.test(text)) add('warning', 'implementation', 'placeholder', `Unresolved placeholder (TODO / TBD) found in ${path}.`, path)
  }
  const known = new Set((opts.knownIds ?? []).map(norm))
  for (const r of c.relationships) {
    if (blank(r.target)) { add('warning', 'implementation', 'relationship.empty', 'A relationship has no target component.'); continue }
    if (opts.knownIds && !known.has(norm(r.target)) && norm(r.target) !== norm(c.id))
      add('warning', 'implementation', 'relationship.unresolved', `Related component “${r.target}” is not in your library.`, `Relationships › ${r.target}`)
    if (norm(r.target) === norm(c.id)) add('warning', 'implementation', 'relationship.self', 'A relationship points to this component itself.')
  }
  for (const g of ['color', 'typography', 'spacing', 'radius', 'border', 'shadow', 'elevation', 'motion'] as const) {
    const d = dupes(c.tokens[g], (v) => v)
    if (d.length) add('suggestion', 'tokens', 'token.duplicate', `Token group “${g}” repeats: ${d.join(', ')}.`)
  }
  for (const t of c.tokens.custom) if (!blank(t.name) && blank(t.group)) add('suggestion', 'tokens', 'token.group', `Custom token “${t.name}” has no group.`)

  // ── Accessibility documentation gaps (reminders, not compliance) ──
  const a11y = c.accessibility
  const a11yStatus = sectionStatus(c, 'accessibility')
  if (a11yStatus === 'not-provided') {
    add('warning', 'accessibility', 'a11y.none', 'No accessibility documentation has been provided.')
  } else if (a11yStatus === 'provided') {
    if (blank(a11y.semanticElement)) add('warning', 'accessibility', 'a11y.semantic', 'Semantic element / role is not documented.')
    if (blank(a11y.keyboardNavigation) && blank(c.behaviour.keyboard)) add('warning', 'accessibility', 'a11y.keyboard', 'Keyboard navigation is not documented.')
    if (blank(a11y.accessibleName)) add('suggestion', 'accessibility', 'a11y.name', 'Accessible name is not documented.')
    if (blank(a11y.focusManagement)) add('suggestion', 'accessibility', 'a11y.focus', 'Focus management is not documented.')
    if (blank(a11y.screenReader)) add('suggestion', 'accessibility', 'a11y.sr', 'Screen-reader behaviour is not documented.')
    if (blank(a11y.contrast)) add('suggestion', 'accessibility', 'a11y.contrast', 'Contrast considerations are not documented.')
    if (blank(a11y.reducedMotion) && c.tokens.motion.some((m) => !blank(m))) add('suggestion', 'accessibility', 'a11y.motion', 'Motion tokens are referenced but reduced-motion behaviour is not documented.')
  }
  const stateNames = c.states.map((s) => norm(s.name))
  if (c.states.length && !stateNames.some((n) => n.includes('focus'))) add('suggestion', 'states', 'state.focus', 'No focus state is listed. If the component is interactive, document how focus appears.')
  if (stateNames.some((n) => n.includes('error')) && blank(a11y.errorAnnouncements)) add('suggestion', 'accessibility', 'a11y.errors', 'An error state exists but error announcements are not documented.')
  if (stateNames.some((n) => n.includes('disabled')) && !c.states.find((s) => norm(s.name).includes('disabled'))?.accessibility.trim()) add('suggestion', 'states', 'state.disabled.a11y', 'A disabled state exists without accessibility notes (e.g. how it is exposed to assistive technology).')

  // ── Implementation ──────────────────────────────────────
  if (c.implementation.framework === 'unspecified') add('suggestion', 'implementation', 'impl.framework', 'No framework selected.')
  if (!c.codeExamples.some((e) => !blank(e.code))) add('suggestion', 'implementation', 'impl.examples', 'No code examples provided.')
  for (const e of c.codeExamples) if (!blank(e.code) && blank(e.language)) add('suggestion', 'implementation', 'example.language', `Code example “${e.title || 'Untitled'}” has no language.`)

  // ── Screenshots ─────────────────────────────────────────
  for (const a of c.attachments) if (blank(a.caption)) add('suggestion', 'screenshots', 'shot.caption', `Screenshot “${a.fileName}” has no caption.`)
  if (c.attachments.length) add('suggestion', 'screenshots', 'shot.manual', 'Screenshots are visual references only. Bauk does not read them; document what they show in the sections above.')

  // ── Imported notes awaiting review ──────────────────────
  const pending = c.importedNotes.filter((n) => !n.resolved).length
  if (pending) add('warning', 'identity', 'import.notes', `${pending} imported note${pending > 1 ? 's need' : ' needs'} manual review (content that could not be mapped).`)

  // ── Section coverage ────────────────────────────────────
  for (const k of SECTION_KEYS) {
    if (sectionStatus(c, k) === 'not-provided' && !['purpose', 'accessibility'].includes(k))
      add('suggestion', k, 'section.empty', `${SECTION_LABELS[k]} has not been provided. Mark it “not applicable” or “unknown” if that is the case.`)
  }

  const order: Record<Level, number> = { error: 0, warning: 1, suggestion: 2 }
  return out.sort((a, b) => order[a.level] - order[b.level])
}

/** Every user-written free-text field with a readable path (for reference scans). */
export function collectText(c: Component): Array<{ path: string; text: string }> {
  const r: Array<{ path: string; text: string }> = []
  const push = (path: string, v: unknown) => { if (typeof v === 'string' && v.trim()) r.push({ path, text: v }) }
  push('Description', c.description)
  for (const [k, v] of Object.entries(c.purpose)) Array.isArray(v) ? v.forEach((x) => push(`Purpose › ${k}`, x)) : push(`Purpose › ${k}`, v)
  c.anatomy.forEach((a) => push(`Anatomy › ${a.name}`, a.description))
  c.variants.forEach((a) => { push(`Variants › ${a.name}`, a.description); push(`Variants › ${a.name}`, a.intendedUsage) })
  c.properties.forEach((a) => { push(`Properties › ${a.name}`, a.description); push(`Properties › ${a.name}`, a.validation) })
  c.states.forEach((a) => { for (const k of ['trigger', 'visual', 'interaction', 'accessibility'] as const) push(`States › ${a.name}`, a[k]) })
  for (const sec of ['behaviour', 'accessibility', 'usage', 'responsive'] as const) {
    for (const [k, v] of Object.entries(c[sec])) {
      if (typeof v === 'string') push(`${SECTION_LABELS[sec === 'usage' ? 'usage' : sec]} › ${k}`, v)
      else if (Array.isArray(v) && sec === 'usage') v.forEach((x) => push(`Usage guidelines › ${k}`, x))
    }
  }
  push('Implementation › notes', c.implementation.notes)
  push('Implementation › developer notes', c.implementation.developerNotes)
  return r
}
