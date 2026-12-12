export type Theme = 'light' | 'dark'
export type Density = 'comfortable' | 'compact'
export interface ExportPrefs {
  /** include the schema's own empty/not-provided markers in Markdown */
  showGaps: boolean
  /** include the completeness table in Markdown */
  includeCompleteness: boolean
  defaultFormat: 'markdown' | 'json' | 'yaml'
}
export interface Prefs { theme: Theme; density: Density; export: ExportPrefs }

const KEY = 'bauk.prefs'
export const defaultPrefs: Prefs = {
  theme: 'light',
  density: 'comfortable',
  export: { showGaps: true, includeCompleteness: true, defaultFormat: 'markdown' },
}

export function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      theme: raw.theme === 'dark' ? 'dark' : 'light',
      density: raw.density === 'compact' ? 'compact' : 'comfortable',
      export: { ...defaultPrefs.export, ...(raw.export ?? {}) },
    }
  } catch { return defaultPrefs }
}

export function savePrefs(p: Prefs): void {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* preferences are optional */ }
}

export function applyPrefs(p: Prefs): void {
  document.documentElement.dataset.theme = p.theme
  document.documentElement.dataset.density = p.density
}
