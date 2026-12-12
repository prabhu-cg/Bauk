import { useCallback, useEffect, useRef, useState } from 'react'
import type { Component } from '@/schema/component'

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

/**
 * Local working copy with debounced auto-save.
 * `update` mutates a structured clone, so section editors can write plain assignments.
 */
export function useDraft(initial: Component, persist: (c: Component) => Promise<Component>, delay = 600) {
  const [draft, setDraft] = useState<Component>(initial)
  const [state, setState] = useState<SaveState>('saved')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(draft)
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inflight = useRef<Promise<void>>(Promise.resolve())
  const persistRef = useRef(persist)
  persistRef.current = persist

  const flush = useCallback((): Promise<void> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    if (!dirty.current) return inflight.current
    dirty.current = false
    const snapshot = latest.current
    setState('saving')
    inflight.current = inflight.current.then(async () => {
      try {
        await persistRef.current(snapshot)
        setError(null)
        setSavedAt(new Date())
        setState(dirty.current ? 'dirty' : 'saved')
      } catch (e) {
        dirty.current = true
        setError((e as Error).message)
        setState('error')
      }
    })
    return inflight.current
  }, [])

  const update = useCallback((fn: (d: Component) => void) => {
    const next = structuredClone(latest.current)
    fn(next)
    latest.current = next
    dirty.current = true
    setDraft(next)
    setState('dirty')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { void flush() }, delay)
  }, [delay, flush])

  // flush on unmount, tab hide, and page unload so nothing typed is lost
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') void flush() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide as () => void)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide as () => void)
      void flush()
    }
  }, [flush])

  return { draft, update, flush, state, savedAt, error }
}
