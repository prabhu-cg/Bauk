import { expect, test, type Page } from '@playwright/test'
import JSZip from 'jszip'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

test.beforeEach(async ({ page }) => { await page.goto('/'); await page.evaluate(() => localStorage.clear()) })

const tpl = async (page: Page, template: string, name?: string) => {
  await page.goto(`/#/app/create?template=${template}`)
  if (name) await page.getByLabel('Component name').fill(name)
  await page.getByRole('button', { name: 'Create component' }).click()
  await expect(page.getByRole('heading', { name: 'Identity', level: 2 })).toBeVisible()
  await page.getByRole('button', { name: 'Save now' }).click()
  await expect(page.getByText(/Saved \d|All changes saved/)).toBeVisible()
}
const studio = (page: Page, section: string) => page.goto(`/#/app/design-system/${section}`)
const saved = (page: Page) => expect(page.getByText('All changes saved')).toBeVisible()
const newProject = async (page: Page, name: string) => {
  await page.goto('/#/app/projects')
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Project name').fill(name)
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page).toHaveURL(/#\/app$/) // a new project opens at Home
}

test('a Bauk 1.0 database is upgraded in place without losing anything', async ({ page }) => {
  // Build the database exactly as 1.0 did: version 1, components keyed by id.
  await page.goto('/favicon.svg')
  await page.evaluate(async () => {
    await new Promise<void>((res) => { const d = indexedDB.deleteDatabase('bauk'); d.onsuccess = () => res(); d.onblocked = () => res() })
    await new Promise<void>((res, rej) => {
      const req = indexedDB.open('bauk', 1)
      req.onupgradeneeded = () => {
        const db = req.result
        db.createObjectStore('projects', { keyPath: 'id' })
        db.createObjectStore('components', { keyPath: 'id' }).createIndex('projectId', 'projectId')
        db.createObjectStore('attachments', { keyPath: 'id' }).createIndex('componentId', 'componentId')
      }
      req.onsuccess = () => {
        const db = req.result
        const t = db.transaction(['projects', 'components'], 'readwrite')
        t.objectStore('projects').put({ id: 'default', name: 'My components', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' })
        const c = { schemaVersion: '1.0.0', id: 'legacy-card', name: 'Legacy Card', category: 'Containers', description: 'Made in 1.0.', docStatus: 'stable', version: '1.0.0', tags: [], purpose: { problem: 'Group content.', primaryPurpose: '', intendedUsers: '', whenToUse: [], whenNotToUse: [] }, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-02T00:00:00.000Z' }
        t.objectStore('components').put({ id: 'legacy-card', projectId: 'default', data: c })
        t.oncomplete = () => { db.close(); res() }; t.onerror = () => rej(t.error)
      }
    })
  })
  await page.goto('/#/app/components')
  await expect(page.getByRole('link', { name: 'Legacy Card' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Containers' })).toBeVisible()
  await page.getByRole('link', { name: 'Legacy Card' }).click()
  await expect(page.getByText('Group content.').first()).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Project' })).toHaveValue('default')
  // and it can still be edited and saved in the upgraded database
  await page.getByRole('link', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Short description').fill('Edited after upgrade.')
  await page.getByRole('button', { name: 'Save now' }).click()
  await expect(page.getByText(/Saved \d/)).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Short description')).toHaveValue('Edited after upgrade.')
})

test('multiple local projects: create, switch, duplicate, archive, delete', async ({ page }) => {
  await tpl(page, 'button', 'Button')
  await newProject(page, 'Second system')
  await page.goto('/#/app/components')
  await expect(page.getByText('0 components in Second system')).toBeVisible()
  await tpl(page, 'button', 'Button') // same ID is allowed in another project
  await expect(page.getByRole('combobox', { name: 'Project' })).toHaveValue('second-system')

  await page.getByRole('combobox', { name: 'Project' }).selectOption('default')
  await page.goto('/#/app/components')
  await expect(page.getByText('1 component in My components')).toBeVisible()

  // duplicate
  await page.goto('/#/app/projects')
  await page.getByRole('button', { name: 'Actions for Second system' }).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(page.getByRole('combobox', { name: 'Project' })).toHaveValue('second-system-copy')
  await page.goto('/#/app/components')
  await expect(page.getByText('1 component in Second system (copy)')).toBeVisible()

  // archive hides it from the switcher but keeps it
  await page.goto('/#/app/projects')
  await page.getByRole('button', { name: 'Actions for Second system (copy)' }).click()
  await page.getByRole('menuitem', { name: 'Archive' }).click()
  await expect(page.getByRole('combobox', { name: 'Project' }).locator('option', { hasText: 'Second system (copy)' })).toHaveCount(0)
  await page.getByRole('button', { name: /Archived \(1\)/ }).click()
  await expect(page.getByRole('heading', { name: 'Second system (copy)' })).toBeVisible()

  // delete needs confirmation and only removes that project
  await page.getByRole('button', { name: 'Actions for Second system (copy)' }).click()
  await page.getByRole('menuitem', { name: 'Delete…' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Second system (copy)' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Second system', exact: true })).toBeVisible()

  // survives a reload, including which project is active
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Second system', exact: true })).toBeVisible()
})

test('principles are written once, reused by components, and shown in the exported package', async ({ page }) => {
  await studio(page, 'principles')
  await page.getByRole('region', { name: 'Visual design' }).getByRole('button', { name: 'Add principle' }).click()
  await page.getByLabel('Principle', { exact: true }).fill('Flat surfaces')
  await page.getByLabel('Statement').fill('No gradients or glows.')
  await saved(page)
  await tpl(page, 'button', 'Button')
  await page.getByLabel('Flat surfaces').check()
  await page.getByRole('button', { name: 'Save now' }).click()
  await expect(page.getByText(/Saved \d|All changes saved/)).toBeVisible()
  await page.reload()

  await studio(page, 'principles')
  await expect(page.getByText('Used by 1 component')).toBeVisible()
  await studio(page, 'export')
  await page.getByRole('tree', { name: 'Package structure' }).getByRole('button', { name: 'button.md' }).click()
  await expect(page.getByLabel('Preview of design-system/components/button.md')).toContainText('Design principles applied')
  await expect(page.getByLabel('Preview of design-system/components/button.md')).toContainText('Flat surfaces')

  // deleting a principle unlinks it from components, so nothing is left dangling
  await studio(page, 'principles')
  await page.getByRole('button', { name: 'Delete principle Flat surfaces' }).click()
  await expect(page.getByRole('dialog')).toContainText('1 component')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await saved(page)
  await studio(page, 'export')
  await expect(page.getByText(/follows a principle/)).toHaveCount(0)
})

test('components can be categorised, filtered and linked, and references never break', async ({ page }) => {
  await tpl(page, 'button', 'Button')
  await tpl(page, 'text-input', 'Text Input')
  await tpl(page, 'tooltip', 'Tooltip')
  await page.goto('/#/app/components')
  await page.getByLabel('Category').selectOption('Forms')
  await expect(page.getByRole('link', { name: 'Text Input' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Button' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear filters' }).click()

  await studio(page, 'components')
  await page.getByLabel('Component', { exact: true }).selectOption('button')
  await page.getByLabel('Relationship').selectOption('used-within')
  await page.getByLabel('Other component').selectOption('tooltip')
  await page.getByRole('button', { name: 'Link components' }).click()
  const deps = page.getByRole('table', { name: 'Component relationships' })
  await expect(deps.getByRole('row', { name: /^Tooltip/ })).toContainText('Button')
  await expect(page.getByText('broken link')).toHaveCount(0)

  // renaming the target keeps the link intact
  await page.goto('/#/app/components/tooltip/edit/identity')
  await page.getByLabel('Component ID').fill('hint')
  await page.getByLabel('Short description').click()
  await expect(page).toHaveURL(/components\/hint\//)
  await studio(page, 'components')
  await expect(page.getByText('broken link')).toHaveCount(0)
  await expect(page.getByRole('list').filter({ hasText: 'Used within' })).toContainText('Tooltip')

  // deleting the target removes links to it
  await page.goto('/#/app/components')
  await page.getByRole('button', { name: 'Actions for Tooltip' }).click()
  await page.getByRole('menuitem', { name: 'Delete…' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await studio(page, 'components')
  await expect(page.getByText('broken link')).toHaveCount(0)
  await expect(page.getByText('None yet.')).toBeVisible()
})

test('AI instruction package: profiles, preview, validation and a consistent ZIP', async ({ page }) => {
  await studio(page, 'overview')
  await page.getByLabel('Name', { exact: true }).fill('Meadow')
  await page.getByLabel('Version').fill('2.1.0')
  await saved(page)
  await studio(page, 'ai-instructions')
  await page.getByRole('button', { name: /Add general design-system rules/i }).click()
  await page.getByLabel('Title', { exact: true }).fill('Scope')
  await page.getByLabel('Instruction', { exact: true }).fill('Use documented components only.')
  await saved(page)
  await studio(page, 'implementation')
  await page.getByRole('button', { name: /Add prohibited implementation patterns/i }).click()
  await page.getByLabel('Instruction', { exact: true }).fill('Never use a div as a button.')
  await saved(page)
  await tpl(page, 'button', 'Button')
  await tpl(page, 'tabs', 'Tabs')

  await studio(page, 'export')
  await expect(page.getByText('The package is valid.').or(page.getByText(/Valid, with warnings/))).toBeVisible()
  const tree = page.getByRole('tree', { name: 'Package structure' })
  for (const f of ['README.md', 'manifest.json', 'AGENTS.md', 'SKILL.md', 'overview.md', 'button.md', 'tabs.md']) await expect(tree.getByRole('button', { name: f })).toBeVisible()
  await tree.getByRole('button', { name: 'AGENTS.md' }).click()
  const agents = page.getByLabel('Preview of AGENTS.md')
  await expect(agents).toContainText('# Meadow: agent instructions')
  await expect(agents).toContainText('Use documented components only.')
  await expect(agents).toContainText('Never use a div as a button.')

  // profile changes the structure
  await page.getByRole('radio', { name: /General AI/ }).check()
  await expect(tree.getByRole('button', { name: 'AGENTS.md' })).toHaveCount(0)
  await expect(tree.getByRole('button', { name: 'SKILL.md' })).toHaveCount(0)
  await page.getByRole('radio', { name: /Complete Design System/ }).check()
  await expect(tree.getByRole('button', { name: 'component.schema.json' })).toBeVisible()
  await page.getByRole('radio', { name: /Coding Agent/ }).check()

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download ZIP' }).click()])
  expect(dl.suggestedFilename()).toMatch(/^bauk-design-system-default-coding-agent-\d{4}-\d{2}-\d{2}\.zip$/)
  const zip = await JSZip.loadAsync(fs.readFileSync((await dl.path())!))
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir).sort()
  expect(names.every((n) => n.startsWith('bauk-design-system/'))).toBe(true)
  expect(names).toEqual(expect.arrayContaining([
    'bauk-design-system/README.md', 'bauk-design-system/manifest.json', 'bauk-design-system/AGENTS.md', 'bauk-design-system/.agents/skills/design-system/SKILL.md',
    'bauk-design-system/design-system/overview.md', 'bauk-design-system/design-system/components/button.md', 'bauk-design-system/design-system/components/tabs.md',
  ]))
  const manifest = JSON.parse(await zip.file('bauk-design-system/manifest.json')!.async('string'))
  expect(manifest).toMatchObject({ format: 'bauk-design-system-package', baukVersion: '1.1.0', schemaVersion: '1.1.0', designSystem: { name: 'Meadow', version: '2.1.0' }, profile: { id: 'coding-agent' } })
  expect(manifest.components.map((c: { id: string }) => c.id).sort()).toEqual(['button', 'tabs'])
  expect(manifest.files.sort()).toEqual(names.map((n) => n.replace('bauk-design-system/', '')).sort())
  for (const n of names) expect((await zip.file(n)!.async('string')).trim().length, n).toBeGreaterThan(0)
})

test('export validation reports broken references and requires an explicit choice', async ({ page }) => {
  await page.goto('/#/app/import')
  const rec = { schemaVersion: '1.1.0', id: 'orphan', name: 'Orphan', description: 'Points nowhere.', purpose: { primaryPurpose: 'Test.' }, relationships: [{ id: 'r1', type: 'uses', target: 'ghost', note: '' }] }
  await page.getByLabel('Choose documentation file').setInputFiles({ name: 'orphan.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(rec)) })
  await page.getByRole('button', { name: /^Import 1 component/ }).click()
  await expect(page.getByRole('heading', { name: 'Orphan', level: 1 })).toBeVisible()

  await studio(page, 'components')
  await expect(page.getByText('1 broken link')).toBeVisible()

  await studio(page, 'export')
  await expect(page.getByText(/refers to “ghost”/)).toBeVisible()
  await expect(page.getByText('This package is not valid')).toBeVisible()
  const dlBtn = page.getByRole('button', { name: 'Download ZIP' })
  await expect(dlBtn).toBeDisabled()
  await page.getByLabel(/Export anyway/).check()
  await expect(dlBtn).toBeEnabled()
  const [dl] = await Promise.all([page.waitForEvent('download'), dlBtn.click()])
  const zip = await JSZip.loadAsync(fs.readFileSync((await dl.path())!))
  const manifest = JSON.parse(await zip.file('bauk-design-system/manifest.json')!.async('string'))
  expect(manifest.validation.status).toBe('has-errors')
  expect(manifest.validation.errors).toBeGreaterThan(0)

  // removing the link fixes it
  await studio(page, 'components')
  await page.getByRole('button', { name: 'Remove link', exact: true }).click()
  await studio(page, 'export')
  await expect(page.getByText(/refers to “ghost”/)).toHaveCount(0)
  await expect(dlBtn).toBeEnabled()
})

test('bulk import: many files and a ZIP, with duplicates resolved before anything is saved', async ({ page }) => {
  await tpl(page, 'button', 'Button')
  const comp = (id: string, name: string) => ({ schemaVersion: '1.1.0', id, name, description: `${name} doc.`, purpose: { primaryPurpose: 'Test.' } })
  const zip = new JSZip()
  zip.file('manifest.json', JSON.stringify({ format: 'bauk-backup', backupVersion: 2 }))
  zip.file('projects/default/components/avatar.json', JSON.stringify(comp('avatar', 'Avatar')))
  const zipBuf = await zip.generateAsync({ type: 'nodebuffer' })

  await page.goto('/#/app/import')
  await page.getByLabel('Choose documentation files').setInputFiles([
    { name: 'button-update.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(comp('button', 'Button v2'))) },
    { name: 'badge-doc.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(comp('badge', 'Badge'))) },
    { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{ nope') },
    { name: 'pack.zip', mimeType: 'application/zip', buffer: zipBuf },
  ])
  const summary = page.getByRole('region', { name: 'Import summary' })
  await expect(summary).toContainText('Ready to import')
  await expect(summary.getByText('Ready to import').locator('..').locator('..')).toContainText('3')
  await expect(page.getByText('ID already in this project')).toBeVisible()
  await expect(page.getByText('Invalid').first()).toBeVisible()

  // nothing saved yet
  await page.goto('/#/app/components')
  await expect(page.getByRole('link', { name: 'Badge' })).toHaveCount(0)

  await page.goto('/#/app/import')
  await page.getByLabel('Choose documentation files').setInputFiles([
    { name: 'button-update.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(comp('button', 'Button v2'))) },
    { name: 'badge-doc.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(comp('badge', 'Badge'))) },
    { name: 'pack.zip', mimeType: 'application/zip', buffer: zipBuf },
  ])
  await page.getByLabel('If the ID exists').selectOption('keep-both')
  await page.getByRole('button', { name: /^Import 3 components/ }).click()
  await expect(page.getByRole('link', { name: 'Badge' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Avatar' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Button v2' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Button', exact: true })).toBeVisible() // the original is untouched
})

test('backup and restore keep every project', async ({ page }) => {
  await tpl(page, 'button', 'Button')
  await newProject(page, 'Other system')
  await tpl(page, 'tabs', 'Tabs')
  await page.goto('/#/app/settings')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()])
  const file = path.join(os.tmpdir(), `bauk-e2e-projects-${Date.now()}.zip`)
  await dl.saveAs(file)
  const z = await JSZip.loadAsync(fs.readFileSync(file))
  expect(Object.keys(z.files)).toEqual(expect.arrayContaining(['projects/default/project.json', 'projects/other-system/project.json', 'projects/default/components/button.json', 'projects/other-system/components/tabs.json']))

  await page.getByRole('button', { name: 'Clear local data…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await page.goto('/#/app/settings')
  await page.getByLabel('Choose Bauk backup file').setInputFiles(file)
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await page.goto('/#/app/projects')
  await expect(page.getByRole('heading', { name: 'Other system' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'My components' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Project' }).selectOption('other-system')
  await page.goto('/#/app/components')
  await expect(page.getByRole('link', { name: 'Tabs' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Button' })).toHaveCount(0)
})

test('the project dropdown can create and manage projects', async ({ page }) => {
  await page.goto('/#/app')
  const sw = page.getByRole('combobox', { name: 'Project' })
  await sw.selectOption('__new')
  await expect(page.getByRole('dialog', { name: 'New project' })).toBeVisible()
  await page.getByLabel('Project name').fill('From dropdown')
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(sw).toHaveValue('from-dropdown')
  await sw.selectOption('__manage')
  await expect(page.getByRole('heading', { name: 'Manage projects', level: 1 })).toBeVisible()
  await expect(sw).toHaveValue('__manage') // the dropdown reads “Manage projects…” while you are there, not a project
  await expect(page.getByText('Active')).toHaveCount(1) // the active project is marked by a badge only

  // choosing a project from the dropdown on this page opens Home, highlighted in the navigation
  await sw.selectOption('default')
  await expect(page).toHaveURL(/#\/app$/)
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  // and so does the button on a project card
  await page.goto('/#/app/projects')
  await sw.selectOption('from-dropdown')
  await page.goto('/#/app/projects')
  await page.getByRole('button', { name: 'Switch to this project' }).click()
  await expect(sw).toHaveValue('default')
  await expect(page).toHaveURL(/#\/app$/)
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
})

test('switching project from a shared page returns to the project area', async ({ page }) => {
  await newProject(page, 'Another')
  const sw = page.getByRole('combobox', { name: 'Project' })
  for (const [link, area, heading] of [['Templates', /templates/, 'Templates'], ['Settings', /settings/, 'Settings'], ['Sample project', /samples/, 'Meadow design system']] as const) {
    await page.getByRole('navigation', { name: 'Shared by all projects' }).getByRole('link', { name: link }).click()
    await expect(page).toHaveURL(area)
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible() // the page has rendered
    await sw.selectOption(await sw.inputValue() === 'default' ? 'another' : 'default')
    await expect(page).toHaveURL(/#\/app$/)
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  }
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /Templates|Settings|Sample/ })).toHaveCount(0)
})

test('switching project always lands on Home, whatever page you were on', async ({ page }) => {
  await tpl(page, 'button', 'Button')
  await newProject(page, 'Elsewhere')
  const sw = page.getByRole('combobox', { name: 'Project' })
  const home = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' })
  for (const [url, heading] of [['/#/app/design-system/principles', 'Design System'], ['/#/app/components', 'Components'], ['/#/app/import', 'Import documentation'], ['/#/app/components/button/preview', 'Button']] as const) {
    await page.goto(url)
    await expect(page.getByRole('heading', { name: heading, level: 1 }).first()).toBeVisible()
    await sw.selectOption(await sw.inputValue() === 'default' ? 'elsewhere' : 'default')
    await expect(page).toHaveURL(/#\/app$/)
    await expect(home).toHaveAttribute('aria-current', 'page')
  }
})
