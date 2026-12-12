import type { EffectiveStatus } from '@/schema/component'
import type { Level } from '@/schema/validate'
import { Icon } from './icons'

/** Status is always icon + words, never colour alone. */
export function StatusBadge({ status }: { status: EffectiveStatus }) {
  const m = {
    provided: ['badge-success', 'check', 'Provided'],
    'not-provided': ['badge-neutral', 'plus', 'Not provided'],
    unknown: ['badge-info', 'info', 'Unknown'],
    'not-applicable': ['badge-neutral', 'x', 'Not applicable'],
  }[status]
  return <span className={`badge ${m[0]}`}><Icon name={m[1]} size={12} />{m[2]}</span>
}

export function LevelBadge({ level }: { level: Level }) {
  const m = { error: ['badge-danger', 'x', 'Error'], warning: ['badge-warning', 'alert', 'Warning'], suggestion: ['badge-info', 'bulb', 'Suggestion'] }[level]
  return <span className={`badge ${m[0]}`}><Icon name={m[1]} size={12} />{m[2]}</span>
}

const DOC: Record<string, [string, string]> = {
  draft: ['badge-gold', 'Draft'], 'in-review': ['badge-info', 'In review'], stable: ['badge-success', 'Stable'], deprecated: ['badge-neutral', 'Deprecated'],
}
export function DocStatusBadge({ status }: { status: string }) {
  const [cls, label] = DOC[status] ?? ['badge-neutral', status]
  return <span className={`badge ${cls}`}>{label}</span>
}
