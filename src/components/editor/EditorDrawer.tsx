import { useEffect, useMemo, useRef } from 'react'
import { Drawer } from '@/components/ui/overlays'
import { Icon } from '@/components/ui/icons'
import { sectionStatus, SECTION_LABELS, type Component, type SectionKey } from '@/schema/component'
import { validate } from '@/schema/validate'
import { useDraft } from './useDraft'
import { useLibrary } from '@/app/store'
import {
  AccessibilitySection, AnatomySection, BehaviourSection, IdentitySection, ImplementationSection, NotesSection, PropertiesSection,
  PurposeSection, ResponsiveSection, StatesSection, TokensSection, UsageSection, VariantsSection, type SectionProps,
} from './sections'
import { ScreenshotsSection } from './Screenshots'

export type EditorSection = SectionKey | 'identity' | 'screenshots' | 'notes'
export const EDITOR_ORDER: EditorSection[] = ['identity', 'purpose', 'anatomy', 'variants', 'properties', 'states', 'behaviour', 'accessibility', 'usage', 'responsive', 'tokens', 'implementation', 'screenshots']

const LABELS: Record<EditorSection, string> = { ...SECTION_LABELS, notes: 'Imported notes' }

export function EditorDrawer({ component, section, onSection, onClose, onIdChange }: {
  component: Component; section: EditorSection; onSection: (s: EditorSection) => void; onClose: () => void; onIdChange: (id: string) => void
}) {
  const { components, save, rename, toast } = useLibrary()
  const persistedId = useRef(component.id)

  const persist = async (c: Component) => {
    if (c.id !== persistedId.current) {
      await rename(persistedId.current, c)
      persistedId.current = c.id
      onIdChange(c.id)
      return c
    }
    return save(c)
  }
  const { draft, update, flush, state, savedAt, error } = useDraft(component, persist)

  const allIssues = useMemo(() => validate(draft, { knownIds: components.map((c) => c.id) }), [draft, components])
  const order: EditorSection[] = draft.importedNotes.length ? [...EDITOR_ORDER, 'notes'] : EDITOR_ORDER
  const idx = order.indexOf(section)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => { body.current?.parentElement?.scrollTo({ top: 0 }); body.current?.querySelector<HTMLElement>('#sec-title')?.focus({ preventScroll: true }) }, [section])

  const issues = allIssues.filter((i) => i.section === section)
  const props: SectionProps = { c: draft, update, issues, knownIds: components.map((c) => c.id) }

  const close = async () => { await flush(); onClose() }
  const statusFor = (s: EditorSection) => (s === 'identity' || s === 'screenshots' || s === 'notes' ? null : sectionStatus(draft, s))
  const errCount = (s: EditorSection) => allIssues.filter((i) => i.section === s && i.level === 'error').length

  const saveLabel = state === 'saving' ? 'Saving…' : state === 'dirty' ? 'Unsaved changes' : state === 'error' ? 'Not saved' : savedAt ? `Saved ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'All changes saved'

  return (
    <Drawer open onClose={close} title={draft.name || 'Untitled component'} description="Guided editor. Changes save automatically."
      footer={<>
        <div className="flex min-w-0 items-center gap-2" role="status" aria-live="polite">
          <Icon name={state === 'error' ? 'alert' : state === 'saved' ? 'check' : 'save'} size={15} className={state === 'error' ? 'text-danger' : 'text-muted'} />
          <span className={`t-caption tnum ${state === 'error' ? 'text-danger' : 'text-muted'}`}>{saveLabel}</span>
          {error && <span className="t-caption truncate text-danger">{error}</span>}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { void flush().then(() => toast('Saved to this browser.')) }} disabled={state === 'saving'}>Save now</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={close}>Done</button>
        </div>
      </>}>
      <div className="md:grid md:grid-cols-[13.5rem_1fr]">
        <nav aria-label="Editor sections" className="border-b hair bg-surface p-3 md:sticky md:top-0 md:h-[calc(100dvh-8.5rem)] md:self-start md:overflow-y-auto md:border-r md:border-b-0">
          <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 md:flex-col">
            {order.map((s, n) => {
              const st = statusFor(s)
              const e = errCount(s)
              return (
                <li key={s} className="shrink-0">
                  <button type="button" className="nav-link w-full border-0 bg-transparent text-left font-[inherit] text-[14px] cursor-pointer" aria-current={s === section ? 'page' : undefined}
                    onClick={() => onSection(s)}>
                    <span className="tnum w-5 text-right text-muted">{n + 1}</span>
                    <span className="flex-1">{LABELS[s]}</span>
                    {e > 0 && <span className="badge badge-danger" aria-label={`${e} error${e > 1 ? 's' : ''}`}>{e}</span>}
                    {st === 'provided' && <><Icon name="check" size={14} className="text-success" /><span className="sr-only">provided</span></>}
                    {st === 'unknown' && <span className="t-label text-info" title="Unknown">?</span>}
                    {st === 'not-applicable' && <span className="t-label text-muted" title="Not applicable">n/a</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
        <div ref={body} className="p-6">
          {section === 'identity' && <IdentitySection {...props} onIdCommit={(id) => update((d) => { d.id = id })} />}
          {section === 'purpose' && <PurposeSection {...props} />}
          {section === 'anatomy' && <AnatomySection {...props} />}
          {section === 'variants' && <VariantsSection {...props} />}
          {section === 'properties' && <PropertiesSection {...props} />}
          {section === 'states' && <StatesSection {...props} />}
          {section === 'behaviour' && <BehaviourSection {...props} />}
          {section === 'accessibility' && <AccessibilitySection {...props} />}
          {section === 'usage' && <UsageSection {...props} />}
          {section === 'responsive' && <ResponsiveSection {...props} />}
          {section === 'tokens' && <TokensSection {...props} />}
          {section === 'implementation' && <ImplementationSection {...props} />}
          {section === 'screenshots' && <ScreenshotsSection {...props} toast={toast} />}
          {section === 'notes' && <NotesSection {...props} />}

          <div className="mt-10 flex justify-between border-t hair pt-4">
            <button type="button" className="btn btn-ghost btn-sm" disabled={idx <= 0} onClick={() => onSection(order[idx - 1])}>← {idx > 0 ? LABELS[order[idx - 1]] : 'Previous'}</button>
            <button type="button" className="btn btn-outline btn-sm" disabled={idx >= order.length - 1} onClick={() => onSection(order[idx + 1])}>{idx < order.length - 1 ? LABELS[order[idx + 1]] : 'Next'} →</button>
          </div>
        </div>
      </div>
    </Drawer>
  )
}
