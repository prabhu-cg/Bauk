import { newComponent, uid, type Component } from '@/schema/component'

/**
 * The read-only sample project: three small, hand-written components for a fictional
 * design system, "Meadow". They are authored here, never stored in the browser, and
 * cannot be edited. Each can be copied into the user's own library.
 */
export const SAMPLE_PROJECT = {
  name: 'Meadow design system',
  summary: 'A fictional system with three documented components, so you can see what a finished Bauk spec looks like before writing your own.',
}

const STAMP = '2026-01-12T09:00:00.000Z'
const part = (name: string, description: string, optional: 'required' | 'optional' = 'required') => ({ id: uid('an'), name, description, optional })
const variant = (name: string, description: string, intendedUsage = '') => ({ id: uid('va'), name, description, intendedUsage, tokens: [], customProperties: [] })
const prop = (name: string, type: 'string' | 'boolean' | 'enum', description: string, o: { required?: 'required' | 'optional'; def?: string; values?: string[] } = {}) => ({
  id: uid('pr'), name, type, customType: '', description, required: o.required ?? 'optional', defaultValue: o.def ?? '', allowedValues: o.values ?? [], validation: '', example: '',
})
const state = (name: string, trigger: string, visual: string, accessibility = '') => ({ id: uid('st'), name, trigger, visual, interaction: '', accessibility, tokens: [] })

function base(id: string, name: string, category: string, description: string): Component {
  return newComponent({
    id, name, category, description, docStatus: 'stable', version: '1.0.0', createdAt: STAMP, updatedAt: STAMP,
    source: { kind: 'created', template: '', format: '', fileName: '', importedAt: '' },
  })
}

function button(): Component {
  const c = base('button', 'Button', 'Actions', 'Starts one clearly named action in the current view.')
  c.tags = ['action', 'form']
  c.purpose = { problem: 'People need an unmistakable control for the next step.', primaryPurpose: 'Let a person start one action.', intendedUsers: 'Anyone using the product, including keyboard and screen reader users.', whenToUse: ['The action happens on this page', 'The label can start with a verb'], whenNotToUse: ['Moving to another page (use a link)'] }
  c.anatomy = [part('Container', 'Pill-shaped hit area, at least 40px tall.'), part('Label', 'Verb-first text in sentence case.'), part('Icon', 'Optional leading icon. Never the only content.', 'optional')]
  c.variants = [variant('Primary', 'The single most important action in a view.', 'One per view.'), variant('Secondary', 'Supporting or repeated actions.'), variant('Destructive', 'Removes data. Always paired with a confirmation.')]
  c.properties = [
    prop('variant', 'enum', 'Visual weight of the button.', { def: 'primary', values: ['primary', 'secondary', 'destructive'] }),
    prop('label', 'string', 'Visible text. Also the accessible name.', { required: 'required' }),
    prop('disabled', 'boolean', 'Prevents activation.', { def: 'false' }),
  ]
  c.states = [state('Default', 'No interaction', 'Filled with the variant colour'), state('Hover', 'Pointer over the button', 'Fill darkens one step'), state('Focus', 'Reached by keyboard', '3px ring with 2px offset'), state('Disabled', 'disabled is true', 'Reduced opacity, no pointer cursor', 'Uses aria-disabled so it stays focusable and announced.')]
  c.behaviour.keyboard = 'Enter and Space activate the button.'
  c.behaviour.mouse = 'Activates on click, not on press.'
  c.accessibility = { ...c.accessibility, semanticElement: '<button type="button">', accessibleName: 'The visible label. Icon-only buttons are not allowed.', keyboardNavigation: 'Focusable in DOM order.', focusManagement: 'Focus stays on the button after activation unless the action opens a dialog.', contrast: 'Label and fill meet WCAG AA (4.5:1).' }
  c.usage.dos = ['Start labels with a verb: “Save changes”', 'Keep one primary button per view']
  c.usage.donts = ['Do not use “Click here”', 'Do not disable a button without saying why nearby']
  c.tokens.color = ['color.action.primary', 'color.action.primary-hover']
  c.tokens.radius = ['radius.pill']
  c.tokens.spacing = ['space.3', 'space.5']
  c.implementation.framework = 'framework-agnostic'
  c.implementation.notes = 'Render a native button element. Do not use a div with a click handler.'
  c.sectionStatus.responsive = 'not-applicable'
  return c
}

function textInput(): Component {
  const c = base('text-input', 'Text Input', 'Forms', 'Single-line text entry with a visible label and inline validation.')
  c.tags = ['form', 'input']
  c.purpose = { problem: 'People need to enter short free text without guessing the format.', primaryPurpose: 'Collect a single line of text.', intendedUsers: 'Anyone completing a form.', whenToUse: ['Names, emails, short answers'], whenNotToUse: ['Multi-line text (use Textarea)', 'A fixed set of choices (use Select)'] }
  c.anatomy = [part('Label', 'Always visible above the field.'), part('Field', 'Outlined box, 3:1 contrast against the page.'), part('Hint', 'Format help below the field.', 'optional'), part('Error message', 'Replaces the hint when invalid.', 'optional')]
  c.variants = [variant('Default', 'Standard single-line field.'), variant('Compact', 'Denser rows for tables and filters.')]
  c.properties = [
    prop('label', 'string', 'Visible label. Programmatically tied to the input.', { required: 'required' }),
    prop('type', 'enum', 'Native input type.', { def: 'text', values: ['text', 'email', 'search', 'url'] }),
    prop('hint', 'string', 'Help text shown below the field.'),
    prop('error', 'string', 'Error text. When set, the field is invalid.'),
    prop('disabled', 'boolean', 'Prevents editing.', { def: 'false' }),
  ]
  c.states = [state('Default', 'No interaction', '1px outline'), state('Focus', 'Field has keyboard focus', 'Outline colour changes and a 3px ring appears'), state('Error', 'error is set', 'Red outline, message below with an icon', 'aria-invalid is true and the message is linked with aria-describedby.'), state('Disabled', 'disabled is true', 'Muted fill')]
  c.behaviour.keyboard = 'Standard text entry. Tab moves to the next field.'
  c.behaviour.validation = 'Validate on blur, then on change once an error has been shown.'
  c.behaviour.errorHandling = 'Show the message below the field and keep the typed value.'
  c.accessibility = { ...c.accessibility, semanticElement: '<input> with a <label for>', accessibleName: 'The label text.', accessibleDescription: 'Hint and error, via aria-describedby.', errorAnnouncements: 'Errors appear in a polite live region after blur.', contrast: 'Outline is at least 3:1 against the background.' }
  c.usage.dos = ['Use sentence-case labels', 'Say what is wrong and how to fix it in errors']
  c.usage.donts = ['Do not use placeholder text as the label']
  c.tokens.color = ['color.field.outline', 'color.status.danger']
  c.tokens.radius = ['radius.field']
  c.responsive.mobile = 'Full width. Font size at least 16px to prevent zoom on focus.'
  c.implementation.framework = 'framework-agnostic'
  return c
}

function tabs(): Component {
  const c = base('tabs', 'Tabs', 'Navigation', 'Switches between related panels of content without leaving the page.')
  c.tags = ['navigation']
  c.docStatus = 'in-review'
  c.purpose = { problem: 'Related content competes for space on one page.', primaryPurpose: 'Show one panel at a time from a small set.', intendedUsers: 'Anyone browsing grouped content.', whenToUse: ['2 to 6 sibling views of the same subject'], whenNotToUse: ['Steps in a sequence (use a stepper)', 'Navigation between pages'] }
  c.anatomy = [part('Tab list', 'Row of tabs, scrolls horizontally when it overflows.'), part('Tab', 'One selectable label.'), part('Active indicator', '2px underline under the selected tab.'), part('Panel', 'Content for the selected tab.')]
  c.variants = [variant('Underline', 'Default. Underline marks the selected tab.')]
  c.properties = [
    prop('value', 'string', 'The id of the selected tab.', { required: 'required' }),
    prop('onChange', 'string', 'Called with the new tab id.', { required: 'required' }),
    prop('activation', 'enum', 'Whether arrow keys select immediately or only move focus.', { def: 'automatic', values: ['automatic', 'manual'] }),
  ]
  c.states = [state('Default', 'Not selected', 'Muted label'), state('Selected', 'value equals the tab id', 'Dark label with underline', 'aria-selected is true.'), state('Focus', 'Reached by keyboard', '3px ring with 2px offset')]
  c.behaviour.keyboard = 'Left and Right arrows move between tabs. Home and End jump to the first and last. Only the selected tab is in the Tab order.'
  c.behaviour.mouse = 'Click selects.'
  c.accessibility = { ...c.accessibility, semanticElement: 'role=tablist, role=tab, role=tabpanel', accessibleName: 'The tab list needs an aria-label.', keyboardNavigation: 'Roving tabindex.', aria: 'aria-selected on tabs; aria-controls and aria-labelledby link tabs to panels.' }
  c.usage.donts = ['Do not nest tabs inside tabs']
  c.tokens.color = ['color.text.muted', 'color.text.default', 'color.accent.ring']
  // Left undocumented on purpose, so the checks and exports show honest gaps.
  c.sectionStatus.responsive = 'unknown'
  return c
}

export const SAMPLE_COMPONENTS: Component[] = [button(), textInput(), tabs()]
export const getSample = (id: string) => SAMPLE_COMPONENTS.find((c) => c.id === id)
