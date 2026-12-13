import { useCallback, useEffect, useRef, useState } from 'react'
import { useLibrary } from '@/app/store'
import type { Project } from '@/schema/project'

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

/** Local, debounced editing of the active project. Edits show at once and are written to IndexedDB shortly after. */
export function useProjectDraft(delay = 500) {
  const { project, updateProjectById, ready } = useLibrary()
  const [draft, setDraft] = useState<Project>(project)
  const [state, setState] = useState<SaveState>('saved')
  const [error, setError] = useState('')
  const latest = useRef(project)
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const save = useRef(updateProjectById)
  save.current = updateProjectById

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (!dirty.current) return
    const snap = latest.current
    dirty.current = false
    setState('saving')
    try {
      // Always write to the project the edits belong to, even if another one has become active since.
      await save.current(snap.id, (p) => { Object.assign(p, snap) })
      setState(dirty.current ? 'dirty' : 'saved'); setError('')
    } catch (e) { dirty.current = true; setState('error'); setError((e as Error).message) }
  }, [])

  const edit = useCallback((fn: (p: Project) => void) => {
    const next = structuredClone(latest.current)
    fn(next)
    latest.current = next; dirty.current = true
    setDraft(next); setState('dirty')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { void flush() }, delay)
  }, [delay, flush])

  // Follow the stored project, but never clobber unsaved edits. A different project flushes the old one first.
  useEffect(() => {
    if (!ready) return
    if (latest.current.id !== project.id) { if (dirty.current) void flush(); dirty.current = false }
    if (!dirty.current) { latest.current = project; setDraft(project); setState('saved') }
  }, [project, ready, flush])

  useEffect(() => () => { if (dirty.current) void flush() }, [flush])
  return { draft, edit, flush, state, error }
}
export type Edit = ReturnType<typeof useProjectDraft>['edit']
