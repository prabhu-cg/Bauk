import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

interface Common { label: string; hint?: string; error?: string; hideLabel?: boolean }

function Wrap({ id, label, hint, error, hideLabel, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'label'}>{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
      {error && <p id={`${id}-err`} className="err" role="alert">{error}</p>}
    </div>
  )
}
const describedBy = (id: string, c: Common) => [c.hint && `${id}-hint`, c.error && `${id}-err`].filter(Boolean).join(' ') || undefined

export function TextField({ label, hint, error, hideLabel, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <input id={id} className="field" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { label, hint, error })} {...rest} />
    </Wrap>
  )
}

export function TextArea({ label, hint, error, hideLabel, rows = 3, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <textarea id={id} rows={rows} className="field" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { label, hint, error })} {...rest} />
    </Wrap>
  )
}

export function SelectField({ label, hint, error, hideLabel, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <select id={id} className="field" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, { label, hint, error })} {...rest}>{children}</select>
    </Wrap>
  )
}

export function CheckField({ label, hint, ...rest }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className="flex items-start gap-2.5">
      <input id={id} type="checkbox" className="mt-0.5" aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      <div>
        <label htmlFor={id} className="text-foreground font-medium">{label}</label>
        {hint && <p id={`${id}-hint`} className="hint !mt-0">{hint}</p>}
      </div>
    </div>
  )
}

/** One entry per line ⇄ string[] — for allowed values, do's, tokens… */
export function LinesField({ label, value, onChange, hint, placeholder, rows = 3 }: {
  label: string; value: string[]; onChange: (v: string[]) => void; hint?: string; placeholder?: string; rows?: number
}) {
  return (
    <TextArea label={label} hint={hint ?? 'One per line.'} placeholder={placeholder} rows={rows}
      value={value.join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))}
      onBlur={(e) => onChange(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))} />
  )
}
