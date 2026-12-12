import { completeness, SECTION_KEYS, SECTION_LABELS, type Component, type SectionKey } from '@/schema/component'

/** The first section still unaddressed, so the app can always answer "what next?". */
export function nextUp(c: Component, after?: SectionKey): { key: SectionKey; label: string } | null {
  const comp = completeness(c)
  const order = after ? [...SECTION_KEYS.slice(SECTION_KEYS.indexOf(after) + 1), ...SECTION_KEYS.slice(0, SECTION_KEYS.indexOf(after))] : [...SECTION_KEYS]
  const k = order.find((s) => comp.bySection[s] === 'not-provided')
  return k ? { key: k, label: SECTION_LABELS[k] } : null
}
