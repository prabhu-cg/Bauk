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
