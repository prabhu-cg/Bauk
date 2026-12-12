import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Component } from '@/schema/component'
import * as db from '@/storage/db'
import { applyPrefs, loadPrefs, savePrefs, type Prefs } from '@/storage/prefs'
import { Icon } from '@/components/ui/icons'

export interface Toast { id: number; kind: 'success' | 'error' | 'info'; message: string }

interface Ctx {
  components: Component[]
  ready: boolean
  storageError: string | null
  prefs: Prefs
  setPrefs: (p: Prefs) => void
  refresh: () => Promise<void>
  /** Persist a component (stamps updatedAt). Throws StorageError on quota problems. */
  save: (c: Component) => Promise<Component>
  remove: (id: string) => Promise<void>
  duplicate: (id: string) => Promise<Component | undefined>
  rename: (oldId: string, next: Component) => Promise<void>
  toast: (message: string, kind?: Toast['kind']) => void
}

const LibraryCtx = createContext<Ctx | null>(null)
export const useLibrary = (): Ctx => {
  const c = useContext(LibraryCtx)
  if (!c) throw new Error('useLibrary must be used inside <LibraryProvider>')
  return c
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [components, setComponents] = useState<Component[]>([])
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs())
  const [toasts, setToasts] = useState<Toast[]>([])
  const seq = useRef(0)

  useEffect(() => { applyPrefs(prefs) }, [prefs])
  const setPrefs = useCallback((p: Prefs) => { setPrefsState(p); savePrefs(p) }, [])

  const toast = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, kind, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 8000 : 4000)
  }, [])

  const refresh = useCallback(async () => {
    try {
      await db.ensureDefaultProject()
      setComponents(await db.listComponents())
      setStorageError(null)
    } catch (e) { setStorageError((e as Error).message) }
    finally { setReady(true) }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  const save = useCallback(async (c: Component) => {
    const next = { ...c, updatedAt: new Date().toISOString() }
    await db.putComponent(next)
    setComponents((list) => [next, ...list.filter((x) => x.id !== next.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
    return next
  }, [])

  const remove = useCallback(async (id: string) => {
    await db.deleteComponent(id)
    setComponents((l) => l.filter((c) => c.id !== id))
  }, [])

  const duplicate = useCallback(async (id: string) => {
    const src = await db.getComponent(id)
    if (!src) return undefined
    const { copy, idMap } = db.duplicateOf(src, components.map((c) => c.id))
    const atts = await db.listAttachments(id)
    await db.putComponent(copy)
    for (const a of atts) { const nid = idMap.get(a.id); if (nid) await db.putAttachment({ ...a, id: nid, componentId: copy.id }) }
    await refresh()
    return copy
  }, [components, refresh])

  const rename = useCallback(async (oldId: string, next: Component) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() }
    await db.renameComponent(oldId, stamped)
    await refresh()
  }, [refresh])

  const value = useMemo(
    () => ({ components, ready, storageError, prefs, setPrefs, refresh, save, remove, duplicate, rename, toast }),
    [components, ready, storageError, prefs, setPrefs, refresh, save, remove, duplicate, rename, toast],
  )

  return (
    <LibraryCtx.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 no-print" role="region" aria-label="Notifications">
        {toasts.map((t) => (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`alert alert-${t.kind === 'error' ? 'danger' : t.kind} max-w-sm`}
            style={{ animation: 'toast-in 220ms cubic-bezier(0.16,1,0.3,1)', boxShadow: 'var(--shadow-float)', background: 'var(--card)' }}>
            <Icon name={t.kind === 'error' ? 'alert' : t.kind === 'success' ? 'check' : 'info'} size={16} className="mt-0.5 shrink-0" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </LibraryCtx.Provider>
  )
}
