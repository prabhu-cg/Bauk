import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Component } from '@/schema/component'
import { newProject, type Project } from '@/schema/project'
import { rewriteReferences } from '@/schema/relations'
import * as db from '@/storage/db'
import { applyPrefs, loadPrefs, savePrefs, type Prefs } from '@/storage/prefs'
import { Icon } from '@/components/ui/icons'

export interface Toast { id: number; kind: 'success' | 'error' | 'info'; message: string }

const ACTIVE_KEY = 'bauk.project'

interface Ctx {
  /** Components of the active project. */
  components: Component[]
  /** Every project, archived included. */
  projects: Project[]
  /** The active project. */
  project: Project
  switchProject: (id: string) => void
  createProject: (p?: Partial<Project>) => Promise<Project>
  /** Persist changes to the active project (stamps updatedAt). */
  saveProject: (fn: (p: Project) => void) => Promise<Project>
  updateProjectById: (id: string, fn: (p: Project) => void) => Promise<void>
  duplicateProject: (id: string) => Promise<Project>
  archiveProject: (id: string, archived: boolean) => Promise<void>
  deleteProject: (id: string) => Promise<void>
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
  renameCategory: (from: string, to: string) => Promise<void>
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
  const [projects, setProjects] = useState<Project[]>([])
  const [activeId, setActiveId] = useState<string>(() => { try { return localStorage.getItem(ACTIVE_KEY) ?? 'default' } catch { return 'default' } })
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

  // Falls back to the first live project if the remembered one is gone or archived.
  const project = useMemo(
    () => projects.find((p) => p.id === activeId && !p.archived) ?? projects.find((p) => !p.archived) ?? projects[0] ?? newProject({ id: 'default', name: 'My components' }),
    [projects, activeId],
  )
  const pid = project.id

  const loadProjects = useCallback(async () => {
    await db.ensureDefaultProject()
    let list = await db.listProjects(true)
    if (list.every((p) => p.archived)) { list = [...list, await db.ensureDefaultProject()].filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i) }
    setProjects(list)
    return list
  }, [])

  // Only the most recent refresh may update state, so a slow one (say, after a restore) cannot
  // overwrite the components of the project the person has since switched to.
  const refreshSeq = useRef(0)
  const activeRef = useRef(activeId)
  activeRef.current = activeId
  const refresh = useCallback(async () => {
    const seq = ++refreshSeq.current
    try {
      const list = await loadProjects()
      const wanted = activeRef.current
      const live = list.find((p) => p.id === wanted && !p.archived) ?? list.find((p) => !p.archived) ?? list[0]
      const comps = await db.listComponents(live.id)
      if (seq !== refreshSeq.current) return
      setComponents(comps)
      setStorageError(null)
    } catch (e) { if (seq === refreshSeq.current) setStorageError((e as Error).message) }
    finally { if (seq === refreshSeq.current) setReady(true) }
  }, [loadProjects])
  useEffect(() => { void refresh() }, [refresh, activeId])
  useEffect(() => { try { localStorage.setItem(ACTIVE_KEY, pid) } catch { /* optional */ } }, [pid])

  const switchProject = useCallback((id: string) => {
    if (id === activeRef.current) return
    setComponents([]); setActiveId(id)
  }, [])

  const createProject = useCallback(async (partial: Partial<Project> = {}) => {
    const taken = new Set(projects.map((p) => p.id))
    const p = newProject(partial)
    let id = p.id; for (let n = 2; taken.has(id); n++) id = `${p.id}-${n}`
    const made = { ...p, id }
    await db.putProject(made)
    setProjects((l) => [...l, made])
    return made
  }, [projects])

  const updateProjectById = useCallback(async (id: string, fn: (p: Project) => void) => {
    const cur = projects.find((p) => p.id === id) ?? await db.getProject(id)
    if (!cur) return
    const next = structuredClone(cur); fn(next); next.updatedAt = new Date().toISOString()
    await db.putProject(next)
    setProjects((l) => l.map((p) => (p.id === id ? next : p)))
  }, [projects])

  const saveProject = useCallback(async (fn: (p: Project) => void) => {
    const next = structuredClone(project); fn(next); next.updatedAt = new Date().toISOString()
    await db.putProject(next)
    setProjects((l) => l.map((p) => (p.id === next.id ? next : p)))
    return next
  }, [project])

  const duplicateProject = useCallback(async (id: string) => {
    const copy = await db.duplicateProject(id)
    setProjects(await db.listProjects(true))
    return copy
  }, [])

  const archiveProject = useCallback(async (id: string, archived: boolean) => {
    await updateProjectById(id, (p) => { p.archived = archived })
  }, [updateProjectById])

  const deleteProject = useCallback(async (id: string) => {
    await db.deleteProject(id)
    const list = await loadProjects()
    if (id === activeId) { setComponents([]); setActiveId(list.find((p) => !p.archived)?.id ?? list[0].id) }
  }, [loadProjects, activeId])

  const save = useCallback(async (c: Component) => {
    const next = { ...c, updatedAt: new Date().toISOString() }
    await db.putComponent(next, pid)
    setComponents((list) => [next, ...list.filter((x) => x.id !== next.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
    return next
  }, [pid])

  /** Rewrite (or, with no newId, drop) links to `oldId` held by other components so no reference is left dangling. */
  const fixReferences = useCallback(async (oldId: string, newId?: string) => {
    const changed = rewriteReferences(await db.listComponents(pid), oldId, newId)
    const stamp = new Date().toISOString()
    for (const c of changed) await db.putComponent({ ...c, updatedAt: stamp }, pid)
    return changed.length
  }, [pid])

  const remove = useCallback(async (id: string) => {
    await db.deleteComponent(id, pid)
    const n = await fixReferences(id)
    setComponents(await db.listComponents(pid))
    if (n) toast(`Removed the link to it from ${n} other component${n === 1 ? '' : 's'}.`, 'info')
  }, [pid, fixReferences, toast])

  const duplicate = useCallback(async (id: string) => {
    const src = await db.getComponent(id, pid)
    if (!src) return undefined
    const { copy, idMap } = db.duplicateOf(src, components.map((c) => c.id))
    const atts = await db.listAttachments(id, pid)
    await db.putComponent(copy, pid)
    for (const a of atts) { const nid = idMap.get(a.id); if (nid) await db.putAttachment({ ...a, id: nid, componentId: copy.id, projectId: pid }) }
    await refresh()
    return copy
  }, [components, refresh, pid])

  const rename = useCallback(async (oldId: string, next: Component) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() }
    await db.renameComponent(oldId, stamped, pid)
    if (oldId !== next.id) await fixReferences(oldId, next.id)
    await refresh()
  }, [refresh, pid, fixReferences])

  /** Move every component in `from` to `to` (an empty `to` clears the category). */
  const renameCategory = useCallback(async (from: string, to: string) => {
    const stamp = new Date().toISOString()
    for (const c of await db.listComponents(pid)) if (c.category.trim() === from) await db.putComponent({ ...c, category: to.trim(), updatedAt: stamp }, pid)
    await refresh()
  }, [pid, refresh])

  const value = useMemo(
    () => ({ components, projects, project, switchProject, createProject, saveProject, updateProjectById, duplicateProject, archiveProject, deleteProject, ready, storageError, prefs, setPrefs, refresh, save, remove, duplicate, rename, renameCategory, toast }),
    [components, projects, project, switchProject, createProject, saveProject, updateProjectById, duplicateProject, archiveProject, deleteProject, ready, storageError, prefs, setPrefs, refresh, save, remove, duplicate, rename, renameCategory, toast],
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
