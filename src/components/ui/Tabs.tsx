import { useRef, type ReactNode } from 'react'

/** WAI-ARIA tabs with roving tabindex and arrow-key navigation. */
export function Tabs<T extends string>({ tabs, value, onChange, label, children }: {
  tabs: Array<{ id: T; label: string; badge?: ReactNode }>; value: T; onChange: (id: T) => void; label: string; children: ReactNode
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onKey = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value)
    let n = -1
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length
    else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') n = 0
    else if (e.key === 'End') n = tabs.length - 1
    if (n >= 0) { e.preventDefault(); onChange(tabs[n].id); refs.current[tabs[n].id]?.focus() }
  }
  return (
    <div>
      <div role="tablist" aria-label={label} onKeyDown={onKey} className="mb-6 flex gap-1 overflow-x-auto border-b hair">
        {tabs.map((t) => (
          <button key={t.id} ref={(el) => { refs.current[t.id] = el }} role="tab" id={`tab-${t.id}`} type="button" aria-selected={t.id === value} aria-controls={`panel-${t.id}`}
            tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}
            className={`-mb-px flex cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-4 py-2.5 font-[inherit] text-[14px] font-semibold transition-colors ${t.id === value ? 'border-b-[var(--ring)] text-foreground' : 'border-b-transparent text-muted hover:text-foreground'}`}>
            {t.label}{t.badge}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${value}`} aria-labelledby={`tab-${value}`} tabIndex={0} className="outline-offset-4">{children}</div>
    </div>
  )
}
