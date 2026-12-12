import { migrateComponent } from '@/schema/migrate'
import { newComponent, uid, type Component } from '@/schema/component'

/**
 * IndexedDB persistence. All data stays in the browser.
 * Stores:  projects · components · attachments (image blobs, never in localStorage)
 */
const DB_NAME = 'bauk'
const DB_VERSION = 1
export const DEFAULT_PROJECT_ID = 'default'

export class StorageError extends Error {
  constructor(public kind: 'quota' | 'unavailable' | 'other', message: string) {
    super(message)
  }
}

export interface Project { id: string; name: string; createdAt: string; updatedAt: string }
export interface AttachmentRecord { id: string; componentId: string; blob: Blob; mimeType: string }

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new StorageError('unavailable', 'IndexedDB is not available in this browser.'))
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('components')) {
        const s = db.createObjectStore('components', { keyPath: 'id' })
        s.createIndex('projectId', 'projectId')
      }
      if (!db.objectStoreNames.contains('attachments')) {
        const s = db.createObjectStore('attachments', { keyPath: 'id' })
        s.createIndex('componentId', 'componentId')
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
  const existing = await tx<Project | undefined>('projects', 'readonly', (t) => t.objectStore('projects').get(DEFAULT_PROJECT_ID))
  if (existing) return existing
  const now = new Date().toISOString()
  const p: Project = { id: DEFAULT_PROJECT_ID, name: 'My components', createdAt: now, updatedAt: now }
  await tx('projects', 'readwrite', (t) => t.objectStore('projects').put(p))
  return p
}

// ── Components ─────────────────────────────────────────────
export async function listComponents(): Promise<Component[]> {
  const rows = await tx<unknown[]>('components', 'readonly', (t) => t.objectStore('components').getAll())
  const out: Component[] = []
  for (const r of rows) {
    try { out.push(migrateComponent((r as { data?: unknown }).data ?? r)) } catch (e) { console.warn('Skipping unreadable component record', e) }
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function getComponent(id: string): Promise<Component | undefined> {
  const row = await tx<{ data: unknown } | undefined>('components', 'readonly', (t) => t.objectStore('components').get(id))
  return row ? migrateComponent(row.data) : undefined
}

/** Stored as { id, projectId, data } so the index key stays outside the canonical schema. */
export async function putComponent(c: Component, projectId = DEFAULT_PROJECT_ID): Promise<void> {
  await tx('components', 'readwrite', (t) => t.objectStore('components').put({ id: c.id, projectId, data: c }))
}

export async function deleteComponent(id: string): Promise<void> {
  await tx(['components', 'attachments'], 'readwrite', (t) => {
    t.objectStore('components').delete(id)
    const idx = t.objectStore('attachments').index('componentId')
    const req = idx.openCursor(IDBKeyRange.only(id))
    req.onsuccess = () => {
      const cur = req.result
      if (cur) { cur.delete(); cur.continue() }
    }
  })
}

/** Rename = change display name and/or ID; moves screenshot records with it. */
export async function renameComponent(oldId: string, next: Component): Promise<void> {
  if (oldId === next.id) return putComponent(next)
  const exists = await getComponent(next.id)
  if (exists) throw new StorageError('other', `A component with ID “${next.id}” already exists.`)
  const atts = await listAttachments(oldId)
  await tx(['components', 'attachments'], 'readwrite', (t) => {
    t.objectStore('components').delete(oldId)
    t.objectStore('components').put({ id: next.id, projectId: DEFAULT_PROJECT_ID, data: next })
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
export async function listAttachments(componentId: string): Promise<AttachmentRecord[]> {
  return tx('attachments', 'readonly', (t) => t.objectStore('attachments').index('componentId').getAll(IDBKeyRange.only(componentId)))
}
export async function listAllAttachments(): Promise<AttachmentRecord[]> {
  return tx('attachments', 'readonly', (t) => t.objectStore('attachments').getAll())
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
