import { newComponent, uid, slugify, type Component } from './component'

/**
 * Templates are *starting structures*, not specifications.
 * They suggest names only — every description, rule and value is left empty
 * for the author. Everything here can be edited, removed or extended.
 */
export interface Template {
  id: string
  name: string
  category: string
  summary: string
  anatomy: string[]
  variants: string[]
  properties: Array<[name: string, type: 'string' | 'number' | 'boolean' | 'enum' | 'object' | 'array']>
  states: string[]
  tags?: string[]
}

export const templates: Template[] = [
  {
    id: 'button', name: 'Button', category: 'Actions', summary: 'Triggers an action.',
    anatomy: ['Container', 'Label', 'Leading icon', 'Trailing icon'],
    variants: ['Primary', 'Secondary', 'Tertiary', 'Destructive', 'Ghost'],
    properties: [['label', 'string'], ['variant', 'enum'], ['size', 'enum'], ['disabled', 'boolean'], ['loading', 'boolean']],
    states: ['Default', 'Hover', 'Focus', 'Active', 'Disabled', 'Loading'],
  },
  {
    id: 'text-input', name: 'Text Input', category: 'Forms', summary: 'Single-line text entry.',
    anatomy: ['Container', 'Label', 'Input field', 'Leading icon', 'Trailing icon', 'Helper text', 'Error message'],
    variants: [],
    properties: [['label', 'string'], ['value', 'string'], ['placeholder', 'string'], ['disabled', 'boolean'], ['required', 'boolean']],
    states: ['Default', 'Hover', 'Focus', 'Filled', 'Disabled', 'Error'],
  },
  {
    id: 'textarea', name: 'Textarea', category: 'Forms', summary: 'Multi-line text entry.',
    anatomy: ['Container', 'Label', 'Text area', 'Helper text', 'Error message'],
    variants: [],
    properties: [['label', 'string'], ['value', 'string'], ['rows', 'number'], ['disabled', 'boolean']],
    states: ['Default', 'Hover', 'Focus', 'Filled', 'Disabled', 'Error'],
  },
  {
    id: 'select', name: 'Select', category: 'Forms', summary: 'Choose from a list of options.',
    anatomy: ['Container', 'Label', 'Trigger', 'Value', 'Icon', 'Options list', 'Option', 'Helper text', 'Error message'],
    variants: [],
    properties: [['label', 'string'], ['value', 'string'], ['options', 'array'], ['disabled', 'boolean']],
    states: ['Default', 'Hover', 'Focus', 'Open', 'Selected', 'Disabled', 'Error'],
  },
  {
    id: 'checkbox', name: 'Checkbox', category: 'Forms', summary: 'Toggle one option on or off.',
    anatomy: ['Box', 'Check mark', 'Label', 'Helper text'],
    variants: [],
    properties: [['label', 'string'], ['checked', 'boolean'], ['indeterminate', 'boolean'], ['disabled', 'boolean']],
    states: ['Unchecked', 'Checked', 'Indeterminate', 'Hover', 'Focus', 'Disabled', 'Error'],
  },
  {
    id: 'radio-group', name: 'Radio Group', category: 'Forms', summary: 'Choose exactly one option.',
    anatomy: ['Group container', 'Group label', 'Radio', 'Option label', 'Helper text', 'Error message'],
    variants: [],
    properties: [['label', 'string'], ['value', 'string'], ['options', 'array'], ['disabled', 'boolean']],
    states: ['Unselected', 'Selected', 'Hover', 'Focus', 'Disabled', 'Error'],
  },
  {
    id: 'toggle-switch', name: 'Toggle / Switch', category: 'Forms', summary: 'Switch a setting on or off.',
    anatomy: ['Track', 'Thumb', 'Label'],
    variants: [],
    properties: [['label', 'string'], ['checked', 'boolean'], ['disabled', 'boolean']],
    states: ['Off', 'On', 'Hover', 'Focus', 'Disabled'],
  },
  {
    id: 'card', name: 'Card', category: 'Containers', summary: 'Groups related content.',
    anatomy: ['Container', 'Header', 'Media', 'Body', 'Footer', 'Actions'],
    variants: [],
    properties: [['title', 'string'], ['interactive', 'boolean']],
    states: ['Default', 'Hover', 'Focus', 'Selected', 'Disabled'],
  },
  {
    id: 'modal-dialog', name: 'Modal / Dialog', category: 'Overlays', summary: 'Overlay requiring attention.',
    anatomy: ['Overlay', 'Container', 'Title', 'Body', 'Close button', 'Actions'],
    variants: [],
    properties: [['open', 'boolean'], ['title', 'string'], ['onClose', 'object']],
    states: ['Closed', 'Open', 'Opening', 'Closing'],
  },
  {
    id: 'tabs', name: 'Tabs', category: 'Navigation', summary: 'Switch between related views.',
    anatomy: ['Tab list', 'Tab', 'Active indicator', 'Tab panel'],
    variants: [],
    properties: [['tabs', 'array'], ['value', 'string'], ['orientation', 'enum']],
    states: ['Default', 'Hover', 'Focus', 'Selected', 'Disabled'],
  },
  {
    id: 'accordion', name: 'Accordion', category: 'Containers', summary: 'Expand and collapse sections.',
    anatomy: ['Container', 'Item', 'Header', 'Trigger', 'Icon', 'Panel'],
    variants: [],
    properties: [['items', 'array'], ['multiple', 'boolean'], ['value', 'array']],
    states: ['Collapsed', 'Expanded', 'Hover', 'Focus', 'Disabled'],
  },
  {
    id: 'tooltip', name: 'Tooltip', category: 'Overlays', summary: 'Short supplementary text.',
    anatomy: ['Trigger', 'Bubble', 'Arrow', 'Text'],
    variants: [],
    properties: [['content', 'string'], ['placement', 'enum'], ['delay', 'number']],
    states: ['Hidden', 'Visible'],
  },
  {
    id: 'alert-notification', name: 'Alert / Notification', category: 'Feedback', summary: 'Communicates status or messages.',
    anatomy: ['Container', 'Icon', 'Title', 'Message', 'Action', 'Dismiss button'],
    variants: ['Success', 'Warning', 'Information', 'Error'],
    properties: [['variant', 'enum'], ['title', 'string'], ['dismissible', 'boolean']],
    states: ['Visible', 'Dismissed'],
  },
  {
    id: 'table', name: 'Table', category: 'Data display', summary: 'Tabular data.',
    anatomy: ['Container', 'Header row', 'Header cell', 'Row', 'Cell', 'Footer'],
    variants: [],
    properties: [['columns', 'array'], ['rows', 'array'], ['sortable', 'boolean']],
    states: ['Default', 'Row hover', 'Row selected', 'Loading', 'Empty'],
  },
  {
    id: 'navigation', name: 'Navigation', category: 'Navigation', summary: 'Moves between destinations.',
    anatomy: ['Container', 'Item', 'Icon', 'Label', 'Active indicator'],
    variants: [],
    properties: [['items', 'array'], ['current', 'string'], ['orientation', 'enum']],
    states: ['Default', 'Hover', 'Focus', 'Current', 'Disabled'],
  },
]

export const blankTemplate: Pick<Template, 'id' | 'name' | 'summary'> = {
  id: 'blank', name: 'Blank component', summary: 'Start empty. Add only what you need.',
}
export const customTemplate: Pick<Template, 'id' | 'name' | 'summary'> = {
  id: 'custom', name: 'Custom component', summary: 'Name it and choose a category; no suggestions added.',
}

export function findTemplate(id: string): Template | undefined {
  return templates.find((t) => t.id === id)
}

export function createFromTemplate(templateId: string, existingIds: string[] = []): Component {
  const t = findTemplate(templateId)
  const base = t ? slugify(t.name) : 'untitled-component'
  let id = base
  for (let n = 2; existingIds.includes(id); n++) id = `${base}-${n}`
  const comp = newComponent({
    id,
    name: t?.name ?? '',
    category: t?.category ?? '',
    source: { kind: t ? 'template' : 'created', template: t?.id ?? templateId, format: '', fileName: '', importedAt: '' },
  })
  if (t) {
    comp.anatomy = t.anatomy.map((name) => ({ id: uid('an'), name, description: '', optional: 'unknown' }))
    comp.variants = t.variants.map((name) => ({ id: uid('va'), name, description: '', intendedUsage: '', tokens: [], customProperties: [] }))
    comp.properties = t.properties.map(([name, type]) => ({
      id: uid('pr'), name, type, customType: '', description: '', required: 'unknown' as const,
      defaultValue: '', allowedValues: [], validation: '', example: '',
    }))
    comp.states = t.states.map((name) => ({ id: uid('st'), name, trigger: '', visual: '', interaction: '', accessibility: '', tokens: [] }))
  }
  return comp
}
