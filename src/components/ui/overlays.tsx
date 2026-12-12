import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Icon } from './icons'

/**
 * Drawer + Modal are thin wrappers over native <dialog>.showModal(), which gives us
 * a real focus trap, Escape-to-close, inert background and focus restoration to the
 * element that opened it — without a dependency.
 */
interface DialogBase {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
}

function useNativeDialog(open: boolean, onClose: () => void): RefObject<HTMLDialogElement | null> {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      opener.current = document.activeElement as HTMLElement | null
      d.showModal()
    } else if (!open && d.open) {
      d.close()
    }
  }, [open])
  // If the dialog is unmounted while open (parent stops rendering it), still hand focus back.
  useEffect(() => () => {
    const o = opener.current
    if (o && document.contains(o)) o.focus()
  }, [])
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const onCancel = (e: Event) => { e.preventDefault(); onClose() }
    const onNativeClose = () => {
      // restore focus to whatever opened the dialog
      const o = opener.current
      if (o && document.contains(o)) o.focus()
    }
    d.addEventListener('cancel', onCancel)
    d.addEventListener('close', onNativeClose)
    return () => { d.removeEventListener('cancel', onCancel); d.removeEventListener('close', onNativeClose) }
  }, [onClose])
  return ref
}

export function Drawer({ open, onClose, title, description, children, footer, narrow }: DialogBase & { footer?: ReactNode; narrow?: boolean }) {
  const ref = useNativeDialog(open, onClose)
  const tid = useId()
  const did = useId()
  return (
    <dialog
      ref={ref}
      className={`drawer ${narrow ? 'narrow' : ''}`}
      aria-labelledby={tid}
      aria-describedby={description ? did : undefined}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
    >
      {open && (
        <>
          <header className="flex items-start justify-between gap-4 border-b hair px-6 py-4 bg-surface">
            <div className="min-w-0">
              <h2 id={tid}>{title}</h2>
              {description && <p id={did} className="hint !mt-1">{description}</p>}
            </div>
            <button type="button" className="btn btn-ghost btn-icon shrink-0" onClick={onClose} aria-label="Close">
              <Icon name="x" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && <footer className="flex items-center justify-between gap-3 border-t hair bg-surface px-6 py-3">{footer}</footer>}
        </>
      )}
    </dialog>
  )
}

export function Modal({ open, onClose, title, description, children, footer }: DialogBase & { footer?: ReactNode }) {
  const ref = useNativeDialog(open, onClose)
  const tid = useId()
  const did = useId()
  return (
    <dialog ref={ref} className="modal" aria-labelledby={tid} aria-describedby={description ? did : undefined}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      {open && (
        <div className="p-6">
          <h2 id={tid} className="!text-[20px]">{title}</h2>
          {description && <p id={did} className="mt-2 text-ink">{description}</p>}
          {children && <div className="mt-4">{children}</div>}
          {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}

export function ConfirmDialog({
  open, onClose, onConfirm, title, description, confirmLabel = 'Delete', busy,
}: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; description: string; confirmLabel?: string; busy?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description}
      footer={<>
        <button type="button" className="btn btn-outline" onClick={onClose} autoFocus>Cancel</button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>{confirmLabel}</button>
      </>}>
      {null}
    </Modal>
  )
}

/** Accessible menu button: arrow keys, Home/End, Escape, focus return. */
export function Menu({ label, items, align = 'right', icon = 'more' }: {
  label: string
  items: Array<{ label: string; onSelect: () => void; danger?: boolean; icon?: string } | 'separator'>
  align?: 'left' | 'right'
  icon?: string
}) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const id = useId()

  const close = useCallback((refocus = true) => { setOpen(false); if (refocus) btn.current?.focus() }, [])
  useEffect(() => {
    if (!open) return
    wrap.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) close(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open, close])

  const onKey = (e: React.KeyboardEvent) => {
    const els = [...(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const i = els.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); els[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); els[els.length - 1]?.focus() }
    else if (e.key === 'Tab') close(false)
  }

  return (
    <div className="relative inline-block" ref={wrap}>
      <button ref={btn} type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true) } }}>
        <Icon name={icon} size={16} />
      </button>
      {open && (
        <div id={id} role="menu" aria-label={label} className="menu mt-1" style={align === 'right' ? { right: 0 } : { left: 0 }} onKeyDown={onKey}>
          {items.map((it, k) =>
            it === 'separator' ? <div key={k} role="separator" className="my-1 border-t hair" /> : (
              <button key={k} type="button" role="menuitem" tabIndex={-1} className={it.danger ? 'danger' : ''}
                onClick={() => { setOpen(false); it.onSelect() }}>
                {it.icon && <Icon name={it.icon} size={15} />}{it.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

/** Keyboard-accessible tooltip: shows on hover and focus, dismissible with Escape. */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const [show, setShow] = useState(false)
  const id = useId()
  return (
    <span className="relative inline-flex" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)} onBlur={() => setShow(false)}
      onKeyDown={(e) => { if (e.key === 'Escape' && show) { setShow(false) } }}>
      <span aria-describedby={show ? id : undefined} className="inline-flex">{children}</span>
      {show && <span role="tooltip" id={id} className="tooltip">{text}</span>}
    </span>
  )
}
