import { migrateComponent } from '@/schema/migrate'
import { newComponent, uid, type Component } from '@/schema/component'
import { migrateProject, newProject, type Project } from '@/schema/project'

/**
 * IndexedDB persistence. All data stays in the browser.
 * Stores:  projects · components · attachments (image blobs, never in localStorage)
 *
 * v2 (Bauk 1.1): components are keyed by `${projectId}::${id}` so two projects can each own a
 * `button`. v1 databases are upgraded in place, inside the upgrade transaction, without data loss:
 * every existing component moves into its recorded project (the default one), and screenshots
 * gain a `projectId`.
 */
const DB_NAME = 'bauk'
const DB_VERSION = 2
export const DEFAULT_PROJECT_ID = 'default'

export class StorageError extends Error {
  constructor(public kind: 'quota' | 'unavailable' | 'other', message: string) {
    super(message)
  }
}

export type { Project }
export interface AttachmentRecord { id: string; componentId: string; blob: Blob; mimeType: string; projectId?: string }
const keyOf = (projectId: string, id: string) => `${projectId}::${id}`

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new StorageError('unavailable', 'IndexedDB is not available in this browser.'))
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (ev) => {
      const db = req.result
      const t = req.transaction!
      const from = ev.oldVersion
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('attachments')) {
        const s = db.createObjectStore('attachments', { keyPath: 'id' })
        s.createIndex('componentId', 'componentId')
      }
      if (from === 0) {
        const s = db.createObjectStore('components', { keyPath: 'key' })
        s.createIndex('projectId', 'projectId')
      } else if (from < 2) {
        // v1 -> v2: re-key components by project, tag screenshots with their project.
        const old = t.objectStore('components')
        const rows = old.getAll()
        rows.onsuccess = () => {
          const existing = rows.result as Array<{ id: string; projectId?: string; data: unknown }>
          db.deleteObjectStore('components')
          const next = db.createObjectStore('components', { keyPath: 'key' })
          next.createIndex('projectId', 'projectId')
          const owner = new Map<string, string>()
          for (const r of existing) {
            const pid = r.projectId ?? DEFAULT_PROJECT_ID
            owner.set(r.id, pid)
            next.put({ key: keyOf(pid, r.id), id: r.id, projectId: pid, data: r.data })
          }
          const atts = t.objectStore('attachments')
          const cur = atts.openCursor()
          cur.onsuccess = () => {
            const c = cur.result
            if (!c) return
            const rec = c.value as AttachmentRecord
            if (!rec.projectId) c.update({ ...rec, projectId: owner.get(rec.componentId) ?? DEFAULT_PROJECT_ID })
            c.continue()
          }
        }
      }
    }
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => { db.close(); dbPromise = null }
      resolve(db)
    }
    req.onerror = () => reject(new StorageError('unavailable', req.error?.message ?? 'Could not open local storage.'))
    req.onblocked = () => reject(new StorageError('other', 'Local storage is blocked by another Bauk tab. Close other tabs and reload.'))
  })
  dbPromise.catch(() => { dbPromise = null })
  return dbPromise
}

function toStorageError(e: unknown): StorageError {
  if (e instanceof StorageError) return e
  const err = e as { name?: string; message?: string } | undefined
  if (err?.name === 'QuotaExceededError') return new StorageError('quota', 'Your browser storage is full. Export a backup, then delete unused components or screenshots.')
  return new StorageError('other', err?.message ?? 'Unknown storage error')
}

async function tx<T>(stores: string | string[], mode: IDBTransactionMode, run: (t: IDBTransaction) => IDBRequest<T> | Promise<T> | void): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    let result: T
    let t: IDBTransaction
    try { t = db.transaction(stores, mode) } catch (e) { return reject(toStorageError(e)) }
    t.oncomplete = () => resolve(result)
    t.onerror = () => reject(toStorageError(t.error))
    t.onabort = () => reject(toStorageError(t.error))
    try {
      const r = run(t)
      if (r && 'onsuccess' in r) (r as IDBRequest<T>).onsuccess = () => { result = (r as IDBRequest<T>).result }
      else if (r) (r as Promise<T>).then((v) => { result = v }, (e) => { try { t.abort() } catch { /* already done */ } reject(toStorageError(e)) })
    } catch (e) { reject(toStorageError(e)) }
  })
}

// ── Projects ───────────────────────────────────────────────
export async function ensureDefaultProject(): Promise<Project> {
  const existing = await getProject(DEFAULT_PROJECT_ID)
  if (existing) return existing
  const all = await listProjects(true)
  if (all.length) return all[0]
  const p = newProject({ id: DEFAULT_PROJECT_ID, name: 'My components' })
  await putProject(p)
  return p
}

export async function listProjects(includeArchived = true): Promise<Project[]> {
  const rows = await tx<unknown[]>('projects', 'readonly', (t) => t.objectStore('projects').getAll())
  const out: Project[] = []
  for (const r of rows) { try { out.push(migrateProject(r)) } catch (e) { console.warn('Skipping unreadable project record', e) } }
  return out.filter((p) => includeArchived || !p.archived).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function getProject(id: string): Promise<Project | undefined> {
  const row = await tx<unknown | undefined>('projects', 'readonly', (t) => t.objectStore('projects').get(id))
  return row ? migrateProject(row) : undefined
}

export async function putProject(p: Project): Promise<void> {
  await tx('projects', 'readwrite', (t) => t.objectStore('projects').put(p))
}

/** Deletes the project, all of its components and their screenshots. */
export async function deleteProject(id: string): Promise<void> {
  await tx(['projects', 'components', 'attachments'], 'readwrite', (t) => {
    t.objectStore('projects').delete(id)
    const comps = t.objectStore('components').index('projectId').openKeyCursor(IDBKeyRange.only(id))
    comps.onsuccess = () => { const c = comps.result; if (c) { t.objectStore('components').delete(c.primaryKey); c.continue() } }
    const atts = t.objectStore('attachments').openCursor()
    atts.onsuccess = () => { const c = atts.result; if (c) { if ((c.value as AttachmentRecord).projectId === id) c.delete(); c.continue() } }
  })
}

/** Copy a project with all components and screenshots. Screenshot ids are re-issued and in-text references remapped. */
export async function duplicateProject(id: string, name?: string): Promise<Project> {
  const src = await getProject(id)
  if (!src) throw new StorageError('other', 'That project no longer exists.')
  const taken = new Set((await listProjects(true)).map((p) => p.id))
  const base = `${src.id}-copy`
  let nid = base
  for (let n = 2; taken.has(nid); n++) nid = `${base}-${n}`
  const now = new Date().toISOString()
  const copy = newProject({ ...structuredClone(src), id: nid, name: name ?? `${src.name} (copy)`, archived: false, createdAt: now, updatedAt: now })
  await putProject(copy)
  for (const c of await listComponents(id)) {
    const { copy: cc, idMap } = duplicateOf(c, [])
    const keep = { ...cc, id: c.id, name: c.name }
    for (const a of await listAttachments(c.id, id)) { const na = idMap.get(a.id); if (na) await putAttachment({ ...a, id: na, projectId: nid }) }
    await putComponent(keep, nid)
  }
  return copy
}

// ── Components ─────────────────────────────────────────────
export async function listComponents(projectId = DEFAULT_PROJECT_ID): Promise<Component[]> {
  const rows = await tx<unknown[]>('components', 'readonly', (t) => t.objectStore('components').index('projectId').getAll(IDBKeyRange.only(projectId)))
  const out: Component[] = []
  for (const r of rows) {
    try { out.push(migrateComponent((r as { data?: unknown }).data ?? r)) } catch (e) { console.warn('Skipping unreadable component record', e) }
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function listAllComponents(): Promise<Array<{ projectId: string; component: Component }>> {
  const rows = await tx<Array<{ projectId: string; data: unknown }>>('components', 'readonly', (t) => t.objectStore('components').getAll())
  const out: Array<{ projectId: string; component: Component }> = []
  for (const r of rows) { try { out.push({ projectId: r.projectId, component: migrateComponent(r.data) }) } catch { /* skipped, as in listComponents */ } }
  return out
}

export async function getComponent(id: string, projectId = DEFAULT_PROJECT_ID): Promise<Component | undefined> {
  const row = await tx<{ data: unknown } | undefined>('components', 'readonly', (t) => t.objectStore('components').get(keyOf(projectId, id)))
  return row ? migrateComponent(row.data) : undefined
}

/** Stored as { key, id, projectId, data } so the keys stay outside the canonical schema. */
export async function putComponent(c: Component, projectId = DEFAULT_PROJECT_ID): Promise<void> {
  await tx('components', 'readwrite', (t) => t.objectStore('components').put({ key: keyOf(projectId, c.id), id: c.id, projectId, data: c }))
}

export async function deleteComponent(id: string, projectId = DEFAULT_PROJECT_ID): Promise<void> {
  await tx(['components', 'attachments'], 'readwrite', (t) => {
    t.objectStore('components').delete(keyOf(projectId, id))
    const req = t.objectStore('attachments').index('componentId').openCursor(IDBKeyRange.only(id))
    req.onsuccess = () => {
      const cur = req.result
      if (cur) { if (((cur.value as AttachmentRecord).projectId ?? DEFAULT_PROJECT_ID) === projectId) cur.delete(); cur.continue() }
    }
  })
}

/** Rename = change display name and/or ID; moves screenshot records with it. */
export async function renameComponent(oldId: string, next: Component, projectId = DEFAULT_PROJECT_ID): Promise<void> {
  if (oldId === next.id) return putComponent(next, projectId)
  const exists = await getComponent(next.id, projectId)
  if (exists) throw new StorageError('other', `A component with ID “${next.id}” already exists.`)
  const atts = await listAttachments(oldId, projectId)
  await tx(['components', 'attachments'], 'readwrite', (t) => {
    t.objectStore('components').delete(keyOf(projectId, oldId))
    t.objectStore('components').put({ key: keyOf(projectId, next.id), id: next.id, projectId, data: next })
    for (const a of atts) t.objectStore('attachments').put({ ...a, componentId: next.id })
  })
}

// ── Attachments ────────────────────────────────────────────
export async function putAttachment(rec: AttachmentRecord): Promise<void> {
  await tx('attachments', 'readwrite', (t) => t.objectStore('attachments').put(rec))
}
export async function getAttachment(id: string): Promise<AttachmentRecord | undefined> {
  return tx('attachments', 'readonly', (t) => t.objectStore('attachments').get(id))
}
export async function deleteAttachment(id: string): Promise<void> {
  await tx('attachments', 'readwrite', (t) => t.objectStore('attachments').delete(id))
}
export async function listAttachments(componentId: string, projectId = DEFAULT_PROJECT_ID): Promise<AttachmentRecord[]> {
  const rows = await tx<AttachmentRecord[]>('attachments', 'readonly', (t) => t.objectStore('attachments').index('componentId').getAll(IDBKeyRange.only(componentId)))
  return rows.filter((a) => (a.projectId ?? DEFAULT_PROJECT_ID) === projectId)
}
export async function listAllAttachments(projectId?: string): Promise<AttachmentRecord[]> {
  const rows = await tx<AttachmentRecord[]>('attachments', 'readonly', (t) => t.objectStore('attachments').getAll())
  return projectId ? rows.filter((a) => (a.projectId ?? DEFAULT_PROJECT_ID) === projectId) : rows
}

// ── Whole-database ops ─────────────────────────────────────
export async function clearAll(): Promise<void> {
  await tx(['components', 'attachments', 'projects'], 'readwrite', (t) => {
    t.objectStore('components').clear()
    t.objectStore('attachments').clear()
    t.objectStore('projects').clear()
  })
}

export async function estimateUsage(): Promise<{ usage?: number; quota?: number }> {
  try { return (await navigator.storage?.estimate?.()) ?? {} } catch { return {} }
}

export function duplicateOf(src: Component, existingIds: string[]): { copy: Component; idMap: Map<string, string> } {
  let id = `${src.id}-copy`
  for (let n = 2; existingIds.includes(id); n++) id = `${src.id}-copy-${n}`
  const now = new Date().toISOString()
  const idMap = new Map<string, string>()
  const attachments = src.attachments.map((a) => { const nid = uid('img'); idMap.set(a.id, nid); return { ...a, id: nid } })
  let copy = newComponent({ ...structuredClone(src), id, name: src.name ? `${src.name} (copy)` : '', attachments, createdAt: now, updatedAt: now })
  // keep in-text [[screenshot:id]] references pointing at the copied attachments
  let json = JSON.stringify(copy)
  for (const [from, to] of idMap) json = json.split(`[[screenshot:${from}]]`).join(`[[screenshot:${to}]]`)
  copy = JSON.parse(json)
  return { copy, idMap }
}
