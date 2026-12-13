import { beforeEach, describe, expect, it, vi } from 'vitest'
import JSZip from 'jszip'
import { newComponent } from '@/schema/component'
import { newProject } from '@/schema/project'

/** Build a database exactly as Bauk 1.0 did (version 1, components keyed by `id`), then open it with the current code. */
async function seedV1(rows: Array<{ id: string; projectId?: string; data: unknown }>, attachments: Array<{ id: string; componentId: string }>, projects: unknown[] = [{ id: 'default', name: 'My components', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' }]) {
  await new Promise<void>((res, rej) => { const d = indexedDB.deleteDatabase('bauk'); d.onsuccess = () => res(); d.onerror = () => rej(d.error) })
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
      const t = db.transaction(['projects', 'components', 'attachments'], 'readwrite')
      for (const p of projects) t.objectStore('projects').put(p)
      for (const r of rows) t.objectStore('components').put(r)
      for (const a of attachments) t.objectStore('attachments').put({ ...a, blob: new Blob(['img']), mimeType: 'image/png' })
      t.oncomplete = () => { db.close(); res() }
      t.onerror = () => rej(t.error)
    }
    req.onerror = () => rej(req.error)
  })
}
const fresh = async () => { vi.resetModules(); return import('./db') }

describe('upgrading a Bauk 1.0 database', () => {
  beforeEach(() => { vi.resetModules() })

  it('keeps every component, byte for byte, in the default project', async () => {
    const a = { ...newComponent({ id: 'button', name: 'Button' }), schemaVersion: '1.0.0' }
    a.purpose.problem = 'Users need to act.'
    const b = { ...newComponent({ id: 'tabs', name: 'Tabs' }), schemaVersion: '1.0.0' }
    await seedV1([{ id: 'button', projectId: 'default', data: a }, { id: 'tabs', projectId: 'default', data: b }], [{ id: 'img1', componentId: 'button' }])
    const db = await fresh()
    const list = await db.listComponents('default')
    expect(list.map((c) => c.id).sort()).toEqual(['button', 'tabs'])
    const button = await db.getComponent('button', 'default')
    expect(button?.purpose.problem).toBe('Users need to act.')
    // migrated to the current schema on read, additively
    expect(button?.schemaVersion).toBe('1.1.0')
    expect(button?.principleIds).toEqual([])
    // screenshots followed their component
    const atts = await db.listAttachments('button', 'default')
    expect(atts).toHaveLength(1)
    expect(atts[0].projectId).toBe('default')
  })

  it('keeps the old project record and gives it the new project fields', async () => {
    await seedV1([], [])
    const db = await fresh()
    const p = await db.ensureDefaultProject()
    expect(p).toMatchObject({ id: 'default', name: 'My components', status: 'draft', archived: false, platform: 'unspecified', principles: [], instructions: [] })
    expect(p.createdAt).toBe('2025-01-01T00:00:00.000Z')
    expect((await db.listProjects()).map((x) => x.id)).toEqual(['default'])
  })

  it('treats records without a projectId as belonging to the default project', async () => {
    await seedV1([{ id: 'legacy', data: newComponent({ id: 'legacy', name: 'Legacy' }) }], [{ id: 'img9', componentId: 'legacy' }])
    const db = await fresh()
    expect((await db.getComponent('legacy', 'default'))?.name).toBe('Legacy')
    expect(await db.listAttachments('legacy', 'default')).toHaveLength(1)
  })

  it('allows the same component ID in two projects after the upgrade', async () => {
    await seedV1([{ id: 'button', projectId: 'default', data: newComponent({ id: 'button', name: 'Old button' }) }], [])
    const db = await fresh()
    await db.putProject(newProject({ id: 'second', name: 'Second' }))
    await db.putComponent(newComponent({ id: 'button', name: 'New button' }), 'second')
    expect((await db.getComponent('button', 'default'))?.name).toBe('Old button')
    expect((await db.getComponent('button', 'second'))?.name).toBe('New button')
    expect(await db.listComponents('default')).toHaveLength(1)
  })

  it('survives a record that cannot be read', async () => {
    await seedV1([{ id: 'ok', projectId: 'default', data: newComponent({ id: 'ok', name: 'OK' }) }, { id: 'bad', projectId: 'default', data: 'garbage' }], [])
    const db = await fresh()
    expect((await db.listComponents('default')).map((c) => c.id)).toEqual(['ok'])
  })

  it('restores a Bauk 1.0 backup ZIP into the default project', async () => {
    await seedV1([], [])
    const db = await fresh()
    const { restoreBackup } = await import('@/io/backup')
    const z = new JSZip()
    z.file('manifest.json', JSON.stringify({ format: 'bauk-backup', backupVersion: 1, schemaVersion: '1.0.0' }))
    z.file('components/a.json', JSON.stringify({ ...newComponent({ id: 'a', name: 'A' }), schemaVersion: '1.0.0' }))
    z.file('attachments/a__img1.png', 'png-bytes')
    const s = await restoreBackup(await z.generateAsync({ type: 'blob' }), 'replace')
    expect(s).toMatchObject({ components: 1, attachments: 1 })
    expect((await db.getComponent('a', 'default'))?.name).toBe('A')
    expect(await db.listAttachments('a', 'default')).toHaveLength(1)
  })
})
