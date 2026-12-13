import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// 1×1 transparent PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

test.beforeEach(async ({ page }) => { await page.goto('/'); await page.evaluate(() => localStorage.clear()) })

async function createFromTemplate(page: Page, tpl: string, name?: string) {
  await page.goto(`/#/app/create?template=${tpl}`)
  if (name) await page.getByLabel('Component name').fill(name)
  await page.getByRole('button', { name: 'Create component' }).click()
  await expect(page.getByRole('heading', { name: 'Identity', level: 2 })).toBeVisible()
}
/** The workspace auto-saves; "Save now" makes persistence explicit before navigating away. */
const saveNow = async (page: Page) => { await page.getByRole('button', { name: 'Save now' }).click(); await expect(page.getByText(/Saved \d|All changes saved/)).toBeVisible() }
const closeEditor = saveNow
const rail = (page: Page) => page.getByRole('navigation', { name: 'Sections' })
const view = (page: Page, name: string | RegExp) => page.getByRole('navigation', { name: 'Component views' }).getByRole('link', { name })

test('creates from a template and persists across reload', async ({ page }) => {
  await createFromTemplate(page, 'button')
  await page.getByLabel('Short description').fill('Triggers an action.')
  await saveNow(page)
  await view(page, 'Preview').click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Button', level: 1 }).first()).toBeVisible()
  await expect(page.getByText('Triggers an action.').first()).toBeVisible()
  await expect(page.getByText('Container').first()).toBeVisible() // template anatomy persisted
})

test('creates a blank component and every editor section is functional', async ({ page }) => {
  await createFromTemplate(page, 'blank', 'Chip')
  const go = (n: string) => rail(page).getByRole('link', { name: new RegExp(n) }).click()
  const addItem = async (noun: string) => page.getByRole('button', { name: `Add ${noun}` }).click()

  await page.getByLabel('Short description').fill('A compact label.')
  await go('Purpose'); await page.getByLabel('What problem does the component solve?').fill('Filtering results.')
  await go('Anatomy'); await addItem('part'); await page.getByLabel('Part name').fill('Container')
  await go('Variants'); await addItem('variant'); await page.getByLabel('Variant name').fill('Outlined')
  await go('Properties'); await addItem('property'); await page.getByLabel('Name', { exact: true }).fill('selected')
  await page.getByLabel('Type').selectOption('boolean')
  await go('States'); await addItem('state'); await page.getByLabel('State name').fill('Hover')
  await go('Behaviour'); await page.getByLabel('Keyboard interactions').fill('Space toggles')
  await go('Accessibility'); await page.getByLabel('Semantic element').fill('button')
  await go('Usage guidelines'); await page.getByLabel('Recommended usage').fill('Use for filters')
  await go('Responsive'); await page.getByLabel('Desktop behaviour').fill('Inline')
  await go('Design tokens'); await page.getByLabel('Color', { exact: true }).fill('color.chip.bg')
  await go('Implementation'); await page.getByLabel('Component implementation notes').fill('Wraps button')
  await page.getByLabel('Framework').selectOption('react')
  await go('Screenshots')
  await saveNow(page)

  await view(page, 'Export').click()
  const preview = page.getByLabel('Markdown preview')
  for (const t of ['A compact label.', 'Filtering results.', '**Container**', '### Outlined', '`selected`', '### Hover', 'Space toggles', '<button>'.replace('<button>', 'button'), 'Use for filters', 'Inline', 'color.chip.bg', 'Wraps button', 'react'])
    await expect(preview).toContainText(t)
})

test('attaches, displays, captions and removes a screenshot; ignores unsupported types', async ({ page }) => {
  await createFromTemplate(page, 'blank', 'Shot test')
  await rail(page).getByRole('link', { name: /Screenshots/ }).click()
  await page.getByLabel('Choose screenshot images').setInputFiles([{ name: 'ref.png', mimeType: 'image/png', buffer: PNG }, { name: 'doc.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') }])
  await expect(page.getByText(/not a PNG, JPEG or WebP/)).toBeVisible()
  await page.getByLabel('Caption').fill('Default state')
  await expect(page.locator('main img').first()).toBeVisible()
  await saveNow(page)
  await page.reload()
  await view(page, 'Edit').click()
  await rail(page).getByRole('link', { name: /Screenshots/ }).click()
  await expect(page.getByLabel('Caption')).toHaveValue('Default state')
  const ok = await page.locator('main img').first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)
  expect(ok).toBe(true)
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await page.getByRole('dialog', { name: 'Remove screenshot?' }).getByRole('button', { name: 'Remove' }).click()
  await expect(page.locator('main img')).toHaveCount(0)
})

async function importText(page: Page, name: string, content: string, mimeType = 'text/plain') {
  await page.goto('/#/app/import')
  await page.getByLabel('Choose documentation file').setInputFiles({ name, mimeType, buffer: Buffer.from(content) })
}

test('imports Markdown, preserves unsupported content as notes', async ({ page }) => {
  const md = `# Badge\n\n> A small status label.\n\n## Purpose\n\n**Problem:** Show status.\n\n## Design rationale\n\nRounded to feel friendly.\n`
  await importText(page, 'badge.md', md)
  await expect(page.getByText('Detected as')).toContainText('MARKDOWN')
  await expect(page.getByText('Design rationale').first()).toBeVisible()
  await page.getByRole('button', { name: /^Import 1 component/ }).click()
  await expect(page.getByRole('heading', { name: 'Badge', level: 1 })).toBeVisible()
  await expect(page.getByText('Rounded to feel friendly.')).toBeHidden() // inside collapsed <details>
  await page.getByText('Design rationale').first().click()
  await expect(page.getByText('Rounded to feel friendly.')).toBeVisible()
})

test('imports JSON and YAML, previews unknown fields', async ({ page }) => {
  await importText(page, 'tag.json', JSON.stringify({ name: 'Tag', description: 'Label', owner: 'team-a' }), 'application/json')
  await expect(page.getByText('owner').first()).toBeVisible()
  await page.getByRole('button', { name: /^Import 1 component/ }).click()
  await expect(page.getByRole('heading', { name: 'Tag', level: 1 })).toBeVisible()

  await importText(page, 'pill.yaml', 'name: Pill\ndescription: Rounded\nlegacyId: 42\n', 'application/yaml')
  await expect(page.getByText('legacyId').first()).toBeVisible()
  await page.getByRole('button', { name: /^Import 1 component/ }).click()
  await expect(page.getByRole('heading', { name: 'Pill', level: 1 })).toBeVisible()
})

test('invalid import shows an error and imports nothing', async ({ page }) => {
  await importText(page, 'bad.json', '{ nope', 'application/json')
  await expect(page.getByRole('alert')).toContainText('Cannot import')
  await expect(page.getByRole('button', { name: /^Import/ })).toBeDisabled()
})

test('exports Markdown, JSON and YAML as downloads and to clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await createFromTemplate(page, 'tooltip')
  await closeEditor(page)
  await view(page, 'Export').click()
  for (const [label, file, needle] of [['Markdown', 'tooltip.md', '# Tooltip'], ['JSON', 'tooltip.json', '"schemaVersion"'], ['YAML', 'tooltip.yaml', 'schemaVersion:']] as const) {
    await page.getByRole('radio', { name: label }).click()
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `Download ${file}` }).click()])
    expect(dl.suggestedFilename()).toBe(file)
    expect(fs.readFileSync((await dl.path())!, 'utf8')).toContain(needle)
  }
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('schemaVersion:')
})

test('backup and restore round trip, and clear local data', async ({ page }) => {
  await createFromTemplate(page, 'blank', 'Keeper')
  await rail(page).getByRole('link', { name: /Screenshots/ }).click()
  await page.getByLabel('Choose screenshot images').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
  await page.getByLabel('Caption').fill('kept')
  await saveNow(page)

  await page.goto('/#/app/settings')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()])
  const file = path.join(os.tmpdir(), `bauk-e2e-${Date.now()}.zip`)
  await dl.saveAs(file)

  await page.getByRole('button', { name: 'Clear local data…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await page.goto('/#/app/components')
  await expect(page.getByText('Nothing here yet')).toBeVisible()

  await page.goto('/#/app/settings')
  await page.getByLabel('Choose Bauk backup file').setInputFiles(file)
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await page.goto('/#/app/components')
  await page.getByRole('link', { name: 'Keeper' }).click()
  await view(page, 'Edit').click()
  await rail(page).getByRole('link', { name: /Screenshots/ }).click()
  await expect(page.getByLabel('Caption')).toHaveValue('kept')
  expect(await page.locator('main img').first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true)
})

test('duplicate, rename and delete with confirmation', async ({ page }) => {
  await createFromTemplate(page, 'blank', 'Original')
  await closeEditor(page)
  await page.goto('/#/app/components')
  await page.getByRole('button', { name: 'Actions for Original' }).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(page.getByRole('link', { name: 'Original (copy)' })).toBeVisible()
  await page.getByRole('button', { name: 'Actions for Original (copy)' }).click()
  await page.getByRole('menuitem', { name: /Rename/ }).click()
  await page.getByLabel('Component name').fill('Renamed')
  await page.getByRole('button', { name: 'Save name' }).click()
  await expect(page.getByRole('link', { name: 'Renamed' })).toBeVisible()
  await page.getByRole('button', { name: 'Actions for Renamed' }).click()
  await page.getByRole('menuitem', { name: /Delete/ }).click()
  await expect(page.getByRole('dialog', { name: /Delete “Renamed”/ })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('link', { name: 'Renamed' })).toBeVisible() // cancel keeps it
  await page.getByRole('button', { name: 'Actions for Renamed' }).click()
  await page.getByRole('menuitem', { name: /Delete/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('link', { name: 'Renamed' })).toHaveCount(0)
})

test('theme and density persist, and do not follow the OS', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark' })
  const page = await ctx.newPage()
  await page.goto('/#/app')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByLabel('Theme', { exact: true }).selectOption('dark')
  await page.getByLabel('Density').selectOption('compact')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact')
  await ctx.close()
})

test('keyboard: skip link, drawer escape + focus restore', async ({ page }) => {
  await page.goto('/#/app')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()

  await page.goto('/#/app/create')
  const btn = page.getByRole('button', { name: /^Button/ })
  await btn.focus(); await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(btn).toBeFocused()
})

test('validation feedback appears in Checks', async ({ page }) => {
  await createFromTemplate(page, 'select', 'Pick')
  await closeEditor(page)
  await view(page, /Checks/).click()
  await expect(page.getByText(/Enum property “options”|Short description is missing/).first()).toBeVisible()
  await expect(page.getByText(/does not|cannot/i).first()).toBeVisible()
})

test('responsive: mobile navigation and no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/#/app')
  await expect(page.getByRole('navigation', { name: 'Main' })).not.toBeInViewport()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeInViewport()
  await page.getByRole('link', { name: 'Components' }).click()
  await createFromTemplate(page, 'button')
  await page.locator('#section-picker').selectOption('properties')
  await expect(page.getByRole('heading', { name: 'Properties', level: 2 })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow).toBe(false)
})

test('works without network (no external requests)', async ({ page }) => {
  const external: string[] = []
  page.on('request', (r) => { const u = new URL(r.url()); if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http')) external.push(r.url()) })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await createFromTemplate(page, 'card')
  await page.waitForTimeout(500)
  expect(external).toEqual([])
})


test.describe('landing page', () => {
  test('presents the product and routes into the app', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your design system, ready for AI.')
    await expect(page.getByText('Free. No account. Everything stays in your browser.')).toBeVisible()
    await page.getByRole('link', { name: 'Start documenting' }).first().click()
    await expect(page).toHaveURL(/#\/app\/create/)
    await expect(page.getByRole('heading', { name: 'Create component' })).toBeVisible()
    await page.goBack()
    await page.getByRole('banner').getByRole('link', { name: 'Open the app' }).click()
    await expect(page).toHaveURL(/#\/app$/)
    await page.getByRole('link', { name: /About Bauk/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/ready for AI/)
  })

  test('shows real exports and honest gap markers', async ({ page }) => {
    await page.goto('/')
    const exp = page.getByRole('region', { name: /One schema/ })
    await exp.scrollIntoViewIfNeeded()
    await expect(exp.getByRole('tabpanel')).toContainText('# Button')
    await exp.getByRole('tab', { name: 'JSON' }).click()
    await expect(exp.getByRole('tabpanel')).toContainText('"schemaVersion"')
    await exp.getByRole('tab', { name: 'YAML' }).click()
    await expect(exp.getByRole('tabpanel')).toContainText('schemaVersion:')
    await expect(page.getByText(/Accessible name: Not provided/)).toBeVisible()
    // no invented proof
    await expect(page.locator('body')).not.toContainText(/testimonial|trusted by|\d+,?\d*\+ (teams|users)/i)
  })

  test('has one h1, a skip link, a working theme toggle, and no horizontal overflow on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
    await page.getByRole('button', { name: 'Switch to dark theme' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  })
})
