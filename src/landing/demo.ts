import { createFromTemplate } from '@/schema/templates'
import { completeness } from '@/schema/component'
import { validate } from '@/schema/validate'
import { toJSON, toMarkdown, toYAML } from '@/io/export'

/**
 * A synthetic example component, authored here for the landing page.
 * Everything shown on the page is produced by Bauk's real exporter and validator
 * from this record; nothing is mocked up by hand.
 */
function build() {
  const c = createFromTemplate('button')
  c.id = 'button'
  c.category = 'Actions'
  c.version = '0.3.0'
  c.updatedAt = c.createdAt = '2026-01-12T09:00:00.000Z'
  c.description = 'Triggers an action in the current view.'
  c.purpose.primaryPurpose = 'Let a person start one clearly named action.'
  c.purpose.whenToUse = ['The action happens on this page', 'The label can be a verb']
  c.purpose.whenNotToUse = ['Moving to another page (use a link)']
  c.anatomy = c.anatomy.filter((a) => ['Container', 'Label'].includes(a.name))
  c.anatomy[0].description = 'Pill-shaped hit area. Minimum 40px tall.'
  c.anatomy[1].description = 'Verb-first text, sentence case.'
  c.variants[0].description = 'The single most important action in a view.'
  c.variants[1].description = 'Repeated or supporting actions.'
  c.variants = c.variants.slice(0, 2)
  const variant = c.properties.find((p) => p.name === 'variant')!
  variant.description = 'Visual weight of the button.'
  variant.allowedValues = ['primary', 'secondary', 'destructive']
  variant.defaultValue = 'primary'
  variant.required = 'optional'
  const label = c.properties.find((p) => p.name === 'label')!
  label.description = 'Visible text. Also the accessible name.'
  label.required = 'required'
  c.properties.find((p) => p.name === 'size')!.description = 'Height of the button.'
  const dis = c.properties.find((p) => p.name === 'disabled')!
  dis.description = 'Prevents activation.'; dis.defaultValue = 'false'; dis.required = 'optional'
  c.properties = c.properties.filter((p) => ['variant', 'label', 'disabled', 'size'].includes(p.name))
  c.properties.find((p) => p.name === 'size')!.type = 'enum' // left without values on purpose, so the checks have a real error to show
  c.states = c.states.filter((s) => ['Default', 'Hover', 'Focus', 'Disabled'].includes(s.name))
  c.states[0].trigger = 'No interaction'
  c.states[0].visual = 'Filled with the variant colour'
  c.states[3].trigger = 'disabled is true'
  c.states[1].trigger = 'Pointer over the button'
  c.states[1].visual = 'Fill darkens one step'
  c.states[2].trigger = 'Reached by keyboard'
  c.states[2].visual = '3px ring, 2px offset'
  c.behaviour.keyboard = 'Enter and Space activate the button.'
  c.accessibility.semanticElement = '<button type="button">'
  c.accessibility.keyboardNavigation = 'Focusable in DOM order.'
  c.sectionStatus.tokens = 'unknown'
  c.sectionStatus.responsive = 'not-applicable'
  return c
}

export const demo = build()
export const demoMd = toMarkdown(demo)
export const demoJson = toJSON(demo)
export const demoYaml = toYAML(demo)
export const demoIssues = validate(demo)
export const demoCompleteness = completeness(demo)
