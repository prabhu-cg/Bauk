import { beforeEach, describe, expect, it } from 'vitest'
import * as db from './db'
import { createBackup, restoreBackup } from '@/io/backup'
import { newComponent, uid } from '@/schema/component'

beforeEach(async () => { await db.clearAll() })

describe('IndexedDB storage', () => {
  it('saves and reloads components', async () => {
    const c = newComponent({ id: 'a', name: 'A' }); c.purpose.problem = 'p'
    await db.putComponent(c)
    expect((await db.getComponent('a'))?.purpose.problem).toBe('p')
    expect(await db.listComponents()).toHaveLength(1)
  })
  it('delete removes screenshots too', async () => {
    await db.putComponent(newComponent({ id: 'a' }))
    await db.putAttachment({ id: 'i1', componentId: 'a', blob: new Blob(['x']), mimeType: 'image/png' })
    await db.deleteComponent('a')
    expect(await db.listAttachments('a')).toHaveLength(0)
    expect(await db.getComponent('a')).toBeUndefined()
  })
  it('duplicate gets a new id and remaps screenshot references', () => {
    const c = newComponent({ id: 'a', name: 'A' })
    c.attachments.push({ id: 'img1', fileName: 'f.png', mimeType: 'image/png', size: 1, caption: '', description: '', addedAt: '' })
    c.description = 'see [[screenshot:img1]]'
    const { copy } = db.duplicateOf(c, ['a'])
    expect(copy.id).toBe('a-copy'); expect(copy.name).toBe('A (copy)')
    expect(copy.attachments[0].id).not.toBe('img1')
    expect(copy.description).toContain(`[[screenshot:${copy.attachments[0].id}]]`)
  })
  it('rename moves the record and its screenshots', async () => {
    const c = newComponent({ id: 'a', name: 'A' })
    await db.putComponent(c)
    await db.putAttachment({ id: 'i1', componentId: 'a', blob: new Blob(['x']), mimeType: 'image/png' })
    await db.renameComponent('a', { ...c, id: 'b' })
    expect(await db.getComponent('a')).toBeUndefined()
    expect(await db.getComponent('b')).toBeDefined()
    expect(await db.listAttachments('b')).toHaveLength(1)
  })
  it('backup → clear → restore round-trips components and images', async () => {
    const c = newComponent({ id: 'a', name: 'A' })
    const id = uid('img')
    c.attachments.push({ id, fileName: 'f.png', mimeType: 'image/png', size: 3, caption: 'cap', description: '', addedAt: '' })
    await db.putComponent(c)
    await db.putAttachment({ id, componentId: 'a', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }), mimeType: 'image/png' })
    const zip = await createBackup()
    await db.clearAll()
    expect(await db.listComponents()).toHaveLength(0)
    const s = await restoreBackup(zip, 'replace')
    expect(s).toMatchObject({ components: 1, attachments: 1 })
    expect((await db.getComponent('a'))?.attachments[0].caption).toBe('cap')
    expect((await db.getAttachment(id))?.mimeType).toBe('image/png')
  })
  it('rejects non-backup files', async () => {
    await expect(restoreBackup(new Blob(['nope']), 'merge')).rejects.toThrow(/valid Bauk backup/)
  })
})

describe('multiple projects', () => {
  it('keeps components and screenshots separate per project, even with the same ID', async () => {
    const { newProject } = await import('@/schema/project')
    await db.putProject(newProject({ id: 'a', name: 'A' })); await db.putProject(newProject({ id: 'b', name: 'B' }))
    await db.putComponent(newComponent({ id: 'button', name: 'A button' }), 'a')
    await db.putComponent(newComponent({ id: 'button', name: 'B button' }), 'b')
    await db.putAttachment({ id: 'i1', componentId: 'button', projectId: 'a', blob: new Blob(['x']), mimeType: 'image/png' })
    expect((await db.listComponents('a')).map((c) => c.name)).toEqual(['A button'])
    expect((await db.listComponents('b')).map((c) => c.name)).toEqual(['B button'])
    expect(await db.listAttachments('button', 'a')).toHaveLength(1)
    expect(await db.listAttachments('button', 'b')).toHaveLength(0)
    await db.deleteComponent('button', 'b')
    expect(await db.listComponents('a')).toHaveLength(1)
    expect(await db.listAttachments('button', 'a')).toHaveLength(1)
  })

  it('duplicates a project with its components, screenshots and principles', async () => {
    const { newProject } = await import('@/schema/project')
    await db.putProject(newProject({ id: 'src', name: 'Source', principles: [{ id: 'p', category: 'visual', title: 'T', statement: 'S', rationale: '' }] }))
    const c = newComponent({ id: 'card', name: 'Card' })
    c.attachments.push({ id: 'img1', fileName: 'f.png', mimeType: 'image/png', size: 1, caption: '', description: '', addedAt: '' })
    await db.putComponent(c, 'src')
    await db.putAttachment({ id: 'img1', componentId: 'card', projectId: 'src', blob: new Blob(['x']), mimeType: 'image/png' })
    const copy = await db.duplicateProject('src')
    expect(copy.id).toBe('src-copy'); expect(copy.name).toBe('Source (copy)'); expect(copy.principles).toHaveLength(1)
    const comps = await db.listComponents(copy.id)
    expect(comps.map((x) => x.id)).toEqual(['card'])
    const atts = await db.listAttachments('card', copy.id)
    expect(atts).toHaveLength(1)
    expect(atts[0].id).not.toBe('img1')
    expect(comps[0].attachments[0].id).toBe(atts[0].id)
    expect(await db.listComponents('src')).toHaveLength(1)
  })

  it('deleting a project removes only its own components and screenshots', async () => {
    const { newProject } = await import('@/schema/project')
    await db.putProject(newProject({ id: 'x', name: 'X' })); await db.putProject(newProject({ id: 'y', name: 'Y' }))
    await db.putComponent(newComponent({ id: 'a' }), 'x'); await db.putComponent(newComponent({ id: 'a' }), 'y')
    await db.putAttachment({ id: 'ix', componentId: 'a', projectId: 'x', blob: new Blob(['x']), mimeType: 'image/png' })
    await db.putAttachment({ id: 'iy', componentId: 'a', projectId: 'y', blob: new Blob(['y']), mimeType: 'image/png' })
    await db.deleteProject('x')
    expect(await db.getProject('x')).toBeUndefined()
    expect(await db.listComponents('x')).toHaveLength(0)
    expect(await db.getAttachment('ix')).toBeUndefined()
    expect(await db.listComponents('y')).toHaveLength(1)
    expect(await db.getAttachment('iy')).toBeDefined()
  })

  it('backs up and restores every project', async () => {
    const { newProject } = await import('@/schema/project')
    await db.putProject(newProject({ id: 'one', name: 'One', description: 'first' })); await db.putProject(newProject({ id: 'two', name: 'Two' }))
    await db.putComponent(newComponent({ id: 'a', name: 'A1' }), 'one'); await db.putComponent(newComponent({ id: 'a', name: 'A2' }), 'two')
    await db.putAttachment({ id: 'i', componentId: 'a', projectId: 'two', blob: new Blob(['x']), mimeType: 'image/png' })
    const zip = await createBackup()
    await db.clearAll()
    const s = await restoreBackup(zip, 'replace')
    expect(s).toMatchObject({ components: 2, attachments: 1, projects: 2 })
    expect((await db.getProject('one'))?.description).toBe('first')
    expect((await db.getComponent('a', 'two'))?.name).toBe('A2')
    expect(await db.listAttachments('a', 'two')).toHaveLength(1)
    expect(await db.listAttachments('a', 'one')).toHaveLength(0)
  })
})
