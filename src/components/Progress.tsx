/** Sections-provided bar. Scale transform, not width, so it animates cheaply. */
export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span style={{ width: '100%', transform: `scaleX(${max ? value / max : 0})` }} />
    </div>
  )
}
