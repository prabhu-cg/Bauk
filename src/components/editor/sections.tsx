import { useEffect, useState, type ReactNode } from 'react'
import { CheckField, LinesField, SelectField, TextArea, TextField } from '@/components/ui/fields'
import { useLibrary } from '@/app/store'
import { categoriesOf } from '@/schema/relations'
import {
  DOC_STATUSES, FRAMEWORKS, PROPERTY_TYPES, RELATIONSHIP_TYPES, slugify, TOKEN_GROUPS, uid,
  type Component,
} from '@/schema/component'
import { ItemList, KeyValueEditor, move, SectionIssues, SectionShell, StatusControl } from './blocks'
import type { Issue } from '@/schema/validate'

export interface SectionProps {
  c: Component
  update: (fn: (d: Component) => void) => void
  issues: Issue[]
  knownIds: string[]
}

const Stack = ({ children }: { children: ReactNode }) => <div className="flex flex-col gap-5">{children}</div>
const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-5 sm:grid-cols-2">{children}</div>

const ph = {
  title: 'Identity',
}

/** Choose which of the project's shared principles this component follows. */
function PrinciplesPicker({ c, update }: { c: Component; update: SectionProps['update'] }) {
  const { project } = useLibrary()
  const known = new Set(project.principles.map((p) => p.id))
  const stale = c.principleIds.filter((id) => !known.has(id))
  const toggle = (id: string, on: boolean) => update((d) => { d.principleIds = on ? [...new Set([...d.principleIds, id])] : d.principleIds.filter((x) => x !== id) })
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="label">Design principles this component follows</legend>
      {project.principles.filter((p) => p.title.trim() || p.statement.trim()).length === 0
        ? <p className="hint !mt-0">No shared principles yet. Add them in Design System › Principles, then choose the ones that apply here.</p>
        : <div className="flex flex-col gap-2.5">{project.principles.filter((p) => p.title.trim() || p.statement.trim()).map((p) => (
            <CheckField key={p.id} label={p.title || p.statement.slice(0, 60)} hint={p.title ? p.statement : undefined} checked={c.principleIds.includes(p.id)} onChange={(e) => toggle(p.id, e.target.checked)} />
          ))}</div>}
      {stale.length > 0 && <p className="err">{stale.length} linked principle{stale.length === 1 ? ' no longer exists' : 's no longer exist'}. <button type="button" className="btn btn-ghost btn-xs" onClick={() => update((d) => { d.principleIds = d.principleIds.filter((id) => known.has(id)) })}>Unlink</button></p>}
    </fieldset>
  )
}

// ───────────────────────────── A. Identity ─────────────────────────────
export function IdentitySection({ c, update, issues, knownIds, onIdCommit, idError }: SectionProps & { onIdCommit: (id: string) => void; idError?: string }) {
  const { components } = useLibrary()
  const [idText, setIdText] = useState(c.id)
  useEffect(() => setIdText(c.id), [c.id])
  const clash = idText !== c.id && knownIds.includes(idText)
  return (
    <SectionShell title="Identity" description="What this component is called and how it is tracked.">
      <SectionIssues issues={issues} />
      <Stack>
        <Grid>
          <TextField label="Component name" value={c.name} onChange={(e) => update((d) => { d.name = e.target.value })} required />
          <TextField label="Component ID" value={idText} onChange={(e) => setIdText(slugify(e.target.value))}
            onBlur={() => { if (idText && idText !== c.id && !clash) onIdCommit(idText); else setIdText(c.id) }}
            hint="Stable, lowercase. Saved when you leave the field." error={clash ? `ID “${idText}” is already used.` : idError} />
          <TextField label="Category" list="category-options" value={c.category} onChange={(e) => update((d) => { d.category = e.target.value })} hint="Pick an existing category or type a new one, e.g. Forms, Navigation, Feedback." />
          <datalist id="category-options">{categoriesOf(components).map((cat) => <option key={cat} value={cat} />)}</datalist>
          <SelectField label="Documentation status" value={c.docStatus} onChange={(e) => update((d) => { d.docStatus = e.target.value as Component['docStatus'] })}
            hint="Describes this documentation, not the component's code.">
            {DOC_STATUSES.map((s) => <option key={s} value={s}>{s.replace('-', ' ')}</option>)}
          </SelectField>
          <TextField label="Version" value={c.version} onChange={(e) => update((d) => { d.version = e.target.value })} hint="Optional. Any scheme you use, e.g. 1.2.0." />
          <TextField label="Tags" value={c.tags.join(', ')} onChange={(e) => update((d) => { d.tags = e.target.value.split(',').map((s) => s.trimStart()) })}
            onBlur={() => update((d) => { d.tags = d.tags.map((s) => s.trim()).filter(Boolean) })} hint="Comma-separated." />
        </Grid>
        <PrinciplesPicker c={c} update={update} />
        <TextArea label="Short description" value={c.description} onChange={(e) => update((d) => { d.description = e.target.value })} rows={2} hint="One or two sentences. Written by you; Bauk does not summarise." />
        <KeyValueEditor label="Custom properties" noun="property" items={c.custom} onChange={(fn) => update((d) => fn(d.custom))} />
        <p className="hint !mt-0">Custom properties are kept as-is in every export. Use them for fields your team tracks that Bauk does not model.</p>
      </Stack>
    </SectionShell>
  )
}

// ───────────────────────────── B. Purpose ─────────────────────────────
export function PurposeSection({ c, update, issues }: SectionProps) {
  const p = c.purpose
  return (
    <SectionShell title="Purpose" description="Why this component exists and when to reach for it.">
      <StatusControl c={c} section="purpose" update={update} />
      <SectionIssues issues={issues} />
      <Stack>
        <TextArea label="What problem does the component solve?" value={p.problem} onChange={(e) => update((d) => { d.purpose.problem = e.target.value })} />
        <TextArea label="Primary purpose" value={p.primaryPurpose} onChange={(e) => update((d) => { d.purpose.primaryPurpose = e.target.value })} rows={2} />
        <TextArea label="Intended users" value={p.intendedUsers} onChange={(e) => update((d) => { d.purpose.intendedUsers = e.target.value })} rows={2} hint="Who uses it: end users, designers, developers, agents…" />
        <Grid>
          <LinesField label="When to use" value={p.whenToUse} onChange={(v) => update((d) => { d.purpose.whenToUse = v })} rows={4} />
          <LinesField label="When not to use" value={p.whenNotToUse} onChange={(v) => update((d) => { d.purpose.whenNotToUse = v })} rows={4} />
        </Grid>
      </Stack>
    </SectionShell>
  )
}

// ───────────────────────────── C. Anatomy ─────────────────────────────
export function AnatomySection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="Anatomy" description="The parts that make up the component. Add as many as you need.">
      <StatusControl c={c} section="anatomy" update={update} />
      <SectionIssues issues={issues} />
      <ItemList items={c.anatomy} label="Parts" noun="part" title={(a) => a.name}
        onAdd={() => { const n = { id: uid('an'), name: '', description: '', optional: 'unknown' as const }; update((d) => { d.anatomy.push(n) }); return n }}
        onRemove={(i) => update((d) => { d.anatomy.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.anatomy, a, b))}
        render={(a, i) => (
          <>
            <Grid>
              <TextField label="Part name" value={a.name} onChange={(e) => update((d) => { d.anatomy[i].name = e.target.value })} />
              <SelectField label="Presence" value={a.optional} onChange={(e) => update((d) => { d.anatomy[i].optional = e.target.value as 'unknown' })}>
                <option value="unknown">Not stated</option><option value="required">Always present</option><option value="optional">Optional</option>
              </SelectField>
            </Grid>
            <TextArea label="Description" value={a.description} rows={2} onChange={(e) => update((d) => { d.anatomy[i].description = e.target.value })} />
          </>
        )} />
    </SectionShell>
  )
}

// ───────────────────────────── D. Variants ─────────────────────────────
export function VariantsSection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="Variants" description="Named visual or functional variations. There is no fixed set.">
      <StatusControl c={c} section="variants" update={update} />
      <SectionIssues issues={issues} />
      <ItemList items={c.variants} label="Variants" noun="variant" title={(v) => v.name}
        onAdd={() => { const n = { id: uid('va'), name: '', description: '', intendedUsage: '', tokens: [], customProperties: [] }; update((d) => { d.variants.push(n) }); return n }}
        onRemove={(i) => update((d) => { d.variants.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.variants, a, b))}
        render={(v, i) => (
          <>
            <TextField label="Variant name" value={v.name} onChange={(e) => update((d) => { d.variants[i].name = e.target.value })} />
            <TextArea label="Description" value={v.description} rows={2} onChange={(e) => update((d) => { d.variants[i].description = e.target.value })} />
            <TextArea label="Intended usage" value={v.intendedUsage} rows={2} onChange={(e) => update((d) => { d.variants[i].intendedUsage = e.target.value })} />
            <LinesField label="Associated token references" value={v.tokens} onChange={(t) => update((d) => { d.variants[i].tokens = t })} placeholder="color.action.primary" hint="One token name per line. Bauk does not check them against a token file." />
            <KeyValueEditor label="Custom variant properties" items={v.customProperties} onChange={(fn) => update((d) => fn(d.variants[i].customProperties))} />
          </>
        )} />
    </SectionShell>
  )
}

// ───────────────────────────── E. Properties ─────────────────────────────
export function PropertiesSection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="Properties" description="The inputs or API surface of the component. Document only what really exists.">
      <StatusControl c={c} section="properties" update={update} />
      <SectionIssues issues={issues} />
      <ItemList items={c.properties} label="Properties" noun="property" title={(p) => p.name ? `${p.name}${p.type ? ` · ${p.type}` : ''}` : ''}
        onAdd={() => { const n = { id: uid('pr'), name: '', type: 'string' as const, customType: '', description: '', required: 'unknown' as const, defaultValue: '', allowedValues: [], validation: '', example: '' }; update((d) => { d.properties.push(n) }); return n }}
        onRemove={(i) => update((d) => { d.properties.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.properties, a, b))}
        render={(p, i) => (
          <>
            <Grid>
              <TextField label="Name" value={p.name} onChange={(e) => update((d) => { d.properties[i].name = e.target.value })} />
              <SelectField label="Type" value={p.type} onChange={(e) => update((d) => { d.properties[i].type = e.target.value as typeof p.type })}>
                {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
              </SelectField>
              {p.type === 'custom' && <TextField label="Custom type name" value={p.customType} onChange={(e) => update((d) => { d.properties[i].customType = e.target.value })} />}
              <SelectField label="Required" value={p.required} onChange={(e) => update((d) => { d.properties[i].required = e.target.value as 'unknown' })}>
                <option value="unknown">Not stated</option><option value="required">Required</option><option value="optional">Optional</option>
              </SelectField>
              <TextField label="Default value" value={p.defaultValue} onChange={(e) => update((d) => { d.properties[i].defaultValue = e.target.value })} hint="Leave empty if there is no documented default." />
              <TextField label="Example value" value={p.example} onChange={(e) => update((d) => { d.properties[i].example = e.target.value })} />
            </Grid>
            <TextArea label="Description" value={p.description} rows={2} onChange={(e) => update((d) => { d.properties[i].description = e.target.value })} />
            <LinesField label="Allowed values" value={p.allowedValues} onChange={(v) => update((d) => { d.properties[i].allowedValues = v })}
              hint={p.type === 'enum' ? 'One per line. Required for enum properties.' : 'One per line. Optional.'} />
            <TextArea label="Validation rules" value={p.validation} rows={2} onChange={(e) => update((d) => { d.properties[i].validation = e.target.value })} />
          </>
        )} />
    </SectionShell>
  )
}

// ───────────────────────────── F. States ─────────────────────────────
export function StatesSection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="States" description="Every state the component can be in, and what changes.">
      <StatusControl c={c} section="states" update={update} />
      <SectionIssues issues={issues} />
      <ItemList items={c.states} label="States" noun="state" title={(s) => s.name}
        onAdd={() => { const n = { id: uid('st'), name: '', trigger: '', visual: '', interaction: '', accessibility: '', tokens: [] }; update((d) => { d.states.push(n) }); return n }}
        onRemove={(i) => update((d) => { d.states.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.states, a, b))}
        render={(s, i) => (
          <>
            <TextField label="State name" value={s.name} onChange={(e) => update((d) => { d.states[i].name = e.target.value })} />
            <TextArea label="Trigger condition" value={s.trigger} rows={2} onChange={(e) => update((d) => { d.states[i].trigger = e.target.value })} />
            <TextArea label="Visual behaviour" value={s.visual} rows={2} onChange={(e) => update((d) => { d.states[i].visual = e.target.value })} />
            <TextArea label="Interaction behaviour" value={s.interaction} rows={2} onChange={(e) => update((d) => { d.states[i].interaction = e.target.value })} />
            <TextArea label="Accessibility considerations" value={s.accessibility} rows={2} onChange={(e) => update((d) => { d.states[i].accessibility = e.target.value })} />
            <LinesField label="Token references" value={s.tokens} onChange={(t) => update((d) => { d.states[i].tokens = t })} />
          </>
        )} />
    </SectionShell>
  )
}

// ───────────────────────────── G. Behaviour ─────────────────────────────
const BEHAVIOUR: Array<[keyof Component['behaviour'], string, string?]> = [
  ['userInteractions', 'User interactions'], ['keyboard', 'Keyboard interactions'], ['mouse', 'Mouse interactions'], ['touch', 'Touch interactions'],
  ['events', 'Events', 'Events the component emits or handles.'], ['validation', 'Validation'], ['loading', 'Loading behaviour'], ['errorHandling', 'Error handling'],
  ['empty', 'Empty behaviour'], ['formIntegration', 'Form integration'], ['other', 'Other relevant behaviour'],
]
export function BehaviourSection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="Behaviour" description="How the component responds. Skip what does not apply.">
      <StatusControl c={c} section="behaviour" update={update} />
      <SectionIssues issues={issues} />
      <Stack>
        {BEHAVIOUR.map(([k, label, hint]) => (
          <TextArea key={k} label={label} hint={hint} value={c.behaviour[k] as string} onChange={(e) => update((d) => { (d.behaviour as Record<string, unknown>)[k] = e.target.value })} />
        ))}
      </Stack>
    </SectionShell>
  )
}

// ───────────────────────────── H. Accessibility ─────────────────────────────
const A11Y: Array<[keyof Component['accessibility'], string, string?]> = [
  ['semanticElement', 'Semantic element', 'Native element or role, as you intend it to be implemented.'], ['accessibleName', 'Accessible name'], ['accessibleDescription', 'Accessible description'],
  ['keyboardNavigation', 'Keyboard navigation'], ['focusManagement', 'Focus management'], ['screenReader', 'Screen-reader behaviour'], ['aria', 'ARIA attributes'],
  ['contrast', 'Contrast considerations'], ['reducedMotion', 'Reduced motion'], ['errorAnnouncements', 'Error announcements'],
]
export function AccessibilitySection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="Accessibility" description="Document the accessibility behaviour you intend. These are your notes and reminders.">
      <div className="alert alert-info" role="note">
        <span><strong>Reminder:</strong> Filling these fields documents intent. It does not make a component accessible or WCAG-conformant. Bauk only checks that documentation exists, not that it is correct. Verify with real assistive technology.</span>
      </div>
      <StatusControl c={c} section="accessibility" update={update} />
      <SectionIssues issues={issues} />
      <Stack>
        {A11Y.map(([k, label, hint]) => (
          <TextArea key={k} label={label} hint={hint} value={c.accessibility[k] as string} onChange={(e) => update((d) => { (d.accessibility as Record<string, unknown>)[k] = e.target.value })} />
        ))}
      </Stack>
    </SectionShell>
  )
}

// ───────────────────────────── I. Usage ─────────────────────────────
export function UsageSection({ c, update, issues }: SectionProps) {
  const u = c.usage
  return (
    <SectionShell title="Usage guidelines" description="Guidance for people and agents applying the component.">
      <StatusControl c={c} section="usage" update={update} />
      <SectionIssues issues={issues} />
      <Stack>
        <TextArea label="Recommended usage" value={u.recommended} onChange={(e) => update((d) => { d.usage.recommended = e.target.value })} />
        <TextArea label="Incorrect usage" value={u.incorrect} onChange={(e) => update((d) => { d.usage.incorrect = e.target.value })} />
        <Grid>
          <LinesField label="Do’s" value={u.dos} onChange={(v) => update((d) => { d.usage.dos = v })} rows={4} />
          <LinesField label="Don’ts" value={u.donts} onChange={(v) => update((d) => { d.usage.donts = v })} rows={4} />
        </Grid>
        <TextArea label="Content guidelines" value={u.content} onChange={(e) => update((d) => { d.usage.content = e.target.value })} />
        <TextArea label="Design consistency rules" value={u.consistency} onChange={(e) => update((d) => { d.usage.consistency = e.target.value })} />
      </Stack>
    </SectionShell>
  )
}

// ───────────────────────────── J. Responsive ─────────────────────────────
export function ResponsiveSection({ c, update, issues }: SectionProps) {
  const r = c.responsive
  const f = (k: 'desktop' | 'tablet' | 'mobile' | 'layoutChanges' | 'visibilityChanges' | 'touch', label: string, hint?: string) => (
    <TextArea label={label} hint={hint} value={r[k]} onChange={(e) => update((d) => { d.responsive[k] = e.target.value })} />
  )
  return (
    <SectionShell title="Responsive behaviour" description="How the component adapts. Add only breakpoints your system defines.">
      <StatusControl c={c} section="responsive" update={update} />
      <SectionIssues issues={issues} />
      <Stack>
        {f('desktop', 'Desktop behaviour')}{f('tablet', 'Tablet behaviour')}{f('mobile', 'Mobile behaviour')}
        <ItemList items={r.breakpoints} label="Breakpoint-specific changes" noun="breakpoint" title={(b) => `${b.name}${b.value ? ` (${b.value})` : ''}`}
          emptyHint="Bauk does not assume breakpoints. Add the ones your design system uses."
          onAdd={() => { const n = { id: uid('bp'), name: '', value: '', changes: '' }; update((d) => { d.responsive.breakpoints.push(n) }); return n }}
          onRemove={(i) => update((d) => { d.responsive.breakpoints.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.responsive.breakpoints, a, b))}
          render={(b, i) => (
            <>
              <Grid>
                <TextField label="Breakpoint name" value={b.name} onChange={(e) => update((d) => { d.responsive.breakpoints[i].name = e.target.value })} />
                <TextField label="Value" value={b.value} placeholder="e.g. ≥ 768px" onChange={(e) => update((d) => { d.responsive.breakpoints[i].value = e.target.value })} />
              </Grid>
              <TextArea label="What changes" value={b.changes} rows={2} onChange={(e) => update((d) => { d.responsive.breakpoints[i].changes = e.target.value })} />
            </>
          )} />
        {f('layoutChanges', 'Layout changes')}{f('visibilityChanges', 'Visibility changes')}{f('touch', 'Touch considerations')}
      </Stack>
    </SectionShell>
  )
}

// ───────────────────────────── K. Tokens ─────────────────────────────
export function TokensSection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="Design tokens" description="Manual references only. Bauk does not read or validate your token files in v1.">
      <StatusControl c={c} section="tokens" update={update} />
      <SectionIssues issues={issues} />
      <Grid>
        {TOKEN_GROUPS.map((g) => (
          <LinesField key={g} label={g[0].toUpperCase() + g.slice(1)} value={c.tokens[g]} onChange={(v) => update((d) => { d.tokens[g] = v })} placeholder={`${g}.name`} />
        ))}
      </Grid>
      <ItemList items={c.tokens.custom} label="Other tokens" noun="token" title={(t) => t.name}
        onAdd={() => { const n = { id: uid('tk'), group: '', name: '' }; update((d) => { d.tokens.custom.push(n) }); return n }}
        onRemove={(i) => update((d) => { d.tokens.custom.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.tokens.custom, a, b))}
        render={(t, i) => (
          <Grid>
            <TextField label="Token group" value={t.group} placeholder="e.g. z-index" onChange={(e) => update((d) => { d.tokens.custom[i].group = e.target.value })} />
            <TextField label="Token reference" value={t.name} onChange={(e) => update((d) => { d.tokens.custom[i].name = e.target.value })} />
          </Grid>
        )} />
    </SectionShell>
  )
}

// ───────────────────────────── L. Implementation ─────────────────────────────
export function ImplementationSection({ c, update, issues, knownIds }: SectionProps) {
  const im = c.implementation
  return (
    <SectionShell title="Implementation notes" description="What developers need to know. Bauk does not generate framework code.">
      <StatusControl c={c} section="implementation" update={update} />
      <SectionIssues issues={issues} />
      <Stack>
        <SelectField label="Framework" value={im.framework} onChange={(e) => update((d) => { d.implementation.framework = e.target.value as typeof im.framework })}>
          {FRAMEWORKS.map((f) => <option key={f} value={f}>{({ unspecified: 'Not specified', react: 'React', vue: 'Vue', angular: 'Angular', 'web-components': 'Web Components', 'framework-agnostic': 'Framework-agnostic' } as Record<string, string>)[f]}</option>)}
        </SelectField>
        <TextArea label="Component implementation notes" value={im.notes} onChange={(e) => update((d) => { d.implementation.notes = e.target.value })} />
        <Grid>
          <LinesField label="API references" value={im.apiReferences} onChange={(v) => update((d) => { d.implementation.apiReferences = v })} hint="URLs or file paths. One per line." />
          <LinesField label="Dependencies" value={im.dependencies} onChange={(v) => update((d) => { d.implementation.dependencies = v })} />
        </Grid>
        <ItemList items={c.codeExamples} label="Code examples" noun="example" title={(e) => e.title}
          onAdd={() => { const n = { id: uid('ex'), title: '', language: '', description: '', code: '' }; update((d) => { d.codeExamples.push(n) }); return n }}
          onRemove={(i) => update((d) => { d.codeExamples.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.codeExamples, a, b))}
          render={(e, i) => (
            <>
              <Grid>
                <TextField label="Title" value={e.title} onChange={(ev) => update((d) => { d.codeExamples[i].title = ev.target.value })} />
                <TextField label="Language" value={e.language} placeholder="tsx, html, css…" onChange={(ev) => update((d) => { d.codeExamples[i].language = ev.target.value })} />
              </Grid>
              <TextArea label="Description" value={e.description} rows={2} onChange={(ev) => update((d) => { d.codeExamples[i].description = ev.target.value })} />
              <TextArea label="Code" value={e.code} rows={8} spellCheck={false} className="field font-mono !text-[12.5px]" onChange={(ev) => update((d) => { d.codeExamples[i].code = ev.target.value })} />
            </>
          )} />
        <ItemList items={c.relationships} label="Related components" noun="relationship" title={(r) => r.target}
          onAdd={() => { const n = { id: uid('re'), type: '', target: '', note: '' }; update((d) => { d.relationships.push(n) }); return n }}
          onRemove={(i) => update((d) => { d.relationships.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.relationships, a, b))}
          render={(r, i) => (
            <>
              <Grid>
                <SelectField label="Related component" value={r.target} onChange={(e) => update((d) => { d.relationships[i].target = e.target.value })}
                  error={r.target && !knownIds.includes(r.target) ? `“${r.target}” is not a component in this project.` : undefined} hint="Only components in this project can be linked.">
                  <option value="">Choose…</option>
                  {r.target && !knownIds.includes(r.target) && <option value={r.target}>{r.target} (missing)</option>}
                  {knownIds.filter((id) => id !== c.id).map((id) => <option key={id} value={id}>{id}</option>)}
                </SelectField>
                <SelectField label="Relationship" value={r.type} onChange={(e) => update((d) => { d.relationships[i].type = e.target.value })}>
                  <option value="">Related (unspecified)</option>
                  {r.type && !RELATIONSHIP_TYPES.some((t) => t.id === r.type) && <option value={r.type}>{r.type}</option>}
                  {RELATIONSHIP_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </SelectField>
              </Grid>
              <TextArea label="Note" value={r.note} rows={2} onChange={(e) => update((d) => { d.relationships[i].note = e.target.value })} />
            </>
          )} />
        <TextArea label="Additional developer notes" value={im.developerNotes} onChange={(e) => update((d) => { d.implementation.developerNotes = e.target.value })} />
      </Stack>
    </SectionShell>
  )
}

// ───────────────────────────── Imported notes ─────────────────────────────
export function NotesSection({ c, update, issues }: SectionProps) {
  return (
    <SectionShell title="Imported notes" description="Content from an import that Bauk could not map confidently. Nothing was discarded. Move what you need into the right sections, then mark the note resolved.">
      <SectionIssues issues={issues} />
      <ItemList items={c.importedNotes} label="Notes" noun="note" title={(n) => `${n.resolved ? '✓ ' : ''}${n.title}`}
        onAdd={() => { const n = { id: uid('note'), title: '', content: '', origin: 'manual', resolved: false }; update((d) => { d.importedNotes.push(n) }); return n }}
        onRemove={(i) => update((d) => { d.importedNotes.splice(i, 1) })} onMove={(a, b) => update((d) => move(d.importedNotes, a, b))}
        render={(n, i) => (
          <>
            <TextField label="Title" value={n.title} onChange={(e) => update((d) => { d.importedNotes[i].title = e.target.value })} hint={n.origin ? `Origin: ${n.origin}` : undefined} />
            <TextArea label="Original content" rows={8} value={n.content} spellCheck={false} onChange={(e) => update((d) => { d.importedNotes[i].content = e.target.value })} />
            <label className="flex items-center gap-2"><input type="checkbox" checked={n.resolved} onChange={(e) => update((d) => { d.importedNotes[i].resolved = e.target.checked })} /> Resolved (kept in the record, hidden from the Markdown export)</label>
          </>
        )} />
    </SectionShell>
  )
}

void ph
